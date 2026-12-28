import { activityLink, damageSource, inspectActivity, visibleCard } from "./cards.js";
import { reservePost } from "../../module/chat-operations.js";
import { inspectSaves, resolveStep, supportsFollowup } from "./saves.js";
import { previewTemplate, castTemplate, checkTemplate, supportsTemplates, clearPlans } from "./templates.js";
import { reviewCharacter, supportsReview } from "./review.js";
import { guardAdvancements, buildCharacter, characterSummary, checkBuilder, supportsAdvancement } from "./character.js";
import { actorFor, chat, recipients, exclusive } from "../../module/session.js";
import { resolve, type Doc } from "../../module/documents.js";
import type { Adapter } from "../../module/adapters.js";
import type { Data } from "../../shared/systems.js";
import { contract, type Command } from "./contract.js";
import { reviewDamage } from "./damage.js";
import { bindAttackDamage, prepareActivity, subjectSpeaker, useActivity } from "./activity.js";
import { combatDetails, inventoryItem, type AttackRoll, type SheetActor, type SheetItem as Item } from "./sheet.js";

declare const game: { i18n?: { format(key: string, data: Data): string }; system: {id:string}; settings?: { get(scope:string,key:string): unknown } };
declare const Hooks: { on(name:"preCreateChatMessage", fn:typeof bindAttackDamage): number;
  on(name:"dnd5e.applyDamage", fn:(actor:BattleActor, amount:number, options:Data)=>void): number; off(name:string, id:number): void };
declare const CONFIG: {
  ChatMessage: { dataModels?: Record<string, unknown>; documentClass: { prototype: { getAssociatedRolls?: unknown; getOriginatingMessage?: unknown } } };
  DND5E: { skills?: Record<string, {label: string; ability: string}>; abilities?: Record<string, {label:string}>; activityTypes: { attack: { documentClass: { prototype: { rollAttack?: unknown } } }; save: unknown }; spellcasting: Data; damageTypes: Data; healingTypes: Data };
  Actor: { documentClass: { prototype: Actor & BattleActor } };
  Item: { documentClass: { prototype: Item; schema: { getField: unknown } } };
};
interface List<T> { contents: T[] }
interface Rolled extends AttackRoll { formula: string }
function checkResult(r: Rolled) {
  const kept = r.d20?.results.filter(d => d.active !== false && !d.discarded);
  const mode = r.hasAdvantage ? "advantage" : r.hasDisadvantage ? "disadvantage"
    : r.hasAdvantage === false && r.hasDisadvantage === false ? "normal" : null;
  return { formula: r.formula, total: r.total, d20: kept?.length === 1 ? kept[0].result : null, mode };
}
type CheckMethod = (config: Data, dialog: { configure: false }, message: { create: false }) => Promise<Rolled[] | null>;
interface Actor extends SheetActor {
  type: string; items: List<Item>;
  system: SheetActor["system"] & { attributes?: {
      death?: { success?: number; failure?: number }; exhaustion?: number; inspiration?: boolean;
      hp?: { value: number; max: number; temp?: number; effectiveMax?: number }; ac?: { value: number }; senses?: { ranges?: Data; units?: string; special?: string } };
    abilities?: Data; skills?: Record<string, { passive?: number; ability?: string }> };
  rollSkill: CheckMethod; rollAbilityCheck: CheckMethod; rollSavingThrow: CheckMethod;
}
interface BattleActor extends Doc {
  type: string;
  system: { attributes?: { hp?: { value: number; max: number; temp?: number; effectiveMax?: number } } };
  concentration?: { items: Set<Doc>; effects: Set<Doc> };
  applyDamage(damage: { value: number; type: string; properties: Set<string> }[], options:Data): Promise<unknown>;
}
function hpValue(actor: Pick<BattleActor, "system"> | null) {
  const h = actor?.system.attributes?.hp;
  return h ? { value: h.value, max: h.effectiveMax ?? h.max, temp: h.temp ?? 0 } : null;
}
// Native "maximum" needs an explicit damage/healing direction and changes
// the HP cap. It is not an ordinary heal, even though listed as one.
function checkDamageType(type: string) {
  const { damageTypes, healingTypes } = CONFIG.DND5E;
  if (type === "maximum" || !(Object.hasOwn(damageTypes, type) || Object.hasOwn(healingTypes, type)))
    throw new Error("Unsupported damage or healing type. Adjust maximum HP on the native sheet.");
}
function sheet(actor: Actor) {
  const attributes = actor.system.attributes;

  return {
    character: characterSummary(actor),
    deathSaves: attributes?.death && { successes: attributes.death.success, failures: attributes.death.failure },
    exhaustion: attributes?.exhaustion, heroicInspiration: attributes?.inspiration,
    rules: actor.system.source?.rules ?? null, ...combatDetails(actor), hp: hpValue(actor),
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

async function execute(command: Command, valid: () => boolean, checks: string[]) {
  switch (command.action) {
    case "inspect_activity_card": return { data: inspectActivity(command.messageUuid) };
    case "inspect_save_card": {
      const card = visibleCard(command.messageUuid, "usage");
      return { data: card.getAssociatedActivity()?.item?.system?.identifier === "hold-person"
        ? inspectSaves(command.messageUuid) : inspectActivity(command.messageUuid, true) };
    }
    case "resolve_save_step": return {data: await resolveStep(command, valid)};
    case "preview_template": return { data: previewTemplate(command, valid, checks) };
    case "cast_template": return exclusive("canvas-activity", async () => ({ data: await castTemplate(command, valid, checks) }));
    case "review_character": return {data:await reviewCharacter(command,valid)};
    case "configure_character": case "advance_character": return {data:await buildCharacter(command,valid)};
    case "use_activity": return exclusive("canvas-activity", async () => ({ data: await useActivity(command, valid, checks) }));
    case "set_actor_hp": {
      const actor = actorFor(command.subjectUuid) as unknown as Actor;
      return exclusive(actor.uuid, async () => {
        const hp = hpValue(actor);
        if (!hp || hp.value !== command.expectedHP) throw new Error("HP unavailable or changed. Inspect the subject first.");
        if (command.hp > hp.max) throw new Error("HP exceeds the subject’s current maximum.");
        if (hp.value !== command.hp) await actor.update({ "system.attributes.hp.value": command.hp });
        const saved = { subjectUuid: command.subjectUuid, actorUuid: actor.uuid, hp: hpValue(actor) };
        if (saved.hp?.value !== command.hp) throw new Error("Foundry did not confirm the requested HP.");
        return { data: saved };
      });
    }
    case "apply_actor_damage": {
      if (game.system.id !== "dnd5e") throw new Error("Requires D&D5e.");
      checkDamageType(command.type);
      const actor = actorFor(command.subjectUuid) as unknown as BattleActor;
      return exclusive(actor.uuid, async () => {
        const before = hpValue(actor);
        if (!before) throw new Error("This actor has no HP.");
        if (command.source) {
          const { card, key } = damageSource(command, actor.uuid, before);
          const reservation = crypto.randomUUID();
          await card.setFlag("concordium", key, reservation);
          const fresh = hpValue(actor);
          if (!valid() || !fresh || !Object.is(actorFor(command.subjectUuid), actor) ||
              damageSource(command, actor.uuid, fresh, reservation).card !== card)
            throw Error("Damage reserved but state changed. Inspect HP and the source card.");
        }
        // Native cancellation can resolve with the same Actor as a successful
        // zero-damage hit. Match the completion hook to this exact invocation.
        const options = {};
        const concentrating = !!actor.concentration?.effects?.size;
        let amount: number | undefined;
        const hook = Hooks.on("dnd5e.applyDamage", (subject, applied, context) => {
          if (actor === subject && context === options && Number.isFinite(applied)) amount = applied;
        });
        try {
          await actor.applyDamage([{ value: command.amount, type: command.type, properties: new Set(command.properties) }], options);
        } finally {
          Hooks.off("dnd5e.applyDamage", hook);
        }
        const current = actorFor(command.subjectUuid) as unknown as BattleActor;
        const after = hpValue(current);
        const evidence = amount === undefined || current !== actor || !after ? "unconfirmed"
          : before.value === after.value && before.temp === after.temp ? "no_change" : "changed";
        return { data: { subjectUuid: command.subjectUuid, before, after, evidence,
          ...(command.source && { sourceMessageUuid: command.source.messageUuid }),
          ...(amount !== undefined && current === actor && after && { nativeAmount: amount,
            ...reviewDamage(before, after, amount, actor.type === "character", concentrating,
              game.settings?.get("dnd5e", "rulesVersion") === "modern") }) } };
      });
    }
    case "roll_actor_check": {
      const whisper = command.audience ? recipients(command.audience) : undefined;
      const actor = actorFor(command.subjectUuid) as unknown as Actor;
      const subject = resolve(command.subjectUuid);
      const speaker = whisper ? subjectSpeaker(subject, actor) : undefined;
      const skill = command.kind === "skill";
      if (!Object.hasOwn((skill ? actor.system.skills : actor.system.abilities) ?? {}, command.key)) throw new Error("Unknown check key for this actor.");
      const method = skill ? actor.rollSkill : command.kind === "save" ? actor.rollSavingThrow : actor.rollAbilityCheck;
      reservePost(command.operationId);
      const rolls = await method.call(actor, {
        [skill ? "skill" : "ability"]: command.key,
        ...(command.ability && { ability: command.ability }),
        ...(command.advantage && { advantage: true }),
        ...(command.disadvantage && { disadvantage: true }),
        ...(command.modifier && { rolls: [{ parts: [String(command.modifier)] }] })
      }, { configure: false }, { create: false }) ?? [];
      if (!rolls.length) throw new Error("The game system cancelled the roll.");
      const label = (speaker?.alias ?? actor.name) + " — " + command.kind + " (" + command.key + ")";
      // Reuse the evaluated native dice. Keep the explicit audience, including arbitrary whispers.
      const config = CONFIG.DND5E;
      const ability = skill ? command.ability ?? actor.system.skills?.[command.key]?.ability ?? config?.skills?.[command.key]?.ability : command.key;
      const title = skill ? "Skill" : command.kind === "save" ? "Save" : "Ability";
      const flavor = game.i18n?.format("DND5E." + title + "PromptTitle", {
        skill: config?.skills?.[command.key]?.label ?? command.key,
        ability: ability && config?.abilities?.[ability]?.label || ability || ""
      }) ?? label;
      const type = command.kind === "save" ? "save" : "check";
      const card = CONFIG.ChatMessage?.dataModels?.[type] ? { flavor, type,
        system: { ability, ...(skill && { skill: command.key }) } } : { flavor };
      return { data: { rolls: rolls.map(checkResult),
        ...(whisper && valid() && await chat(whisper, label, { rolls, speaker, card, operationId: command.operationId })) } };
    }
  }
}

export const adapter: Adapter = {
  contract,
  chatMessage(message) {
    const { type, system } = message;
    const link = activityLink(message);
    if (type !== "check" && type !== "save") return link;
    const { skill, ability } = system ?? {};
    return {
      ...link,
      ...(typeof skill === "string" && { skill: skill.slice(0, 64) }),
      ...(typeof ability === "string" && { ability: ability.slice(0, 64) })
    };
  },
  profile() {
    const rules = game.settings?.get("dnd5e", "rulesVersion");
    return { rulesVersion: rules ?? null, edition: rules === "legacy" ? "2014" : rules === "modern" ? "2024" : null };
  },
  probes: {
    save_followup: supportsFollowup,
    area_templates: supportsTemplates,
    character_review: supportsReview,
    character_setup: () => typeof CONFIG.Actor.documentClass.prototype.update === "function" && typeof CONFIG.Item.documentClass.prototype.update === "function",
    advancement: supportsAdvancement,
    ability: () => typeof CONFIG.Actor.documentClass.prototype.rollAbilityCheck === "function",
    skill: () => typeof CONFIG.Actor.documentClass.prototype.rollSkill === "function",
    save: () => typeof CONFIG.Actor.documentClass.prototype.rollSavingThrow === "function",
    hp: () => typeof CONFIG.Actor.documentClass.prototype.update === "function",
    damage: () => typeof Hooks.on === "function" && typeof Hooks.off === "function" && !!CONFIG.DND5E.damageTypes && !!CONFIG.DND5E.healingTypes &&
      typeof CONFIG.Actor.documentClass.prototype.applyDamage === "function",
    activity: () => typeof CONFIG.Item.documentClass.prototype.use === "function",
    item_overrides: () => typeof CONFIG.Item.documentClass.schema.getField === "function",
    spell_slots: () => !!CONFIG.DND5E.spellcasting,
    structured_saves: () => !!CONFIG.DND5E.activityTypes.save,
    attack_details: () => typeof CONFIG.DND5E.activityTypes.attack.documentClass.prototype.rollAttack === "function",
    linked_damage: () => typeof Hooks.on === "function" && typeof Hooks.off === "function",
    target_cards: () => {
      const p = CONFIG.ChatMessage.documentClass.prototype;
      return typeof p.getAssociatedRolls === "function" && typeof p.getOriginatingMessage === "function";
    }
  },
  start(dispose, checks) {
    dispose(clearPlans);
    if (checks.includes("advancement")) guardAdvancements(dispose);
    if (!checks.includes("linked_damage")) return;
    const hook = Hooks.on("preCreateChatMessage", bindAttackDamage);
    dispose(() => Hooks.off("preCreateChatMessage", hook));
  },
  actor: (_, actor) => sheet(actor as Actor),
  inventory: (item, report) => inventoryItem(item as Item, true, report),
  participant(doc) {
    const actor = doc as BattleActor | null;
    return { hp: hpValue(actor), concentrating: !!actor?.concentration?.effects.size,
      concentrationItems: [...actor?.concentration?.items ?? []].map(d => d.name) };
  },
  encounter: () => ({ damageTypes: Object.keys(CONFIG.DND5E?.damageTypes ?? {}), healingTypes: Object.keys(CONFIG.DND5E?.healingTypes ?? {}).filter(type => type !== "maximum") }),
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
  check(op, input, checks) {
    try {
      const cmd = { ...input, action: op.tool } as Command;
      if (cmd.action === "configure_character" || cmd.action === "advance_character") return checkBuilder(cmd);
      if (cmd.action === "inspect_activity_card" || cmd.action === "inspect_save_card" || cmd.action === "resolve_save_step") return { status: "eligible" };
      const actor = actorFor(cmd.subjectUuid) as unknown as Actor & BattleActor;
      switch (cmd.action) {
        case "cast_template": checkTemplate(cmd,checks); break;
        case "use_activity": prepareActivity(cmd, checks); break;
        case "set_actor_hp": {
          const hp = hpValue(actor);
          if (!hp || !Number.isFinite(hp.max) || hp.value !== cmd.expectedHP || typeof actor.update !== "function")
            throw new Error("HP unavailable or changed. Inspect the subject first.");
          if (cmd.hp > hp.max) throw new Error("HP exceeds the subject’s current maximum.");
          break;
        }
        case "apply_actor_damage":
          if (!Number.isFinite(hpValue(actor)?.value) || typeof actor.applyDamage !== "function") throw new Error("Native damage unavailable for this subject.");
          checkDamageType(cmd.type);
          if (cmd.source) damageSource(cmd, actor.uuid, hpValue(actor)!, undefined);
          break;
        case "roll_actor_check": {
          const skill = cmd.kind === "skill";
          if (cmd.ability && (!skill || !Object.hasOwn(actor.system.abilities ?? {}, cmd.ability)))
            throw new Error("Select an available alternate ability for a skill only.");
          const method = skill ? actor.rollSkill : cmd.kind === "save" ? actor.rollSavingThrow : actor.rollAbilityCheck;
          if (typeof method !== "function" || !Object.hasOwn((skill ? actor.system.skills : actor.system.abilities) ?? {}, cmd.key))
            throw new Error("Unknown or unavailable check for this actor.");
          if (cmd.audience) recipients(cmd.audience);
          break;
        }
      }
      return { status: "eligible" };
    } catch (error) {
      if (error instanceof Error && error.constructor === Error) return { status: "ineligible", reason: error.message };
      throw error;
    }
  },
  async run(op, input, valid, checks) {
    return (await execute({ ...input, action: op.tool } as Command, valid, checks)).data;
  }
};
