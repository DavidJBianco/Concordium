import { z } from "zod";
import { inspectChase } from "./chase.js";
import { obstacleSnapshot, type ObstacleSnapshot } from "./obstacle-contract.js";

interface Message {
  uuid: string;
  flags: { CoC7?: { load?: { as: string } } };
  rolls?: { options?: { reason?: string }; total?: number }[];
}
interface Subject {
  uuid: string;
  documentName: string;
  actor?: Subject;
  system?: { attribs?: { hp?: { value?: number } } };
}
declare const foundry: { utils: { fromUuidSync(uuid: string): Subject | undefined } };

const nativeCard = z.object({
  ...obstacleSnapshot.pick({ chaseUuid: true, participantId: true, locationId: true, actorUuid: true }).shape,
  cardResolved: z.boolean(),
  closed: z.boolean(),
  playerActionDefined: z.boolean(),
  movePlayer: z.boolean(),
  totalActionCost: z.int().nonnegative(),
  totalPlayerDamageTaken: z.int().nonnegative(),
  targetArmor: obstacleSnapshot.shape.armor,
  obstacle: z.object({ isBarrier: z.boolean() }),
});

function unconfirmed(): never {
  throw Error("Review the original obstacle card, participant and location on the Chase Item.");
}

function currentHp(subjectUuid: string | null, actorUuid: string | null) {
  if (!subjectUuid) return null;
  const doc = foundry.utils.fromUuidSync(subjectUuid);
  const actor = doc?.documentName === "Token" ? doc.actor : doc;
  if (doc?.uuid !== subjectUuid || !actor || actor.uuid !== actorUuid) unconfirmed();
  return actor.system?.attribs?.hp?.value ?? null;
}

function compare(snapshot: ObstacleSnapshot, prior: unknown) {
  if (prior === undefined) return null;
  const parsed = obstacleSnapshot.safeParse(prior);
  const keys = [
    "messageUuid",
    "chaseUuid",
    "participantId",
    "locationId",
    "subjectUuid",
    "actorUuid",
    "kind",
    "damageRoll",
    "armor",
  ] as const;
  if (
    !parsed.success ||
    parsed.data.phase !== "resolved" ||
    snapshot.phase !== "closed" ||
    keys.some((key) => parsed.data[key] !== snapshot[key]) ||
    (parsed.data.damage > 0 && (snapshot.damageRoll === null || parsed.data.damage > snapshot.damageRoll))
  )
    throw Error("Compare the resolved snapshot of this exact obstacle with its closed card.");
  const { damage, hp } = parsed.data;
  // The caller supplies the earlier observation. Neither a card value nor a net HP change
  // establishes that the system applied (or failed to apply) a particular injury.
  return {
    priorDamage: damage,
    damageDisappeared: damage > 0 && snapshot.damage === 0,
    priorHp: hp,
    hpChange: hp === null || snapshot.hp === null ? null : snapshot.hp - hp,
  };
}

export async function obstacleState(m: Message, prior?: unknown) {
  const load = m.flags.CoC7?.load;
  if (load?.as !== "CoC7ChatChaseObstacle") {
    if (prior !== undefined) throw Error("A prior obstacle snapshot requires the original chase obstacle card.");
    return;
  }
  const parsed = nativeCard.safeParse(load);
  if (!parsed.success) unconfirmed();
  const s = parsed.data;
  const chase = await inspectChase(s.chaseUuid);
  const location = chase.locations.find((l) => l.id === s.locationId);
  const participant = chase.participants.find((p) => p.id === s.participantId);
  if (
    !participant ||
    !location ||
    (s.actorUuid !== participant.actorUuid && s.actorUuid !== participant.subjectUuid) ||
    (s.closed && !s.cardResolved)
  )
    unconfirmed();

  // Native validation can leave the original roll in chat while the displayed damage drops to zero.
  // Use only the failure-damage roll. Damage to the barrier is a different roll.
  const rolls = m.rolls?.filter((r) => r.options?.reason === "failedCheckDamage") ?? [];
  if (rolls.length > 1 || (rolls.length && !Number.isFinite(rolls[0].total))) unconfirmed();
  const result = obstacleSnapshot.safeParse({
    messageUuid: m.uuid,
    chaseUuid: s.chaseUuid,
    participantId: participant.id,
    locationId: s.locationId,
    subjectUuid: participant.subjectUuid,
    actorUuid: participant.actorUuid,
    phase: s.closed ? "closed" : s.cardResolved ? "resolved" : "pending",
    kind: s.obstacle.isBarrier ? "barrier" : "hazard",
    requested: s.playerActionDefined,
    actionCost: s.totalActionCost,
    move: s.movePlayer,
    damageRoll: rolls[0]?.total ?? null,
    armor: s.targetArmor,
    damage: s.totalPlayerDamageTaken,
    currentLocationId: participant.locationId,
    remainingActions: participant.remainingActions,
    hp: currentHp(participant.subjectUuid, participant.actorUuid),
  });
  if (!result.success) unconfirmed();
  return { snapshot: result.data, routeObstacle: location.obstacle, comparison: compare(result.data, prior) };
}
