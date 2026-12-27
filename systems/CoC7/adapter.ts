import type { Adapter } from "../../module/adapters.js";
import { actorFor, exclusive } from "../../module/session.js";
import type { SheetActor, SheetItem } from "../../module/sheet.js";
import {
  contract, difficulties, type AidInput, type CardParticipant, type OpposedInput, type CheckInput,
} from "./contract.js";

interface Skill {
  value: number;
  isSpecificSkill?(key: string): boolean;
  isDodge?: boolean;
  bonusDice?: number;
  properties?: { push?: boolean; fighting?: boolean; firearm?: boolean; ranged?: boolean };
}
interface User {
  isGM: boolean;
  active: boolean;
}
interface Investigator extends SheetActor {
  canUserModify(user: User, action: "update"): boolean;
  setHp(value: number): Promise<number>;
  hasPlayerOwner: boolean;
  skillCheck(id: string, fast: boolean, options: { difficulty: number; poolModifier: number }): Promise<void>;
}
interface NativeResult {
  actorUuid: string;
  key?: string;
  threshold?: number;
  total?: number;
  poolModifier: number;
  isRolled: boolean;
  isSuccess: boolean;
  isPushed: boolean;
  luckSpent: number;
  isFumble: boolean;
  isCritical: boolean;
  isExtremeSuccess: boolean;
  isHardSuccess: boolean;
  isRegularSuccess: boolean;
  isRegularFailure: boolean;
}
interface Load {
  diceSanPool?: Load["dicePool"];
  sanReason?: string;
  sanRolled?: boolean;
  skipSanRoll?: boolean;
  cardOpen?: boolean;
  sanLossRolled?: boolean;
  sanLossApplied?: boolean;
  sanLossFinal?: number;
  involuntaryActionPerformed?: boolean;
  intRolled?: boolean;
  as: string;
  type?: string;
  actorUuid?: string;
  key?: string;
  isStandby?: boolean;
  actorRolls?: Record<string, { dicePool?: { difficulty?: number } }>;
  attackerUuid?: string;
  targetUuid?: string;
  attackerMessageId?: string;
  targetMessageId?: string;
  participant?: number;
  checkRevealed?: boolean;
  isNoResponse?: boolean;
  responded?: boolean;
  isCombat?: boolean;
  isForced?: boolean;
  dicePool?: { difficulty: number; rolledDice: { rolled: boolean }[] };
}
interface Message {
  id: string;
  uuid: string;
  author?: { id: string };
  whisper: string[];
  blind: boolean;
  setFlag(scope: string, key: string, value: boolean): Promise<unknown>;
  flags: { concordium?: { firstAidReserved?: boolean }; CoC7?: { load?: Load } };
  _stats?: { modifiedTime?: number };
  clone(changes: object, options: { keepId: true }): Message;
}
declare const CONFIG: {
  CoC7Link?: { documentClass: { _onLinkActorClick(actor: Investigator, options: object): Promise<void> } };
  Actor: { documentClass: { prototype: Investigator } };
};
declare const game: {
  settings: { get(scope: string, key: string): unknown };
  user: { id: string };
  users: { contents: User[]; get(id: string): User | undefined };
  CoC7: { messageResults(m: Message): Promise<NativeResult[]> };
  messages: { contents: Message[]; get(id: string): Message | undefined };
};
const setting = (name: string) => game.settings.get("CoC7", name);
const skill = (item: SheetItem) => item.system as Skill;
function subject(input: OpposedInput["first"]) {
  const actor = actorFor(input.subjectUuid) as unknown as Investigator;
  const item = actor.items.contents.find((i) => i.uuid === input.skillUuid && i.type === "skill");

  return { actor, item };
}
function skillProblem(input: OpposedInput["first"]) {
  const { actor, item } = subject(input);
  if (!item) return "Select an existing skill owned by this actor. No skill was created.";
  const { value, properties, isDodge } = skill(item);
  if (value !== input.expectedValue) return "Skill changed. Inspect the actor again.";
  if (isDodge || properties?.fighting || properties?.firearm || properties?.ranged)
    return "Use native combat for that skill.";
}
function eligibility(input: CheckInput) {
  const problem = skillProblem(input);
  if (problem) return problem;
  const { actor, item } = subject(input);
  if (!item) return "Select the skill again.";
  const { bonusDice } = skill(item);
  if (bonusDice && input.poolModifier) return "Resolve overlapping modifiers on the native sheet.";
  if (game.settings.get("core", "messageMode") !== input.audience)
    return "Set the Keeper chat mode to the requested audience first.";
  const prompt = actor.hasPlayerOwner && setting("stanbyGMRolls") === true;
  if (prompt !== (input.mode === "prompt"))
    return "Check player ownership and Keeper standby settings. Never substitute a roll for a prompt.";
  if (prompt && input.audience !== "public") return "Use public mode for player standby cards.";
  if (
    game.messages.contents.some((m) => {
      const s = load(m);
      return s?.as === "CoC7Check" && s.isStandby && s.actorUuid === actor.uuid && s.key === item.uuid;
    })
  )
    return "A prompt for this skill is already pending. Inspect the original card.";
  if (typeof actor.skillCheck !== "function") return "Native skill check unavailable.";
}
function grade(r: NativeResult) {
  if (!r.isRolled) return null;
  if (r.isFumble) return "fumble";
  if (r.isCritical) return "critical";
  if (r.isExtremeSuccess) return "extreme";
  if (r.isHardSuccess) return "hard";
  if (r.isRegularSuccess) return "regular";
  if (r.isRegularFailure) return "failure";
  return null;
}
const load = (m: Message) => m.flags.CoC7?.load;
const supported = ["CoC7Check", "CoC7ChatOpposedMessage", "CoC7ChatCombatMelee", "CoC7SanCheckCard"];
const actorKey = (uuid: string) => uuid.replaceAll(".", "/");
// Keeper discovery for native cards initiated outside MCP. Only return references,
// never auto-select the newest card for a follow-up decision.
function recentCards(uuid: string) {
  return game.messages.contents
    .slice(-100)
    .reverse()
    .flatMap((m) => {
      const s = load(m);
      if (!s || !supported.includes(s.as)) return [];
      if (s.actorUuid !== uuid && s.attackerUuid !== uuid && s.targetUuid !== uuid && !s.actorRolls?.[actorKey(uuid)])
        return [];
      const concealed = s.as === "CoC7ChatCombatMelee" && s.checkRevealed !== true;
      return [{ messageUuid: m.uuid, kind: s.as, private: concealed || m.blind || m.whisper.length > 0 }];
    })
    .slice(0, 5);
}
// The generic Foundry Roll includes a units face of 10 in its sum. CoC7's
// own dice pool handles that face as zero and handles double zero as 100.
// Reuse the system's attribute reader on a detached clone, never a chat update.
function sanitySource(m: Message, s: Load) {
  if (
    !s.actorUuid ||
    !s.diceSanPool ||
    s.skipSanRoll ||
    typeof s.sanRolled !== "boolean" ||
    typeof s.cardOpen !== "boolean" ||
    typeof s.sanLossApplied !== "boolean"
  )
    throw Error("Review this Sanity card in Foundry.");
  return m.clone(
    {
      "flags.CoC7.load": {
        as: "CoC7Check",
        type: "attribute",
        key: "san",
        actorUuid: s.actorUuid,
        dicePool: s.diceSanPool,
        allowPush: false,
        appliedDevelopment: false,
        cardOpen: s.cardOpen,
        customFlavor: false,
        isCombat: false,
        isForced: false,
        isForcedFailure: false,
        isForcedSuccess: false,
        isStandby: !s.sanRolled,
        rollMode: m.whisper.length ? "gm" : "public",
        standbyRightIcon: "",
      },
    },
    { keepId: true },
  );
}
function sanityState(s: Load) {
  const intelligenceRequired =
    !!s.cardOpen && !!s.sanLossApplied && (s.sanLossFinal ?? 0) >= 5 && s.intRolled === false;
  const next = !s.sanRolled
    ? "roll"
    : !s.cardOpen
      ? "complete"
      : !s.involuntaryActionPerformed
        ? "involuntary_action"
        : !s.sanLossRolled
          ? "roll_loss"
          : !s.sanLossApplied
            ? "apply_loss"
            : intelligenceRequired
              ? "intelligence"
              : "keeper_review";
  return {
    reason: s.sanReason || null,
    loss: s.sanLossRolled || s.sanLossApplied ? (s.sanLossFinal ?? null) : null,
    applied: !!s.sanLossApplied,
    intelligenceRequired,
    next,
  };
}
function meleeState(m: Message, s: Load) {
  const defender = s.participant === 1;
  if (
    (!defender && s.participant !== 0) ||
    !s.actorUuid ||
    s.actorUuid !== (defender ? s.targetUuid : s.attackerUuid) ||
    typeof s.responded !== "boolean" ||
    typeof s.isNoResponse !== "boolean" ||
    (s.isNoResponse && (!defender || s.dicePool?.rolledDice?.some((d) => d.rolled)))
  )
    throw Error("Review the melee participants in Foundry.");
  const id = defender ? s.attackerMessageId : s.targetMessageId;
  const other = id ? game.messages.get(id) : undefined;
  const pair = other && load(other);
  const linked =
    pair &&
    pair.as === s.as &&
    pair.participant === (defender ? 0 : 1) &&
    pair.actorUuid === (defender ? s.attackerUuid : s.targetUuid) &&
    pair.attackerUuid === s.attackerUuid &&
    pair.targetUuid === s.targetUuid &&
    (defender ? pair.targetMessageId : pair.attackerMessageId) === m.id;
  return {
    role: defender ? "defender" : "attacker",
    checkRevealed: s.checkRevealed === true,
    counterpartUuid: linked && other ? other.uuid : null,
    noResponse: defender && s.isNoResponse,
    responded: s.responded,
  };
}
export async function inspect(messageUuid: string) {
  const m = game.messages.get(messageUuid.split(".")[1]);
  if (!m || m.uuid !== messageUuid) throw Error("Select an existing native check message.");
  const state = load(m);
  if (!state || !supported.includes(state.as)) throw Error("Unsupported card. Review the original card in Foundry.");
  const snapshot = JSON.stringify(state);
  const sanity = state.as === "CoC7SanCheckCard" ? sanityState(state) : undefined;
  let source = sanity ? sanitySource(m, state) : m;
  // These releases return diceGroups[0] even after a push. Ask the system to evaluate
  // only the latest rolled group on an unsaved clone. Preserve the original message.
  const rolled = state.as === "CoC7Check" ? state.dicePool?.rolledDice?.filter((d) => d.rolled) : undefined;
  const pushed = !!rolled && rolled.length > 1;
  if (pushed) source = m.clone({ "flags.CoC7.load.dicePool.rolledDice": rolled.slice(-1) }, { keepId: true });
  // No Response is a native choice with no percentile result. Keep the
  // defender identifiable even before the owner confirms that choice.
  const isMelee = state.as === "CoC7ChatCombatMelee";
  const results = isMelee && state.isNoResponse ? [] : await game.CoC7.messageResults(source);
  if (
    sanity &&
    (results.length !== 1 || results[0].actorUuid !== state.actorUuid || !!results[0].isRolled !== state.sanRolled)
  )
    throw Error("Sanity result unconfirmed. Review the native card.");
  if (m !== game.messages.get(m.id) || JSON.stringify(load(m)) !== snapshot)
    throw Error("Card changed. Inspect it again.");
  const melee = isMelee ? meleeState(m, state) : undefined;
  const participants: CardParticipant[] = results.map((r) => ({
    actorUuid: r.actorUuid,
    key: r.key ?? null,
    threshold: r.threshold ?? null,
    modifier: r.poolModifier ?? 0,
    difficulty:
      difficulties[
        (state.diceSanPool?.difficulty ??
          state.dicePool?.difficulty ??
          state.actorRolls?.[actorKey(r.actorUuid)]?.dicePool?.difficulty ??
          0) - 1
      ] ?? "native",
    rolled: r.isRolled,
    total: r.isRolled ? (r.total ?? null) : null,
    grade: grade(r),
    passed: r.isRolled && !state.isForced ? r.isSuccess : null,
    pushed: pushed || !!r.isPushed,
    luckSpent: r.luckSpent ?? 0,
  }));
  if (melee?.noResponse && state.actorUuid)
    participants.push({
      actorUuid: state.actorUuid,
      key: null,
      threshold: null,
      modifier: 0,
      difficulty: "native",
      rolled: false,
      total: null,
      grade: null,
      passed: null,
      pushed: false,
      luckSpent: 0,
    });
  const revision = JSON.stringify([
    m._stats?.modifiedTime,
    state.isStandby,
    state.isForced,
    participants,
    sanity,
    m.whisper,
    m.blind,
    ...(melee ? [melee] : []),
  ]);
  return {
    messageUuid,
    kind: state.as,
    melee,
    sanity,
    firstAidReserved: !!m.flags.concordium?.firstAidReserved,
    revision,
    whisper: m.whisper,
    blind: !!m.blind,
    combat: !!state.isCombat || state.as === "CoC7ChatCombatMelee",
    pending: melee?.noResponse
      ? !melee.responded
      : !!(sanity && sanity.next !== "complete") || !!state.isStandby || participants.some((p) => !p.rolled),
    participants,
  };
}
async function check(input: CheckInput, valid: () => boolean) {
  const reason = eligibility(input);
  if (reason || !valid()) throw Error(reason ?? "Session changed.");
  const { actor, item } = subject(input);
  if (!item) throw Error("The selected skill is missing.");
  const seen = new Set(game.messages.contents.map((m) => m.id));
  const difficulty = difficulties.indexOf(input.difficulty) + 1;
  // CoC7 returns before its chat write. Match only this Keeper, exact skill and actor.
  await actor.skillCheck(item.uuid, true, { difficulty, poolModifier: input.poolModifier });
  for (let i = 0; i < 90 && valid(); i++) {
    const cards = game.messages.contents.filter((m) => {
      if (seen.has(m.id) || m.author?.id !== game.user.id) return false;
      const s = load(m);
      return s?.as === "CoC7Check" && s.type === "skill" && s.actorUuid === actor.uuid && s.key === item.uuid;
    });
    if (cards.length > 1) break;
    if (cards.length === 1) {
      const m = cards[0],
        state = load(m)!;
      const privateGM = m.whisper.length > 0 && m.whisper.every((id) => game.users.get(id)?.isGM);
      if (
        m.blind ||
        (input.audience === "public" ? m.whisper.length > 0 : !privateGM) ||
        state.dicePool?.difficulty !== difficulty ||
        (input.mode === "roll" && state.isStandby)
      )
        break;
      const result = await inspect(m.uuid);
      const row = result.participants[0];
      if (
        (input.mode === "roll" && result.pending) ||
        result.participants.length !== 1 ||
        row.actorUuid !== actor.uuid ||
        row.key !== item.uuid ||
        row.threshold !== input.expectedValue ||
        row.modifier !== (input.poolModifier || skill(item).bonusDice || 0)
      )
        break;
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw Error("Unconfirmed check. Inspect recent cards and the actor before retrying.");
}
function opposedProblem(input: OpposedInput) {
  if (game.settings.get("core", "messageMode") !== "public") return "Opposed cards require public Keeper chat.";
  for (const side of [input.first, input.second]) {
    const reason = skillProblem(side);
    if (reason) return reason;
    const { actor, item } = subject(side);
    if (!/^Actor\.\w+$/.test(actor.uuid) || !item || skill(item).bonusDice)
      return "Use native controls for synthetic actors or modifiers.";
    // CoC7's native start rolls for every side with no active non-GM editor.
    if (actor.hasPlayerOwner && !game.users.contents.some((u) => u.active && !u.isGM && actor.canUserModify(u, "update")))
      return "Wait for a player owner of each player-owned participant to be online before starting the contest.";
  }
  const actors = [subject(input.first).actor.uuid, subject(input.second).actor.uuid];
  if (actors[0] === actors[1]) return "Choose two different actors.";
  if (
    game.messages.contents.some((m) => {
      const s = load(m);
      return s?.as === "CoC7ChatOpposedMessage" && s.cardOpen && actors.every((id) => s.actorRolls?.[actorKey(id)]);
    })
  )
    return "Review the existing open contest first.";
}
async function opposed(input: OpposedInput, valid: () => boolean) {
  const problem = opposedProblem(input);
  if (problem || !valid()) throw Error(problem ?? "Session changed.");
  const sides = [input.first, input.second].map((i) => ({ ...i, actor: subject(i).actor }));
  const rolls = sides.map((s) => s.actor.uuid + "#skill#" + s.skillUuid + "#1").join("&&");
  const seen = new Set(game.messages.contents.map((m) => m.id));
  // The macro wrapper broadcasts once per selected token. Invoke the scoped
  // CoC7 link handler once with both explicit participants, irrespective of selection.
  await CONFIG.CoC7Link!.documentClass._onLinkActorClick(sides[0].actor, {
    check: "check",
    subtype: "opposed",
    rolls,
    combat: false,
  });
  for (let i = 0; i < 90 && valid(); i++) {
    const matches = game.messages.contents.filter((m) => {
      const s = load(m);
      return (
        !seen.has(m.id) &&
        m.author?.id === game.user.id &&
        s?.as === "CoC7ChatOpposedMessage" &&
        sides.every((side) => s.actorRolls?.[actorKey(side.actor.uuid)])
      );
    });
    if (matches.length) {
      if (matches.length !== 1) break;
      const result = await inspect(matches[0].uuid);
      if (
        result.combat ||
        result.blind ||
        result.whisper.length ||
        result.participants.length !== 2 ||
        !sides.every((side) =>
          result.participants.some(
            (p) => p.actorUuid === side.actor.uuid && p.key === side.skillUuid && p.threshold === side.expectedValue,
          ),
        )
      )
        break;
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw Error("Contest unconfirmed. Inspect recent cards before retrying.");
}
function patientFor(i: AidInput) {
  return actorFor(i.patientUuid) as unknown as Investigator;
}
function aidProblem(i: AidInput, card: Awaited<ReturnType<typeof inspect>>) {
  const healer = actorFor(i.healerUuid),
    patient = patientFor(i),
    row = card.participants[0];
  const item = healer.items.contents.find((x) => x.type === "skill" && x.uuid === row?.key);
  if (card.firstAidReserved) return "First Aid already reserved. Inspect the patient's HP before any further action.";
  if (
    card.revision !== i.expectedRevision ||
    card.kind !== "CoC7Check" ||
    card.combat ||
    card.pending ||
    row?.passed !== true ||
    row.actorUuid !== healer.uuid ||
    !item ||
    !skill(item).isSpecificSkill?.("i.skill.first-aid")
  )
    return "Require the reviewed successful First Aid card from this healer.";
  const hp = (patient.system as { attribs?: { hp?: { value: number; max: number } } }).attribs?.hp;
  if (!hp || hp.value !== i.expectedHP || !(hp.value > 0 && hp.value < hp.max) || typeof patient.setHp !== "function")
    return "Check the patient's current HP and injury.";
  if (
    patient.statuses?.size ||
    Object.values((patient.system as { conditions?: Record<string, { value: boolean }> }).conditions ?? {}).some(
      (c) => c.value,
    )
  )
    return "Use native care for a patient with active conditions.";
}
async function firstAid(i: AidInput, valid: () => boolean) {
  const card = await inspect(i.messageUuid);
  const problem = aidProblem(i, card);
  if (problem || !valid()) throw Error(problem ?? "Session changed.");
  const m = game.messages.get(i.messageUuid.split(".")[1])!;
  const patient = patientFor(i),
    snapshot = JSON.stringify(load(m));
  // Reserve first. On timeout leave the reservation intact to prevent duplicate treatment.
  // The marker contains no patient information even when the skill card is public.
  await m.setFlag("concordium", "firstAidReserved", true);
  if (
    !valid() ||
    game.messages.get(m.id) !== m ||
    !m.flags.concordium?.firstAidReserved ||
    JSON.stringify(load(m)) !== snapshot ||
    patientFor(i) !== patient ||
    aidProblem(i, card)
  )
    throw Error("First Aid reservation changed. Inspect the card and patient.");
  const after = i.expectedHP + 1;
  await patient.setHp(after);
  if (
    !valid() ||
    patientFor(i) !== patient ||
    (patient.system as { attribs: { hp: { value: number } } }).attribs.hp.value !== after
  )
    throw Error("Unconfirmed First Aid. Inspect the patient.");
  return { messageUuid: m.uuid, patientUuid: i.patientUuid, healerUuid: i.healerUuid, before: i.expectedHP, after };
}
export const adapter: Adapter = {
  contract,
  profile: () => ({
    era: setting("worldEra"),
    pulp: setting("pulpRules"),
    standby: setting("stanbyGMRolls"),
    pushFumbles: setting("allowPushFumbles"),
  }),
  probes: {
    opposed: () => typeof CONFIG.CoC7Link?.documentClass?._onLinkActorClick === "function",
    first_aid: () => typeof CONFIG.Actor.documentClass.prototype.setHp === "function",
    percentile_cards: () => typeof game.CoC7?.messageResults === "function",
    skill_checks: () =>
      typeof CONFIG.Actor.documentClass.prototype.skillCheck === "function" &&
      typeof setting("stanbyGMRolls") === "boolean",
  },
  actor(_id, actor) {
    const data = actor.system as {
      attribs?: Record<string, { value?: number; max?: number; dailyLoss?: number; dailyLimit?: number }>;
      characteristics?: Record<string, { value?: number }>;
      conditions?: Record<string, { value?: boolean }>;
    };
    const a = data.attribs;
    if (!a) return {};
    return {
      hp: { value: a.hp?.value, max: a.hp?.max },
      armor: a.armor?.value,
      luck: a.lck?.value,
      sanity: { value: a.san?.value, max: a.san?.max, dailyLoss: a.san?.dailyLoss, dailyLimit: a.san?.dailyLimit },
      characteristics: Object.fromEntries(Object.entries(data.characteristics ?? {}).map(([k, v]) => [k, v.value])),
      conditions: Object.keys(data.conditions ?? {}).filter((k) => data.conditions?.[k]?.value),
      playerOwned: (actor as Investigator).hasPlayerOwner,
      recentCards: recentCards(actor.uuid),
    };
  },
  inventory(item) {
    if (item.type !== "skill") return {};
    const { value, properties, bonusDice } = skill(item);
    return {
      value,
      bonusDice: bonusDice ?? 0,
      pushable: !!properties?.push,
      combat: !!(skill(item).isDodge || properties?.fighting || properties?.firearm || properties?.ranged),
    };
  },
  check(_op, input) {
    if (_op.tool === "apply_coc7_first_aid") {
      const i = input as AidInput;
      return inspect(i.messageUuid).then((card) => {
        const reason = aidProblem(i, card);
        return reason
          ? { status: "ineligible" as const, reason }
          : { status: "eligible" as const, current: () => !aidProblem(i, card) };
      });
    }
    const reason =
      _op.tool === "start_coc7_opposed" ? opposedProblem(input as OpposedInput) : eligibility(input as CheckInput);
    return reason ? { status: "ineligible", reason } : { status: "eligible" };
  },
  async run(op, input, valid) {
    if (op.tool === "start_coc7_opposed") return exclusive("CoC7.skill", () => opposed(input as OpposedInput, valid));
    if (op.tool === "apply_coc7_first_aid") return exclusive("CoC7.aid", () => firstAid(input as AidInput, valid));
    if (op.tool === "inspect_coc7_card") return inspect(String(input.messageUuid));
    if (op.tool === "check_coc7_skill") return exclusive("CoC7.skill", () => check(input as CheckInput, valid));
    throw Error("Unsupported CoC7 operation.");
  },
};
