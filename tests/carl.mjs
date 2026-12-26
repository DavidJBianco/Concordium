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
