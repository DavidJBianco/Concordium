import { protocol } from "../shared/bridge-protocol.js";
import { version, buildNumber } from "../shared/build-info.js";
import type { FoundryBridge } from "./foundry-bridge.js";

// Only local contract text, enum labels and numeric versions can enter the clipboard.
const numeric = (v?: string) => v && /^\d{1,5}(?:\.\d{1,5}){1,3}$/.test(v) ? v : "unknown";

export function compatibilityReport(bridge: FoundryBridge) {
  const { adapter, peer } = bridge;
  const profile = adapter?.contract.profileLabel?.(adapter.selection.profile);
  const lines = [
    "Concordium " + version + " build " + buildNumber + " · protocol " + protocol,
    "Module " + numeric(peer?.moduleVersion) + " · Foundry " + numeric(peer?.foundry),
    "System " + (peer?.system ?? "unrecognized") + " " + numeric(bridge.systemVersion),
    "Adapter " + (adapter?.contract.version ?? "inactive") + " · " + bridge.support +
      (bridge.support === "partial" ? " (" + bridge.tier + ")" : "")
  ];
  lines.push("Foundry core · " + bridge.core.tier);
  for (const check of bridge.core.checks) if (!check.available) lines.push(check.id + " · " + check.reason);
  if (bridge.core.modules.length) {
    lines.push("Selected active modules · " + bridge.core.modules.map(m => m.id + " " + m.version).join(", "));
    lines.push("Check native automation before applying damage or effects. Presence alone does not establish a conflict.");
  }
  if (profile) lines.push(profile);
  if (!adapter) lines.push(bridge.adapterReason ?? "No active adapter.");
  if (bridge.tier === "provisional") lines.push("Unreviewed release. Adapter inspection only.");
  if (adapter?.contract.tested) lines.push("Tested locally on " + adapter.contract.tested);
  lines.push("Operations · " + (bridge.operations.map(op => op.id).join(", ") || "core only"));
  for (const c of bridge.checks) lines.push(c.id + " · " + (c.available ? "OK" : c.reason));
  return lines.join("\n");
}
