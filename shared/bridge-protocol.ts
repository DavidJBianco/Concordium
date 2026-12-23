// Increase only when peers could interpret an operation or reply differently.
export const protocol = 2;
export const bridgePath = "/concordium/bridge";
export const features = ["asset_io", "asset_scan", "asset_repair", "asset_picker_access", "asset_inventory", "asset_readiness", "native_play", "structured_saves", "attack_details", "game_status"] as const;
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

export function mismatch(peer: unknown, expected: string, local: "module" | "companion") {
  if (!peer || typeof peer !== "object") return "unknown";
  const p = peer as Record<string, unknown>;
  if (typeof p.protocol !== "number" || !Number.isSafeInteger(p.protocol) || p.protocol <= 0 ||
      typeof p.version !== "string" || !/^\d+\.\d+\.\d+([-+][\w.-]+)?$/.test(p.version)) return "unknown";
  if (p.protocol > protocol) return local;
  if (p.protocol < protocol) return local === "module" ? "companion" : "module";
  if (p.environment !== expected) return "environment";
}
