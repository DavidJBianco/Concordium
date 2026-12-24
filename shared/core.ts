import type { Contract } from "./systems.js";

// Only operations with system-sensitive Foundry semantics need an explicit
// native capability here. Generic documents and campaign storage stay independent.
export const coreMethods = {
  set_condition: "toggleStatusEffect",
  set_initiative: "setInitiative",
  "combat.roll_initiative": "rollInitiative",
  "combat.start": "startCombat",
  "combat.next_turn": "nextTurn",
  "combat.previous_turn": "previousTurn",
  "combat.end": "endCombat",
} as const;
export type CoreAction = keyof typeof coreMethods;
export function observedModules(contract?: Contract) {
  return [...new Set(["dice-so-nice", ...(contract?.observedModules ?? [])])];
}
export interface CoreOffer {
  native: string[];
  modules: { id: string; version?: string }[];
}

export function corePolicy(foundry: string | undefined, offer?: CoreOffer, contract?: Contract) {
  const build = /^14\.([1-9]\d*)$/.exec(foundry ?? "");
  const supported = !!build && Number.isSafeInteger(Number(build[1]));
  const tier = !supported ? "unsupported" : foundry === "14.371" ? "verified" : "compatible";
  const checks = (Object.keys(coreMethods) as CoreAction[]).map((id) => {
    const reason = !supported
      ? "Requires Foundry generation 14."
      : contract?.coreRestrictions?.[id] ||
        (!offer?.native.includes(id) ? "Native Foundry method unavailable." : undefined);
    return { id, available: !reason, reason };
  });
  // Never forward a world module inventory or arbitrary version strings.
  const modules = observedModules(contract).flatMap((id) => {
    const active = offer?.modules.find((m) => m.id === id);
    if (!active) return [];
    const v = active.version;
    return [{ id, version: v && /^\d{1,5}(?:\.\d{1,5}){1,3}$/.test(v) ? v : "unknown" }];
  });
  return { tier, checks, modules };
}
export type CorePolicy = ReturnType<typeof corePolicy>;
export function blockedAction(policy: CorePolicy, command: { action: string; name?: string }) {
  const key = command.action === "invoke_action" ? command.name : command.action;
  return policy.checks.find((check) => check.id === key && !check.available)?.reason;
}
