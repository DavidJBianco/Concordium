import { corePolicy } from "../shared/core.js";
import { effectiveChecks } from "../shared/systems.js";
import { installed } from "../shared/installed.js";
import { WebSocket } from "ws";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { version, buildNumber } from "../shared/build-info.js";
import { handshakeTimeout, isModuleVersion, mismatch, protocol, problems } from "../shared/bridge-protocol.js";
import { binding, challenge, type Channel } from "../shared/pairing-wire.js";
import { device, type pairs } from "./pairs.js";
import { reviewedLibrary, revision } from "./workspace-admin.js";
import type { uploadMatch } from "./local.js";
import { verifyListing } from "./bucket-check.js";
import { sharedLibrary, matchesLibrary, type StorageConfig } from "./storage-config.js";
import type { FoundryBridge } from "./foundry-bridge.js";
import type { ServerActivity } from "./activity.js";

const label = z.string().min(1).max(200).regex(/^[^\p{C}]+$/u);
const hello = z.object({
  type: z.literal("hello"), version: label, protocol: z.number().int(),
  environment: label, world: label, system: label, user: label, name: label,
  id: z.uuid(), mode: z.enum(["pair", "resume"]), features: z.array(label).max(128)
});
type Peer = z.infer<typeof hello>;
type Problem = keyof typeof problems;

export class Negotiation {
  private active?: Peer & { moduleVersion?: string };
  private pending?: { info: ReturnType<typeof device> & { browser: string }; approve(code: string): void; cancel(): void };
  private prompts: number[] = [];
  private failure?: { issue: Problem; guidance: string; moduleVersion?: string; moduleProtocol?: number };

  constructor(private bridge: FoundryBridge, readonly environment: string,
    private activity: ServerActivity, private store: Awaited<ReturnType<typeof pairs>>, private storage: Record<string, StorageConfig>,
    private log: (message: string) => void) {}

  private matching = false;
  async matchUploads(profile: string, request: z.infer<typeof uploadMatch>) {
    const { campaign, device, publicUploads } = request;
    const required = this.bridge.library, session = this.bridge.session;
    const current = () => this.active?.id === device && this.bridge.gameConnected && this.bridge.session === session &&
      this.bridge.library === required && this.bridge.storageState === "missing";
    const old = this.storage[campaign];
    if (this.matching || !current() || required?.provider !== "s3" || old?.provider !== "s3" ||
        required.objectPublicRead !== publicUploads || old.objectPublicRead === publicUploads ||
        revision(campaign, old) !== request.revision) throw new Error("Settings changed.");
    // Never copy a destination or credentials from the connected world.
    const next = { ...old, objectPublicRead: publicUploads };
    if (publicUploads && next.expectedPublicRead === false) next.expectedPublicRead = true;
    if (!matchesLibrary(required, next)) throw new Error("Settings changed.");
    this.matching = true;
    try {
      const edit = await reviewedLibrary(profile, campaign, request.revision);
      const commit = edit.prepare(next);
      await verifyListing(next);
      await commit(current);
      this.storage[campaign] = next;
      if (current()) {
        this.bridge.campaign = campaign;
        this.bridge.storageState = "ready";
      }
    } finally { this.matching = false; }
  }

  status() {
    // Only a live game should appear as Connected in Paired Worlds and Storage.
    const active = this.bridge.gameConnected ? this.active : undefined;
    return { protocol, serverVersion: version, serverBuildNumber: buildNumber, environment: this.environment,
      connected: !!active, ...this.failure, paired: this.store.list(), pending: this.pending?.info,
      ...(active && { moduleVersion: active.moduleVersion ?? active.version, moduleProductVersion: active.version,
        moduleProtocol: active.protocol,
        world: active.world, system: active.system, features: active.features,
        systemVersion: this.bridge.systemVersion, adapterVersion: this.bridge.adapter?.contract.version,
        compatibilityReport: this.bridge.compatibilityReport, adapterSupport: this.bridge.support, adapterReason: this.bridge.adapterReason,
        id: active.id, name: active.name, library: this.bridge.library, storageState: this.bridge.storageState, campaign: this.bridge.campaign }) };
  }
  approve(id: string, code: string) {
    if (this.pending?.info.id !== id || this.active) return false;
    this.pending.approve(code);
    return true;
  }
  forget(id: string) {
    if (this.pending?.info.id === id) return this.pending.cancel();
    this.store.forget(id);
    if (this.active?.id === id) this.bridge.disconnect();
  }
  legacy() { this.record("module"); }
  private record(issue: Problem, peer?: Peer) {
    if (this.active || this.pending || issue === "busy") return;
    const guidance = problems[issue] + (issue === "pairing" ? "" : " See README.md#bridge-updates.");
    this.failure = { issue, guidance, moduleVersion: peer?.version, moduleProtocol: peer?.protocol };
    this.bridge.unavailable = guidance;
    this.log(guidance);
  }

  accept(socket: WebSocket, origin: string) {
    let peer: Peer | undefined, secret: string | undefined, channel: Channel | undefined;
    let exchange: Awaited<ReturnType<typeof challenge>> | undefined;
    let done = false, processing = false;
    let release: (() => void) | undefined;
    const clear = () => {
      clearTimeout(timer);
      if (this.pending?.cancel === decline) this.pending = undefined;
      release?.();
      release = undefined;
    };
    const cancel = () => fail("pairing");
    const decline = () => fail("pairing", "declined");
    const fail = (issue: Problem, reason?: "missing" | "declined" | "expired") => {
      if (done) return;
      done = true;
      clear();
      socket.off("message", receive);
      if (!reason) this.record(issue, peer);
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "reject", issue, reason, version, protocol }));
        socket.close(4001, issue);
      }
    };
    let timer = setTimeout(() => fail("unknown"), handshakeTimeout);
    socket.once("close", () => { done = true; clear(); });
    socket.on("error", () => socket.terminate());
    const begin = async (p: Peer, password: string) => {
      exchange = await challenge(binding(origin, p), password);
      if (!done) socket.send(JSON.stringify(exchange.message));
    };
    const processMessage = async (raw: string) => {
      if (raw.length > 16384) return fail("unknown");
      if (!peer) {
        const message = JSON.parse(raw);
        // A world has one module build for all GMs. A different dev tree can
        // pair explicitly, but the exact build identity is pinned on reconnect.
        const remoteTree = /^[a-f0-9]{32}$/.test(message?.environment) && /^[a-f0-9]{32}$/.test(this.environment);
        const issue = mismatch(message, remoteTree ? message.environment : this.environment, "companion");
        if (issue) return fail(issue);
        peer = hello.parse(message);
        const info = device(origin, peer);
        if (this.active && (peer.mode !== "resume" || peer.id !== this.active.id)) return fail("busy");
        if (peer.mode === "resume") {
          secret = this.store.lookup(info);
          if (!secret) return this.store.has(peer.id) ? cancel() : fail("pairing", "missing");
          return begin(peer, secret);
        }
        if (this.pending || this.store.has(peer.id)) return fail("busy");
        // Bound automatic prompts across all sites. Resuming a saved browser
        // never consumes this budget or waits behind an unverified request.
        const now = Date.now();
        this.prompts = this.prompts.filter(time => now - time < 60000);
        if (this.prompts.length >= 5) return fail("busy");
        this.prompts.push(now);
        clearTimeout(timer);
        timer = setTimeout(() => fail("pairing", "expired"), 300000);
        release = this.activity.hold("gm");
        const p = peer;
        this.failure = this.bridge.unavailable = undefined;
        // A delayed click must not approve a replacement request, even when
        // two greetings supply the same browser ID.
        this.pending = { info: { ...info, browser: info.id, id: randomUUID() }, cancel: decline, approve: code => {
          this.pending = undefined;
          clearTimeout(timer);
          timer = setTimeout(cancel, handshakeTimeout);
          void begin(p, code).catch(cancel);
        } };
        socket.send(JSON.stringify({ type: "pending", version, protocol, environment: peer.environment }));
        return;
      }
      if (!channel) {
        if (!exchange) return cancel();
        const proof = await exchange.verify(JSON.parse(raw));
        if (done) return;
        // Check ownership after the returning browser has proved its pairing.
        // An unrelated tab or an unverified hello must never displace a GM.
        if (this.active) {
          const info = device(origin, peer);
          if (!secret || this.active.id !== peer.id || this.active.system !== peer.system ||
              this.store.lookup(info) !== secret) return fail("busy");
          await this.bridge.checkPreviousTab(() => !done && socket.readyState === WebSocket.OPEN &&
            this.store.lookup(info) === secret);
          if (done) return;
          if (this.active) return fail("busy");
        }
        channel = proof.channel;
        socket.send(JSON.stringify(proof.message));
        return;
      }
      const confirm = await channel.read(raw);
      if (done || confirm.type !== "confirm") return cancel();
      if (confirm.moduleVersion !== undefined && !isModuleVersion(confirm.moduleVersion, peer.version)) return fail("unknown");
      const library = sharedLibrary.parse(confirm.library);
      let adapter: FoundryBridge["adapter"];
      const foundry = label.optional().parse(confirm.foundryVersion);
      const offer = z.strictObject({
        native: z.array(label).max(32),
        modules: z.array(z.strictObject({ id: label, version: z.string().optional() })).max(32)
      }).optional().parse(confirm.core);
      const bundled = installed.find(c => c.id === peer?.system);
      const core = corePolicy(foundry, offer, bundled);
      const systemVersion = label.optional().parse(confirm.systemVersion);
      let reason = installed.some(c => c.id === peer?.system)
        ? "Unsupported version or unsuccessful system probe." : "No bundled adapter for this game system.";
      if (peer.features.includes("system_adapters") && confirm.adapter) {
        const selection = z.strictObject({
          id: label, version: label, foundry: label, fingerprint: label, profile: z.record(z.string(), z.json()),
          native: z.array(label).max(128), checks: z.array(label).max(128), operations: z.array(label).max(128)
        }).parse(confirm.adapter);
        const contract = installed.find(c => c.id === selection.id);
        reason = "Adapter builds differ. Rebuild and install the matching module.";
        if (contract && foundry === selection.foundry && selection.id === peer.system && selection.version === systemVersion && contract.fingerprint === selection.fingerprint &&
            contract.compatibility(selection.version, selection.foundry)) {
          selection.checks = effectiveChecks(contract, selection.version, selection.foundry, selection.native)
            .filter(c => c.available).map(c => c.id);
          adapter = { selection, contract };
        }
      }
      if (this.active) return fail("busy");
      const info = device(origin, peer);
      if (secret ? this.store.lookup(info) !== secret : this.store.has(peer.id)) return cancel();
      this.store.remember(info, secret ?? channel.secret);
      this.active = { ...peer, moduleVersion: confirm.moduleVersion };
      this.pending?.cancel();
      const free = this.activity.hold("gm");
      clear();
      done = true;
      socket.off("message", receive);
      let alive = true;
      socket.on("pong", () => { alive = true; });
      const pulse = setInterval(() => {
        if (!alive) return socket.terminate();
        alive = false;
        socket.ping();
      }, 30000);
      socket.once("close", () => { clearInterval(pulse); this.active = undefined; free(); });
      this.failure = this.bridge.unavailable = undefined;
      void channel.send(text => socket.send(text), { type: "ready", adapter: !!adapter, gameStatus: peer.features.includes("game_status") }).catch(() => socket.terminate());
      this.bridge.connect(socket, origin, peer.features, channel, library, peer.world, adapter, systemVersion, adapter ? undefined : reason,
        { foundry, core, moduleVersion: confirm.moduleVersion, system: bundled?.id });
      if (library.provider === "filepicker") {
        this.bridge.storageState = "ready";
      } else {
        const entry = Object.entries(this.storage).find(([, c]) => matchesLibrary(library, c));
        if (!entry || entry[1].provider !== "s3") {
          this.bridge.storageState = "missing";
          return;
        }
        this.bridge.campaign = entry[0];
        this.bridge.storageState = "checking";
        const finish = (result: "failed" | "ready") => {
          if (this.bridge.library === library) this.bridge.storageState = result;
        };
        void verifyListing(entry[1]).then(() => finish("ready"), () => finish("failed"));
      }
    };
    const receive = (raw: import("ws").RawData) => {
      if (processing) return cancel();
      processing = true;
      void processMessage(raw.toString()).catch(cancel).finally(() => { processing = false; });
    };
    socket.on("message", receive);
  }
}
