import assert from "node:assert/strict";
import { test } from "node:test";
import { handleWorldCommand } from "../dist/module/documents.js";

function fixture() {
  const scene = { uuid: "Scene.yard" };
  const calls = [];
  const combat = {
    uuid: "Combat.test", documentName: "Combat", scene, started: false, active: false,
    round: 0, turn: null, turns: [{ uuid: "Combat.test.Combatant.hero", initiative: 11 }],
    async activate() { calls.push("activate"); this.active = true; },
    async startCombat() { calls.push("start"); this.started = true; this.round = 1; this.turn = 0; },
    async nextTurn() { calls.push("next"); },
  };
  globalThis.game = { collections: new Map([["Combat", new Map([["test", combat]])]]) };
  globalThis.canvas = { scene };
  const act = name => handleWorldCommand({ action: "invoke_action", name, combatUuid: combat.uuid });
  return { act, combat, calls };
}

test("starting round one activates the staged encounter first and never restarts it", async () => {
  const { act, calls } = fixture();
  const { data } = await act("combat.start");
  assert.deepEqual([data.active, data.started, data.round, data.turn], [true, true, 1, 0]);
  await assert.rejects(act("combat.start"), /already started/);
  await act("combat.next_turn");
  assert.deepEqual(calls, ["activate", "start", "next"]);
});

test("a different scene, failed activation or an inactive tracker cannot advance combat", async () => {
  const { act, combat, calls } = fixture();
  canvas.scene = { uuid: "Scene.other" };
  await assert.rejects(act("combat.start"), /scene/);
  assert.deepEqual(calls, []);
  canvas.scene = combat.scene;
  combat.activate = async () => {};
  await assert.rejects(act("combat.start"), /activation/);
  combat.started = true;
  await assert.rejects(act("combat.next_turn"), /active/);
  assert.deepEqual(calls, []);
});

test("active, unlinked encounters can start without reactivating", async () => {
  const { act, combat, calls } = fixture();
  combat.active = true;
  combat.scene = null;
  await act("combat.start");
  assert.deepEqual(calls, ["start"]);
});
