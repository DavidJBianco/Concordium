import { test } from "node:test";
import assert from "node:assert/strict";
import { adapter, inspect } from "../dist/systems/CoC7/adapter.js";

const schema = adapter.contract.operations.find((op) => op.tool === "inspect_coc7_card").output;
const actorUuid = "Scene.Yard.Token.Patient.Actor.Traveler";

function fixture(t) {
  const state = {
    as: "CoC7ConCheck",
    actorUuid,
    cardOpen: true,
    stayAlive: false,
    isForced: false,
    isForcedFailure: false,
    isForcedSuccess: false,
    dicePool: { difficulty: 1, rolledDice: [{ rolled: false, baseDie: 0, unitDie: 0 }] },
  };
  const message = {
    id: "Con",
    uuid: "ChatMessage.Con",
    flags: { CoC7: { load: state } },
    whisper: ["Keeper"],
    blind: true,
    rolls: [],
    clone(changes, options) {
      assert.deepEqual(options, { keepId: true });
      const copy = structuredClone(changes["flags.CoC7.load"]);
      return { ...this, flags: { CoC7: { load: copy } } };
    },
  };
  const result = { actorUuid, key: "con", isRolled: false, isPushed: false };
  const saved = globalThis.game;
  t.after(() => {
    if (saved === undefined) delete globalThis.game;
    else globalThis.game = saved;
  });
  globalThis.game = {
    messages: { contents: [message], get: (id) => (id === message.id ? message : undefined) },
    CoC7: {
      messageResults(source) {
        assert.notEqual(source, message);
        const copy = source.flags.CoC7.load;
        assert.deepEqual(
          [copy.as, copy.type, copy.key, copy.actorUuid],
          ["CoC7Check", "characteristic", "con", actorUuid],
        );
        assert.deepEqual(copy.dicePool, state.dicePool);
        assert.equal(copy.isStandby, !state.dicePool.rolledDice[0].rolled);
        assert.equal(copy.allowPush, false);
        assert.equal(copy.rollMode, "blind");
        return [result];
      },
    },
  };
  function roll() {
    state.dicePool.threshold = 60;
    state.dicePool.rolledDice = [{ rolled: true, baseDie: 1, unitDie: 10 }];
    message.rolls = [{ total: 20 }];
    Object.assign(result, { threshold: 60, isRolled: true, total: 10, isExtremeSuccess: true, isSuccess: true });
  }
  return { state, message, result, roll, read: async () => schema.parse(await inspect(message.uuid)) };
}

test("CON cards preserve the exact patient, audience and check purpose across a native roll", async (t) => {
  const { state, message, read, roll } = fixture(t);
  const initial = structuredClone(state);
  const before = await read();
  assert.equal(before.kind, "CoC7ConCheck");
  assert.deepEqual(before.constitution, { purpose: "consciousness" });
  assert.ok(before.pending && before.blind);
  assert.deepEqual(before.whisper, ["Keeper"]);
  const [pending] = before.participants;
  assert.deepEqual(
    [pending.actorUuid, pending.key, pending.rolled, pending.total, pending.threshold, pending.passed],
    [actorUuid, "con", false, null, null, null],
  );
  assert.deepEqual(state, initial);
  state.stayAlive = true;
  const next = await read();
  assert.notEqual(next.revision, before.revision);
  assert.deepEqual(next.constitution, { purpose: "survival" });
  roll();
  const saved = structuredClone(state);
  const done = await read();
  assert.ok(!done.pending && done.blind);
  assert.notEqual(done.revision, next.revision);
  const [row] = done.participants;
  assert.deepEqual(
    [row.actorUuid, row.threshold, row.total, row.grade, row.passed],
    [actorUuid, 60, 10, "extreme", true],
  );
  assert.notEqual(row.total, message.rolls[0].total);
  assert.deepEqual(state, saved);
});

test("A failed survival roll reports CoC7's percentile without declaring the actor dead", async (t) => {
  const { state, result, roll, read } = fixture(t);
  roll();
  state.stayAlive = true;
  state.dicePool.rolledDice[0].baseDie = 10;
  Object.assign(result, { total: 100, isExtremeSuccess: false, isFumble: true, isSuccess: false });
  const card = await read();
  assert.deepEqual(card.constitution, { purpose: "survival" });
  const [row] = card.participants;
  assert.deepEqual([card.pending, row.total, row.grade, row.passed], [false, 100, "fumble", false]);
});

test("CON checks require one unambiguous native pool, purpose and matching result", async (t) => {
  const { state, result, roll, read } = fixture(t);
  roll();
  const saved = structuredClone(state);
  for (const patch of [
    { actorUuid: "" },
    { stayAlive: undefined },
    { stayAlive: "false" },
    { cardOpen: false },
    { isForced: true },
    { isForcedFailure: true },
    { isForcedSuccess: true },
    { isStandby: true },
    ...[
      { difficulty: -1 },
      { setSuccess: true },
      { threshold: undefined },
      { rolledDice: [] },
      { rolledDice: [...state.dicePool.rolledDice, ...state.dicePool.rolledDice] },
      { rolledDice: [{ rolled: true, baseDie: 12, unitDie: 1 }] },
      { rolledDice: [{ rolled: false, baseDie: 0, unitDie: 0 }] },
    ].map((change) => ({ dicePool: { ...state.dicePool, ...change } })),
  ]) {
    Object.assign(state, patch);
    await assert.rejects(read, /Constitution check unconfirmed/);
    for (const key of Object.keys(patch)) delete state[key];
    Object.assign(state, saved);
  }
  const original = { ...result };
  for (const patch of [
    { key: "str" },
    { actorUuid: "Actor.Traveler" },
    { isRolled: false },
    { threshold: 70 },
    { isPushed: true },
    { total: 0 },
    { total: 101 },
    { isSuccess: undefined },
    { isExtremeSuccess: false },
  ]) {
    Object.assign(result, original, patch);
    await assert.rejects(read, /Constitution check unconfirmed/);
  }
  Object.assign(result, original);
  game.CoC7.messageResults = () => [result, result];
  await assert.rejects(read, /Constitution check unconfirmed/);
  game.CoC7.messageResults = () => {
    state.stayAlive = true;
    return [result];
  };
  await assert.rejects(read, /Card changed/);
});
