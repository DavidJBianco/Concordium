import { obstacleState, savedObstacle } from "./obstacle.js";
import { inspectPreflight, supportsPreflight } from "./preflight.js";
import { constitutionSource } from "./constitution.js";
import { inspectChase } from "./chase.js";
import { combatState, rangedTarget, shotDifficulty } from "./combat.js";
import type { Adapter } from "../../module/adapters.js";
import { actorFor, exclusive } from "../../module/session.js";
import type { SheetActor, SheetItem } from "../../module/sheet.js";
import {
  contract,
  difficulties,
  pulpSettings,
  type AidInput,
  type AttributeInput,
  type CardParticipant,
  type OpposedInput,
  type CheckInput,
} from "./contract.js";

interface Skill {
  value: number;
  isSpecificSkill?(key: string): boolean;
  isDodge?: boolean;
  flags?: { developement?: boolean };
  bonusDice?: number;
  properties?: { push?: boolean; fighting?: boolean; firearm?: boolean; ranged?: boolean };
}
type RollRequest = CheckInput | AttributeInput;
interface User {
  isGM: boolean;
  active: boolean;
}
interface Investigator extends SheetActor {
  canUserModify(user: User, action: "update"): boolean;
  setHp(value: number): Promise<number>;
  hasPlayerOwner: boolean;
  characteristicCheck: Investigator["skillCheck"];
  attributeCheck: Investigator["skillCheck"];
  skillCheck(id: string, fast: boolean, options: { difficulty: number; poolModifier: number }): Promise<void>;
}
interface NativeResult {
  actorUuid: string;
  key?: string | false;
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
  temporaryInsane?: boolean;
  indefinitelyInsane?: boolean;
  permanentlyInsane?: boolean;
  alreadyInsane?: boolean;
  memoryRepressed?: boolean;
  immuneAlreadyInBout?: boolean;
  immuneToCreature?: boolean;
  hasInsanity?: boolean;
  boutOfMadnessResolved?: boolean;
  boutOfMadnessOver?: boolean;
  boutDuration?: number;
  boutRealTime?: boolean;
  boutSummary?: boolean;
  cthulhuMythosAwarded?: boolean;
  mythosGained?: number;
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
  combinedType?: string;
  actorRolls?: Record<
    string,
    {
      dicePool?: { difficulty?: number; rolledDice?: { rolled: boolean }[] };
      type?: string;
      key?: string;
      tags?: string[];
      rolls?: { key: string; difficulty: number; threshold: number }[];
    }
  >;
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
  visible: boolean;
  isContentVisible: boolean;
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
  Item?: { dataModels?: { chase?: { prototype?: { allParticipants?: unknown } } } };
  CoC7Link?: { documentClass: { _onLinkActorClick(actor: Investigator, options: object): Promise<void> } };
  Actor: { documentClass: { prototype: Investigator } };
};
declare const game: {
  items?: { get?: unknown };
  i18n?: { localize(key: string): string };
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
function rollSource(input: RollRequest) {
  if ("skillUuid" in input) {
    const { actor, item } = subject(input);
    return {
      actor,
      key: input.skillUuid,
      type: "skill",
      method: actor.skillCheck,
      bonus: item && skill(item).bonusDice,
    };
  }
  const actor = actorFor(input.subjectUuid) as unknown as Investigator;
  const key = input.attribute;
  const luck = key === "lck";
  return {
    actor,
    key,
    type: luck ? "attribute" : "characteristic",
    method: luck ? actor.attributeCheck : actor.characteristicCheck,
    bonus: 0,
  };
}
// Reuse the duplicate guard's search. Never choose among competing cards or
// disclose a reference to a hidden card, including an empty roll placeholder.
function pendingCard(matches: (m: Message) => boolean, reason: string) {
  let found: Message | undefined;
  for (const m of game.messages.contents) {
    if (!matches(m)) continue;
    if (found) return reason;
    found = m;
  }
  if (!found) return;
  if (!found.visible || !found.isContentVisible) return reason;
  return { reason: reason + " " + found.uuid, existingMessageUuid: found.uuid };
}

function eligibility(input: RollRequest) {
  const { actor, key, method, bonus } = rollSource(input);
  if ("skillUuid" in input) {
    const problem = skillProblem(input);
    if (problem) return problem;
    if (bonus && input.poolModifier) return "Resolve overlapping modifiers on the native sheet.";
  } else {
    type Fields = Record<string, { value?: number }>;
    const data = actor.system as { attribs?: Fields; characteristics?: Fields };
    const score = (key === "lck" ? data.attribs : data.characteristics)?.[key]?.value;
    if (score !== input.expectedValue) return "Score missing or changed. Inspect the actor again.";
  }
  if (game.settings.get("core", "messageMode") !== input.audience)
    return "Set the Keeper chat mode to the requested audience first.";
  const prompt = actor.hasPlayerOwner && setting("stanbyGMRolls") === true;
  if (prompt !== (input.mode === "prompt"))
    return "Check player ownership and Keeper standby settings. Never substitute a roll for a prompt.";
  if (prompt && input.audience !== "public") return "Use public mode for player standby cards.";
  const pending = pendingCard(m => {
    const s = load(m);
    return s?.as === "CoC7Check" && !!s.isStandby && s.actorUuid === actor.uuid && s.key === key;
  }, "A prompt for this check is already pending. Inspect the original card.");
  if (pending) return pending;
  if (typeof method !== "function") return "Native check unavailable.";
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
const load = (m: Message) => m.flags?.CoC7?.load;
const supported = [
  "CoC7Check",
  "CoC7ConCheck",
  "CoC7ChatCombinedMessage",
  "CoC7ChatOpposedMessage",
  "CoC7ChatCombatMelee",
  "CoC7ChatCombatRanged",
  "CoC7ChatDamage",
  "CoC7ChatChaseObstacle",
  "CoC7SanCheckCard",
];
const actorKey = (uuid: string) => uuid.replaceAll(".", "/");
// Keeper discovery for native cards initiated outside MCP. Only return references,
// never auto-select the newest card for a follow-up decision.
function recentCards(uuid: string, subjectUuid: string) {
  return game.messages.contents
    .slice(-100)
    .reverse()
    .flatMap((m) => {
      const s = load(m);
      if (!s || !supported.includes(s.as)) return [];
      if (
        s.actorUuid !== uuid &&
        !(s.as === "CoC7ChatChaseObstacle" && s.actorUuid === subjectUuid) &&
        s.attackerUuid !== uuid &&
        s.targetUuid !== uuid &&
        !s.actorRolls?.[actorKey(uuid)] &&
        !rangedTarget(s, uuid)
      )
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
  // Closing the loss step can leave a separate decision about a Mythos award.
  const permanent = !!s.permanentlyInsane;
  const reviewMythos = !!s.hasInsanity && s.cthulhuMythosAwarded === false;
  const nextStep = () => {
    if (permanent) return reviewMythos ? "keeper_review" : "complete";
    if (!s.sanRolled && !s.skipSanRoll) return "roll";
    if (!s.involuntaryActionPerformed && (s.cardOpen || s.immuneToCreature)) return "involuntary_action";
    if (!s.cardOpen) return reviewMythos ? "keeper_review" : "complete";
    if (!s.sanLossRolled) return "roll_loss";
    if (!s.sanLossApplied) return "apply_loss";
    return intelligenceRequired ? "intelligence" : "keeper_review";
  };
  return {
    fixedLoss: !!s.skipSanRoll,
    temporary: !!s.temporaryInsane,
    indefinite: !!s.indefinitelyInsane,
    permanent,
    previouslyInsane: !!s.alreadyInsane,
    repressed: !!s.memoryRepressed,
    immuneInBout: !!s.immuneAlreadyInBout,
    exposureLimitReached: !!s.immuneToCreature,
    reviewMythos,
    mythosGained: s.mythosGained ?? null,
    bout:
      s.hasInsanity && !permanent
        ? {
            mode: s.boutRealTime ? "real_time" : s.boutSummary ? "summary" : null,
            duration: s.boutOfMadnessResolved ? (s.boutDuration ?? null) : null,
            over: !!s.boutOfMadnessOver,
          }
        : null,
    reason: s.sanReason || null,
    loss: s.sanLossRolled || s.sanLossApplied ? (s.sanLossFinal ?? null) : null,
    applied: !!s.sanLossApplied,
    intelligenceRequired,
    next: nextStep(),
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
// Native opposed results use the skill UUID as the key, or false when
// comparing characteristics. Recover only the original participant's field.
function resultKey(state: Load, row: NativeResult) {
  if (row.key !== false) return row.key ?? null;
  const pool = state.as === "CoC7ChatOpposedMessage" && state.actorRolls?.[actorKey(row.actorUuid)];
  if (pool && pool.key) {
    if (pool.type === "characteristic" && /^(str|con|siz|dex|app|int|pow|edu)$/.test(pool.key)) return pool.key;
    if (pool.type === "attribute" && ["lck", "san"].includes(pool.key)) return pool.key;
  }
  throw Error("Review the opposed participant and field in Foundry.");
}
// Match the labels CoC7 creates in the current language. Avoid parsing
// unrelated skill names as dice when a translation is unavailable.
function advertisedModifiers(labels: string[]) {
  const counts: number[] = [];
  for (const [kind, sign] of [
    ["Bonus", 1],
    ["Penalty", -1],
  ] as const) {
    const term = game.i18n?.localize("CoC7.DiceModifier" + kind);
    for (const label of labels) {
      const match = /^(\d+) (.+)$/.exec(label);
      if (match && (match[2] === term || match[2] === kind.toLowerCase())) counts.push(sign * Number(match[1]));
    }
  }
  return counts;
}
function temporaryCondition(uuid: string) {
  try {
    const data = actorFor(uuid).system as { conditions?: { tempoInsane?: { value?: boolean } } };
    return data.conditions?.tempoInsane?.value;
  } catch {
    return undefined;
  }
}
export async function inspect(messageUuid: string, priorObstacle?: unknown) {
  const m = game.messages.get(messageUuid.split(".")[1]);
  if (!m || m.uuid !== messageUuid) throw Error("Select an existing native check message.");
  const state = load(m);
  if (!state || !supported.includes(state.as)) throw Error("Unsupported card. Review the original card in Foundry.");
  const snapshot = () => JSON.stringify([load(m), m.whisper, m.blind, m.author?.id, m._stats?.modifiedTime]);
  const before = snapshot();
  const obstacle = await obstacleState(m, priorObstacle);
  const sanity = state.as === "CoC7SanCheckCard" ? sanityState(state) : undefined;
  const noPercentile = sanity?.fixedLoss || (sanity?.permanent && state.sanRolled === false);
  if (
    noPercentile &&
    (!state.actorUuid ||
      typeof state.cardOpen !== "boolean" ||
      typeof state.sanLossApplied !== "boolean" ||
      typeof state.sanRolled !== "boolean" ||
      state.diceSanPool?.rolledDice?.some((d) => d.rolled))
  )
    throw Error("Review this Sanity card in Foundry.");
  const con = constitutionSource(m, state);
  let source = con?.source ?? (sanity && !noPercentile ? sanitySource(m, state) : m);
  // These releases return diceGroups[0] even after a push. Ask the system to evaluate
  // only the latest rolled group on an unsaved clone. Preserve the original message.
  const combinedCheck = state.as === "CoC7ChatCombinedMessage";
  const entries = combinedCheck ? Object.entries(state.actorRolls ?? {}) : [];
  const [ownerKey, group] = entries[0] ?? [];
  if (combinedCheck && (entries.length !== 1 || !group?.rolls?.length))
    throw Error("Review the combined check in Foundry.");
  const pool = combinedCheck ? group.dicePool : state.as === "CoC7Check" ? state.dicePool : undefined;
  const rolled = pool?.rolledDice?.filter((d) => d.rolled);
  const pushed = !!rolled && rolled.length > 1;
  if (pushed) {
    const path = combinedCheck ? "actorRolls." + ownerKey + "." : "";
    source = m.clone({ ["flags.CoC7.load." + path + "dicePool.rolledDice"]: rolled.slice(-1) }, { keepId: true });
  }
  // No Response is a native choice with no percentile result. Keep the
  // defender identifiable even before the owner confirms that choice.
  const isMelee = state.as === "CoC7ChatCombatMelee";
  const results =
    obstacle || state.as === "CoC7ChatDamage" || noPercentile || (isMelee && state.isNoResponse)
      ? []
      : await game.CoC7.messageResults(source);
  if (
    sanity &&
    !noPercentile &&
    (results.length !== 1 || results[0].actorUuid !== state.actorUuid || !!results[0].isRolled !== state.sanRolled)
  )
    throw Error("Sanity result unconfirmed. Review the native card.");
  if (m !== game.messages.get(m.id) || snapshot() !== before) throw Error("Card changed. Inspect it again.");
  const melee = isMelee ? meleeState(m, state) : undefined;
  if (
    combinedCheck &&
    (group.rolls?.length !== results.length ||
      results.some(
        (row, i) =>
          actorKey(row.actorUuid) !== ownerKey ||
          row.key !== group.rolls?.[i].key ||
          row.threshold !== group.rolls?.[i].threshold ||
          row.total !== results[0].total,
      ))
  )
    throw Error("Combined result unconfirmed. Review the native card.");
  const participants: CardParticipant[] = results.map((r, index) => ({
    actorUuid: r.actorUuid,
    key: resultKey(state, r),
    threshold: r.threshold ?? null,
    modifier: r.poolModifier ?? 0,
    difficulty:
      difficulties[
        (shotDifficulty(state, index) ??
          group?.rolls?.[index].difficulty ??
          state.diceSanPool?.difficulty ??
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
  if ((noPercentile || melee?.noResponse) && state.actorUuid)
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
  const mode = state.combinedType === "all" || state.combinedType === "any" ? state.combinedType : null;
  const combined = combinedCheck
    ? {
        mode,
        passed:
          !mode || participants.some((row) => row.passed === null)
            ? null
            : mode === "all"
              ? participants.every((row) => row.passed)
              : participants.some((row) => row.passed),
      }
    : undefined;
  // Labels on native opposed links can advertise dice that are absent from
  // the stored pool. Keep the labels separate from the actual modifiers.
  const opposed =
    state.as === "CoC7ChatOpposedMessage"
      ? {
          pools: participants.map((row) => ({
            actorUuid: row.actorUuid,
            labels: state.actorRolls?.[actorKey(row.actorUuid)]?.tags ?? [],
            modifier: row.modifier,
          })),
          instruction:
            "Compare every intended modifier with the recorded pool before starting. If different, pause for the Keeper.",
        }
      : undefined;
  const warnings: string[] = [];
  for (const pool of opposed?.pools ?? []) {
    const advertised = advertisedModifiers(pool.labels);
    if (advertised.some((n) => n !== pool.modifier)) {
      warnings.push(
        "Pause for the Keeper. " +
          pool.actorUuid +
          " has a bonus or penalty label that disagrees with the stored modifier (" +
          pool.modifier +
          ").",
      );
    }
  }
  if (sanity?.repressed && state.actorUuid) {
    const active = temporaryCondition(state.actorUuid);
    if (active !== false) {
      warnings.push(
        active
          ? "Repressed memory on this card, but temporary insanity is active now. Review the timeline and sheet before another exposure."
          : "Repressed memory on this card. Verify the current temporary insanity condition in Foundry.",
      );
    }
  }
  if (obstacle && obstacle.routeObstacle !== obstacle.snapshot.kind) {
    warnings.push(
      "The obstacle type on this card differs from the saved route. Check the location in Foundry before validation.",
    );
  }
  if (obstacle?.comparison?.damageDisappeared) {
    warnings.push(
      "The proposed damage disappeared on validation. Compare the original roll, armor and HP change before resolving. Do not replay the obstacle.",
    );
  }
  const constitution = con?.confirm(participants);
  const detail = combatState(m, game.messages.contents, participants);
  if (!obstacle && !detail.damage && !detail.ranged && !participants.length)
    throw Error("No confirmed participant. Inspect the native card.");
  const revision = JSON.stringify([
    m._stats?.modifiedTime,
    state.isStandby,
    state.isForced,
    participants,
    sanity,
    m.whisper,
    m.blind,
    ...(obstacle ? [obstacle.snapshot, obstacle.routeObstacle] : []),
    ...(constitution ? [constitution] : []),
    ...(melee ? [melee] : []),
    ...(detail.damage || detail.ranged || detail.damageMessageUuid ? [detail] : []),
    ...(combined ? [combined] : []),
    ...(opposed ? [opposed.pools] : []),
  ]);
  return {
    messageUuid,
    kind: state.as,
    obstacle,
    warnings: warnings.length ? warnings : undefined,
    constitution,
    opposed,
    combined,
    melee: melee && { ...melee, damageMessageUuid: detail.damageMessageUuid ?? null },
    damage: detail.damage,
    ranged: detail.ranged,
    sanity,
    firstAidReserved: !!m.flags.concordium?.firstAidReserved,
    revision,
    whisper: [...m.whisper],
    blind: !!m.blind,
    combat: !!state.isCombat || !!melee || !!detail.damage || !!detail.ranged,
    pending: obstacle
      ? obstacle.snapshot.phase !== "closed"
      : (detail.pending ??
        (sanity
          ? sanity.next !== "complete"
          : melee?.noResponse
            ? !melee.responded
            : !!state.isStandby || participants.some((p) => !p.rolled))),
    participants,
  };
}
async function check(input: RollRequest, valid: () => boolean) {
  const reason = eligibility(input);
  if (reason || !valid()) throw Error(typeof reason === "object" ? reason.reason : reason ?? "Session changed.");
  const { actor, key, type, method, bonus } = rollSource(input);
  const seen = new Set(game.messages.contents.map((m) => m.id));
  const difficulty = difficulties.indexOf(input.difficulty) + 1;
  // CoC7 returns before its chat write. Match only this Keeper, exact check and actor.
  await method.call(actor, key, true, { difficulty, poolModifier: input.poolModifier });
  for (let i = 0; i < 90 && valid(); i++) {
    const cards = game.messages.contents.filter((m) => {
      if (seen.has(m.id) || m.author?.id !== game.user.id) return false;
      const s = load(m);
      return s?.as === "CoC7Check" && s.type === type && s.actorUuid === actor.uuid && s.key === key;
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
        (input.mode === "prompt" ? state.isStandby !== true : state.isStandby)
      )
        break;
      const result = await inspect(m.uuid);
      const row = result.participants[0];
      if (
        (input.mode === "prompt" ? !result.pending || row?.rolled !== false : result.pending) ||
        result.participants.length !== 1 ||
        row.actorUuid !== actor.uuid ||
        row.key !== key ||
        row.threshold !== input.expectedValue ||
        row.modifier !== (input.poolModifier || bonus || 0)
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
    if (
      actor.hasPlayerOwner &&
      !game.users.contents.some((u) => u.active && !u.isGM && actor.canUserModify(u, "update"))
    )
      return "Wait for a player owner of each player-owned participant to be online before starting the contest.";
  }
  const actors = [subject(input.first).actor.uuid, subject(input.second).actor.uuid];
  if (actors[0] === actors[1]) return "Choose two different actors.";
  return pendingCard(m => {
    const s = load(m);
    return s?.as === "CoC7ChatOpposedMessage" && !!s.cardOpen && actors.every(id => s.actorRolls?.[actorKey(id)]);
  }, "Review the existing open contest first.");
}
async function opposed(input: OpposedInput, valid: () => boolean) {
  const problem = opposedProblem(input);
  if (problem || !valid()) throw Error(typeof problem === "object" ? problem.reason : problem ?? "Session changed.");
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
    snapshot = JSON.stringify([load(m), m.whisper, m.blind]);
  // Reserve first. On timeout leave the reservation intact to prevent duplicate treatment.
  // The marker contains no patient information even when the skill card is public.
  await m.setFlag("concordium", "firstAidReserved", true);
  if (
    !valid() ||
    game.messages.get(m.id) !== m ||
    !m.flags.concordium?.firstAidReserved ||
    JSON.stringify([load(m), m.whisper, m.blind]) !== snapshot ||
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
// Provisional releases may lack settings. Preserve read-only discovery.
function optionalSetting(key: string) {
  try {
    return setting(key) ?? null;
  } catch {
    return null;
  }
}
export const adapter: Adapter = {
  chatMessage(message) {
    const state = load(message as unknown as Message);
    if (!state || !supported.includes(state.as)) return;
    return { kind: state.as, ...(state.isStandby && { pending: "player_roll" }),
      ...(state.as === "CoC7ChatOpposedMessage" && state.cardOpen && { pending: "contest" }) };
  },
  contract,
  profile() {
    const fields = Object.fromEntries(pulpSettings.map((key) => [key, optionalSetting(key)]));
    return {
      era: optionalSetting("worldEra"),
      pulp: optionalSetting("pulpRules"),
      pulpRulesEnabled: pulpSettings.filter((key) => fields[key] === true).sort(),
      pulpRulesUnknown: pulpSettings.filter((key) => typeof fields[key] !== "boolean"),
      initiativeRule: optionalSetting("initiativeRule"),
      opposedRollTieBreaker: optionalSetting("opposedRollTieBreaker"),
      standby: optionalSetting("stanbyGMRolls"),
      pushFumbles: optionalSetting("allowPushFumbles"),
    };
  },
  probes: {
    preflight: supportsPreflight,
    chases: () =>
      typeof CONFIG.Item?.dataModels?.chase?.prototype?.allParticipants === "function" &&
      typeof game.items?.get === "function",
    opposed: () => typeof CONFIG.CoC7Link?.documentClass?._onLinkActorClick === "function",
    first_aid: () => typeof CONFIG.Actor.documentClass.prototype.setHp === "function",
    percentile_cards: () => typeof game.CoC7?.messageResults === "function",
    attribute_checks: () =>
      typeof CONFIG.Actor.documentClass.prototype.characteristicCheck === "function" &&
      typeof CONFIG.Actor.documentClass.prototype.attributeCheck === "function" &&
      typeof setting("stanbyGMRolls") === "boolean",
    skill_checks: () =>
      typeof CONFIG.Actor.documentClass.prototype.skillCheck === "function" &&
      typeof setting("stanbyGMRolls") === "boolean",
  },
  actor(subjectUuid, actor) {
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
      recentCards: recentCards(actor.uuid, subjectUuid),
    };
  },
  inventory(item) {
    if (item.type !== "skill") return {};
    const { value, properties, bonusDice } = skill(item);
    return {
      value,
      bonusDice: bonusDice ?? 0,
      developmentMarked: skill(item).flags?.developement ?? null,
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
      _op.tool === "start_coc7_opposed" ? opposedProblem(input as OpposedInput) : eligibility(input as RollRequest);
    return reason ? { status: "ineligible", ...(typeof reason === "string" ? { reason } : reason) } : { status: "eligible" };
  },
  async run(op, input, valid) {
    if (op.tool === "inspect_coc7_preflight") return inspectPreflight(input);
    if (op.tool === "inspect_coc7_chase") return inspectChase(String(input.itemUuid));
    if (op.tool === "start_coc7_opposed") return exclusive("CoC7.skill", () => opposed(input as OpposedInput, valid));
    if (op.tool === "apply_coc7_first_aid") return exclusive("CoC7.aid", () => firstAid(input as AidInput, valid));
    if (op.tool === "inspect_coc7_card") return inspect(String(input.messageUuid),
      input.priorObstaclePageUuid ? savedObstacle(String(input.priorObstaclePageUuid), String(input.messageUuid)) : input.priorObstacle);
    if (op.tool === "check_coc7_skill" || op.tool === "check_coc7_attribute")
      return exclusive("CoC7.skill", () => check(input as RollRequest, valid));
    throw Error("Unsupported CoC7 operation.");
  },
};
