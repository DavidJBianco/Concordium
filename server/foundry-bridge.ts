import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { features, type Feature } from "../shared/bridge-protocol.js";
import { bridgeReply, type BridgeCommand, type JournalResult } from "../shared/journal.js";

type Result = JournalResult | { data: Record<string, unknown> };
export class DeliveryError extends Error {
  constructor(message: string, readonly outcome: "unknown" | "not_started") { super(message); }
}

export const targetContext = new AsyncLocalStorage<{origin: string; world?: string; campaign?: string; name?: string}>();

export class FoundryBridge {
  constructor(readonly defaultOrigin: string) {}

  private socket?: WebSocket;
  session = 0;
  private pending = new Map<string, { resolve(value: Result): void; reject(error: Error): void }>();

  private origin?: string;
  unavailable?: string;
  private supported = new Set<string>();
  supports(feature: Feature) { return this.supported.has(feature); }
  require(...needed: Feature[]) {
    for (const name of needed) if (!this.supports(name))
      throw new DeliveryError("This module lacks " + name + ". Rebuild and reinstall the Concordium bridge to enable it.", "not_started");
  }

  connect(socket: WebSocket, origin: string, capabilities: readonly string[] = features) {
    socket.on("error", () => socket.terminate());
    if (this.socket) {
      socket.close(1008, "Another GM tab is connected.");
      return false;
    }
    this.session++;
    this.supported = new Set(capabilities);
    this.socket = socket;
    this.origin = origin;
    socket.on("close", () => {
      this.socket = undefined;
      this.supported.clear();
      for (const call of this.pending.values()) call.reject(new DeliveryError("The GM tab disconnected before replying. Inspect the world before retrying.", "unknown"));
      this.pending.clear();
    });
    socket.on("message", (data) => {
      try {
        const reply = bridgeReply.parse(JSON.parse(data.toString()));
        const call = this.pending.get(reply.id);
        if ("error" in reply) call?.reject(new Error(reply.error));
        else call?.resolve(reply.result);
      } catch {
        socket.close(1002, "Invalid journal response.");
      }
    });
    return true;
  }

  async run(command: BridgeCommand, session = this.session): Promise<Result> {
    if (!this.socket) throw new DeliveryError(this.unavailable ?? "GM session unavailable. Connect the intended world.", "not_started");
    if (command.action.startsWith("asset_")) this.require(command.action as Feature);
    const scope = targetContext.getStore();
    if (this.origin !== (scope?.origin ?? this.defaultOrigin)) throw new DeliveryError("Connect the GM tab for the intended server.", "not_started");
    if (scope?.world) {
      const capabilities = await this.dispatch({ action: "describe_capabilities" }, session);
      if (!("data" in capabilities) || capabilities.data.world !== scope.world)
        throw new DeliveryError("The connected GM tab is in a different world.", "not_started");
      if (command.action === "describe_capabilities") return capabilities;
    }
    return this.dispatch(command, session);
  }

  private async dispatch(command: BridgeCommand, session: number): Promise<Result> {
    const socket = this.socket;
    if (socket?.readyState !== WebSocket.OPEN || session !== this.session) throw new DeliveryError("GM session unavailable. Reconnect the intended world.", "not_started");
    const id = randomUUID();
    const request = { ...command, id };
    const timeoutMs = request.action.startsWith("asset_") ? 120_000 : ["upload_asset", "import_dungeon_alchemist_map", "stage_encounter", "preview_scene_map", "switch_scene", "use_update_preview"].includes(command.action) ? 60_000 : 10_000;
    let timeout: NodeJS.Timeout | undefined;
    try {
      return await new Promise<Result>((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        timeout = setTimeout(() => reject(new DeliveryError("The GM tab did not reply in time. Inspect the world before retrying.", "unknown")), timeoutMs);
        socket.send(JSON.stringify(request), (error) => { if (error) reject(new DeliveryError(error.message, "unknown")); });
      });
    } finally {
      clearTimeout(timeout);
      this.pending.delete(id);
    }
  }
}
