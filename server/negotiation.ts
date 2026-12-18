import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { z } from "zod";
import { handshakeTimeout, mismatch, protocol, problems } from "../shared/bridge-protocol.js";
import type { FoundryBridge } from "./foundry-bridge.js";
import type { IdleShutdown } from "./idle.js";

const hello = z.object({
  type: z.literal("hello"), version: z.string().max(80), protocol: z.number().int(),
  environment: z.string(), world: z.string().min(1).max(200), system: z.string().min(1).max(200),
  features: z.array(z.string().max(80)).max(128).default([])
});
type Peer = z.infer<typeof hello>;
type Problem = keyof typeof problems;

// Only a fully confirmed peer can claim the single GM session. Pending handshakes
// have no access to bridge requests, and cannot displace a connected GM.
export class Negotiation {
  private active?: Peer;
  private failure?: { issue: Problem; guidance: string; moduleVersion?: string; moduleProtocol?: number };

  constructor(private bridge: FoundryBridge, readonly environment: string,
    readonly version: string, private idle: IdleShutdown) {}

  status() {
    return { protocol, serverVersion: this.version, environment: this.environment,
      connected: !!this.active, ...this.failure,
      ...(this.active && { moduleVersion: this.active.version, moduleProtocol: this.active.protocol,
        world: this.active.world, system: this.active.system, features: this.active.features }) };
  }

  legacy() { this.record("module"); }

  private record(issue: Problem, peer?: Peer) {
    if (this.active || issue === "busy") return;
    const next = issue === "companion"
      ? "Update the checkout and restart with npm run companion."
      : "Run npm run package:module in this checkout and reinstall its module.";
    const guidance = problems[issue] + " " + next + " See README.md#bridge-updates.";
    this.failure = { issue, guidance, moduleVersion: peer?.version, moduleProtocol: peer?.protocol };
    this.bridge.unavailable = guidance;
    console.error(guidance);
  }

  accept(socket: WebSocket, origin: string) {
    const nonce = randomUUID();
    let peer: Peer | undefined;
    const fail = (issue: Problem) => {
      clearTimeout(timer);
      socket.off("message", receive);
      this.record(issue, peer);
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "reject", issue, version: this.version, protocol }));
        socket.close(4001, issue);
      }
    };
    const timer = setTimeout(() => fail("unknown"), handshakeTimeout);
    socket.once("close", () => clearTimeout(timer));
    socket.on("error", () => socket.terminate());
    const receive = (raw: import("ws").RawData) => {
      if (this.active) return fail("busy");
      let message;
      try {
        if (raw.toString().length > 16384) return fail("unknown");
        message = JSON.parse(raw.toString());
      } catch { return fail("unknown"); }
      if (!peer) {
        const result = hello.safeParse(message);
        if (!result.success) return fail("unknown");
        peer = result.data;
        const issue = mismatch(peer, this.environment, "companion");
        if (issue) return fail(issue);
        socket.send(JSON.stringify({ type: "welcome", protocol, version: this.version, environment: this.environment, nonce }));
        return;
      }
      if (message?.type !== "confirm" || message.nonce !== nonce) return fail("unknown");
      clearTimeout(timer);
      socket.off("message", receive);
      if (!this.bridge.connect(socket, origin, peer.features)) return;
      this.active = peer;
      this.failure = undefined;
      this.bridge.unavailable = undefined;
      const release = this.idle.hold("gm");
      socket.once("close", () => { this.active = undefined; release(); });
      socket.send(JSON.stringify({ type: "ready", nonce }));
    };
    socket.on("message", receive);
    if (this.active) fail("busy");
  }
}
