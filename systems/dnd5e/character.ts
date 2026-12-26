import { actorFor, exclusive } from "../../module/session.js";
import type { Doc } from "../../module/documents.js";
import type { Data } from "../../shared/systems.js";
import type { Command } from "./contract.js";

type Configure = Extract<Command, { action: "configure_character" }>;
type Advance = Extract<Command, { action: "advance_character" }>;
interface Item extends Doc {
  type: string;
  system: { levels?: number; identifier?: string; prepared?: number; level?: number; method?: string };
}
interface PC extends Doc {
  type: string;
  _stats: { modifiedTime: number };
  items: { contents: Item[] };
  system: {
    details: { level?: number };
    metadata?: { supportsAdvancement: boolean };
    attributes?: { prof?: number };
    abilities: Record<string, { value: number; mod: number }>;
    skills: Record<string, { value: number; total: number }>;
    spells?: Record<string, { value: number; max: number }>;
  };
}
interface Manager {
  steps: unknown[];
  rendered: boolean;
  render(force: boolean): Promise<unknown>;
}
interface Managers {
  forNewItem(actor: PC, data: Data, options: Data): Manager;
  forLevelChange(actor: PC, id: string, delta: number, options: Data): Manager;
}
declare const Hooks: {
  on(event: string, handler: (manager: Manager) => void): number;
  off(event: string, id: number): void;
};
declare const game: {
  dnd5e?: { applications?: { advancement?: { AdvancementManager?: Managers } } };
  settings: { get(scope: string, key: string): unknown };
};
declare const foundry: {
  utils: { fromUuid(id: string): Promise<Item | null> };
  applications: { instances: Map<string, { id: string }> };
};
const managers = () => game.dnd5e?.applications?.advancement?.AdvancementManager;
// D&D commits its working copy over the character. Only guard managers we launched.
declare const ui: { notifications: { warn(message: string): void } };
const currentSheet = new WeakMap<Manager, () => boolean>();
export function guardAdvancements(dispose: (cleanup: () => void) => void) {
  const event = "dnd5e.preAdvancementManagerComplete";
  const hook = Hooks.on(event, (manager) => {
    const unchanged = currentSheet.get(manager);
    if (!unchanged) return;
    try {
      if (unchanged()) return;
    } catch {
      /* The original character may have gone away. */
    }
    ui.notifications.warn(
      "Concordium stopped advancement because the character changed. Inspect the sheet before continuing.",
    );
    return false;
  });
  dispose(() => Hooks.off(event, hook));
}

export function supportsAdvancement() {
  const api = managers();
  return (
    typeof Hooks.on === "function" &&
    typeof Hooks.off === "function" &&
    typeof api?.forNewItem === "function" &&
    typeof api.forLevelChange === "function" &&
    typeof foundry.utils.fromUuid === "function" &&
    typeof foundry.applications.instances?.values === "function" &&
    !game.settings.get("dnd5e", "disableAdvancements")
  );
}
export function dialog(actor: Pick<PC,"id">) {
  // Foundry keys this registry by application instance, not by the manager's DOM id.
  const id = "actor-" + actor.id + "-advancement";
  return Array.from(foundry.applications?.instances?.values() ?? []).some((app) => app.id === id);
}

export function characterSummary(doc: Doc) {
  const actor = doc as PC;
  if (actor.type !== "character" || !actor.uuid.startsWith("Actor.") || !actor._stats) return;
  const source = actor.toObject().system as {
    abilities: Record<string, { value: number }>;
    skills: Record<string, { value: number }>;
  };
  return {
    revision: actor._stats.modifiedTime,
    level: actor.system.details.level ?? 0,
    proficiency: actor.system.attributes?.prof,
    advancementOpen: typeof foundry !== "undefined" && !!foundry.applications?.instances && dialog(actor),
    progression: actor.items.contents
      .filter((i) => ["class", "subclass", "race", "background"].includes(i.type))
      .map((i) => ({ uuid: i.uuid, name: i.name, type: i.type, levels: i.system.levels })),
    abilities: Object.fromEntries(
      Object.entries(source.abilities).map(([k, v]) => [
        k,
        { base: v.value, score: actor.system.abilities[k]?.value, modifier: actor.system.abilities[k]?.mod },
      ]),
    ),
    skills: Object.fromEntries(
      Object.entries(source.skills).map(([k, v]) => [k, { rank: v.value, total: actor.system.skills[k]?.total }]),
    ),
  };
}
function pc(cmd: Configure | Advance) {
  const actor = actorFor(cmd.subjectUuid) as unknown as PC;
  if (actor.type !== "character" || actor.uuid !== cmd.subjectUuid)
    throw Error("Choose a world D&D5e player character.");
  if (actor._stats?.modifiedTime !== cmd.expectedRevision) throw Error("Character changed. Inspect before editing.");
  if (dialog(actor)) throw Error("Finish or cancel the open advancement before editing this character.");
  return actor;
}

function plan(actor: PC, cmd: Configure, verify = false) {
  const source = actor.toObject().system as Record<string, Record<string, { value: number }>>;
  const updates: Data = {};
  const seen = new Set<string>();
  let document: Doc = actor;
  for (const change of cmd.changes) {
    const expected = verify ? change.value : change.expected;
    if (change.kind === "spell") {
      const spell = actor.items.contents.find((i) => i.uuid === change.itemUuid);
      if (
        cmd.changes.length !== 1 ||
        spell?.type !== "spell" ||
        spell.system.method !== "spell" ||
        !spell.system.level ||
        ![0, 1].includes(spell.system.prepared ?? -1)
      )
        throw Error("Choose one owned, preparable leveled spell.");
      if (Boolean(spell.system.prepared) !== expected) throw Error("Spell preparation changed. Inspect again.");
      document = spell;
      if (change.value !== expected) updates["system.prepared"] = Number(change.value);
      continue;
    }
    if (change.kind === "slot") {
      const slot = actor.system.spells?.[change.key];
      const path = "system.spells." + change.key + ".value";
      if (
        !slot ||
        !Number.isInteger(slot.max) ||
        slot.max < 1 ||
        change.value > slot.max ||
        slot.value !== expected ||
        seen.has(path)
      )
        throw Error("Choose a current standard spell slot and an available count within its native maximum.");
      seen.add(path);
      if (change.value !== expected) updates[path] = change.value;
      continue;
    }
    const group = change.kind === "ability" ? "abilities" : "skills";
    const key = change.key;
    const path = "system." + group + "." + key + ".value";
    if (seen.has(path)) throw Error("Give each score or skill only once.");
    seen.add(path);
    if (!Object.hasOwn(source[group], key) || source[group][key].value !== expected)
      throw Error("Unknown or changed base score or proficiency. Inspect the character.");
    if (change.value !== expected) updates[path] = change.value;
  }
  return { document, updates };
}

function progression(actor: PC, step: Advance["step"], source?: Item | null) {
  if (!actor.system.metadata?.supportsAdvancement || game.settings.get("dnd5e", "disableAdvancements"))
    throw Error("Native advancement is disabled or unavailable.");
  const items = actor.items.contents;
  if (step.kind === "level") {
    const owned = items.find((i) => i.uuid === step.itemUuid && i.type === "class");
    if (!owned?.system.levels || step.levels <= owned.system.levels)
      throw Error("Choose a higher level for an owned class.");
    const delta = step.levels - owned.system.levels;
    if ((actor.system.details.level ?? 0) + delta > 20) throw Error("Character would exceed level 20.");
    return { owned, delta };
  }
  if (
    !source ||
    source.uuid !== step.sourceUuid ||
    source.documentName !== "Item" ||
    !["class", "race", "background"].includes(source.type)
  )
    throw Error("Choose a compendium class, race or background.");
  if (source.type !== "class" && step.levels !== undefined) throw Error("Levels apply only to classes.");
  if (items.some((i) => i.type === source.type))
    throw Error("Character already has this category. Use level for an existing class. Use Foundry for multiclassing.");
  return { source };
}

export async function checkBuilder(cmd: Advance | Configure) {
  try {
    const actor = pc(cmd);
    if (cmd.action === "configure_character") plan(actor, cmd);
    else {
      const source = cmd.step.kind === "add" ? await foundry.utils.fromUuid(cmd.step.sourceUuid) : null;
      progression(actor, cmd.step, source);
    }
    return {
      status: "eligible" as const,
      current: () => {
        try {
          return pc(cmd) === actor;
        } catch {
          return false;
        }
      },
    };
  } catch (error) {
    return {
      status: "ineligible" as const,
      reason:
        error instanceof Error && error.constructor === Error
          ? error.message
          : "Could not verify the character or source.",
    };
  }
}

export async function buildCharacter(cmd: Advance | Configure, valid: () => boolean): Promise<Data> {
  const { subjectUuid } = cmd;
  return exclusive(subjectUuid, async () => {
    const actor = pc(cmd);
    if (cmd.action === "configure_character") {
      const { document, updates } = plan(actor, cmd);
      const changed = Object.keys(updates).length > 0;
      if (changed) await document.update(updates);
      const current = actorFor(subjectUuid) as unknown as PC;
      if (current !== actor) throw Error("Character changed. Inspect the sheet before retrying.");
      const verified = plan(actor, cmd, true);
      if (verified.document !== document) throw Error("Could not verify the saved item. Inspect again.");
      return { subjectUuid, changed, revision: actor._stats.modifiedTime };
    }
    const step = cmd.step;
    const source = step.kind === "add" ? await foundry.utils.fromUuid(step.sourceUuid) : null;
    if (!valid() || pc(cmd) !== actor) throw Error("Session or character changed before advancement.");
    const result = progression(actor, step, source);
    const api = managers()!;
    const options = { automaticApplication: true };
    let manager: Manager;
    if (result.owned) {
      manager = api.forLevelChange(actor, result.owned.id, result.delta, options);
    } else {
      const item = result.source;
      const data = item.toObject();
      delete data._id;
      delete data.folder;
      delete data.ownership;
      data._stats = { ...(data._stats as Data), compendiumSource: item.uuid };
      if (item.type === "class") (data.system as Data).levels = step.levels ?? 1;
      manager = api.forNewItem(actor, data, options);
    }
    if (!manager.steps.length) throw Error("This item has no native advancement steps. Inspect it before adding.");
    const steps = manager.steps.length;
    const before = JSON.stringify(actor.toObject());
    currentSheet.set(
      manager,
      () => valid() && Object.is(actorFor(subjectUuid), actor) && JSON.stringify(actor.toObject()) === before,
    );
    // Automatic grants can return from render before the next native dialog opens.
    // Keep the actor lock until a visible choice or the actual completion hook.
    let completed = false;
    const listener = Hooks.on("dnd5e.advancementManagerComplete", (candidate) => {
      if (candidate === manager) completed = true;
    });
    try {
      await manager.render(true);
      for (let i = 0; !completed && !manager.rendered && i < 100; i++) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      if (!completed && !manager.rendered) throw Error("Advancement not confirmed. Inspect the sheet before retrying.");
    } finally {
      Hooks.off("dnd5e.advancementManagerComplete", listener);
    }
    if (completed) {
      const saved = result.owned
        ? actor.items.contents.find((i) => i.uuid === result.owned.uuid)
        : actor.items.contents.find((i) => i.type === result.source.type);
      if (!saved || (saved.type === "class" && saved.system.levels !== (step.levels ?? 1)))
        throw Error("Advancement completed without the requested progression. Inspect the sheet before retrying.");
    }
    return {
      subjectUuid,
      completed,
      sourceUuid: (result.owned ?? result.source).uuid,
      steps,
      targetLevel: step.levels ?? (result.source?.type === "class" ? 1 : null),
    };
  });
}
