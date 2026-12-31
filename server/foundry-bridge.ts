import { z } from "zod";
import { compatibilityReport } from "./compatibility.js";
import { createHmac } from "node:crypto";
import type { Selection } from "../shared/systems.js";
import type { InstalledContract } from "../shared/installed.js";
import { blockedAction, corePolicy, type CorePolicy } from "../shared/core.js";
import { effectiveChecks, lookup, permittedOperations, validateInput } from "../shared/systems.js";
import type { Channel } from "../shared/pairing-wire.js";
import type { SharedLibrary } from "./storage-config.js";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import type { Feature } from "../shared/bridge-protocol.js";
import { bridgeReply, type BridgeCommand, type JournalResult } from "../shared/journal.js";

type Result = JournalResult | { data: Record<string, unknown> };
export class DeliveryError extends Error {
  constructor(message: string, readonly outcome: "unknown" | "not_started") { super(message); }
}

export const targetContext = new AsyncLocalStorage<{origin: string; world?: string; campaign?: string; name?: string; client?: string}>();

export class FoundryBridge {
  constructor(private readonly pinnedOrigin?: string) {}
  get defaultOrigin() { return this.pinnedOrigin ?? this.origin ?? ""; }

  private socket?: WebSocket;
  library?: SharedLibrary;
  storageState?: "checking" | "missing" | "ready" | "failed";
  campaign?: string;
  private world?: string;
  systemVersion?: string;
  get core() { return this.peer?.core ?? corePolicy(undefined); }
  peer?: { core: CorePolicy; foundry?: string; moduleVersion?: string; system?: string };
  adapterReason?: string;
  get compatibilityReport() { return compatibilityReport(this); }
  async recheck() {
    this.requireGame();
    const session = this.session;
    await this.dispatch({ action: "describe_capabilities" }, session);
    if (session !== this.session || !this.gameConnected) throw new Error("GM tab changed.");
  }
  private gameEpoch = 0;
  private offline = false;
  get gameConnected() { return this.socket?.readyState === WebSocket.OPEN && !this.offline; }
  private requireGame() {
    if (this.offline)
      throw new DeliveryError("Foundry disconnected. Concordium is still running. Wait for the GM tab to reconnect, then try again.", "not_started");
    if (!this.socket)
      throw new DeliveryError(this.unavailable ?? "Foundry disconnected. Open the intended world as GM to reconnect.", "not_started");
  }
  assetScope() {
    this.requireGame();
    const scope = targetContext.getStore();
    if (!this.library || this.socket?.readyState !== WebSocket.OPEN || (scope?.world && scope.world !== this.world) ||
        this.origin !== (scope?.origin ?? this.defaultOrigin))
      throw new DeliveryError("Connect the paired GM tab for this world.", "not_started");
    if (this.storageState !== "ready")
      throw new DeliveryError(this.storageState === "checking" ? "Checking the shared bucket. Try again shortly." :
        "Open Storage in Concordium and connect this world’s shared bucket.", "not_started");
  }
  private channel?: Pick<Channel, "send">;
  disconnect() { this.socket?.close(4003, "forgotten"); }
  // A browser can answer WebSocket pings even when its GM page is gone or
  // suspended. Only an authenticated resume of the same pairing probes it.
  async checkPreviousTab(stillResuming: () => boolean) {
    const socket = this.socket;
    if (!socket || this.pending.size) return;
    if (!this.offline) {
      const timeout = new Error("GM tab did not respond to the reconnect check.");
      try {
        await this.dispatch({ action: "describe_capabilities" }, this.session, timeout);
        return;
      } catch (error) {
        // Even an application error proves the page is responsive.
        if (error !== timeout && !this.offline) return;
      }
    }
    if (socket !== this.socket || this.pending.size || !stillResuming()) return;
    await new Promise<void>(resolve => {
      socket.once("close", () => resolve());
      socket.terminate();
    });
  }
  session = 0;
  private readonly secret = randomUUID();
  adapter?: { contract: InstalledContract; selection: Selection };
  get itemOptions() {
    const c = this.adapter?.contract;
    if (this.tier === "provisional" || (c?.itemCapability && !this.adapter?.selection.checks.includes(c.itemCapability))) return;
    return c?.itemOptions;
  }
  get operations() {
    const a = this.adapter;
    if (!a || !this.tier) return [];
    return permittedOperations(a.contract, this.tier, a.selection.checks).filter(op => a.selection.operations.includes(op.id));
  }
  get tier() {
    const a = this.adapter;
    return a?.contract.compatibility(a.selection.version, a.selection.foundry);
  }
  get checks() {
    const a = this.adapter;
    return a ? effectiveChecks(a.contract, a.selection.version, a.selection.foundry, a.selection.native) : [];
  }
  private readonly catalogs = new Set<() => void>();
  observeCatalog(update: () => void) {
    this.catalogs.add(update);
    return () => this.catalogs.delete(update);
  }
  private refreshCatalog() {
    for (const update of this.catalogs) update();
  }
  visibleOperations(scope: ReturnType<typeof targetContext.getStore>) {
    return this.gameConnected && this.origin === (scope?.origin ?? this.defaultOrigin) &&
      (!scope?.world || this.world === scope.world) ? this.operations : [];
  }
  get support() {
    if (!this.adapter) return "core_only";
    if (this.tier === "provisional") return this.tier;
    return this.operations.length === this.adapter.contract.operations.length && this.checks.every(c => c.available)
      ? this.tier : "partial";
  }
  context() {
    this.requireGame();
    return createHmac("sha256", this.secret).update(JSON.stringify([this.session, targetContext.getStore()])).digest("hex");
  }
  checkContext(value: unknown) {
    if (this.context() !== value)
      throw new DeliveryError("Missing or stale worldContext. Call describe_capabilities and review the current world first.", "not_started");
  }
  private pending = new Map<string, { resolve(value: Result): void; reject(error: Error): void }>();
  private interrupt() {
    for (const call of this.pending.values())
      call.reject(new DeliveryError("Foundry disconnected before replying. Inspect the world before retrying.", "unknown"));
    this.pending.clear();
  }

  private origin?: string;
  unavailable?: string;
  private supported = new Set<string>();
  supports(feature: Feature) { return this.supported.has(feature); }
  require(...needed: Feature[]) {
    for (const name of needed) if (!this.supports(name))
      throw new DeliveryError("This module lacks " + name + ". Rebuild and reinstall the Concordium bridge to enable it.", "not_started");
  }

  connect(socket: WebSocket, origin: string, capabilities: readonly string[],
    channel: Pick<Channel, "send" | "read">, library: SharedLibrary, world: string, adapter?: FoundryBridge["adapter"],
    systemVersion?: string, adapterReason?: string, peer?: FoundryBridge["peer"]) {
    socket.on("error", () => socket.terminate());
    if (this.socket) {
      socket.close(1008, "Another GM tab is connected.");
      return false;
    }
    this.session++;
    this.gameEpoch = 0;
    this.offline = false;
    this.channel = channel;
    this.library = library;
    this.world = world;
    this.peer = peer;
    this.adapter = adapter;
    this.systemVersion = systemVersion;
    this.adapterReason = adapterReason;
    this.supported = new Set(capabilities);
    this.socket = socket;
    this.origin = origin;
    this.refreshCatalog();
    socket.on("close", () => {
      this.socket = undefined;
      this.peer = undefined;
      this.adapter = undefined;
      this.systemVersion = this.adapterReason = undefined;
      this.origin = undefined;
      this.library = this.channel = this.storageState = this.campaign = this.world = undefined;
      this.supported.clear();
      this.offline = false;
      this.interrupt();
      this.refreshCatalog();
    });
    // Process status transitions and replies in wire order, even when
    // decrypting a large reply takes longer than the next small record.
    let queue = Promise.resolve();
    socket.on("message", data => {
      queue = queue.then(async () => {
        const message = await channel.read(data.toString());
        if (this.socket !== socket) return;
        if (message?.type === "game_status" && this.supports("game_status")) {
          if (typeof message.connected !== "boolean") throw new Error();
          if (this.offline === !message.connected) return;
          this.offline = !message.connected;
          if (this.offline) {
            this.session++;
            this.gameEpoch++;
            this.interrupt();
          }
          this.refreshCatalog();
          return;
        }
        const reply = bridgeReply.parse(message);
        const call = this.pending.get(reply.id);
        if ("error" in reply) call?.reject(reply.notStarted ? new DeliveryError(reply.error, "not_started") : new Error(reply.error));
        else call?.resolve(reply.result);
      }).catch(() => socket.close(1002, "Invalid bridge response."));
    });
    return true;
  }

  async run(command: BridgeCommand, session = this.session): Promise<Result> {
    this.requireGame();
    if (this.library?.provider === "s3" && (["browse_assets", "upload_asset", "create_asset_folder"].includes(command.action)
        || (command.action === "asset_io" && (command.op === "folder" || (command.op === "finish" && !command.download)))))
      throw new DeliveryError("Use this world’s shared bucket in Storage.", "not_started");
    const reason = blockedAction(this.core, command);
    if (reason) throw new DeliveryError(reason, "not_started");
    if (command.action === "import_scene_json") this.require("scene_json");
    if (command.action.startsWith("asset_")) this.require(command.action as Feature);
    if (command.action === "inspect_encounter" && command.recentActivity) this.require("chat_recovery");
    if (command.action === "read_chat_history") {
      this.require("chat_history");
      if (command.operationId || command.messageUuids) this.require("chat_recovery");
      else command = { ...command, limit: command.limit ?? 10 };
    }
    if ((command.action === "post_chat" || command.action === "roll_dice") && command.operationId)
      this.require("chat_recovery");
    if (command.action === "give_actor_item" && command.overrides !== undefined && !this.itemOptions?.safeParse(command.overrides).success)
      throw new DeliveryError("Unsupported item overrides. Check adapter.itemOptions.", "not_started");
    if (command.action === "system_operation") {
      if (command.input.operationId) this.require("chat_recovery");
      try {
        const op = lookup(this.operations, command);
        command = { ...command, input: validateInput(op, command.input, this.adapter!.selection.checks) };
      } catch {
        throw new DeliveryError("Operation unavailable or input invalid. Check describe_capabilities.", "not_started");
      }
    }
    if (["clone_scene", "inspect_token_selection", "set_token_selection"].includes(command.action)
        || (command.action === "invoke_action" && command.name === "combat.end")
        || (command.action === "inspect_actor" && (command.name || command.detail))) this.require("native_play");
    const scope = targetContext.getStore();
    if (this.origin !== (scope?.origin ?? this.defaultOrigin)) throw new DeliveryError("Connect the GM tab for the intended server.", "not_started");
    if (scope?.world) {
      const capabilities = await this.dispatch({ action: "describe_capabilities" }, session);
      if (!("data" in capabilities) || capabilities.data.world !== scope.world)
        throw new DeliveryError("The connected GM tab is in a different world.", "not_started");
      if (command.action === "describe_capabilities") return capabilities;
    }
    const result = await this.dispatch(command, session);
    if (command.action === "system_operation") {
      if (session !== this.session || !("data" in result)) throw new DeliveryError("Session changed. Inspect before retrying.", "unknown");
      const schema = command.eligibility ? z.discriminatedUnion("status", [
        z.strictObject({ eligible: z.literal(true), status: z.literal("eligible") }),
        z.strictObject({ eligible: z.literal(false), status: z.enum(["ineligible","unknown"]), reason: z.string(), existingMessageUuid: z.string().regex(/^ChatMessage\.[\w-]+$/).optional() }),
        z.strictObject({ eligible: z.literal(false), status: z.literal("requires_decision"), reason: z.string(),
          decisionMaker: z.enum(["gm","player","keeper","participant"]) })
      ]) : lookup(this.operations, command).output;
      if (!schema.safeParse(result.data).success)
        throw new DeliveryError("Unexpected operation result. Inspect before retrying.", "unknown");
    }
    return result;
  }

  private async dispatch(command: BridgeCommand, session: number, probeTimeout?: Error): Promise<Result> {
    this.requireGame();
    const socket = this.socket;
    const channel = this.channel;
    if (!channel || socket?.readyState !== WebSocket.OPEN || session !== this.session) throw new DeliveryError("GM session unavailable. Reconnect the intended world.", "not_started");
    const id = randomUUID();
    const request = { ...command, id, ...(this.supports("game_status") && { gameEpoch: this.gameEpoch }) };
    const interactive = (command.action === "system_operation" && !command.eligibility && lookup(this.operations, command).interactive) || (command.action === "invoke_action" && command.name === "combat.end");
    const timeoutMs = interactive || request.action === "import_scene_json" ? 300_000 : request.action.startsWith("asset_") ? 120_000 : ["clone_scene", "upload_asset", "import_dungeon_alchemist_map", "stage_encounter", "preview_scene_map", "switch_scene", "use_update_preview"].includes(command.action) ? 60_000 : 10_000;
    let timeout: NodeJS.Timeout | undefined;
    try {
      return await new Promise<Result>((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        timeout = setTimeout(() => reject(probeTimeout ?? new DeliveryError("The GM tab did not reply in time. Inspect the world before retrying.", "unknown")), probeTimeout ? 2500 : timeoutMs);
        const write = (text: string) => socket.send(text, error => {
          if (error) reject(new DeliveryError(error.message, "unknown"));
        });
        void channel.send(write, request).catch(() => socket.terminate());
      });
    } finally {
      clearTimeout(timeout);
      this.pending.delete(id);
    }
  }
}
