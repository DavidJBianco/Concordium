import type { PlayCommand } from "../shared/play.js";
import { resolve, type Doc } from "./documents.js";
import { actorFor, exclusive } from "./session.js";
import { ownedItem, type Activity, type AttackRoll, type SheetActor, type SheetItem } from "./sheet.js";

type Data = Record<string, unknown>;
type Use = Extract<PlayCommand, { action: "use_activity" }>;
interface Scene extends Doc {
  active: boolean; navigation: boolean; tokens: { contents: TokenDoc[] };
  clone(data: Data, options: Data): Promise<Scene | undefined>;
}
interface TokenDoc extends Doc {
  hidden: boolean; actorLink: boolean; level: string; actor?: { uuid: string };
  movementHistory?: { cost: number; action: string }[];
}
interface Token {
  id: string; document: TokenDoc; isInteractable: boolean;
  control(options: Data): boolean; release(): boolean;
}
declare const canvas: { ready: boolean; scene?: Scene; level?: Doc; tokens: {
  controlled: Token[]; active: boolean; get(id: string): Token | undefined; setTargets(ids: string[]): void;
} };
declare const game: { system: { id: string }; user: { targets: Set<Token> } };
declare const Hooks: { on(name: string, fn: (user: unknown) => void): number; off(name: string, id: number): void };
declare const CONFIG: { DND5E: { spellcasting: Record<string, { exclusive?: { spells?: boolean; slots?: boolean } }> } };
declare const ChatMessage: { getSpeaker(options: Data): Data };
declare const ui: { notifications: { warn(message: string): void } };

interface RecordedTarget { token: string; actor: string }
interface RollCard {
  type: string;
  system?: { targets?: RecordedTarget[] };
  getFlag(scope: string, key: string): unknown;
  getAssociatedRolls(type: string): RollCard[];
  getOriginatingMessage(): RollCard;
  updateSource(data: Data): unknown;
}

/** D&D5e builds a new damage card from the live canvas targets. Use the same
 * linked attack that the native Damage button uses for mode and criticals.
 * Never change the canvas, apply damage or touch unrelated cards here. */
export function bindAttackDamage(card: RollCard) {
  if (game.system.id !== "dnd5e" || card.type !== "damage") return;
  const usage = card.getOriginatingMessage();
  if (usage === card || usage.getFlag("concordium", "attackTargets") !== true) return;
  const attack = usage.getAssociatedRolls("attack").at(-1);
  if (!attack) return;
  const targets = attack.system?.targets;
  if (!targets?.length || !canvas.ready || !targets.every(t => {
    const token = t.token && canvas.tokens.get(t.token.split(".").at(-1)!)?.document;
    return token && token.uuid === t.token && token.actor?.uuid === t.actor;
  })) {
    // The system otherwise falls back to a different linked token or to selection.
    ui.notifications.warn("Concordium could not verify the attack targets. Damage card cancelled. Check the scene and attack before continuing.");
    return false;
  }
  card.updateSource({ "system.targets": targets.map(t => ({ ...t })) });
}

function viewed(sceneUuid?: string) {
  if (!canvas.ready || !canvas.scene || (sceneUuid && canvas.scene.uuid !== sceneUuid))
    throw new Error("View the intended scene on the GM canvas first.");
  return canvas.scene;
}
function tokenInfo(t: Token) {
  const { uuid, name, hidden, actorLink, level } = t.document;
  return { uuid, name, hidden, actorLink, level };
}
function selectedInfo(t: Token) {
  const history = t.document.movementHistory;
  if (!history?.length) return tokenInfo(t);
  const cost = history.reduce((sum, point) => sum + point.cost, 0);
  return { ...tokenInfo(t), movement: { recordedCost: Number.isFinite(cost) ? cost : null,
    actions: [...new Set(history.map(point => point.action))] } };
}
function selection(sceneUuid?: string) {
  const scene = viewed(sceneUuid);
  return { sceneUuid: scene.uuid, levelId: canvas.level?.id, selected: canvas.tokens.controlled.map(selectedInfo),
    targeted: Array.from(game.user.targets, tokenInfo) };
}
function onCanvas(uuid: string) {
  const token = canvas.tokens.get(uuid.split(".").at(-1)!);
  if (!token || token.document.uuid !== uuid) throw new Error("Token unavailable on the viewed canvas: " + uuid);
  return token;
}
function same(a: Iterable<Token>, b: Token[]) {
  const tokens = new Set(a);
  return tokens.size === b.length && b.every(t => tokens.has(t));
}
function select(sceneUuid: string, kind: "selected" | "targeted", uuids: string[]) {
  viewed(sceneUuid);
  const next = uuids.map(onCanvas);
  if (kind === "targeted") canvas.tokens.setTargets(next.map(t => t.id));
  else {
    const prior = canvas.tokens.controlled;
    if (!canvas.tokens.active || next.some(t => !t.isInteractable && !prior.includes(t)))
      throw new Error("Activate the token layer and view the selected tokens’ level first.");
    for (const token of next) {
      if (!token.control({ releaseOthers: false, switchView: false })) {
        for (const added of canvas.tokens.controlled) if (!prior.includes(added)) added.release();
        throw new Error("Foundry refused token control. Inspect the GM selection.");
      }
    }
    for (const token of prior) if (!next.includes(token)) token.release();
  }
  const confirmed = same(kind === "targeted" ? game.user.targets : canvas.tokens.controlled, next);
  return { ...selection(sceneUuid), status: confirmed ? "confirmed" : "unknown" };
}

async function withTargets(uuids: string[] | undefined, run: () => Promise<Data>) {
  if (!uuids) return run();
  const scene = viewed();
  const previous = [...game.user.targets];
  const next = uuids.map(onCanvas);
  if (same(previous, next)) return run();
  let changed = false;
  let hook: number | undefined;
  let restoration = "skipped";
  let result: Data;
  try {
    canvas.tokens.setTargets(next.map(t => t.id));
    if (!same(game.user.targets, next)) throw new Error("Could not confirm temporary targets.");
    hook = Hooks.on("targetToken", user => { if (user === game.user) changed = true; });
    result = await run();
  } finally {
    if (hook !== undefined) Hooks.off("targetToken", hook);
    if (!changed && canvas.ready && scene === canvas.scene && same(game.user.targets, next)
        && previous.every(t => canvas.tokens.get(t.id) === t)) {
      try {
        canvas.tokens.setTargets(previous.map(t => t.id));
        restoration = same(game.user.targets, previous) ? "restored" : "unknown";
      } catch { restoration = "unknown"; }
    }
  }
  return { ...result, temporaryTargets: restoration };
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
  const attack = a.type === "attack" && !!a.rollAttack;
  if (!attack && (command.advantage || command.disadvantage)) throw new Error("Choose an attack activity for advantage or disadvantage.");
  if (attackMode && (!attack || !s.attackModes?.some(o => !o.disabled && o.value === attackMode)))
    throw new Error("Choose an available attack mode on this item.");
  if (ammunitionId && (!attack || !s.ammunitionOptions?.some(o => !o.disabled && o.value === ammunitionId)))
    throw new Error("Choose available ammunition on this actor.");
  const dialog = command.mode === "dialog" || !!(usesSlot && !spellSlot) || !!a.target?.template?.type
    || !!(a.requiresConcentration && actor.concentration?.effects.size)
    || !!(!usesSlot && a.consumption.scaling?.allowed) || a.type === "cast";
  const attackDialog = attack && (dialog || (!attackMode && (s.attackModes?.length ?? 0) > 1)
    || (!ammunitionId && !!s.properties?.has("amm")) || (s.masteryOptions?.length ?? 0) > 1);
  return { dialog, attack, attackDialog };
}

async function useActivity(command: Use): Promise<Data> {
  if (game.system.id !== "dnd5e") throw new Error("Requires D&D5e.");
  const actor = actorFor(command.subjectUuid);
  const item = ownedItem(actor, command.itemUuid);
  const activities = item.system.activities?.contents.filter(a => a.canUse) ?? [];
  const a = command.activityId ? activities.find(a => a.id === command.activityId)
    : activities.length === 1 ? activities[0] : undefined;
  if (!a && (command.activityId || !activities.length)) throw new Error("No matching usable activity. Inspect this item.");
  if (!a && (command.attackMode || command.ammunitionId || command.spellSlot || command.advantage || command.disadvantage))
    throw new Error("Choose the specific activity before supplying its options.");
  const subject = resolve(command.subjectUuid);
  if (subject.documentName === "Token") {
    viewed();
    onCanvas(subject.uuid);
  }
  const speaker = ChatMessage.getSpeaker(subject.documentName === "Token" ? { token: subject } : { actor });
  const plan = a && configure(actor, item, a, command);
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
      if (!a) return { ...info, status: "used", attack: "not_confirmed",
        followUp: "Activity chosen in Foundry. Check the usage card for any attack or follow-up before rolling." };
      if (a && plan?.attack) {
        if (!same(game.user.targets, targets)) {
          return { ...info, status: "used", attack: "not_confirmed",
            followUp: "Targets changed before the attack. Verify the usage card and targets before rolling." };
        }
        info.attackDialog = plan.attackDialog;
        const rolls = await a.rollAttack!({
          ...(command.advantage && { advantage: true }),
          ...(command.disadvantage && { disadvantage: true }),
          ...(command.attackMode && { attackMode: command.attackMode }),
          ...(command.ammunitionId && { ammunition: command.ammunitionId })
        }, { configure: plan.attackDialog }, { rollMode: command.audience, data: { speaker, system: { origin: result.message.id } } });
        info.attackTotals = rolls?.map(r => r.total) ?? [];
        info.attackRolls = rolls?.map(attackResult) ?? [];
        if (!rolls?.length) return { ...info, status: "used", attack: "not_confirmed" };
        info.attack = "rolled";
        return { ...info, status: "used",
          followUp: "Verify the attack outcome, reactions and exact damage recipients on the linked card. Check HP before applying once." };
      }
      return { ...info, status: "used", followUp: "Check the native card for remaining actions." };
    } catch (error) {
      return { ...info, status: "unknown", message: "Inspect resources and chat before retrying.",
        reason: error instanceof Error ? error.message : "Native activity failed." };
    }
  }));
}

export async function handlePlay(command: PlayCommand): Promise<{ data: Data }> {
  switch (command.action) {
    case "inspect_token_selection": return { data: selection(command.sceneUuid) };
    case "set_token_selection": return { data: select(command.sceneUuid, command.kind, command.tokenUuids) };
    case "use_activity": return exclusive("canvas-activity", async () => ({ data: await useActivity(command) }));
    case "clone_scene": {
      const source = resolve(command.sceneUuid) as Scene;
      if (source.documentName !== "Scene") throw new Error("Select a world scene.");
      try {
        const copy = await source.clone({ name: command.name, active: false, navigation: false },
          { save: true, addSource: true, renderSheet: false });
        if (copy && copy.uuid !== source.uuid && resolve(copy.uuid) === copy) {
          return { data: { uuid: copy.uuid, name: copy.name, sourceUuid: source.uuid, active: copy.active, navigation: copy.navigation,
            tokens: copy.tokens.contents.map(({ uuid, name, actorLink }) => ({ uuid, name, actorLink })) } };
        }
      } catch (error) {
        return { data: { status: "unknown", message: "Inspect scenes before retrying.", reason: String(error) } };
      }
      return { data: { status: "unknown", message: "No confirmed copy. Inspect scenes before retrying." } };
    }
  }
}
