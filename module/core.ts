import { installed, coreMethods, corePolicy, observedModules } from "./installed.js";
import type { CoreOffer } from "../shared/core.js";

declare const game: {
  version: string;
  system: { id: string };
  modules?: { get(id: string): { active: boolean; version?: string } | undefined };
};
declare const CONFIG: { Actor?: Native; Combat?: Native };
interface Native {
  documentClass?: { prototype?: Record<string, unknown> };
}

function bundled() {
  return installed.find((a) => a.contract.id === game.system?.id)?.contract;
}

export function coreOffer(): CoreOffer {
  const contract = bundled();
  const native = Object.entries(coreMethods).flatMap(([id, method]) => {
    try {
      if (Object.hasOwn(contract?.coreRestrictions ?? {}, id)) return [];
      const type = id === "set_condition" ? CONFIG.Actor : CONFIG.Combat;
      if (id === "combat.start" && typeof type?.documentClass?.prototype?.activate !== "function") return [];
      return typeof type?.documentClass?.prototype?.[method] === "function" ? [id] : [];
    } catch {
      return [];
    }
  });
  const modules = observedModules(contract).flatMap((id) => {
    const module = game.modules?.get(id);
    return module?.active ? [{ id, version: module.version }] : [];
  });
  return { native, modules };
}

export function coreCapabilities() {
  return corePolicy(game.version, coreOffer(), bundled());
}
