import assert from "node:assert/strict";
import { test } from "node:test";
import { behind, chooseArea, gridPoints } from "../dist/module/area.js";
import { contract } from "../dist/systems/dnd5e/contract.js";
import { previewInput } from "../dist/systems/dnd5e/template-contract.js";
import { effectiveChecks, permittedOperations } from "../dist/shared/systems.js";

const empty = { prefer: [], require: [], avoid: [], protect: [] };
const points = [0, 1, 2, 3].map((x) => ({ x, y: 0 }));

test("behind uses the caster-to-anchor direction and exact distance before pixel rounding", () => {
  assert.deepEqual(behind({ x: 10, y: 10 }, { x: 7, y: 6 }, 100), { x: -53, y: -74 });
  assert.throws(() => behind(points[0], points[0], 1), /ambiguous/);
  assert.deepEqual(behind(points[1], points[1], 0), points[1]);
});

test("search respects padded scene bounds and scans both square centers and intersections", () => {
  const grid = [...gridPoints({ x: 300, y: 200, width: 200, height: 100 }, 100, { x: 350, y: 250 }, 100)];
  assert.deepEqual(grid, [
    { x: 350, y: 250 },
    { x: 450, y: 250 },
    { x: 300, y: 200 },
    { x: 400, y: 200 },
  ]);
});

test("hard exclusions beat more hits, then collateral and distance break ties", () => {
  const rows = [
    ["a", "b", "c", "ally"],
    ["a", "b", "neutral"],
    ["a", "b"],
    ["a", "b"],
  ];
  const goals = { ...empty, prefer: ["a", "b", "c"], avoid: ["ally"] };
  const best = chooseArea(points, goals, (p) => ({ inside: rows[p.x], distance: 10 - p.x }));
  assert.deepEqual(best.center, points[3]);
  assert.equal(best.hits, 2);
  assert.deepEqual(best.collateral, []);
  assert.throws(
    () => chooseArea(points, { ...goals, require: ["c"] }, (p) => ({ inside: rows[p.x], distance: 5 })),
    /No legal/,
  );
  assert.throws(() => chooseArea(points, goals, () => undefined), /No legal/);
});

test("candidate protections allow more hits but lose ties to a clean area", () => {
  const goals = { ...empty, prefer: ["a", "b"] };
  const rows = [
    { inside: ["a"], distance: 1 },
    { inside: ["a", "b", "ally"], protected: ["ally"], distance: 2 },
    { inside: ["a", "b"], distance: 3 },
  ];
  const search = (n) => chooseArea(points.slice(0, n), goals, (p) => rows[p.x]);
  assert.deepEqual(search(2).affected, ["a", "b"]);
  assert.deepEqual(search(2).protected, ["ally"]);
  assert.deepEqual(search(2).collateral, []);
  assert.deepEqual(search(3).center, points[2]);
  assert.deepEqual(search(3).protected, []);
  assert.equal(chooseArea(points.slice(0, 2), { ...goals, avoid: ["ally"] }, (p) => rows[p.x]).hits, 1);
});

test("protection requires actual coverage and preserves the physical template", () => {
  const area = chooseArea(points, { ...empty, require: ["a"], protect: ["ally"] }, (p) => ({
    inside: p.x ? ["a", "ally"] : ["a"],
    distance: p.x,
  }));
  assert.deepEqual(area.center, points[1]);
  assert.deepEqual(area.inside, ["a", "ally"]);
  assert.deepEqual(area.affected, ["a"]);
  assert.throws(
    () => chooseArea(points, { ...empty, protect: ["ally"] }, () => ({ inside: ["a"], distance: 1 })),
    /No legal/,
  );
});

test("template contracts reject unresolved names, duplicates, extra overrides and arbitrary protection on apply", () => {
  const subjectUuid = "Scene.map.Token.mage";
  const input = {
    subjectUuid,
    itemUuid: "Actor.mage.Item.fire",
    activityId: "save",
    spellSlot: "spell3",
    placement: { kind: "optimize" },
  };
  assert.deepEqual(previewInput.parse(input).avoid, []);
  assert.deepEqual(previewInput.parse(input).spare, []);
  for (const patch of [
    { avoid: ["Mira"] },
    { prefer: [subjectUuid, subjectUuid] },
    { radius: 100 },
    { placement: { kind: "point", x: 3 } },
  ])
    assert.throws(() => previewInput.parse({ ...input, ...patch }));
  const op = contract.operations.find((o) => o.tool === "cast_template");
  assert.throws(() => op.input.parse({ subjectUuid, planId: "plan", protect: [subjectUuid] }));
  assert.equal(op.progress({ status: "unknown", messageUuid: "ChatMessage.m" }).status, "unknown");
});

test("missing native dependencies disable directed placement without suppressing manual use", () => {
  const available = effectiveChecks(
    contract,
    "6.1.2",
    "14.371",
    Object.keys(contract.checks).filter((c) => c !== "linked_damage"),
  )
    .filter((c) => c.available)
    .map((c) => c.id);
  const tools = permittedOperations(contract, "verified", available).map((op) => op.tool);
  assert.ok(tools.includes("use_activity"));
  assert.ok(!tools.includes("cast_template") && !tools.includes("preview_template"));
});
