import type { z } from "zod";
import type { damage, ranged } from "./combat-contract.js";
import type { CardParticipant } from "./contract.js";

interface State {
  as: string;
  actorUuid?: string;
  targetUuid?: string;
  attackerUuid?: string;
  participant?: number;
  itemUuid?: string;
  damageMessageId?: string;
  attackerMessageId?: string;
  targetMessageId?: string;
  responded?: boolean;
  rollDamage?: boolean;
  ignoreArmor?: boolean;
  isCritical?: boolean;
  isImpale?: boolean;
  isDamageInflicted?: boolean;
  targetArmor?: string | number;
  aiming?: boolean;
  multipleShots?: boolean;
  burst?: boolean;
  fullAuto?: boolean;
  weaponRolled?: boolean;
  badConsequence?: boolean;
  targets?: {
    uuid?: string;
    active: boolean;
    poolKeys: string[];
    baseRange?: boolean;
    longRange?: boolean;
    extremeRange?: boolean;
    outOfRange?: boolean;
  }[];
  shots?: {
    targetUuid?: string;
    bulletsShot: number;
    transitBullets: number;
    dicePool: { difficulty: number; malfunctionThreshold?: number };
  }[];
  damageRolled?: boolean;
  damageDealt?: boolean;
  damage?: { targetUuid?: string; parts: { total: number }[]; dealt: boolean }[];
}
interface Message {
  id: string;
  uuid: string;
  flags: { CoC7?: { load?: State } };
  rolls?: { total?: number }[];
}
interface Detail {
  damage?: z.infer<typeof damage>;
  ranged?: z.infer<typeof ranged>;
  damageMessageUuid?: string | null;
  pending?: boolean;
}
const flags = (m: Message) => m.flags.CoC7?.load;
const melee = "CoC7ChatCombatMelee";
const harm = "CoC7ChatDamage";
const firearm = "CoC7ChatCombatRanged";

export function rangedTarget(s: State, uuid: string) {
  return s.as === firearm && Array.isArray(s.targets) && s.targets.some((t) => t?.uuid === uuid);
}
export function shotDifficulty(s: State, index: number) {
  return s.as === firearm ? s.shots?.[index]?.dicePool?.difficulty : undefined;
}

// CoC7 stores no reverse ID on damage. A defending player can update their
// own card without permission to attach the damage ID to the NPC's attack.
// Require one consistent exchange. A superior Fight Back reverses the weapon
// and damage recipient. A Dodge may also reverse the labels without a hit.
function exchange(m: Message, messages: Message[]) {
  const d = flags(m);
  if (d?.as !== harm) return;
  const references = messages.filter((other) => {
    const s = flags(other);
    return s?.as === melee && s.damageMessageId === m.id;
  });
  const direct = references.find((ref) => flags(ref)?.participant === 0);
  const defense = references.find((ref) => flags(ref)?.participant === 1);
  if (references.length !== Number(!!direct) + Number(!!defense)) return;
  const attackId = defense && flags(defense)?.attackerMessageId;
  const attack = direct ?? (attackId && messages.find((ref) => ref.id === attackId));
  if (!attack) return;
  const a = flags(attack)!;
  if (a?.as !== melee || a.participant !== 0 || (a.damageMessageId && a.damageMessageId !== m.id)) return;
  if (!a.actorUuid || a.attackerUuid !== a.actorUuid) return;
  if (defense) {
    const b = flags(defense)!;
    if (
      !b.responded ||
      a.targetMessageId !== defense.id ||
      b.attackerMessageId !== attack.id ||
      b.attackerUuid !== a.attackerUuid ||
      b.targetUuid !== a.targetUuid ||
      !b.actorUuid ||
      b.actorUuid !== a.targetUuid
    )
      return;
  } else if (a.targetMessageId) return;
  if (!d.rollDamage) {
    // A no-winner result can omit either label. Any labels that are
    // present must describe the same pair in one consistent direction.
    const matches = (from?: string, to?: string) =>
      (!d.attackerUuid || d.attackerUuid === from) && (!d.targetUuid || d.targetUuid === to);
    if (!matches(a.attackerUuid, a.targetUuid) && !(defense && matches(a.targetUuid, a.attackerUuid))) return;
  } else {
    const source = defense && d.attackerUuid === a.targetUuid ? flags(defense)! : a;
    if (
      d.attackerUuid !== source.actorUuid ||
      !d.itemUuid ||
      d.itemUuid !== source.itemUuid ||
      (d.targetUuid || null) !== ((source === a ? a.targetUuid : a.attackerUuid) || null)
    )
      return;
  }
  return { attack, defense };
}

function readDamage(m: Message, s: State, messages: Message[]): Detail {
  if (
    typeof s.rollDamage !== "boolean" ||
    typeof s.isDamageInflicted !== "boolean" ||
    typeof s.ignoreArmor !== "boolean" ||
    typeof s.isCritical !== "boolean" ||
    typeof s.isImpale !== "boolean" ||
    (s.isDamageInflicted && !s.rollDamage)
  )
    throw Error("Review this damage card in Foundry.");
  const pair = exchange(m, messages);
  return {
    pending: s.rollDamage && !s.isDamageInflicted,
    damage: {
      attackMessageUuid: pair?.attack.uuid ?? null,
      defenseMessageUuid: pair?.defense?.uuid ?? null,
      sourceUuid: s.rollDamage ? s.attackerUuid || null : null,
      recipientUuid: s.rollDamage ? s.targetUuid || null : null,
      itemUuid: s.rollDamage ? s.itemUuid || null : null,
      rollDamage: s.rollDamage,
      critical: s.isCritical,
      impale: s.isImpale,
      armor: s.targetArmor ?? null,
      ignoreArmor: s.ignoreArmor,
      rolledTotal: m.rolls?.[0]?.total ?? null,
      applied: s.isDamageInflicted,
    },
  };
}

function readRanged(s: State, rows: CardParticipant[]): Detail {
  if (
    !s.actorUuid ||
    !s.itemUuid ||
    !Array.isArray(s.targets) ||
    !Array.isArray(s.shots) ||
    !Array.isArray(s.damage) ||
    typeof s.weaponRolled !== "boolean" ||
    typeof s.damageRolled !== "boolean" ||
    typeof s.damageDealt !== "boolean" ||
    typeof s.aiming !== "boolean" ||
    typeof s.multipleShots !== "boolean" ||
    typeof s.fullAuto !== "boolean" ||
    typeof s.burst !== "boolean" ||
    rows.length !== s.shots.length ||
    rows.some((p) => p.actorUuid !== s.actorUuid || p.key !== s.itemUuid)
  )
    throw Error("Review these shots in Foundry.");
  const shots = s.shots.map((shot, index) => {
    const threshold = Number(shot.dicePool.malfunctionThreshold);
    const row = rows[index];
    return {
      targetUuid: shot.targetUuid || null,
      bullets: shot.bulletsShot,
      transitBullets: shot.transitBullets,
      malfunction: !row.rolled || row.total === null ? null : threshold > 0 && row.total >= threshold,
    };
  });
  // The native roll loop can stop at a malfunction, leaving queued shots
  // unrolled. Preserve their positions without requesting more rolls.
  const stop = shots.findIndex((shot) => shot.malfunction);
  const unresolved = rows.some((row, i) =>
    row.rolled ? row.total === null || row.passed === null || (stop >= 0 && i > stop) : stop < 0 || i < stop,
  );
  // Native damage entries follow successful shots, with one or more parts
  // per entry. A card-level flag cannot confirm a missing target's damage.
  const hits = shots.filter((shot, i) => rows[i].passed && shot.bullets > 0 && !shot.malfunction);
  const incompleteDamage =
    hits.length !== s.damage.length ||
    (hits.length > 0 && (!s.damageRolled || !s.damageDealt)) ||
    s.damage.some((d, i) => !d.dealt || !d.parts.length || (d.targetUuid || null) !== hits[i].targetUuid);
  return {
    pending: !s.weaponRolled || !rows.length || unresolved || incompleteDamage,
    ranged: {
      actorUuid: s.actorUuid,
      itemUuid: s.itemUuid,
      aiming: s.aiming,
      multipleShots: s.multipleShots,
      burst: s.burst,
      fullAuto: s.fullAuto,
      weaponRolled: s.weaponRolled,
      badConsequence: !!s.badConsequence,
      targets: s.targets.map((t) => ({
        targetUuid: t.uuid || null,
        active: t.active,
        range: t.poolKeys.includes("pointBlankRange")
          ? "pointBlank"
          : t.baseRange
            ? "base"
            : t.longRange
              ? "long"
              : t.extremeRange
                ? "extreme"
                : t.outOfRange
                  ? "out"
                  : "unknown",
        poolKeys: [...t.poolKeys],
      })),
      shots,
      damageRolled: s.damageRolled,
      damageDealt: s.damageDealt,
      damage: s.damage.map((d) => ({
        targetUuid: d.targetUuid || null,
        totals: d.parts.map((part) => part.total),
        dealt: d.dealt,
      })),
    },
  };
}

export function combatState(m: Message, messages: Message[], rows: CardParticipant[]): Detail {
  const s = flags(m);
  if (s?.as === harm) return readDamage(m, s, messages);
  if (s?.as === firearm) return readRanged(s, rows);
  if (s?.as !== melee) return {};
  const defense = s.participant === 0 && s.targetMessageId && messages.find((ref) => ref.id === s.targetMessageId);
  const id = s.damageMessageId || (defense && flags(defense)?.damageMessageId);
  const damage = id && messages.find((other) => other.id === id);
  const pair = damage && exchange(damage, messages);
  return { damageMessageUuid: damage && pair && (pair.attack === m || pair.defense === m) ? damage.uuid : null };
}
