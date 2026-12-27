import { chaseOperation, type ChaseState } from "./chase-contract.js";

interface Participant {
  uuid: string;
  docUuid?: string | null;
  name: string;
  chaser: boolean;
  dex: number;
  mov: number;
  speedCheck: {
    name: string;
    score: number;
    checkData?: { flags?: { CoC7?: { load?: { actorUuid?: string; type?: string; key?: string } } } };
  };
  currentMovementActions: number;
  bonusDice: number;
  active: boolean;
}
interface Prepared extends Participant {
  adjustedMov: number;
  actions: number;
  tooFast: boolean;
  tooSlow: boolean;
  rolledSpeedCheck: boolean;
  rollingSpeedCheck: boolean;
  speedCheckResult: { value: number };
}
interface Location {
  uuid: string;
  name: string;
  active: boolean;
  participants: string[];
  obstacle: boolean;
  obstacleDetails: { hazard: boolean; barrier: boolean };
}
interface Chase {
  uuid: string;
  name: string;
  type: string;
  system: {
    started: boolean;
    vehicle: boolean;
    participants: Participant[];
    locations: { list: Location[] };
    allParticipants(): Promise<{ all: Prepared[] }>;
  };
}
interface Subject {
  uuid: string;
  documentName: string;
  type: string;
  actor?: Subject;
}
declare const game: {
  user: { isGM: boolean };
  system: { id: string };
  items: { get(id: string): Chase | undefined };
};
declare const foundry: { utils: { fromUuidSync(uuid: string): Subject | undefined } };

function requireState(valid: unknown): asserts valid {
  if (!valid) throw Error("Review the chase participants, speed checks and locations in Foundry.");
}

// Restrict the system's native participant lookup to world actors and exact scene tokens.
// A driver in a vehicle chase is still a person. Never infer a car from the driver's name or notes.
function references(p: Participant) {
  const subjectUuid = p.docUuid || null;
  let doc: Subject | undefined;
  let actor: Subject | undefined;
  let skill: Subject | undefined;
  if (subjectUuid) {
    requireState(/^(?:Actor\.[\w-]+|Scene\.[\w-]+\.Token\.[\w-]+(?:\.Actor\.[\w-]+)?)$/.test(subjectUuid));
    doc = foundry.utils.fromUuidSync(subjectUuid);
    requireState(doc?.uuid === subjectUuid);
    actor = doc.documentName === "Token" ? doc.actor : doc;
    requireState(actor?.documentName === "Actor" && ["character", "npc", "creature", "vehicle"].includes(actor.type));
  }
  const load = p.speedCheck.checkData?.flags?.CoC7?.load;
  if (load?.actorUuid) requireState(load.actorUuid === subjectUuid || load.actorUuid === actor?.uuid);
  if (load?.type === "skill" || load?.type === "item") {
    const key = load.key;
    requireState(
      actor && key && key.startsWith(actor.uuid + ".Item.") && /^[\w-]+$/.test(key.slice(actor.uuid.length + 6)),
    );
    skill = foundry.utils.fromUuidSync(key);
    requireState(skill?.documentName === "Item" && skill.uuid === key);
  }
  const actorUuid = actor?.uuid ?? null;
  return {
    doc,
    actor,
    skill,
    ids: { subjectUuid, actorUuid, vehicleUuid: actor?.type === "vehicle" ? actorUuid : null },
  };
}

function route(rows: Location[], ids: Set<string>) {
  const occupied = new Map<string, string>();
  requireState(new Set(rows.map((l) => l.uuid)).size === rows.length);
  const locations = rows.map((l): ChaseState["locations"][number] => {
    for (const id of l.participants) {
      requireState(ids.has(id) && !occupied.has(id));
      occupied.set(id, l.uuid);
    }
    const { barrier, hazard } = l.obstacleDetails;
    requireState(!l.obstacle || !(barrier && hazard));
    return {
      id: l.uuid,
      name: l.name,
      active: l.active,
      participantIds: [...l.participants],
      obstacle: !l.obstacle ? "none" : barrier ? "barrier" : hazard ? "hazard" : "unspecified",
    };
  });
  return { locations, occupied };
}

export async function inspectChase(itemUuid: string): Promise<ChaseState> {
  if (game.system.id !== "CoC7" || !game.user.isGM) throw Error("Use the CoC7 Keeper session.");
  const item = chaseOperation.input.safeParse({ itemUuid }).success && game.items.get(itemUuid.slice(5));
  if (!item || item.uuid !== itemUuid || item.type !== "chase") throw Error("Select a world Chase Item.");
  const s = item.system;
  const snapshot = JSON.stringify(s);
  const ids = new Set(s.participants.map((p) => p.uuid));
  requireState(ids.size === s.participants.length && s.participants.filter((p) => p.active).length <= 1);
  // Use persisted locations only. CoC7 generates temporary starting positions while preparing a chase.
  const { locations, occupied } = route(s.locations.list, ids);
  requireState(!s.started || occupied.size === ids.size);
  const refs = s.participants.map(references);
  // Read the system's MOV adjustments, qualification and action budgets without rolling or advancing.
  let rows: Prepared[];
  try {
    rows = (await s.allParticipants()).all;
  } catch {
    throw Error("Unable to read native chase participants. Review the Chase Item in Foundry.");
  }
  if (game.items.get(itemUuid.slice(5)) !== item || snapshot !== JSON.stringify(item.system))
    throw Error("Chase changed. Inspect it again.");
  requireState(rows.length === ids.size);
  const participants = rows.map((p, i): ChaseState["participants"][number] => {
    requireState(p.uuid === s.participants[i].uuid && p.docUuid === s.participants[i].docUuid);
    // Participant preparation awaits native data. A token can change actors or lose a skill
    // without changing the Chase Item itself.
    const current = references(s.participants[i]);
    const prior = refs[i];
    requireState(current.doc === prior.doc && current.actor === prior.actor && current.skill === prior.skill);
    return {
      id: p.uuid,
      name: p.name,
      role: p.chaser ? "chaser" : "prey",
      ...current.ids,
      dex: p.dex,
      mov: p.mov,
      adjustedMov: p.adjustedMov,
      speedCheck: {
        name: p.speedCheck.name,
        score: p.speedCheck.score,
        status: p.rolledSpeedCheck ? "rolled" : p.rollingSpeedCheck ? "pending" : "unrolled",
        total: p.rolledSpeedCheck ? p.speedCheckResult.value : null,
      },
      actions: p.actions,
      remainingActions: p.currentMovementActions,
      bonusDice: p.bonusDice,
      active: p.active,
      tooFast: p.tooFast,
      tooSlow: p.tooSlow,
      locationId: occupied.get(p.uuid) ?? null,
    };
  });
  const result = chaseOperation.output.safeParse({
    itemUuid,
    name: item.name,
    started: s.started,
    vehicle: s.vehicle,
    participants,
    locations,
  });
  requireState(result.success);
  return result.data;
}
