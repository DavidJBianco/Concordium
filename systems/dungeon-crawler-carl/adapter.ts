import { carlCards, checkRam, observeCheckpoint } from "./cards.js";
import { vehicleValues } from "./vehicle.js";
import { previewHit } from "./damage.js";
import type { z } from "zod";
import type { Adapter } from "../../module/adapters.js";
import { actorFor, exclusive } from "../../module/session.js";
import type { Data } from "../../shared/systems.js";
import {
  contract,
  id,
  setup,
  itemInput,
  stats,
  contents,
  roll,
  health,
  preview,
  reward,
  advancement,
  maneuvers,
} from "./contract.js";

type Entry = { name: string; uuid?: string };
interface DocumentRef {
  uuid: string;
  name: string;
  type: string;
  img: string;
  toObject(): Data;
  getFlag(scope: string, key: string): unknown;
  update(changes: Data): Promise<unknown>;
}
interface Row extends DocumentRef {
  id: string;
  system: {
    rank?: number;
    mark?: boolean;
    stat?: string;
    checkType?: string;
    opposedStat?: string;
    derived?: { skillBonus?: number; rankEffective?: number; manaCostEffective?: number; mobToHit?: number | null };
    onHotlist?: boolean;
    enabled?: boolean;
    quantity?: number;
    cooldown?: string;
    slot?: string;
    range?: string;
    class?: string;
    isAttack?: boolean;
    claimed?: boolean;
    contents?: Entry[];
    tier?: string;
    primarySkillId?: string;
    linkedItemIds?: string[];
    skillUses?: unknown[];
    aimingSkillId?: string;
    damageEffectId?: string;
    pendingSkillName?: string;
  };

  setFlag(scope: string, key: string, value: boolean): Promise<unknown>;
}
interface Card {
  check?: { total: number; dice: unknown[] };
  ctx?: { name?: string; dc?: { value: number }; result?: string };
  message: { uuid: string; whisper: string[]; rolls: { formula: string; total: number }[] };
}
interface Crawler extends DocumentRef {
  system: {
    stats?: Record<string, { base: number; enhancement: number; modifier: number }>;
    level: number;
    floor: number;
    race?: string;
    class?: string;
    aiFavor?: number;
    mana?: { value: number; max: number };
    statPoints?: number;
    size?: number | string;
    move?: number;
    pendingLevels: number;
    armor: number;
    mobWhisper?: boolean;
    mobEvade?: number;
    mobCrawlerAttacks?: boolean;
    speed?: number;
    drivingTarget?: number;
    drivingMode?: (typeof maneuvers)[number];
    driveSkill?: string;
    healthBarSlots: number;
    damageResistance: number;
    healthConstitutionModifier: number;
    crew?: { role: string; uuid: string }[];
    kind?: string;
    raceAhead?: number;
    rollAdvantage?: string;
    ramTargetEvade?: number;
    resolveDriver(): { actor?: Crawler; bonus: number; driver?: { untrained: boolean; mob: boolean } };
  };
  items: { contents: Row[] };
  currentSlots: number;
  advancementGate(): { linked: boolean; available: boolean; safehouse: boolean };
  endSession(): Promise<{
    updates: { id: string; rank: number; mark: boolean }[];
    rolls: Record<string, number>;
  } | null>;
  endFloor(): ReturnType<Crawler["endSession"]>;
  applyDamage(n: number): Promise<unknown>;
  healSlots(n: number): Promise<unknown>;
  rollSkill(row: Row, o: Data): Promise<Card | null>;
  rollAttack(row: Row, which: string, o: Data): Promise<Card | null>;
  clone(data: Data, opts: Data): Crawler;
  rollUntrainedSkill(row: Data, o: Data): Promise<Card | null>;
  rollDriving(o: Data): Promise<Card | null>;
  rollRace(o: Data): Promise<Card | null>;
  rollRam(o: Data): Promise<Card | null>;
  createEmbeddedDocuments(t: string, data: Data[], opts?: Data): Promise<Row[]>;
}
declare const game: {
  i18n: { localize(key: string): string; format(key: string, data: Data): string };
  settings: { get(scope: string, key: string): unknown };
  user: { targets: Set<unknown> };
  items: { contents: Row[]; fromCompendium(i: Row, o: Data): Data };
};
declare const Item: { create(data: Data, opts: Data): Promise<Row> };
declare const CONFIG: { Actor: { documentClass: { prototype: Crawler } } };
declare const ChatMessage: { getSpeaker(o: Data): Data };
declare const foundry: { utils: { getRoute(s: string): string } };
declare function fromUuidSync(uuid: string): { hidden?: boolean };
type Input = z.infer<
  typeof setup | typeof itemInput | typeof roll | typeof health | typeof preview | typeof reward | typeof advancement
>;
const actor = (uuid: string) => actorFor(uuid) as unknown as Crawler;
const owned = (a: Crawler, uuid: string) => a.items.contents.find((i) => i.uuid === uuid);
const world = (uuid?: string) => game.items.contents.find((i) => i.uuid === uuid);
const reserved = (i: Row) => !!i.getFlag("concordium", "carlReserved");
const screen = () => !!game.settings.get(id, "gmScreen");
const mode = () => game.settings.get("core", "messageMode");
function demand(ok: unknown, why = "Unconfirmed change. Inspect the sheet and chat before continuing."): asserts ok {
  if (!ok) throw Error(why);
}
function snapshot(rows: Entry[] = []) {
  // The longest supported chain is achievement → box → gear. Never follow arbitrary cycles.
  return rows.map((r) => {
    if (!r.uuid) return r.name;
    const target = world(r.uuid);
    return [
      target?.toObject(),
      target?.type === "lootBox" ? target.system.contents?.map((c) => world(c.uuid)?.toObject()) : null,
    ];
  });
}
// A token and a base sheet can share an Actor. Bind review to the exact reference.
const revisions = new WeakMap<Crawler, Map<string, { state: string; key: string }>>();
function revision(a: Crawler, uuid: string) {
  const refs = revisions.get(a) ?? new Map();
  revisions.set(a, refs);
  const state = JSON.stringify([
    a.toObject(),
    a.currentSlots,
    screen(),
    a.type === "vehicle" ? a.system.resolveDriver().actor?.toObject() : null,
    a.items.contents.map((i) => snapshot(i.system.contents)),
  ]);
  if (refs.get(uuid)?.state !== state) refs.set(uuid, { state, key: crypto.randomUUID() });
  return refs.get(uuid)!.key;
}
function plan(type: string, rows: Entry[] | undefined) {
  const parsed = contents.safeParse(
    rows?.map(({ name, uuid }) => ({ name, uuid: uuid === "" || uuid == null ? undefined : uuid })),
  );
  demand(parsed.success, "Review the prepared contents. Empty or unsupported reward.");
  const seen = new Set<string>();
  return parsed.data.map((r) => {
    const key = r.uuid ?? r.name;
    demand(!seen.has(key), "Duplicate reward. Review in Foundry.");
    seen.add(key);
    if (!r.uuid) return { type: "gear", name: r.name };
    const doc = world(r.uuid);
    demand(
      doc && doc.name === r.name && (doc.type === "gear" || (type === "achievement" && doc.type === "lootBox")),
      "Missing, renamed or unsupported linked reward.",
    );
    if (doc.type === "lootBox") plan(doc.type, doc.system.contents);
    return doc;
  });
}
function damagePlan(a: Crawler, hit: z.infer<typeof preview>["preview"]) {
  const result = previewHit(hit, a.currentSlots, a.system.damageResistance, a.system.healthConstitutionModifier);
  return {
    ...result,
    needsConCheck: a.type === "pc" && hit.kind === "debuff" && result.before > 0 && result.after === 0,
  };
}

type ReviewedHit = Extract<z.infer<typeof health>["change"], { eventId: string }>;
function recentHits(a: Crawler): string[] {
  const ids = a.getFlag("concordium", "carlHits") ?? [];
  demand(Array.isArray(ids) && ids.every((x) => typeof x === "string"), "Inspect damage history.");
  return ids.map((id) => id.toLowerCase());
}
function reviewHit(a: Crawler, hit: ReviewedHit) {
  const plan = damagePlan(a, hit);
  demand(plan.before > 0, "Resolve Dying or defeat before any additional damage.");
  demand(plan.after === hit.expectedAfter, "Preview the current hit again.");
  demand(!recentHits(a).includes(hit.eventId), "Already applied. Inspect the Health Bar.");
  demand(
    !plan.needsConCheck || (hit.kind === "debuff" && hit.failedConCheck),
    "Resolve the fatal debuff Constitution check first.",
  );
  return plan;
}

function validate(i: Input) {
  if ("item" in i) {
    const a = i.owner && review(i.owner);
    demand(!a || a.type === "pc" || a.type === "mob", "Use a crawler or mob.");
    demand(
      !(a?.items ?? game.items).contents.some((row) => row.name === i.name),
      "Duplicate item name. Inspect existing items first.",
    );
    if ("contents" in i.item) {
      demand(
        !a || i.releaseContents === true,
        "Owners can inspect contents immediately. Keep secret rewards off the sheet until release.",
      );
      demand(!a || a.type === "pc", "Only crawlers receive rewards.");
      plan(i.item.type, i.item.contents);
    }
    return;
  }
  const a = review(i);
  if ("build" in i) {
    demand(i.subjectUuid.startsWith("Actor.") && a.type === i.build.type, "Configure a matching world Actor.");
    if (i.build.type === "vehicle")
      demand(
        !a.system.crew?.length && actor(i.build.driverUuid).type === "pc",
        "Assign an existing crawler to an empty vehicle.",
      );
    return;
  }
  if ("preview" in i || "change" in i) {
    if (a.type === "vehicle")
      demand(
        "change" in i && "nativeVehicle" in i.change && i.change.nativeVehicle,
        "Vehicle Health Bar scale differs. Track ten slots at size per slot separately or explicitly choose nativeVehicle.",
      );
    if ("preview" in i) {
      damagePlan(a, i.preview);
      return;
    }
    if (i.change.kind === "hit" || i.change.kind === "debuff") reviewHit(a, i.change);
    demand(
      Number.isFinite(a.currentSlots) && a.system.healthBarSlots > 0 && a.system.healthConstitutionModifier > 0,
      "Check native Health Bar.",
    );
    return;
  }
  if ("step" in i) {
    const row = owned(a, i.itemUuid);
    demand(
      a.type === "pc" && row && row.type === (i.step === "open" ? "lootBox" : "achievement"),
      "Choose the owned achievement or box.",
    );
    demand(!row.system.claimed && !reserved(row), "Already claimed or interrupted. Inspect grants before continuing.");
    demand(
      i.step !== "claim" || i.releaseContents === true,
      "A claim exposes the linked contents on the owner sheet. Wait until release and confirm releaseContents.",
    );
    plan(row.type, row.system.contents);
    return;
  }
  let privacy = a;
  if ("checkpoint" in i) {
    demand(
      i.checkpoint !== "floor" ||
        a.system.floor < 6 ||
        !a.items.contents.some(
          (r) => ["skill", "spell"].includes(r.type) && r.system.mark && (r.system.rank ?? 0) >= 15,
        ),
      "Review race or class exceptions before native advancement beyond rank 15.",
    );
    demand(
      i.checkpoint !== "floor" ||
        !a.items.contents.some(
          (r) =>
            ["skill", "spell"].includes(r.type) &&
            r.system.mark &&
            (r.system.rank ?? 0) > (a.system.floor < 6 ? 15 : 20),
        ),
      "A due rank would be reduced by the native floor cap. Review on the sheet.",
    );
    demand(
      !a.items.contents.some(
        (r) =>
          ["skill", "spell"].includes(r.type) &&
          r.system.mark &&
          (r.system.rank ?? 0) <= 4 === (i.checkpoint === "session") &&
          (!r.system.rank || r.system.checkType === "passive"),
      ),
      "Review marked passive or rank-zero entries on the native sheet before advancing.",
    );
    demand(
      a.type === "pc" && i.subjectUuid.startsWith("Actor.") && !screen() && !a.advancementGate().linked,
      "Use an independent crawler. Review linked advancement in Foundry.",
    );
  } else {
    demand(!game.user.targets.size, "Clear targets before a standalone action.");
    const act = i.action;
    if ("driverUuid" in act) {
      demand(a.type === "vehicle", "Choose a vehicle.");
      const driver = a.system.resolveDriver().actor;
      demand(driver && driver.uuid === act.driverUuid, "Review the current driver.");
      if (act.kind === "drive") drivingMode(a, act);
      if (act.kind === "ramDamage" || !act.nativeRules) coreVehicle(a, act);
      else
        demand(
          act.move === undefined &&
            act.advantage === undefined &&
            act.disadvantage === undefined &&
            !(act.kind === "drive" && act.difficulty !== undefined) &&
            !(act.kind === "ram" && act.targetEvade !== undefined),
          "Native vehicle cards use sheet values. Remove core overrides.",
        );
      privacy = driver;
    } else if ("itemUuid" in act) {
      const item = owned(a, act.itemUuid);
      demand(
        a.type !== "vehicle" && item && item.type === (act.kind === "skill" ? "skill" : "attack"),
        "Select a matching owned skill or attack.",
      );
      const s = item.system;
      demand(
        a.type !== "mob" || act.kind === "damage" || a.system.mobCrawlerAttacks,
        "Use the mob's fixed target and roll the crawler's response. Use the sheet for exceptional mob rolls.",
      );
      demand(
        s.checkType !== "passive" &&
          !s.linkedItemIds?.length &&
          !s.primarySkillId &&
          !s.skillUses?.length &&
          !s.aimingSkillId &&
          !s.damageEffectId &&
          !s.pendingSkillName,
        "Use the native sheet for passive or linked actions.",
      );
    }
    if (act.kind === "skill" || act.kind === "untrained" || act.kind === "stat") planCheck(a, act, i.audience);
  }
  const m = mode();
  demand(m === "gm" || m === "public" || m === "ic", "Use public or GM message mode.");
  const gm = m === "gm" || (privacy.type === "mob" && privacy.system.mobWhisper);
  demand(
    (gm ? "gm" : "public") === i.audience && (gm || !fromUuidSync(i.subjectUuid)?.hidden),
    "Check audience, token visibility and mob whisper settings.",
  );
}
function review(i: { subjectUuid: string; expectedRevision: string }) {
  const a = actor(i.subjectUuid);
  demand(
    ["pc", "mob", "vehicle"].includes(a.type) && revision(a, i.subjectUuid) === i.expectedRevision,
    "Stale or unsupported sheet. Inspect the exact actor or token again.",
  );
  return a;
}
async function grant(a: Crawler, i: z.infer<typeof reward>, valid: () => boolean) {
  const row = owned(a, i.itemUuid)!;
  const path = foundry.utils.getRoute("systems/" + id + "/module/rules/loot-boxes.mjs");
  const opener = i.step === "open" ? await import(path) : null;
  demand(valid());
  validate(i);
  const expected = plan(row.type, row.system.contents);
  const fingerprint = () => JSON.stringify([row.system.contents, snapshot(row.system.contents)]);
  const before = fingerprint(),
    ids = new Set(a.items.contents.map((x) => x.uuid));
  // Reserve before either native or adapter writes. Never clear a reservation on ambiguity.
  await row.setFlag("concordium", "carlReserved", true);
  demand(valid() && reserved(row) && owned(a, row.uuid) === row && !row.system.claimed && before === fingerprint());
  if (opener) await opener.openLootBox(row);
  else {
    const payloads = expected.map((r) => {
      if (!("uuid" in r)) return { ...r, img: row.img };
      const data = game.items.fromCompendium(r, { clearFolder: true, clearOwnership: true, keepId: false });
      data.system = { ...(data.system as Data), linkedItemIds: [] };
      return data;
    });
    const created = await a.createEmbeddedDocuments("Item", payloads, { renderSheet: false });
    demand(
      valid() &&
        created.length === payloads.length &&
        created.every((x) => owned(a, x.uuid)) &&
        before === fingerprint(),
    );
    await row.update({ "system.claimed": true });
  }
  const added = a.items.contents.filter((x) => !ids.has(x.uuid));
  const keys = (r: { type: string; name: string }[]) => JSON.stringify(r.map((x) => [x.type, x.name]).sort());
  demand(
    valid() && keys(expected) === keys(added) && (opener ? !owned(a, row.uuid) : owned(a, row.uuid)?.system.claimed),
  );
  return { itemUuid: i.itemUuid, grants: added.map((r) => r.uuid) };
}
type RollRequest = z.infer<typeof roll>;
type Check = Extract<RollRequest["action"], { kind: "skill" | "stat" | "untrained" }>;
type Drive = Extract<RollRequest["action"], { kind: "drive" }>;

function planCheck(a: Crawler, action: Check, audience: RollRequest["audience"]) {
  const { opponent, difficulty } = action;
  const row = action.kind === "skill" ? owned(a, action.itemUuid) : undefined;
  if (row && a.type === "pc")
    demand((row.system.derived?.rankEffective ?? 0) > 0, "Review the rank-zero or unavailable skill on the sheet.");
  if (action.chase) {
    demand(
      action.kind !== "stat" && opponent && row?.system.checkType !== "evade",
      "A chase leg needs an active skill and a reviewed quarry.",
    );
    demand(
      opponent.stat === (action.kind === "skill" ? row?.system.stat : action.stat),
      "For a chase use the same stat for the quarry and the chaser's skill.",
    );
  }
  if (row?.system.checkType === "evade") {
    demand(
      !opponent &&
        difficulty === undefined &&
        !action.advantage &&
        !action.disadvantage &&
        !action.modifier &&
        !action.withholdOutcome,
      "Use the native Evade procedure.",
    );
    return;
  }
  if (action.kind !== "skill" || opponent) demand(a.type === "pc", "Select the rolling crawler.");
  if (action.kind !== "skill") {
    demand(Number.isInteger(a.system.stats?.[action.stat]?.modifier), "Missing stat modifier.");
    if (action.kind === "untrained") {
      demand(
        !a.items.contents.some(
          (x) => ["skill", "spell"].includes(x.type) && x.name.trim().toLowerCase() === action.name.toLowerCase(),
        ),
        "Review the owned skill or spell instead.",
      );
    }
  }
  const floor = a.system.floor;
  demand(Number.isSafeInteger(floor) && floor > 0, "Review the current floor.");
  if (!opponent) {
    demand(row?.system.checkType !== "opposed", "Inspect the opponent and supply its defending stat.");
    const raw = action.kind === "stat";
    return { type: raw ? "stat" : "unopposed", floor, difficulty: difficulty ?? 10 + (raw ? floor : 2 * floor) };
  }
  demand(difficulty === undefined, "Opposition determines difficulty. Remove the manual difficulty.");
  const defender = review(opponent);
  demand(defender !== a && defender.type !== "vehicle", "Choose a different crawler or mob.");
  demand(
    audience === "gm" || (!fromUuidSync(opponent.subjectUuid)?.hidden && !defender.system.mobWhisper),
    "Use GM visibility for a hidden or whispering opponent.",
  );
  const { subjectUuid, stat } = opponent;
  demand(!row?.system.opposedStat || row.system.opposedStat === stat, "Review the skill's defending stat.");
  const modifier = defender.system.stats?.[stat]?.modifier;
  demand(typeof modifier === "number" && Number.isSafeInteger(modifier), "Missing defending modifier.");
  const moveBonus = (actor: Crawler) => {
    if (!action.chase) return 0;
    const move = actor.system.move;
    demand(typeof move === "number" && Number.isSafeInteger(move) && move >= 0, "Review current Move.");
    return Math.floor(move / 10);
  };
  const chase = action.chase ? { chaser: moveBonus(a), quarry: moveBonus(defender) } : undefined;
  return {
    type: "opposed",
    floor,
    opponent: { subjectUuid, stat, modifier },
    chase,
    difficulty: 10 + modifier + floor + (chase?.quarry ?? 0),
  };
}

const native = (path: string) => import(foundry.utils.getRoute("systems/" + id + "/module/" + path + ".mjs"));

async function rollCheck(i: RollRequest, action: Check, options: Data, valid: () => boolean) {
  const [cards, combat, items, rules] = await Promise.all([
    native("rolls/card"),
    native("rules/combat"),
    native("rules/items"),
    native("rules/check-options"),
  ]);
  demand(valid());
  validate(i);
  const a = actor(i.subjectUuid);
  const plan = planCheck(a, action, i.audience);
  if (!plan) {
    demand(action.kind === "skill");
    return { card: await a.rollSkill(owned(a, action.itemUuid)!, options) };
  }
  const { difficulty, opponent } = plan;
  // The native untrained roll already carries one disadvantage. Cancel all
  // sources before selecting the one extra die the rules allow.
  const balance = (action.advantage ?? 0) - (action.disadvantage ?? 0);
  const untrained = action.kind === "untrained";
  const mode = balance > 0 ? "adv" : balance < 0 ? "dis" : "normal";
  const opts = {
    ...options,
    checkOptions: {
      mode,
      modifier: (action.modifier ?? 0) + (plan.chase?.chaser ?? 0),
      difficulty: action.withholdOutcome ? null : difficulty,
    },
  };
  const checkType = opponent ? "opposed" : "unopposed";
  const tag = items.checkTypeLabel(checkType, opponent?.stat, (key: string) => game.i18n.localize(key));
  let card: Card | null;
  if (untrained && balance > 1) {
    // Native options can only cancel one inherent penalty. Start from the
    // same plain stat formula when there is still a net advantage.
    const bonus = a.system.stats![action.stat].modifier;
    card = await cards.postCard(a, { name: action.name, tag }, { roll: combat.checkFormula(bonus) }, opts);
  } else if (action.kind === "untrained") {
    // Supply the active skill fields directly. No embedded Item or advancement mark.
    card = await a.rollUntrainedSkill(
      {
        name: action.name,
        type: "skill",
        system: { stat: action.stat, checkType, opposedStat: opponent?.stat },
      },
      opts,
    );
  } else if (action.kind === "stat") {
    const bonus = a.system.stats![action.stat].modifier;
    const name = game.i18n.localize("DCC.Stat." + action.stat);
    card = await cards.postCard(
      a,
      { name, tag: opponent ? tag : undefined },
      { roll: combat.checkFormula(bonus) },
      opts,
    );
  } else {
    const row = owned(a, action.itemUuid)!;
    // For situational opposition, use Carl's derived bonus and native renderer.
    // Never rewrite a trained skill's default type for a single contest.
    if (opponent && row.system.checkType !== "opposed") {
      const bonus = row.system.derived?.skillBonus;
      demand(Number.isFinite(bonus), "Missing native skill bonus.");
      card = await cards.postCard(a, { name: row.name, tag }, { roll: combat.checkFormula(bonus) }, opts);
    } else card = await a.rollSkill(row, opts);
  }
  const natural = cards.naturalD20(card?.check?.dice);
  demand(
    card?.check &&
      (action.withholdOutcome ? card.ctx?.dc == null : card.ctx?.dc?.value === difficulty) &&
      Number.isInteger(natural) &&
      card.message?.rolls[0]?.total === card.check.total,
  );
  const degree = rules.checkDegree(card.check.total, natural, difficulty);
  demand(
    action.withholdOutcome
      ? !card.ctx?.result
      : card.ctx?.result === game.i18n.localize("DCC.RollOptions.Degree." + degree),
  );
  return { card, check: { ...plan, natural, degree, ...(action.withholdOutcome && { outcomeWithheld: true }) } };
}

function drivingMode(a: Crawler, op: Drive) {
  const mode = op.maneuver ?? a.system.drivingMode;
  demand(mode && maneuvers.includes(mode), "Select a supported driving maneuver.");
  return mode;
}

type VehicleAction = Extract<RollRequest["action"], { driverUuid: string }>;
function coreVehicle(a: Crawler, op: VehicleAction) {
  const s = a.system,
    { driver, bonus, actor: pc } = s.resolveDriver();
  demand(
    s.kind === "vehicle" && pc?.type === "pc" && driver && !driver.mob && Number.isSafeInteger(bonus),
    "Use a vehicle with a crawler driver. Compare NPC fixed targets separately.",
  );
  const name = (s.driveSkill || "Driving").trim().toLowerCase();
  const matches = pc.items.contents.filter(
    (r) => ["skill", "spell"].includes(r.type) && r.name.trim().toLowerCase() === name,
  );
  const [skill] = matches;
  demand(
    name &&
      (matches.length === 0
        ? driver.untrained
        : matches.length === 1 &&
          skill.type === "skill" &&
          skill.system.checkType !== "passive" &&
          (skill.system.derived?.rankEffective ?? 0) > 0 &&
          !driver.untrained &&
          skill.system.derived?.skillBonus === bonus),
    "Review duplicate, inactive, rank-zero or ambiguous driving skills before rolling.",
  );
  const move = op.move;
  const stop = op.kind === "drive" && drivingMode(a, op) === "stop";
  if (op.kind === "drive" && stop) demand(op.difficulty === undefined, "Stopping difficulty is determined by Move.");
  if (stop || op.kind !== "drive")
    demand(move !== undefined, "Confirm current Move in feet, including changes this round.");
  const values = vehicleValues(Number(s.size), move ?? 0);
  if (op.kind === "ram" || op.kind === "ramDamage") demand(move && move > 0, "A ram requires movement.");
  if (op.kind === "ram") demand(op.targetEvade, "Confirm the intended target's Evade.");
  const difficulty =
    op.kind === "ram"
      ? op.targetEvade
      : op.kind === "drive"
        ? stop
          ? values.stopDifficulty
          : (op.difficulty ?? 10 + 2 * pc.system.floor)
        : undefined;
  const moveBonus = op.kind === "race" ? values.moveBonus : undefined;
  const ramDice = op.kind === "ram" || op.kind === "ramDamage" ? values.ramDice : undefined;
  const vehicle = { rules: "core", driverUuid: op.driverUuid, move, difficulty, ramDice, moveBonus };
  return { vehicle, bonus: bonus + (moveBonus ?? 0), untrained: driver.untrained, pc, stop };
}

async function rollVehicle(i: RollRequest, op: VehicleAction, options: Data, valid: () => boolean) {
  const [cards, combat] = await Promise.all([native("rolls/card"), native("rules/combat")]);
  demand(valid());
  validate(i);
  const a = actor(i.subjectUuid);
  const { vehicle, bonus, untrained, pc, stop } = coreVehicle(a, op);
  const name =
    op.kind === "drive"
      ? stop
        ? "Emergency stop"
        : "Driving"
      : op.kind === "race"
        ? "Race leg"
        : op.kind === "ram"
          ? "Ram"
          : "Collision damage";
  let dice;
  if (op.kind === "ramDamage") dice = { damage: vehicle.ramDice + "d6" };
  else {
    const balance = (op.advantage ?? 0) - (op.disadvantage ?? 0) - (untrained ? 1 : 0);
    dice = { roll: combat.signedFormula(balance > 0 ? "2d20kh1" : balance < 0 ? "2d20kl1" : "1d20", bonus) };
  }
  // Never copy a driver's identity into public card text.
  if (op.kind === "ramDamage" && op.ramMessageUuid) checkRam(i.subjectUuid, op.ramMessageUuid, i.audience);
  const card = await cards.postCard(a, { name, tag: "Core rules", dc: vehicle.difficulty }, dice, {
    ...options,
    privacyOf: pc,
  });
  return { card, vehicle };
}

async function drive(i: RollRequest, op: Drive, options: Data, valid: () => boolean) {
  const rules = await native("rules/vehicle");
  demand(valid());
  validate(i);
  const a = actor(i.subjectUuid);
  const maneuver = drivingMode(a, op);
  // The native method reads its mode from the vehicle. Use an unsaved clone so
  // a one-off stop cannot overwrite the GM's selection or another sheet edit.
  const vehicle = maneuver === a.system.drivingMode ? a : a.clone({ "system.drivingMode": maneuver }, { keepId: true });
  const s = vehicle.system;
  demand(
    s.drivingMode === maneuver &&
      s.resolveDriver().actor?.uuid === op.driverUuid &&
      s.speed === a.system.speed &&
      s.drivingTarget === a.system.drivingTarget &&
      s.floor === a.system.floor,
    "Review the maneuver, speed and assigned driver.",
  );
  const { fields } = rules.drivingCheck(
    {
      mode: maneuver,
      speed: s.speed,
      floor: s.floor,
      target: s.drivingTarget,
      driveSkill: s.driveSkill,
    },
    (key: string, data: Data) => game.i18n.format(key, data),
  );
  const card = await vehicle.rollDriving(options);
  demand(
    card &&
      card.ctx &&
      card.ctx.name === fields.name &&
      card.ctx.dc?.value === fields.dc &&
      card.check &&
      card.message?.rolls[0]?.total === card.check.total,
  );
  return { card, driving: { maneuver, driverUuid: op.driverUuid, difficulty: fields.dc } };
}

async function run(i: Input, valid: () => boolean): Promise<Data> {
  demand(valid());
  validate(i);
  if ("item" in i) {
    const { type, ...system } = i.item;
    const data = { type, name: i.name, img: i.img, system },
      opts = { renderSheet: false };
    const row = i.owner
      ? (await actor(i.owner.subjectUuid).createEmbeddedDocuments("Item", [data], opts))[0]
      : await Item.create(data, opts);
    demand(row?.uuid && row.type === type && row.name === i.name);
    return { itemUuid: row.uuid };
  }
  const { subjectUuid } = i,
    a = actor(subjectUuid),
    s = a.system;
  if ("build" in i) {
    const b = i.build;
    const changes: Data = { "system.armor": b.armor };
    if (b.type === "vehicle")
      Object.assign(changes, {
        "system.crew": [{ role: "driver", uuid: b.driverUuid }],
        "system.speed": b.speed,
        "system.drivingTarget": b.drivingTarget,
      });
    else {
      changes["system.level"] = b.level;
      changes["system.floor"] = b.floor;
      for (const stat of stats) changes["system.stats." + stat + ".base"] = b.stats[stat];
      if (b.type === "mob") changes["system.mobWhisper"] = b.mobWhisper;
    }
    await a.update(changes);
    const fresh = actor(subjectUuid).system;
    demand(
      fresh.armor === b.armor &&
        (b.type === "vehicle"
          ? fresh.resolveDriver().actor?.uuid === b.driverUuid &&
            fresh.speed === b.speed &&
            fresh.drivingTarget === b.drivingTarget
          : fresh.level === b.level &&
            fresh.floor === b.floor &&
            stats.every((k) => fresh.stats?.[k].base === b.stats[k]) &&
            (b.type !== "mob" || fresh.mobWhisper === b.mobWhisper)),
      "Unconfirmed " + b.type + " configuration. Inspect before continuing.",
    );
    return { subjectUuid, revision: revision(a, subjectUuid) };
  }
  if ("preview" in i) return { subjectUuid, ...damagePlan(a, i.preview) };
  if ("change" in i) {
    if (i.change.kind === "hit" || i.change.kind === "debuff") {
      const { before, after } = reviewHit(a, i.change);
      const events = [...recentHits(a).slice(-99), i.change.eventId];
      // One native document update records a bounded replay guard with
      // the slots. applyDamage would subtract ordinary DR a second time.
      await a.update({ "system.healthBar": after, "flags.concordium.carlHits": events });
      const actual = actor(subjectUuid);
      demand(valid() && actual.currentSlots === after && recentHits(actual).includes(i.change.eventId));
      return { subjectUuid, before, after };
    }
    const before = a.currentSlots,
      c = i.change;
    const delta =
      c.kind === "heal"
        ? c.slots
        : -Math.floor(Math.max(0, c.points - s.damageResistance) / s.healthConstitutionModifier);
    const expected = Math.max(0, Math.min(s.healthBarSlots, before + delta));
    if (c.kind === "heal") await a.healSlots(c.slots);
    else await a.applyDamage(c.points);
    const after = actor(subjectUuid).currentSlots;
    demand(after === expected);
    return { subjectUuid, before, after };
  }
  if ("step" in i) return grant(a, i, valid);
  if ("checkpoint" in i) {
    const session = i.checkpoint === "session",
      key = session ? "pendingLevels" : "floor",
      counter = s[key] + 1;
    const { outcome, messageUuid } = await observeCheckpoint(subjectUuid, i.checkpoint, () =>
      session ? a.endSession() : a.endFloor());
    demand(
      outcome &&
        a.system[key] === counter &&
        outcome.updates.every((u) => {
          const row = a.items.contents.find((r) => r.id === u.id);
          return row?.system.rank === u.rank && row.system.mark === u.mark;
        }),
    );
    return { subjectUuid, counter, rolls: outcome.rolls, messageUuid };
  }
  const op = i.action,
    o = {
      speaker: ChatMessage.getSpeaker({
        actor: a,
        ...(subjectUuid.startsWith("Scene.") && { token: fromUuidSync(subjectUuid) }),
      }),
    };
  let card: Card | null, check, driving, vehicle;
  if ("driverUuid" in op && (op.kind === "ramDamage" || !op.nativeRules))
    ({ card, vehicle } = await rollVehicle(i, op, o, valid));
  else if (op.kind === "drive") ({ card, driving } = await drive(i, op, o, valid));
  else if (op.kind === "skill" || op.kind === "stat" || op.kind === "untrained")
    ({ card, check } = await rollCheck(i, op, o, valid));
  else if ("driverUuid" in op) card = await (op.kind === "race" ? a.rollRace(o) : a.rollRam(o));
  else card = await a.rollAttack(owned(a, op.itemUuid)!, op.kind === "attack" ? "toHit" : "damage", o);
  demand(valid() && card?.message?.uuid && !!card.message.whisper.length === (i.audience === "gm"));
  let advancementMark;
  if (op.kind === "skill" && a.type === "pc") {
    // A chat card is already committed. A failure to mark must never
    // become an instruction to repeat the roll.
    advancementMark = "review";
    const row = owned(a, op.itemUuid);
    if (i.audience === "public" && row && !row.system.isAttack && (row.system.rank ?? 0) > 0) {
      if (row.system.mark) advancementMark = "alreadyMarked";
      else if (valid() && a === actor(subjectUuid) && revision(a, subjectUuid) === i.expectedRevision) {
        advancementMark = "unknown";
        try {
          await row.update({ "system.mark": true });
          if (valid() && owned(a, op.itemUuid)?.system.mark) advancementMark = "recorded";
        } catch {
          // The GM reconciles the checkbox against the returned message.
        }
      }
    }
  }
  return {
    vehicle,
    ...(op.kind === "ramDamage" && op.ramMessageUuid && { ramMessageUuid: op.ramMessageUuid }),
    advancementMark,
    check,
    driving,
    subjectUuid,
    messageUuid: card.message.uuid,
    rolls: card.message.rolls.map(({ formula, total }) => ({ formula, total })),
  };
}
const methods =
  (...keys: (keyof Crawler)[]) =>
  () =>
    keys.every((k) => typeof CONFIG.Actor.documentClass.prototype[k] === "function");
export const adapter: Adapter = {
  contract,
  validateGrant(type, options) {
    if (type === "achievement" || type === "lootBox") {
      demand(
        options?.releaseContents === true,
        "Owners may see linked rewards immediately. Keep unrevealed awards off sheets. Confirm overrides.releaseContents to grant.",
      );
    } else demand(!options, "Only rewards support releaseContents.");
  },
  profile: () => ({ screen: screen() }),
  probes: {
    preparation: methods("update", "createEmbeddedDocuments"),
    health: methods("applyDamage", "healSlots"),
    checks: methods("rollSkill", "rollUntrainedSkill", "rollAttack"),
    vehicles: methods("clone", "rollDriving", "rollRace", "rollRam"),
    rewards: () => typeof game.items.fromCompendium === "function",
    advancement: () => !screen() && methods("advancementGate", "endSession", "endFloor")(),
  },
  actor(uuid, doc) {
    const a = doc as unknown as Crawler,
      s = a.system;
    if (!["pc", "mob", "vehicle"].includes(a.type)) return {};
    return {
      revision: revision(a, uuid),
      slots: a.currentSlots,
      recentHitIds: a.type === "vehicle" ? undefined : recentHits(a),
      capacity: s.healthBarSlots,
      resistance: s.damageResistance,
      pointsPerSlot: s.healthConstitutionModifier,
      armor: s.armor,
      level: s.level,
      floor: s.floor,
      pendingLevels: s.pendingLevels,
      race: s.race,
      class: s.class,
      aiFavor: s.aiFavor,
      mana: s.mana && { value: s.mana.value, max: s.mana.max },
      statPoints: s.statPoints,
      mobEvade: a.type === "mob" ? s.mobEvade : undefined,
      mobCrawlerAttacks: a.type === "mob" ? s.mobCrawlerAttacks : undefined,
      vehicleKind: s.kind,
      nativeRaceAhead: s.raceAhead,
      nativeRollAdvantage: s.rollAdvantage,
      nativeRamTarget: s.ramTargetEvade,
      coreVehicle:
        s.kind === "vehicle" && typeof s.size === "number" ? { capacity: 10, pointsPerSlot: s.size } : undefined,
      creationRankReview:
        a.type === "pc"
          ? a.items.contents
              .filter((r) => ["skill", "spell"].includes(r.type) && (r.system.derived?.rankEffective ?? 0) > 10)
              .map((r) => ({
                itemUuid: r.uuid,
                rank: r.system.rank,
                effectiveRank: r.system.derived?.rankEffective,
                excessDuringSelection: r.system.derived!.rankEffective! - 10,
              }))
          : undefined,
      hotlistCount: a.items.contents.filter((r) => r.system.onHotlist).length,
      spellReview:
        a.type === "pc"
          ? a.items.contents
              .filter((r) => r.type === "spell")
              .map((r) => {
                const cost = r.system.derived?.manaCostEffective;
                return {
                  itemUuid: r.uuid,
                  prepared: !!r.system.onHotlist,
                  nativeCost: cost,
                  nativeAffordable: typeof cost === "number" && s.mana ? s.mana.value >= cost : undefined,
                  reviewClassCost: !!r.system.class?.trim(),
                  cooldown: r.system.cooldown,
                  class: r.system.class,
                };
              })
          : undefined,
      size: s.size,
      move: s.move,
      driveSkill: s.driveSkill,
      advancement:
        a.type === "pc"
          ? a.items.contents
              .filter((r) => ["skill", "spell"].includes(r.type) && r.system.mark)
              .map((r) => ({
                itemUuid: r.uuid,
                name: r.name,
                rank: r.system.rank,
                due:
                  r.system.checkType === "passive" || !r.system.rank
                    ? "review"
                    : r.system.rank <= 4
                      ? "session"
                      : "floor",
              }))
          : undefined,
      stats: s.stats
        ? Object.fromEntries(
            stats.map((k) => [
              k,
              { base: s.stats![k].base, enhanced: s.stats![k].enhancement, modifier: s.stats![k].modifier },
            ]),
          )
        : undefined,
      mobWhisper: s.mobWhisper,
      speed: s.speed,
      drivingTarget: s.drivingTarget,
      drivingMode: s.drivingMode,
      driverUuid: a.type === "vehicle" ? s.resolveDriver().actor?.uuid : undefined,
      independent: a.type === "pc" && !screen() && !a.advancementGate().linked,
      messageMode: mode(),
    };
  },
  inventory(doc) {
    const row = doc as unknown as Row;
    const { rank, stat, checkType, mark, claimed, contents, tier } = row.system;
    return {
      rank,
      effectiveRank: row.system.derived?.rankEffective,
      manaCost: row.system.derived?.manaCostEffective,
      onHotlist: row.system.onHotlist,
      quantity: row.system.quantity,
      slot: row.system.slot,
      cooldown: row.system.cooldown,
      range: row.system.range,
      isAttack: row.system.isAttack,
      favoredClass: row.system.class,
      linkedSkill: row.system.primarySkillId,
      linkedItemIds: row.system.linkedItemIds,
      mobToHit: row.system.derived?.mobToHit,
      damageEffect: row.system.damageEffectId,
      aimingSkill: row.system.aimingSkillId,
      enabled: row.system.enabled,
      stat,
      checkType,
      opposedStat: row.system.opposedStat,
      mark,
      claimed,
      contents: contents?.map(({ name, uuid }) => ({ name, uuid })),
      tier,
      reserved: reserved(row),
    };
  },
  check(_op, input) {
    try {
      validate(input as Input);
      return { status: "eligible" };
    } catch (e) {
      return { status: "ineligible", reason: e instanceof Error ? e.message : "Inspect native sheet." };
    }
  },
  async run(_op, input, valid) {
    if (_op.tool === "inspect_carl_card") {
      const subjectUuid = String(input.subjectUuid);
      const a = actor(subjectUuid);
      const cards = carlCards(subjectUuid, [String(input.messageUuid),
        ...(input.replacementUuid ? [String(input.replacementUuid)] : [])]);
      return { subjectUuid, cards, current: { aiFavor: a.system.aiFavor, pendingLevels: a.system.pendingLevels,
        floor: a.system.floor, skills: a.items.contents.filter(i => ["skill","spell"].includes(i.type))
          .map(i => ({ itemUuid: i.uuid, name: i.name, rank: i.system.rank, mark: i.system.mark })) },
        replacementLink: "unverified", favorSpent: "unknown" };
    }
    return exclusive(id, () => run(input as Input, valid));
  },
};
