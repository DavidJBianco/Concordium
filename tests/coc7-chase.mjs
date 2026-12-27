import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { inspectChase } from "../dist/systems/CoC7/chase.js";
import { chaseOperation } from "../dist/systems/CoC7/chase-contract.js";

const itemUuid = "Item.MillRoad";
const token = "Scene.Mill.Token.Scout";
const actor = token + ".Actor.Scout";
const skill = actor + ".Item.Drive";
const car = "Actor.Van";
const read = () => inspectChase(itemUuid);
const id = (n) => String(n).padStart(16, "0");

const globals = { game: globalThis.game, foundry: globalThis.foundry };
afterEach(() => {
  for (const [key, value] of Object.entries(globals)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

function setup() {
  const pilot = { documentName: "Actor", uuid: actor, type: "character" };
  const docs = new Map([
    [token, { documentName: "Token", uuid: token, actor: pilot }],
    [actor, pilot],
    [car, { documentName: "Actor", uuid: car, type: "vehicle" }],
    [skill, { documentName: "Item", uuid: skill }],
  ]);
  const load = { actorUuid: actor, type: "skill", key: skill, customFlavor: "private roll" };
  const participants = [token, car].map((docUuid, i) => ({
    docUuid,
    uuid: id(i),
    name: i ? "Van" : "Scout",
    chaser: !!i,
    dex: 65,
    mov: 11,
    speedCheck: { name: "Drive Auto", score: 60, checkData: i ? null : { flags: { CoC7: { load } } } },
    currentMovementActions: i ? 2 : -1,
    bonusDice: i,
    active: !!i,
  }));
  const list = ["Yard", "Ramp", "Gate"].map((name, i) => ({
    name,
    uuid: id(i + 10),
    participants: i === 2 ? [] : [id(1 - i)],
    active: i === 0,
    obstacle: i > 0,
    obstacleDetails: { hazard: i === 1, barrier: i === 2, checkName: "private check" },
  }));
  const system = {
    started: true,
    vehicle: true,
    participants,
    locations: { list },
    description: { keeper: "private notes" },
    async allParticipants() {
      return {
        all: participants.map((p) => ({
          ...p,
          adjustedMov: 12,
          actions: 3,
          tooFast: false,
          tooSlow: false,
          rolledSpeedCheck: true,
          rollingSpeedCheck: false,
          speedCheckResult: { value: 8, tooltip: "private roll" },
        })),
      };
    },
  };
  const item = { uuid: itemUuid, name: "Mill Road", type: "chase", system };
  globalThis.game = {
    user: { isGM: true },
    system: { id: "CoC7" },
    items: new Map([["MillRoad", item]]),
  };
  globalThis.foundry = { utils: { fromUuidSync: (uuid) => docs.get(uuid) } };
  return { docs, item, system, participants, list, load };
}

test("Keeper chase inspection preserves native state, exact token and deficit without exposing flags or notes", async () => {
  const { system } = setup();
  const prior = JSON.stringify(system);
  const result = await read();
  assert.deepEqual(chaseOperation.output.parse(result), result);
  assert.ok(chaseOperation.readOnly && result.started && result.vehicle);
  assert.equal(result.itemUuid, itemUuid);
  assert.deepEqual(
    result.locations.map((l) => [l.name, l.obstacle, l.participantIds]),
    [
      ["Yard", "none", [id(1)]],
      ["Ramp", "hazard", [id(0)]],
      ["Gate", "barrier", []],
    ],
  );
  const [scout, van] = result.participants;
  assert.deepEqual(scout, {
    id: id(0),
    name: "Scout",
    role: "prey",
    subjectUuid: token,
    actorUuid: actor,
    vehicleUuid: null,
    dex: 65,
    mov: 11,
    adjustedMov: 12,
    actions: 3,
    remainingActions: -1,
    bonusDice: 0,
    active: false,
    tooFast: false,
    tooSlow: false,
    locationId: id(11),
    speedCheck: { name: "Drive Auto", score: 60, status: "rolled", total: 8 },
  });
  assert.equal(van.vehicleUuid, car);
  assert.ok(van.active && van.role === "chaser");
  assert.doesNotMatch(JSON.stringify(result), /private|checkData|flags|description/);
  result.locations[0].participantIds.pop();
  assert.equal(JSON.stringify(system), prior);
});

test("Unstarted chases keep synthetic participants unplaced and distinguish pending speed checks", async () => {
  const { system, participants, list } = setup();
  system.started = false;
  participants[1].docUuid = null;
  for (const l of list) l.participants = [];
  const prepare = system.allParticipants;
  system.allParticipants = async () => {
    const { all } = await prepare();
    all.forEach((p, i) =>
      Object.assign(p, { rolledSpeedCheck: false, rollingSpeedCheck: !!i, speedCheckResult: { value: "" } }),
    );
    return { all };
  };
  const [first, second] = (await read()).participants;
  assert.equal(first.locationId, null);
  assert.equal(first.speedCheck.status, "unrolled");
  assert.equal(second.speedCheck.status, "pending");
  assert.deepEqual(
    [second.actorUuid, second.subjectUuid, second.vehicleUuid, second.speedCheck.total],
    [null, null, null, null],
  );
});

test("Only a Keeper can inspect an exact world CoC7 Chase Item", async () => {
  const { item } = setup();
  for (const uuid of ["Actor.Pilot.Item.MillRoad", "Compendium.World.Book.Item.MillRoad", "Actor.MillRoad"]) {
    assert.ok(!chaseOperation.input.safeParse({ itemUuid: uuid }).success);
    await assert.rejects(inspectChase(uuid), /world Chase Item/);
  }
  assert.ok(!chaseOperation.input.safeParse({ itemUuid, move: true }).success);
  await assert.rejects(inspectChase("Item.Missing"), /world Chase Item/);
  game.user.isGM = false;
  await assert.rejects(read(), /Keeper/);
  game.user.isGM = true;
  game.system.id = "other";
  await assert.rejects(read(), /Keeper/);
  game.system.id = "CoC7";
  item.type = "weapon";
  await assert.rejects(read(), /world Chase Item/);
});

test("Reject stale subjects, mismatched speed checks and ambiguous positions before preparing participants", async () => {
  for (const change of [
    ({ docs }) => docs.delete(token),
    ({ participants }) => (participants[0].docUuid = "Compendium.World.People.Actor.Scout"),
    ({ load }) => (load.actorUuid = car),
    ({ load }) => (load.key = car + ".Item.Drive"),
    ({ docs }) => docs.delete(skill),
    ({ participants }) => (participants[0].uuid = id(1)),
    ({ participants }) => (participants[0].active = true),
    ({ list }) => (list[0].uuid = id(11)),
    ({ list }) => list[0].participants.push(id(9)),
    ({ list }) => list[0].participants.push(id(0)),
    ({ list }) => list[0].participants.pop(),
    ({ list }) => (list[1].obstacleDetails.barrier = true),
  ]) {
    const fixture = setup();
    change(fixture);
    fixture.system.allParticipants = () => assert.fail("Invalid references reached native lookup");
    await assert.rejects(read(), /Review the chase/);
  }
});

test("Withhold changed chases and private native errors", async () => {
  const { system } = setup();
  const prepare = system.allParticipants;
  system.allParticipants = async () => {
    const data = await prepare();
    system.participants[0].currentMovementActions++;
    return data;
  };
  await assert.rejects(read(), /Chase changed/);
  system.allParticipants = async () => {
    throw Error("private notes");
  };
  await assert.rejects(read(), {
    message: "Unable to read native chase participants. Review the Chase Item in Foundry.",
  });
});

test("Revalidate the same token, actor and owned skill after native preparation", async () => {
  for (const change of [
    (docs) => docs.delete(skill),
    (docs) => docs.set(skill, { ...docs.get(skill) }),
    (docs) => docs.set(token, { ...docs.get(token) }),
    (docs) => (docs.get(token).actor = { ...docs.get(actor) }),
    (docs) => docs.delete(car),
  ]) {
    const { docs, system } = setup();
    const prepare = system.allParticipants;
    system.allParticipants = async () => {
      const prepared = await prepare();
      change(docs);
      return prepared;
    };
    await assert.rejects(read(), /Review the chase/);
  }
});
