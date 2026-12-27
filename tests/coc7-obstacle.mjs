import { test } from "node:test";
import assert from "node:assert/strict";
import { adapter, inspect } from "../dist/systems/CoC7/adapter.js";

const operation = adapter.contract.operations.find((op) => op.tool === "inspect_coc7_card");
const messageUuid = "ChatMessage.Footing";
const actorUuid = "Scene.Market.Token.Runner.Actor.Runner";
const token = "Scene.Market.Token.Runner";
const id = (n) => String(n).padStart(16, "0");
const read = async (priorObstacle) => operation.output.parse(await inspect(messageUuid, priorObstacle));

function setup(t) {
  const originals = { game: globalThis.game, foundry: globalThis.foundry };
  t.after(() => {
    for (const [key, value] of Object.entries(originals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const hp = { value: 12 };
  const actor = { uuid: actorUuid, documentName: "Actor", type: "npc", system: { attribs: { hp } } };
  const subject = { uuid: token, documentName: "Token", actor };
  globalThis.foundry = { utils: { fromUuidSync: (key) => (key === token ? subject : undefined) } };
  const person = {
    uuid: id(1),
    name: "Runner",
    docUuid: token,
    dex: 60,
    mov: 8,
    chaser: false,
    active: true,
    speedCheck: { name: "CON", score: 60 },
    currentMovementActions: 1,
    bonusDice: 0,
  };
  const list = [2, 3].map((n) => ({
    uuid: id(n),
    name: "Lane",
    participants: n === 2 ? [person.uuid] : [],
    active: n === 2,
    obstacle: n === 3,
    obstacleDetails: { hazard: n === 3, barrier: false },
  }));
  const item = {
    uuid: "Item.Market",
    name: "Market",
    type: "chase",
    system: {
      started: true,
      vehicle: false,
      participants: [person],
      locations: { list },
      allParticipants: async () => ({
        all: [{ ...person, actions: 1, adjustedMov: 8, tooFast: false, tooSlow: false }],
      }),
    },
  };
  const load = {
    as: "CoC7ChatChaseObstacle",
    chaseUuid: item.uuid,
    participantId: person.uuid,
    locationId: id(3),
    actorUuid,
    closed: false,
    cardResolved: false,
    playerActionDefined: true,
    movePlayer: false,
    totalActionCost: 0,
    totalPlayerDamageTaken: 0,
    targetArmor: "1",
    obstacle: { isBarrier: false, name: "private name" },
  };
  const card = {
    id: "Footing",
    uuid: messageUuid,
    flags: { CoC7: { load } },
    rolls: [],
    whisper: ["Keeper"],
    blind: true,
  };
  globalThis.game = {
    user: { isGM: true },
    system: { id: "CoC7" },
    items: new Map([["Market", item]]),
    messages: { contents: [card], get: (key) => (key === card.id ? card : undefined) },
  };
  function resolve() {
    Object.assign(load, { cardResolved: true, totalActionCost: 2, totalPlayerDamageTaken: 2, movePlayer: true });
    card.rolls.push({ options: { reason: "failedCheckDamage" }, total: 3 });
  }
  function close() {
    Object.assign(load, { closed: true, totalPlayerDamageTaken: 0 });
    list[1].participants.push(list[0].participants.pop());
    person.currentMovementActions = -1;
  }
  return { card, load, hp, resolve, close, subject };
}

test("Obstacle inspection separates pending, resolved and closed cards from actual HP observations", async (t) => {
  const { card, resolve, close, hp } = setup(t);
  const pending = await read();
  assert.ok(pending.pending && pending.blind);
  assert.deepEqual(pending.whisper, ["Keeper"]);
  assert.deepEqual(pending.participants, []);
  assert.equal(pending.obstacle.snapshot.phase, "pending");
  assert.equal(pending.obstacle.snapshot.damageRoll, null);
  resolve();
  const resolved = await read();
  assert.ok(resolved.pending);
  const prior = resolved.obstacle.snapshot;
  assert.equal(prior.phase, "resolved");
  assert.equal(prior.subjectUuid, token);
  assert.equal(prior.actorUuid, actorUuid);
  assert.equal(prior.damage, 2);
  assert.equal(prior.hp, 12);
  assert.equal(prior.actionCost, 2);
  assert.equal(prior.locationId, id(3));
  assert.equal(prior.currentLocationId, id(2));
  assert.notEqual(resolved.revision, pending.revision);
  assert.deepEqual(operation.input.parse({ messageUuid, priorObstacle: prior }).priorObstacle, prior);
  close();
  const before = structuredClone(card);
  const closed = await read(prior);
  assert.equal(closed.pending, false);
  assert.equal(closed.obstacle.snapshot.phase, "closed");
  assert.equal(closed.obstacle.snapshot.damageRoll, 3);
  assert.equal(closed.obstacle.snapshot.damage, 0);
  assert.equal(closed.obstacle.snapshot.currentLocationId, id(3));
  assert.equal(closed.obstacle.snapshot.remainingActions, -1);
  assert.deepEqual(closed.obstacle.comparison, { priorDamage: 2, damageDisappeared: true, priorHp: 12, hpChange: 0 });
  assert.notEqual(closed.revision, resolved.revision);
  assert.equal((await read()).obstacle.comparison, null);
  assert.equal((await read()).revision, closed.revision);
  assert.doesNotMatch(JSON.stringify(closed), /private name|flags|totalPlayerDamageTaken|damageApplied/);
  hp.value = 10;
  const changed = await read(prior);
  assert.equal(changed.obstacle.comparison.hpChange, -2);
  assert.equal(changed.obstacle.comparison.damageDisappeared, true);
  assert.notEqual(changed.revision, closed.revision);
  assert.deepEqual(card, before);
});

test("Unchanged card damage proves no HP result and barrier damage is distinct", async (t) => {
  const { card, hp, load, resolve, close } = setup(t);
  load.obstacle.isBarrier = true;
  const mismatch = await read();
  assert.equal(mismatch.obstacle.routeObstacle, "hazard");
  assert.match(mismatch.warnings[0], /saved route/);
  card.rolls.push({ options: { reason: "obstacleDamage" }, total: 9 });
  assert.equal((await read()).obstacle.snapshot.damageRoll, null);
  resolve();
  const prior = (await read()).obstacle.snapshot;
  close();
  load.totalPlayerDamageTaken = 2;
  hp.value = null;
  const { snapshot, comparison } = (await read(prior)).obstacle;
  assert.equal(snapshot.kind, "barrier");
  assert.equal(snapshot.hp, null);
  assert.equal(comparison.hpChange, null);
  assert.equal(comparison.damageDisappeared, false);
});

test("Reject unrelated observations, ambiguous rolls, unverified links and malformed prior snapshots", async (t) => {
  const { card, load, resolve, close } = setup(t);
  resolve();
  const prior = (await read()).obstacle.snapshot;
  await assert.rejects(read(prior), /resolved snapshot/);
  close();
  for (const edit of [
    { phase: "pending" },
    { messageUuid: "ChatMessage.Other" },
    { actorUuid: "Actor.Runner" },
    { subjectUuid: "Scene.Market.Token.Twin" },
    { chaseUuid: "Item.Other" },
    { participantId: id(8) },
    { locationId: id(8) },
    { damageRoll: 7 },
    { armor: 0 },
    { damage: -1 },
    { flags: {} },
  ])
    await assert.rejects(read({ ...prior, ...edit }), /resolved snapshot/);
  for (const [key, value] of [
    ["locationId", id(8)],
    ["participantId", id(8)],
    ["actorUuid", "Actor.Twin"],
  ]) {
    const saved = load[key];
    load[key] = value;
    await assert.rejects(read(), /original obstacle/);
    load[key] = saved;
  }
  card.rolls.push(card.rolls[0]);
  await assert.rejects(read(), /original obstacle/);
  load.as = "CoC7Check";
  await assert.rejects(read(prior), /prior obstacle/);
});
