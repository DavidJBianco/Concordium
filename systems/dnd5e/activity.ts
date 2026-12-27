import { included, type AreaToken } from "../../module/area.js";
import { type Token, same, viewed, onCanvas, withTargets } from "../../module/play.js";
import type { Command } from "./contract.js";
import { resolve } from "../../module/documents.js";
import { actorFor, exclusive } from "../../module/session.js";
import { holdPersonTarget, behavesAs, describeActivity, ownedItem, type Activity, type AttackRoll, type SheetActor, type SheetItem } from "./sheet.js";

type Data = Record<string, unknown>;
type Use = Extract<Command, { action: "use_activity" }>;
declare const canvas: { ready: boolean; tokens: { get(id: string): Token | undefined } };
declare const game: { system: { id: string }; user: { targets: Set<Token> } };
declare const CONFIG: { DND5E: { spellcasting: Record<string, { exclusive?: { spells?: boolean; slots?: boolean } }> } };
declare const ChatMessage: { getSpeaker(options: Data): Data };
declare const ui: { notifications: { warn(message: string): void } };

interface RecordedTarget { token: string; actor: string }
interface RollCard {
  type: string;
  system?: { targets?: RecordedTarget[] };
  getFlag(scope: string, key: string): unknown;
  getAssociatedRolls(type: string): RollCard[];
  getAssociatedActivity?(): Activity | null;
  getOriginatingMessage(): RollCard;
  updateSource(data: Data): unknown;
}

/** D&D5e builds a new damage card from the live canvas targets. Use the same
 * linked attack as the native Damage button, or the reviewed sphere recipients.
 * Never change the canvas, apply damage or touch unrelated cards here. */
export function bindAttackDamage(card: RollCard) {
  if (game.system.id !== "dnd5e" || card.type !== "damage") return;
  const usage = card.getOriginatingMessage();
  if (usage === card) return;
  const recipients = usage.getFlag("concordium", "areaTargets");
  const area = Array.isArray(recipients);
  if (!area && usage.getFlag("concordium", "attackTargets") !== true) return;
  const origin = area ? usage : usage.getAssociatedRolls("attack").at(-1);
  if (!origin) {
    // The native picker also marks uses that turn out to be non-attacks.
    // Only those may proceed without a linked attack after retargeting.
    try {
      const activity = usage.getAssociatedActivity?.();
      if (activity && !behavesAs(activity, "attack")) return;
    } catch {
      // An unreadable source cannot establish that this was a non-attack.
    }
  }
  const targets = origin?.system?.targets;
  if (!targets?.length || !canvas.ready ||
      (area && (targets.length !== recipients.length || !recipients.every(id => targets.some(t => t.token === id)))) ||
      !targets.every(t => {
    const token = t.token && canvas.tokens.get(t.token.split(".").at(-1)!)?.document;
    return token && token.uuid === t.token && token.actor?.uuid === t.actor;
  })) {
    // The system otherwise falls back to a different linked token or to selection.
    ui.notifications.warn("Concordium could not verify the recorded targets. Damage card cancelled. Check the scene and card before continuing.");
    return false;
  }
  card.updateSource({ "system.targets": targets.map(t => ({ ...t })) });
}

function attackResult(roll: AttackRoll) {
  const kept = roll.d20?.results.filter(r => r.active !== false && !r.discarded);
  const targets = roll.parent?.system?.evaluatedTargets;
  return {
    total: roll.total, formula: roll.formula, d20: kept?.length === 1 ? kept[0].result : null,
    critical: roll.isCritical ?? null, fumble: roll.isFumble ?? null,
    mode: roll.hasAdvantage ? "advantage" : roll.hasDisadvantage ? "disadvantage"
      : roll.hasAdvantage === false && roll.hasDisadvantage === false ? "normal" : null,
    attackMode: roll.options?.attackMode, messageUuid: roll.parent?.uuid ?? null,
    targets: targets?.map(t => ({ tokenUuid: t.token, ac: t.ac, hit: !t.isMiss }))
  };
}

function configure(actor: SheetActor, item: SheetItem, a: Activity, command: Use) {
  const s = item.system;
  const { spellSlot, attackMode, ammunitionId } = command;
  const usesSlot = a.requiresSpellSlot && a.consumption.spellSlot;
  if (spellSlot) {
    const slots = actor.system.spells ?? {};
    const slot = Object.hasOwn(slots, spellSlot) ? slots[spellSlot] : undefined;
    const methods = CONFIG.DND5E.spellcasting;
    if (!usesSlot || !slot?.max || !(slot.value > 0) || !slot.type || slot.level < (s.level ?? 0)
        || (slot.type !== s.method && (methods[s.method ?? ""]?.exclusive?.spells || methods[slot.type]?.exclusive?.slots))
        || item.getFlag?.("dnd5e", "spellLevel") || item.getFlag?.("dnd5e", "cachedFor"))
      throw new Error("Unavailable or incompatible spell slot. Inspect this actor or use the native dialog without a slot.");
  }
  const attack = behavesAs(a, "attack") && typeof a.rollAttack === "function";
  if (!attack && (command.advantage || command.disadvantage)) throw new Error("Choose an attack activity for advantage or disadvantage.");
  if (attackMode && (!attack || !s.attackModes?.some(o => !o.disabled && o.value === attackMode)))
    throw new Error("Choose an available attack mode on this item.");
  if (ammunitionId && (!attack || !s.ammunitionOptions?.some(o => !o.disabled && o.value === ammunitionId)))
    throw new Error("Choose available ammunition on this actor.");
  const dialog = command.mode === "dialog" || !!(usesSlot && !spellSlot) || !!a.target?.template?.type
    || !!(a.requiresConcentration && actor.concentration?.effects.size)
    || !!(!usesSlot && a.consumption.scaling?.allowed) || behavesAs(a, "cast");
  const attackDialog = attack && (dialog || (!attackMode && (s.attackModes?.length ?? 0) > 1)
    || (!ammunitionId && !!s.properties?.has("amm")) || (s.masteryOptions?.length ?? 0) > 1);
  return { dialog, attack, attackDialog };
}

export function prepareActivity(command: Use, checks?: string[]) {
  if (game.system.id !== "dnd5e") throw new Error("Requires D&D5e.");
  const actor = actorFor(command.subjectUuid) as unknown as SheetActor;
  const item = ownedItem(actor, command.itemUuid);
  const all = item.system.activities?.contents ?? [];
  const activities = all.filter((candidate, index) => {
    if (command.activityId && candidate.id !== command.activityId) return false;
    const details = describeActivity(item, candidate, index);
    if ("interpretation" in details) throw new Error("Unreadable activity. Inspect the native sheet or select a specific usable activity.");
    // Even an exhausted alternative must not silently turn a free use into a paid one.
    if (details.requiresNative)
      throw new Error("Use the native sheet for forwarded costs or choose an explicit standard activity.");
    return details.canUse;
  });
  const a = activities.length === 1 ? activities[0] : undefined;
  if (!a && (command.activityId || !activities.length)) throw new Error("No matching usable activity. Inspect this item.");
  if (!a && (command.attackMode || command.ammunitionId || command.spellSlot || command.advantage || command.disadvantage))
    throw new Error("Choose the specific activity before supplying its options.");
  const subject = resolve(command.subjectUuid);
  if (subject.documentName === "Token") {
    viewed();
    onCanvas(subject.uuid);
  }
  if (command.targetUuids) {
    viewed();
    command.targetUuids.forEach(onCanvas);
  }
  if (typeof (a ?? item).use !== "function") throw new Error("Native use unavailable on this item.");
  for (const candidate of a ? [a] : activities) {
    if (behavesAs(candidate, "attack") && (typeof candidate.rollAttack !== "function" ||
        (checks && (!checks.includes("attack_details") || !checks.includes("linked_damage")))))
      throw new Error("Attack or target binding unavailable. Use the native sheet.");
    if (checks && candidate.requiresSpellSlot && !checks.includes("spell_slots"))
      throw new Error("Slot support unavailable. Use the native sheet.");
    if (checks && behavesAs(candidate, "save") && !checks.includes("structured_saves"))
      throw new Error("Save activity support unavailable. Use the native sheet.");
  }
  const plan = a && configure(actor, item, a, command);
  if (item.type === "spell" && item.system.identifier === "hold-person" && a && behavesAs(a, "save")) {
    const targets = command.targetUuids ?? Array.from(game.user.targets, t => t.document.uuid);
    const slot = command.spellSlot && actor.system.spells?.[command.spellSlot];
    if (slot && targets.length > slot.level - 1)
      throw new Error("Too many Hold Person targets for this slot. Choose a higher slot or fewer targets.");
    for (const uuid of targets) {
      const { creatureType } = holdPersonTarget(actorFor(uuid));
      if (creatureType !== "humanoid")
        throw new Error("Hold Person requires Humanoid targets. Review the creature type on the native sheet.");
    }
  }
  return { actor, item, a, subject, plan };
}

export function subjectSpeaker(subject: { documentName: string }, actor: object) {
  return ChatMessage.getSpeaker(subject.documentName === "Token" ? { token: subject } : { actor });
}

export async function useActivity(command: Use, valid = () => true, checks?: string[]): Promise<Data> {
  const { actor, item, a, subject, plan } = prepareActivity(command, checks);
  const speaker = subjectSpeaker(subject, actor);
  const dialog = plan?.dialog ?? true;
  // D&D5e normally starts follow-up rolls without awaiting them. Keep explicit control of
  // the first attack and leave damage, saves and effect application on the native card.
  const usage = { subsequentActions: false, ...(command.spellSlot && { spell: { slot: command.spellSlot } }) };
  return exclusive(actor.uuid, () => withTargets(command.targetUuids, async () => {
    const targets = [...game.user.targets];
    const targetUuids = targets.map(t => t.document.uuid);
    const bind = targets.length && (plan?.attack || !a);
    const message = { rollMode: command.audience, data: { speaker,
      ...(bind && { flags: { concordium: { attackTargets: true } } }) } };
    const info: Data = { subjectUuid: subject.uuid, itemUuid: item.uuid, activityId: a?.id, dialog, targetUuids };
    try {
      const result = a ? await a.use(usage, { configure: dialog }, message)
        : await item.use({ ...usage, chooseActivity: true }, { configure: true }, message) as Awaited<ReturnType<Activity["use"]>>;
      if (!result?.message?.id) return { ...info, status: "unknown", message: "Cancelled, blocked or no usage card. Inspect before retrying." };
      info.messageUuid = result.message.uuid;
      if (a?.target?.template?.type || result.templates?.length) {
        info.placement = "unconfirmed";
        const regions = result.templates ?? [];
        if (regions.length && valid()) {
          const scene = viewed();
          info.templates = regions.map(region => {
            if (!region.uuid.startsWith(scene.uuid + ".Region.")) throw new Error("Inspect placement on the original scene.");
            return { regionUuid: region.uuid, inside: included(scene.tokens.contents as unknown as AreaToken[], region),
              shapes: region.shapes.map(({type,x,y,radius}) => ({type,x,y,radius})) };
          });
          info.placement = "placed";
        }
      }
      if (!a) return { ...info, status: "used", attack: "not_confirmed",
        followUp: "Activity chosen in Foundry. Check the usage card for any attack or follow-up before rolling." };
      if (plan?.attack) {
        if (!valid() || !same(game.user.targets, targets) || !Object.is(actorFor(subject.uuid), actor) || ownedItem(actor, item.uuid) !== item || !item.system.activities?.contents.includes(a)) {
          return { ...info, status: "used", attack: "not_confirmed",
            followUp: "Targets changed or subject no longer available before the attack. Verify the usage card and targets before rolling." };
        }
        info.attackDialog = plan.attackDialog;
        const rolls = await a.rollAttack!({
          ...(command.advantage && { advantage: true }),
          ...(command.disadvantage && { disadvantage: true }),
          ...(command.attackMode && { attackMode: command.attackMode }),
          ...(command.ammunitionId && { ammunition: command.ammunitionId })
        }, { configure: plan.attackDialog }, { rollMode: command.audience, data: { speaker, system: { origin: result.message.id } } });
        info.attackTotals = rolls?.map(r => r.total) ?? [];
        const details = rolls?.map(attackResult) ?? [];
        info.attackRolls = details;
        if (!rolls?.length) return { ...info, status: "used", attack: "not_confirmed" };
        info.attack = "rolled";
        if (checks && targetUuids.length && details.some(r => !r.messageUuid || r.targets?.length !== targetUuids.length
            || targetUuids.some(id => !r.targets?.some(target => target.tokenUuid === id)))) {
          return { ...info, status: "unknown", message: "Attack rolled without verified target evidence. Inspect the native card before proceeding." };
        }
        return { ...info, status: "used",
          followUp: "Verify the attack outcome, reactions and exact damage recipients on the linked card. Check HP before applying once." };
      }
      // Only a known utility with no roll, template or effect has no action left.
      const simple = a.type === "utility" && !behavesAs(a, "save") && !behavesAs(a, "cast")
        && a.roll?.formula === "" && a.effects?.length === 0 && !a.target?.template?.type;
      if (simple) return { ...info, status: "used", followUpKind: "none" };
      return { ...info, status: "used", followUpKind: behavesAs(a, "save") ? "save" : "review",
        followUp: "Check the native card for remaining actions." };
    } catch (error) {
      return { ...info, status: "unknown", message: "Inspect resources and chat before retrying.",
        reason: error instanceof Error ? error.message : "Native activity failed." };
    }
  }));
}
