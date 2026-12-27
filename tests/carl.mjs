import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contract,
  setup,
  roll,
  health,
  itemInput,
  advancement,
  reward,
} from "../dist/systems/dungeon-crawler-carl/contract.js";
import { effectiveChecks } from "../dist/shared/systems.js";
const ref = { subjectUuid: "Actor.One", expectedRevision: "fresh" };
test("Carl • require reviewed subjects, explicit units, decisions, constrained links and dice", () => {
  for (const [schema, args] of [
    [
      setup,
      { ...ref, build: { type: "vehicle", speed: 0, driverUuid: "Scene.x.Token.y", drivingTarget: 2, armor: 0 } },
    ],
    [health, { ...ref, change: { kind: "heal", points: 5 } }],
    [health, { ...ref, change: { kind: "damage", points: -1 } }],
    [roll, { ...ref, action: { kind: "drive", driverUuid: "Actor.p" } }],
    [advancement, { ...ref, checkpoint: "session", audience: "public", gmConfirmed: false }],
    [reward, { ...ref, itemUuid: "Actor.x.Item.A", step: "open" }],
    [
      itemInput,
      {
        name: "X",
        img: "icons/bag.svg",
        item: { type: "achievement", contents: [{ name: "Test", uuid: "Actor.hidden.Item.Y" }] },
      },
    ],
    [
      itemInput,
      {
        name: "X",
        img: "icons/bag.svg",
        item: { type: "attack", die: "1d6 + @data", stat: "strength", rank: 1, damageBonus: 0, damageType: "tap" },
      },
    ],
  ])
    assert.equal(schema.safeParse(args).success, false);
  assert.ok(health.safeParse({ ...ref, change: { kind: "heal", slots: 2 } }).success);
});
test("Carl • scoped discovery and driver dependency", () => {
  assert.equal(contract.compatibility("2.0.0", "14.371"), "verified");
  assert.equal(contract.compatibility("2.1.1", "14.371"), "provisional");
  assert.equal(contract.compatibility("3.0.0", "14.371"), undefined);
  assert.equal(contract.compatibility("2.0.0", "13.355"), undefined);
  const action = contract.operations.find((x) => x.tool === "roll_carl_action");
  assert.equal(action.capabilityFor({ action: { kind: "drive", driverUuid: "Actor.p" } }), "vehicles");
  assert.equal(action.capabilityFor({ action: { kind: "skill", itemUuid: "Actor.p.Item.i" } }), "checks");
  assert.equal(
    effectiveChecks(contract, "2.0.0", "14.371", ["vehicles"]).find((x) => x.id === "vehicles").available,
    false,
  );
});

test("Carl • separate raw stats, untrained skills, reviewed opponents and driving modes", () => {
  const accepts = (action) => roll.safeParse({ ...ref, audience: "public", action }).success;
  const opponent = { subjectUuid: "Scene.A.Token.Jo", expectedRevision: "seen", stat: "strength" };
  const arm = { kind: "stat", stat: "strength", opponent };
  const untrained = { ...arm, kind: "untrained", name: "Arm Wrestling" };
  const drive = { kind: "drive", driverUuid: "Actor.Mira" };
  for (const action of [
    arm,
    untrained,
    { kind: "skill", itemUuid: "Actor.One.Item.Talk", opponent },
    ...["stop", "accelerate", "longhaul"].map((maneuver) => ({ ...drive, maneuver })),
  ])
    assert.ok(accepts(action));
  for (const action of [
    { ...arm, opponent: { ...opponent, expectedRevision: undefined } },
    { ...arm, opponent: { ...opponent, stat: "speed" } },
    { ...arm, opponent: { ...opponent, modifier: 4 } },
    { ...arm, itemUuid: "Item.fake" },
    { ...untrained, rank: 1 },
    { ...untrained, name: " " },
    { ...drive, maneuver: "brake" },
    { ...drive, kind: "ram", maneuver: "stop" },
    { ...drive, opponent },
  ])
    assert.equal(accepts(action), false);
});

import { previewHit } from "../dist/systems/dungeon-crawler-carl/damage.js";
import { vehicleValues } from "../dist/systems/dungeon-crawler-carl/vehicle.js";

test("Carl • apply DR once per hit and bypass it for a damaging debuff", () => {
  const small = { kind: "hit", points: 4, portions: [{ type: "cold" }] };
  assert.equal(previewHit(small, 10, 2, 3).after, 10);
  assert.equal(previewHit({ ...small, points: 8 }, 10, 2, 3).after, 8);
  assert.equal(previewHit({ ...small, kind: "debuff" }, 10, 2, 3).after, 9);
  assert.equal(previewHit({ ...small, points: 100 }, 1, 2, 3).after, 0);
  assert.throws(() => previewHit(small, 10, 2, 0), /Health Bar/);
});

test("Carl • area reductions, mixed defense order, and ambiguous splits", () => {
  const mix = {
    kind: "hit",
    points: 88,
    divisor: 4,
    portions: [
      { type: "ice", immune: true },
      { type: "fire", resistant: true },
    ],
  };
  const r = previewHit(mix, 10, 2, 3);
  assert.deepEqual([r.incoming, r.absorbed, r.effective, r.after], [22, 2, 5, 9]);
  assert.deepEqual(
    r.parts.map((p) => p.points),
    [0, 5],
  );
  assert.equal(previewHit({ ...mix, portions: [{ type: "acid", vulnerable: true }] }, 10, 2, 4).after, 0);
  assert.throws(() => previewHit(mix, 10, 1, 3), /Uneven split/);
  assert.throws(() => previewHit({ ...mix, portions: [{ type: "ice" }, { type: "ICE" }] }, 10, 2, 3), /once/);
});

test("Carl • preview has no write authority, loss requires a reviewed event", () => {
  const preview = contract.operations.find((o) => o.tool === "preview_carl_damage");
  assert.equal(preview.readOnly, true);
  const packet = { kind: "debuff", points: 5, portions: [{ type: "acid" }] };
  assert.ok(preview.input.safeParse({ ...ref, preview: packet }).success);
  assert.equal(health.safeParse({ ...ref, preview: packet }).success, false);
  assert.equal(health.safeParse({ ...ref, change: packet }).success, false);
  const reviewed = { ...packet, expectedAfter: 0, eventId: crypto.randomUUID() };
  assert.ok(health.safeParse({ ...ref, change: reviewed }).success);
  for (const bad of [{ divisor: 3 }, { points: -1 }, { eventId: "" }, { portions: [] }, { failedConCheck: false }]) {
    assert.equal(health.safeParse({ ...ref, change: { ...reviewed, ...bad } }).success, false);
  }
});

test("Carl • use current Move and separate a confirmed collision from its check", () => {
  assert.deepEqual(vehicleValues(4, 50), {
    stopDifficulty: 20,
    moveBonus: 5,
    ramDice: 9,
    capacity: 10,
    pointsPerSlot: 4,
  });
  assert.equal(vehicleValues(3, 25).moveBonus, 2);
  assert.throws(() => vehicleValues(0, 50));
  const action = { kind: "ramDamage", driverUuid: "Actor.Driver", move: 50 };
  const accepts = (overrides) =>
    roll.safeParse({ ...ref, audience: "gm", action: { ...action, ...overrides } }).success;
  assert.equal(accepts({}), false);
  assert.equal(accepts({ confirmedHit: true }), true);
  assert.equal(accepts({ confirmedHit: true, move: 0 }), false);
  assert.equal(accepts({ confirmedHit: true, nativeRules: true }), false);
});

test("Carl • provisional inspection cannot copy unreleased rewards through the generic grant", async (t) => {
  const { activate, deactivate, probe, itemAdapter } = await import("../dist/module/adapters.js");
  const { handleSession } = await import("../dist/module/session.js");
  const actor = {
    uuid: "Actor.One",
    documentName: "Actor",
    async createEmbeddedDocuments() {
      assert.fail("unexpected grant");
    },
  };
  const item = { uuid: "Item.One", documentName: "Item", toObject: () => ({ type: "lootBox", system: {} }) };
  const previous = globalThis.game;
  t.after(() => {
    deactivate();
    globalThis.game = previous;
  });
  globalThis.game = {
    version: "14.371",
    system: { id: contract.id, version: "2.1.1" },
    user: { id: "gm", isGM: true },
    world: { id: "test" },
    settings: { get: () => null },
    collections: new Map([
      ["Actor", new Map([["One", actor]])],
      ["Item", new Map([["One", item]])],
    ]),
  };
  const offer = probe();
  assert.equal(offer.id, contract.id);
  activate(offer);
  assert.equal(itemAdapter(), undefined);
  const request = { action: "give_actor_item", actorUuid: actor.uuid, itemUuid: item.uuid };
  await assert.rejects(handleSession(request), /releaseContents/);
  await assert.rejects(
    handleSession({ ...request, overrides: { releaseContents: true } }),
    /does not support item overrides/,
  );
  activate(undefined);
  await assert.rejects(handleSession(request), /releaseContents/);
});
