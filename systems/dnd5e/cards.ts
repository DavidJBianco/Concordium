import type { Command } from "./contract.js";
import { actorFor } from "../../module/session.js";
import { saveDetails, type Activity } from "./sheet.js";

interface Target { token: string; actor: string }
interface Recipient {
  uuid: string;
  effects: { contents: { uuid: string; disabled: boolean; system?: { origin?: { message?: string } } }[] };
}
interface Card {
  uuid: string; type: string; visible: boolean; isContentVisible: boolean;
  whisper: string[]; blind: boolean;
  author?: { id: string };
  getFlag(scope: string, key: string): unknown;
  setFlag(scope: string, key: string, value: string): Promise<unknown>;
  speaker: { scene?: string; token?: string; actor?: string };
  system: { targets?: Target[]; ability?: string; forceSuccess?: boolean; canResist?: boolean;
    evaluatedTargets?: { token: string; isMiss?: boolean }[] };
  rolls: { total: number; isCritical?: boolean; isFumble?: boolean; isSuccess?: boolean;
    options?: { target?: number; type?: string } }[];
  getAssociatedActivity(): Activity & { item: { uuid: string; system: { identifier?: string } } };
  getAssociatedActor(): { uuid: string } | undefined;
  getAssociatedRolls(type: string): Card[];
  getOriginatingMessage(): Card;
}
declare const game: { user: { id: string; isGM: boolean }; users: { contents: { id: string; isGM: boolean; active: boolean }[] }; messages: { get(id: string): Card | undefined } };

export function visibleCard(uuid: string, type: string) {
  const card = game.messages.get(uuid.split(".")[1]);
  if (!game.user.isGM || card?.uuid !== uuid || !card.visible || !card.isContentVisible || card.type !== type)
    throw Error("Select an available original " + type + " card visible to this GM.");
  return card;
}

const tokenOf = (c: Card) => c.speaker.scene && c.speaker.token
  ? "Scene." + c.speaker.scene + ".Token." + c.speaker.token : null;
const targetsOf = (c: Card) => (c.system.targets ?? []).map(t => t.token);

// A public roll can point to a private use. Expose a reference only when
// both messages have the same audience and both are readable by this GM.
export function activityLink(message: { type: string }) {
  const card = message as Card;
  if (!["attack", "damage", "save"].includes(card.type) || !card.getOriginatingMessage) return;
  const origin = card.getOriginatingMessage();
  if (origin?.type !== "usage" || !origin.visible || !origin.isContentVisible || origin.blind !== card.blind ||
      origin.whisper.length !== card.whisper.length || !origin.whisper.every(id => card.whisper.includes(id))) return;
  return { usageMessageUuid: origin.uuid };
}

// Report native relationships, never infer an application from a damage roll,
// or select a winner among repeated saves or attacks by recency.
export function inspectActivity(messageUuid: string, requireSave = false) {
  const card = visibleCard(messageUuid, "usage");
  const activity = card.getAssociatedActivity();
  const caster = card.getAssociatedActor();
  if (!activity || !caster) throw Error("Check the original caster and activity in Foundry.");
  const save = saveDetails(activity);
  if (requireSave && !save) throw Error("Select a usage card with a saving throw.");
  function linked(type: string) {
    const rows = card.getAssociatedRolls(type).filter(r => r.visible && r.isContentVisible);
    if (rows.length > 100 || rows.some(r => r.type !== type || r.getOriginatingMessage()?.uuid !== messageUuid ||
        r.rolls.length > 50 || r.rolls.some(d => !Number.isFinite(d.total))))
      throw Error("Review ambiguous linked cards in Foundry.");
    return rows;
  }
  const attacks = linked("attack").map(r => ({
    messageUuid: r.uuid, targetUuids: targetsOf(r),
    rolls: r.rolls.map(d => ({ total: d.total, critical: d.isCritical ?? null, fumble: d.isFumble ?? null })),
    outcomes: r.system.evaluatedTargets?.map(t => ({ tokenUuid: t.token, miss: t.isMiss ?? null }))
  }));
  const damage = linked("damage").map(r => ({
    messageUuid: r.uuid, targetUuids: targetsOf(r),
    reservations: targetsOf(r).map((_, i) => r.getFlag("concordium", "damage" + i) ? "reserved" : null),
    rolls: r.rolls.map(d => ({ total: d.total, type: d.options?.type ?? null }))
  }));
  const saves = linked("save").map(r => {
    const roll = r.rolls[0];
    const verified = !!save && r.rolls.length === 1 && !!r.system.ability && save.abilities.includes(r.system.ability)
      && save.dc !== null && roll.options?.target === save.dc;
    return { messageUuid: r.uuid, tokenUuid: tokenOf(r), ability: r.system.ability ?? null,
      total: r.rolls.length === 1 ? roll.total : null, dc: roll?.options?.target ?? null,
      canResist: !!r.system.canResist, forced: !!r.system.forceSuccess,
      success: verified ? (r.system.forceSuccess || roll.isSuccess) ?? null : null };
  });
  const recorded = card.system.targets ?? [];
  const targets = recorded.map(({ token, actor }) => {
    const rolls = saves.filter(r => r.tokenUuid && r.tokenUuid === token);
    let current: Recipient | undefined;
    try { current = actorFor(token) as unknown as Recipient; } catch { /* Deleted or changed target. */ }
    const matches = !!current && current.uuid === actor && recorded.filter(t => t.token === token).length === 1;
    const effects = matches && current ? current.effects.contents.filter(e => e.system?.origin?.message === messageUuid)
      .map(e => ({ effectUuid: e.uuid, disabled: e.disabled })) : [];
    return { tokenUuid: token, actorUuid: actor, matches, effects, saves: rolls,
      saveStatus: !save ? null : !matches ? "review" : !rolls.length ? "unconfirmed"
        : rolls.length !== 1 || rolls[0].success === null || rolls[0].canResist ? "review"
        : rolls[0].success ? "success" : "failure" };
  });
  return { messageUuid, inspectionOnly: true, casterUuid: caster.uuid, casterTokenUuid: tokenOf(card),
    itemUuid: activity.item.uuid, activityId: activity.id, recipients: card.whisper, blind: card.blind,
    targets, attacks, damage, save: save ?? null,
    unmatchedSaves: saves.filter(s => !s.tokenUuid || !recorded.some(t => t.token === s.tokenUuid)),
    application: "Verify damage, effects, costs and outstanding decisions independently." };
}

type Damage = Extract<Command, { action: "apply_actor_damage" }>;

// Reservations mark attempts only. Restrict to the author's self-only card,
// one active GM, and an unchanged native recipient list. Never store HP,
// actor identifiers or outcomes in a chat flag.
export function damageSource(cmd: Damage, actorUuid: string, hp: { value: number; temp: number }, reservation?: string) {
  const source = cmd.source!;
  const card = visibleCard(source.messageUuid, "damage");
  const origin = card.getOriginatingMessage();
  const targets = card.system.targets ?? [];
  const i = targets.findIndex(t => t.token === cmd.subjectUuid && t.actor === actorUuid);
  const key = "damage" + i;
  const roll = card.rolls[0];
  if (card.author?.id !== game.user.id || card.whisper.length !== 1 || card.whisper[0] !== game.user.id || card.blind ||
      game.users.contents.some(u => u.isGM && u.active && u.id !== game.user.id))
    throw Error("Use a self-only damage card you authored with a single active GM. Coordinate other applications manually.");
  if (i < 0 || targets.filter(t => t.actor === actorUuid || t.token === cmd.subjectUuid).length !== 1 || origin?.type !== "usage" ||
      !origin.visible || !origin.isContentVisible || !origin.getAssociatedRolls("damage").includes(card) ||
      origin.system.targets?.length !== targets.length ||
      !targets.every((t, index) => t.token === origin.system.targets?.[index]?.token && t.actor === origin.system.targets?.[index]?.actor) ||
      card.rolls.length !== 1 || roll.total !== cmd.amount || roll.options?.type !== cmd.type ||
      hp.value !== source.expectedHP || hp.temp !== source.expectedTemp)
    throw Error("Review the original damage roll, type, exact targets and current HP. Use native controls for complex packets.");
  if (card.getFlag("concordium", key) !== reservation)
    throw Error("Damage reservation changed or already present. Check the card and actual HP. Never retry a reservation.");
  return { card, key };
}
