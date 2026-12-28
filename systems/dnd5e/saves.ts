import { holdPersonTarget } from "./sheet.js";
import { actorFor, exclusive } from "../../module/session.js";
import { resolve } from "../../module/documents.js";
import type { Command } from "./contract.js";
import type { Data } from "../../shared/systems.js";

interface Effect {
  id: string;
  uuid: string;
  origin: string;
  statuses: Set<string>;
  disabled: boolean;
  duration?: { expired?: boolean; secondsRemaining?: number };
  _stats?: { duplicateSource?: string; compendiumSource?: string };
  system?: { origin?: { message?: string } };
  delete(): Promise<unknown>;
}
interface Actor {
  uuid: string;
  effects: { contents: Effect[] };
  concentration: { effects: Set<Effect> };
  statuses: Set<string>;
  rollSavingThrow(config: Data, dialog: Data, message: Data): Promise<{ total: number }[]>;
  endConcentration(effect: Effect): Promise<unknown>;
}
interface Card {
  visible: boolean; isContentVisible: boolean;
  uuid: string;
  id: string;
  whisper: string[];
  blind: boolean;
  system: { scaling?: number; concentration: string; targets: { token: string; actor: string }[]; getEffects(): Promise<Effect[]> };
  getAssociatedActor(): Actor | undefined;
  getAssociatedActivity(): {
    item: { system: { identifier: string } };
    messageSources: Data;
    save: { ability: Set<string>; dc: { value: number } };
  };
  getAssociatedRolls(type: string): {
    visible: boolean; isContentVisible: boolean;
    uuid: string;
    speaker: { token: string; scene: string };
    system: { ability?: string; forceSuccess?: boolean; canResist?: boolean };
    rolls: { total: number; options: { target?: number }; isSuccess: boolean }[];
    flags: { concordium?: { saveTurn?: string } };
  }[];
}
interface Tray extends HTMLElement {
  chatMessage: Card;
  _applyEffectToActor(effect: Effect, target: Actor): Promise<Effect>;
}
declare const game: {
  messages: { get(id: string): Card | undefined };
  user: { id: string };
  combat?: {
    uuid: string;
    round: number;
    started: boolean;
    active: boolean;
    combatant?: { uuid: string; token?: { uuid: string } };
  };
};
declare const ChatMessage: { getSpeaker(options: Data): Data };
type Step = Extract<Command, { action: "resolve_save_step" }>;
type Next = Step["step"] | null;
export function supportsFollowup() {
  const tray = globalThis.customElements?.get("effect-application");
  return (
    typeof tray?.prototype._applyEffectToActor === "function" && typeof tray.prototype._prepareEffectData === "function"
  );
}

function review(messageUuid: string) {
  const card = game.messages.get(messageUuid.split(".")[1]);
  const activity = card?.getAssociatedActivity();
  const caster = card?.getAssociatedActor();
  if (
    !card?.visible || !card.isContentVisible ||
    card.uuid !== messageUuid ||
    !caster ||
    activity?.item?.system?.identifier !== "hold-person" ||
    activity.save?.ability?.size !== 1 ||
    !activity.save.ability.has("wis") ||
    !Number.isFinite(activity.save.dc.value)
  )
    throw Error("Select the original Hold Person usage card with an available caster and Wisdom DC.");
  const dc = activity.save.dc.value;
  const focus = [...caster.concentration.effects].find((e) => e.id === card.system.concentration);
  const expired =
    !!focus && (focus.disabled || !!focus.duration?.expired || (focus.duration?.secondsRemaining ?? Infinity) <= 0);
  const combat = game.combat;
  const turn =
    combat?.active && combat.started && combat.combatant
      ? [combat.uuid, combat.round, combat.combatant.uuid].join("/")
      : null;
  const records = card.getAssociatedRolls("save");
  const targets = card.system.targets;
  // The native usage dialog can change the slot after the original preview.
  const maxTargets = 1 + (card.system.scaling ?? 0);
  if (!Number.isInteger(maxTargets) || targets.length > maxTargets)
    throw Error("Ambiguous targets. Check Hold Person slot and target count on the native card.");
  const ids = new Set(targets.map((t) => t.token));
  if (
    !targets.length ||
    ids.size !== targets.length ||
    new Set(targets.map((t) => t.actor)).size !== ids.size ||
    records.some(
      (r) =>
        !r.visible || !r.isContentVisible ||
        !ids.has("Scene." + r.speaker.scene + ".Token." + r.speaker.token) ||
        r.system.ability !== "wis" ||
        r.rolls.length !== 1 ||
        !Number.isFinite(r.rolls[0].total) ||
        r.rolls[0].options.target !== dc,
    )
  )
    throw Error("Ambiguous targets or linked rolls. Review the native card.");
  const rows = targets.map((t) => {
    const doc = resolve(t.token),
      actor = actorFor(t.token) as unknown as Actor;
    if (doc.documentName !== "Token" || actor.uuid !== t.actor) throw Error("Recorded save target has changed.");
    const saves = records
      .filter((r) => "Scene." + r.speaker.scene + ".Token." + r.speaker.token === t.token)
      .map((r) => ({
        messageUuid: r.uuid,
        total: r.rolls[0].total,
        success: !!(r.rolls[0].isSuccess || r.system.forceSuccess),
        canResist: !!r.system.canResist,
        turn: r.flags.concordium?.saveTurn ?? null,
      }));
    const matching = actor.effects.contents.filter(
      (e) =>
        e.statuses.has("paralyzed") &&
        (e.system?.origin?.message === messageUuid || (focus && e.origin === focus.uuid)),
    );
    const effect = matching[0];
    const blocked =
      matching.length > 1 ||
      (effect &&
        (!focus ||
          effect.origin !== focus.uuid ||
          effect.statuses.size !== 1 ||
          effect.disabled ||
          effect.system?.origin?.message !== messageUuid)) ||
      saves.slice(1).some((s) => !s.turn) ||
      saves.slice(0, -1).some((s) => s.success);
    const saved = saves.some((s) => s.success);
    const other = actor.statuses.has("paralyzed") && !effect;
    const traits = holdPersonTarget(actor);
    const eligible = !traits.paralysisImmune && traits.creatureType === "humanoid";
    let next: Next = null;
    if (focus && !expired && !blocked && !saves.at(-1)?.canResist) {
      if (saved && effect) next = "release";
      else if (eligible && !saves.length && !effect) next = "initial";
      else if (eligible && !saved && saves.length === 1 && !effect && !other) next = "apply";
      else if (
        !saved &&
        effect &&
        saves.length &&
        turn &&
        combat?.combatant?.token?.uuid === t.token &&
        !saves.some((s) => s.turn === turn) &&
        saves.slice(1).every((s) => s.turn)
      )
        next = "repeat";
    }
    return {
      actor,
      effect,
      info: {
        tokenUuid: t.token,
        actorUuid: actor.uuid,
        saves,
        saved,
        effectUuid: effect?.uuid ?? null,
        ...traits,
        otherParalysis: other,
        ambiguous: !!blocked,
        next,
      },
    };
  });
  const canFinish = !!focus && !expired && rows.every(({ info, effect }) =>
    !effect && !info.ambiguous && (info.saved || info.paralysisImmune ||
      (!!info.creatureType && info.creatureType !== "humanoid" && info.creatureType !== "custom")));
  const state = {
    messageUuid,
    dc,
    maxTargets,
    casterUuid: caster.uuid,
    concentrationUuid: focus?.uuid ?? null,
    expired,
    remainingSeconds: Number.isFinite(focus?.duration?.secondsRemaining) ? focus?.duration?.secondsRemaining : null,
    turn,
    canFinish,
    recipients: card.whisper,
    blind: !!card.blind,
    targets: rows.map((r) => r.info),
  };
  return { caster, focus, card, activity, rows, result: { ...state, expected: JSON.stringify(state) } };
}

export function inspectSaves(messageUuid: string) {
  return review(messageUuid).result;
}

export function resolveStep(cmd: Step, valid: () => boolean) {
  return exclusive(cmd.messageUuid, async () => {
    const read = () => {
      const state = review(cmd.messageUuid);
      if (!valid() || state.result.expected !== cmd.expected)
        throw Error("Save state changed. Inspect the card again.");
      return state;
    };
    const { card, activity, rows, result, caster, focus } = read();
    if (!focus) throw Error("No matching concentration. Check the native card.");
    const row = rows.find((r) => r.info.tokenUuid === cmd.targetUuid);
    if (cmd.step === "finish") {
      if (cmd.targetUuid || !result.canFinish)
        throw Error("Check remaining saves and effects before ending concentration.");
      await caster.endConcentration(focus);
    } else {
      if (!row || row.info.next !== cmd.step) throw Error("Step unavailable for this target. Inspect the card.");
      const { actor, effect } = row;
      if (cmd.step === "release") {
        if (!effect) throw Error("No matching effect.");
        await effect.delete();
      } else if (cmd.step === "apply") {
        const effects = await card.system.getEffects();
        if (effects.length !== 1 || effects[0].statuses.size !== 1 || !effects[0].statuses.has("paralyzed"))
          throw Error("Unexpected effect profile. Use the native card.");
        // Isolate native effect preparation from UI checkboxes and current GM targets.
        const tray = document.createElement("effect-application") as Tray;
        tray.chatMessage = card;
        read();
        // The native tray can re-enable and overwrite a previous effect, even a disabled one.
        if (
          actor.effects.contents.some(
            (e) => e._stats?.duplicateSource === effects[0].uuid || e._stats?.compendiumSource === effects[0].uuid,
          )
        )
          throw Error("An effect from this source already exists. Review the actor and card.");
        await tray._applyEffectToActor(effects[0], actor);
      } else {
        const self = card.whisper.length === 1 && card.whisper[0] === game.user.id;
        if (card.blind || (card.whisper.length && !self)) throw Error("Use the native card for this private audience.");
        const speaker = ChatMessage.getSpeaker({ token: resolve(row.info.tokenUuid) });
        await actor.rollSavingThrow(
          { ability: "wis", target: result.dc },
          { configure: false },
          {
            rollMode: self ? "self" : "public",
            data: {
              speaker,
              system: { ...activity.messageSources, origin: card.id },
              flags: { concordium: { saveTurn: result.turn } },
            },
          },
        );
      }
    }
    const after = inspectSaves(cmd.messageUuid);
    const target = after.targets.find((r) => r.tokenUuid === cmd.targetUuid);
    const confirmed =
      cmd.step === "finish"
        ? !after.concentrationUuid
        : cmd.step === "release"
          ? target && !target.effectUuid
          : cmd.step === "apply"
            ? target?.effectUuid && !target.ambiguous
            : target && row && target.saves.length === row.info.saves.length + 1;
    if (!confirmed || !valid()) throw Error("Unconfirmed save step. Inspect linked rolls and effects before retrying.");
    return after;
  });
}
