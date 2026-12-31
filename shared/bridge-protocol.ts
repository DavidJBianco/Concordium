// Increase only when peers could interpret an operation or reply differently.
export const protocol = 5;
export const bridgePath = "/concordium/bridge";
export const features = ["asset_io", "asset_scan", "asset_repair", "asset_picker_access", "asset_inventory", "asset_readiness", "native_play", "system_adapters", "game_status", "chat_history", "chat_recovery", "scene_json"] as const;
export type Feature = typeof features[number];
export const handshakeTimeout = 5000;
export const problems = {
  module: "Update the Concordium Foundry module.",
  companion: "Update the Concordium companion and server.",
  environment: "The module belongs to a different checkout. Install the bridge built by the active checkout.",
  unknown: "Cannot verify bridge compatibility. Check both builds and reconnect.",
  pairing: "Pair this browser again. Click the anvil and enter the new code in Concordium.",
  busy: "Concordium is already in use. Check the connected GM in the companion before switching tabs."
};

// The protocol 2 greeting carries the product version. New modules also send
// the numeric manifest version in the authenticated confirmation.
export function isModuleVersion(value: unknown, product: string): value is string {
  if (typeof value !== "string" || !/^\d+\.\d+\.\d+\.[1-9]\d*$/.test(value)) return false;
  const last = value.lastIndexOf(".");
  return value.slice(0, last) === product.split(/[-+]/, 1)[0] && Number.isSafeInteger(Number(value.slice(last + 1)));
}

export function mismatch(peer: unknown, expected: string, local: "module" | "companion") {
  if (!peer || typeof peer !== "object") return "unknown";
  const p = peer as Record<string, unknown>;
  if (typeof p.protocol !== "number" || !Number.isSafeInteger(p.protocol) || p.protocol <= 0 ||
      typeof p.version !== "string" || p.version.length > 200 ||
      !/^\d+\.\d+\.\d+(?:[-+][\w-]+(?:\.[\w-]+)*)?$/.test(p.version)) return "unknown";
  if (p.protocol > protocol) return local;
  if (p.protocol < protocol) return local === "module" ? "companion" : "module";
  if (p.environment !== expected) return "environment";
}
