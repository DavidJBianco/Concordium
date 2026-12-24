import { actorFor, chat, recipients, exclusive } from "../../module/session.js";
import type { Doc } from "../../module/documents.js";
import type { Adapter } from "../../module/adapters.js";
import type { Data } from "../../shared/systems.js";
import { contract, type Command } from "./contract.js";
import { bindAttackDamage, useActivity } from "./activity.js";
import { combatDetails, inventoryItem, type SheetActor, type SheetItem as Item } from "./sheet.js";

declare const game: { system: {id:string}; settings?: { get(scope:string,key:string): unknown } };
declare const Hooks: { on(name:string, fn:typeof bindAttackDamage): number; off(name:string, id:number): void };
declare const CONFIG: {
  DND5E: { spellcasting: Data; damageTypes: Data; healingTypes: Data };
  Actor: { documentClass: { prototype: Actor & BattleActor } };
  Item: { documentClass: { prototype: Item } };
};
interface List<T> { contents: T[] }
interface Rolled { formula: string; total: number }
type CheckMethod = (config: Data, dialog: { configure: false }, message: { create: false }) => Promise<Rolled[] | null>;
interface Actor extends SheetActor {
  type: string; items: List<Item>;
  system: SheetActor["system"] & { attributes?: { hp?: { value: number; max: number; temp?: number; tempmax?: number }; ac?: { value: number }; senses?: { ranges?: Data; units?: string; special?: string } };
    abilities?: Data; skills?: Record<string, { passive?: number }> };
  rollSkill: CheckMethod; rollAbilityCheck: CheckMethod; rollSavingThrow: CheckMethod;
}
interface BattleActor extends Doc {
  system: { attributes?: { hp?: { value: number; max: number; temp?: number } } };
  concentration?: { items: Set<Doc>; effects: Set<Doc> };
  applyDamage(damage: { value: number; type: string; properties: Set<string> }[]): Promise<unknown>;
}
function hp(actor: BattleActor | null) {
  const h = actor?.system.attributes?.hp;
  return h ? { value: h.value, max: h.max, temp: h.temp ?? 0 } : null;
}
function sheet(subjectUuid: string, actor = actorFor(subjectUuid) as unknown as Actor) {
  const attributes = actor.system.attributes;
  const hp = attributes?.hp;
  return { subjectUuid, actorUuid: actor.uuid, name: actor.name, type: actor.type, inventory: actor.items.contents.map(i => inventoryItem(i, true)),
    rules: actor.system.source?.rules ?? null, ...combatDetails(actor), hp: hp ? { value: hp.value, max: hp.max, temp: hp.temp ?? 0 } : null,
      senses: attributes?.senses ? { ranges: attributes.senses.ranges ?? {}, units: attributes.senses.units ?? null,
        special: attributes.senses.special ?? "" } : null,
      passiveScores: Object.fromEntries(Object.entries(actor.system.skills ?? {}).filter(([, skill]) =>
        Number.isFinite(skill.passive)).map(([key, skill]) => [key, skill.passive])),
      spells: actor.items.contents.filter(item => item.type === "spell").map(item => ({
        uuid: item.uuid, name: item.name, level: item.system.level ?? null, method: item.system.method ?? null,
        prepared: item.system.prepared ?? null, range: item.system.range, duration: item.system.duration, activation: item.system.activation
      })),
      ac: attributes?.ac?.value ?? null, abilities: Object.keys(actor.system.abilities ?? {}), skills: Object.keys(actor.system.skills ?? {}) };
}

async function execute(command: Command, valid: () => boolean) {
  switch (command.action) {
    case "use_activity": return exclusive("canvas-activity", async () => ({ data: await useActivity(command, valid) }));
    case "set_actor_hp": {
      const actor = actorFor(command.subjectUuid) as unknown as Actor;
      return exclusive(actor.uuid, async () => {
        const hp = actor.system.attributes?.hp;
        if (!hp || hp.value !== command.expectedHP) throw new Error("HP unavailable or changed. Inspect the subject first.");
        if (command.hp > hp.max) throw new Error("HP exceeds the subject’s current maximum.");
        if (hp.value !== command.hp) await actor.update({ "system.attributes.hp.value": command.hp });
        const saved = sheet(command.subjectUuid);
        if (saved.hp?.value !== command.hp) throw new Error("Foundry did not confirm the requested HP.");
        return { data: saved };
      });
    }
    case "apply_actor_damage": {
      if (game.system.id !== "dnd5e") throw new Error("Requires D&D5e.");
      if (![CONFIG.DND5E.damageTypes, CONFIG.DND5E.healingTypes].some(types => Object.hasOwn(types, command.type))) throw new Error("Unknown D&D5e damage or healing type.");
      const actor = actorFor(command.subjectUuid) as unknown as BattleActor;
      return exclusive(actor.uuid, async () => {
        const before = hp(actor);
        if (!before) throw new Error("This actor has no HP.");
        await actor.applyDamage([{ value: command.amount, type: command.type, properties: new Set(command.properties) }]);
        return { data: { subjectUuid: command.subjectUuid, before, after: hp(actorFor(command.subjectUuid) as unknown as BattleActor) } };
      });
    }
    case "roll_actor_check": {
      const whisper = command.audience ? recipients(command.audience) : undefined;
      let rolls: Rolled[];
      let label: string;
      {
        const actor = actorFor(command.subjectUuid) as unknown as Actor;
        const skill = command.kind === "skill";
        if (!Object.hasOwn((skill ? actor.system.skills : actor.system.abilities) ?? {}, command.key)) throw new Error("Unknown check key for this actor.");
        const method = skill ? actor.rollSkill : command.kind === "save" ? actor.rollSavingThrow : actor.rollAbilityCheck;
        rolls = await method.call(actor, { [skill ? "skill" : "ability"]: command.key }, { configure: false }, { create: false }) ?? [];
        if (!rolls.length) throw new Error("The game system cancelled the roll.");
        label = actor.name + " — " + command.kind + " (" + command.key + ")";
      }
      return { data: { rolls: rolls.map(r => ({ formula: r.formula, total: r.total })),
        ...(whisper && valid() && await chat(whisper, label, rolls)) } };
    }
  }
}

export const adapter: Adapter = {
  contract,
  profile() {
    const rules = game.settings?.get("dnd5e", "rulesVersion");
    return { rulesVersion: rules ?? null, edition: rules === "legacy" ? "2014" : rules === "modern" ? "2024" : null };
  },
  available(op) {
    const actor = CONFIG.Actor.documentClass.prototype;
    switch (op.tool) {
      case "use_activity": return !!CONFIG.DND5E.spellcasting && typeof CONFIG.Item.documentClass.prototype.use === "function";
      case "roll_actor_check": return [actor.rollSkill, actor.rollAbilityCheck, actor.rollSavingThrow].every(f => typeof f === "function");
      case "apply_actor_damage": return !!CONFIG.DND5E.damageTypes && !!CONFIG.DND5E.healingTypes && typeof actor.applyDamage === "function";
      case "set_actor_hp": return typeof actor.update === "function";
      default: return false;
    }
  },
  start(dispose) {
    const hook = Hooks.on("preCreateChatMessage", bindAttackDamage);
    dispose(() => Hooks.off("preCreateChatMessage", hook));
  },
  actor: (uuid, actor) => sheet(uuid, actor as Actor),
  inventory: item => inventoryItem(item as Item),
  participant(doc) {
    const actor = doc as BattleActor | null;
    return { hp: hp(actor), concentrating: !!actor?.concentration?.effects.size,
      concentrationItems: [...actor?.concentration?.items ?? []].map(d => d.name) };
  },
  encounter: () => ({ damageTypes: Object.keys(CONFIG.DND5E?.damageTypes ?? {}), healingTypes: Object.keys(CONFIG.DND5E?.healingTypes ?? {}) }),
  html: field => /^system\.(?:description|details\.biography)(?:\.value|\.chat|\.unidentified)?$/.test(field),
  itemFields: {
    "system.quantity"(value) {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw new Error("Expected a nonnegative integer quantity.");
    },
    "system.equipped"(value) {
      if (typeof value !== "boolean") throw new Error("Expected equipped to be a boolean.");
    }
  },
  prepareItem(system, command) {
    if (command.quantity !== undefined) {
      if (!("quantity" in system)) throw new Error("This item has no quantity.");
      system.quantity = command.quantity;
    }
    if (command.equipped !== undefined) {
      if (!("equipped" in system)) throw new Error("This item cannot be equipped.");
      system.equipped = command.equipped;
    }
  },
  async run(op, input, valid) {
    return (await execute({ ...input, action: op.tool } as Command, valid)).data;
  }
};
