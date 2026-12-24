import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewCharacter } from "../dist/systems/dnd5e/review.js";
import { reviewInput, reviewOutput } from "../dist/systems/dnd5e/review-contract.js";
import { contract } from "../dist/systems/dnd5e/contract.js";
import { effectiveChecks, permittedOperations } from "../dist/shared/systems.js";
import { startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

const subjectUuid = "Actor.draft";
const target = { kind: "ability", key: "int", value: 18 };
const verify = { phase: "verify", subjectUuid, expectedRevision: 5, goals: [target] };
const sourceUuid = "Compendium.example.origins.Item.sage";
const addition = { sourceUuid };
const plan = { ...verify, phase: "plan", proposal: { sources: [addition] } };
function fixture() {
  const system = {
    abilities: { int: { value: 16, max: 20 } },
    skills: { arc: { value: 2 } },
    spells: { spell3: { value: 1 } },
    details: { level: 0 },
  };
  const actor = {
    uuid: subjectUuid,
    id: "draft",
    documentName: "Actor",
    type: "character",
    _stats: { modifiedTime: 5 },
    items: { contents: [] },
    system,
    toObject: () => ({ system: structuredClone(system) }),
  };
  const config = { fixed: { int: 0, wis: 0, str: 0 }, points: 2, cap: 2, locked: ["str"] };
  const steps = [
    { type: "AbilityScoreImprovement", id: "choice", level: 0, toObject: () => ({ configuration: config }) },
    {
      type: "ItemGrant",
      id: "optional",
      level: 0,
      toObject: () => ({ configuration: { items: [{ uuid: "Item.a", optional: true }] } }),
    },
    { type: "ItemGrant", id: "future", level: 8, toObject: () => ({ configuration: { items: [{ uuid: "Item.b" }] } }) },
  ];
  const source = { uuid: sourceUuid, documentName: "Item", type: "background", system: { advancement: steps } };
  const pack = { visible: true, documentName: "Item" };
  const actors = new Map([["draft", actor]]);
  globalThis.game ??= {};
  Object.assign(game, { packs: new Map([["example.origins", pack]]), collections: new Map([["Actor", actors]]) });
  globalThis.foundry = {
    applications: { ...globalThis.foundry?.applications, instances: new Map() },
    utils: { fromUuid: async () => source },
  };
  const review = async (input = plan, valid = () => true) =>
    reviewOutput.parse(await reviewCharacter(reviewInput.parse(input), valid));
  return { review, actor, source, steps, config, pack, actors };
}

test("Forecasts use only selected source steps and never become saved evidence", async () => {
  const { review, config, steps, actor } = fixture();
  const before = structuredClone(actor.system);
  const unresolved = await review();
  assert.equal(unresolved.verified, false);
  assert.equal(unresolved.checks[0].reason, "unassigned_points");
  assert.deepEqual(
    unresolved.sources[0].steps.map((s) => s.handling),
    ["ability_choice", "native_review"],
  );
  const allocate = (increases, advancementId = "choice") =>
    review({ ...plan, proposal: { sources: [{ ...addition, choices: [{ advancementId, increases }] }] } });
  const points = { key: "int", amount: 2 };
  const matched = await allocate([points]);
  assert.equal(matched.checks[0].outcome, "predicted_match");
  assert.equal(matched.verified, false);
  assert.equal((await review(verify)).checks[0].outcome, "different");
  for (const bad of [
    [points, points],
    [{ ...points, key: "str" }],
    [{ ...points, amount: 3 }],
    [{ ...points, key: "constructor" }],
  ])
    await assert.rejects(allocate(bad));
  await assert.rejects(allocate([points], "missing"));
  steps.push({ ...steps[0], id: "newChoice" });
  assert.equal((await allocate([points])).checks[0].reason, "unassigned_points");
  steps.pop();
  config.points = 0;
  config.fixed.int = 2;
  assert.equal((await review()).checks[0].projected, 18);
  assert.deepEqual(actor.system, before);
  assert.equal(foundry.applications.instances.size, 0);
});

test("Reviews reject stale characters, replacements and session changes across source reads", async () => {
  const { review, source, actor, actors, pack } = fixture();
  pack.visible = false;
  await assert.rejects(review(), /accessible/);
  pack.visible = true;
  await assert.rejects(review({ ...plan, proposal: { sources: [addition, addition] } }), /Duplicate/);
  await assert.rejects(review({ ...verify, expectedRevision: 1 }), /changed/);
  let valid = true;
  foundry.utils.fromUuid = async () => {
    valid = false;
    return source;
  };
  await assert.rejects(
    review(plan, () => valid),
    /Session changed/,
  );
  foundry.utils.fromUuid = async () => {
    actor._stats.modifiedTime++;
    return source;
  };
  await assert.rejects(review(), /changed during/);
  actor._stats.modifiedTime--;
  foundry.utils.fromUuid = async () => {
    actors.set("draft", { ...actor });
    return source;
  };
  await assert.rejects(review(), /changed during/);
});

test("Saved checks distinguish missing data, ambiguous provenance, effective values and exact owned items", async () => {
  const { review, actor } = fixture();
  const book = {
    uuid: "Actor.draft.Item.book",
    type: "spell",
    system: { prepared: 2 },
    _stats: { compendiumSource: sourceUuid },
  };
  actor.items.contents.push(book, { ...book, uuid: "Actor.draft.Item.copy" });
  const goals = [
    { kind: "skill", key: "arc", atLeast: 1 },
    { kind: "slot", key: "spell3", atLeast: 2 },
    { kind: "item", ref: book.uuid, prepared: true },
    { kind: "item", ref: sourceUuid },
    { kind: "maxHP", value: 30 },
    { kind: "item", ref: "Actor.draft.Item.missing" },
    { kind: "ac", value: 13 },
  ];
  const result = await review({ ...verify, goals });
  assert.deepEqual(
    result.checks.map((c) => c.outcome),
    ["matched", "different", "matched", "unverified", "unverified", "different", "unverified"],
  );
  assert.equal(result.checks[3].reason, "ambiguous_source");
  assert.equal(result.verified, false);
  actor.system.abilities.int.value = 18;
  assert.equal((await review(verify)).verified, true);
  foundry.applications.instances.set("manager", { id: "actor-draft-advancement" });
  assert.equal((await review(verify)).checks[0].reason, "advancement_open");
  foundry.applications.instances.clear();
  await assert.rejects(
    review({ ...verify, goals: [{ kind: "item", ref: "Actor.other.Item.book" }] }),
    /this character/,
  );
  Object.defineProperty(actor.system, "attributes", {
    get() {
      throw Error("PRIVATE data");
    },
  });
  const partial = await review({ ...verify, goals: [target, { kind: "ac", value: 13 }] });
  assert.deepEqual(
    partial.checks.map((c) => c.outcome),
    ["matched", "unverified"],
  );
  assert.doesNotMatch(JSON.stringify(partial), /PRIVATE/);
  actor.type = "npc";
  await assert.rejects(review(verify), /world character/);
});

test("Only reviewed families with the read probe advertise character review, even without builders", () => {
  for (const [version, available] of [
    ["5.3.3", false],
    ["6.0.6", true],
    ["6.1.2", true],
    ["6.2.0", false],
  ]) {
    const checks = effectiveChecks(contract, version, "14.371", ["character_review"])
      .filter((c) => c.available)
      .map((c) => c.id);
    const tier = contract.compatibility(version, "14.371");
    const ops = permittedOperations(contract, tier, checks);
    assert.deepEqual(
      ops.map((o) => o.tool),
      available ? ["review_character"] : [],
    );
    assert.ok(ops.every((o) => o.readOnly));
  }
});

test("Compiled MCP serves review as a read and rejects write channels, mixed phases and malformed intent", async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("review");
  let actor;
  await openGMTab(t, address, { world: "private" }, () => {
    ({ actor } = fixture());
  });
  const call = (name, args) => client.callTool({ name, arguments: args });
  const { worldContext, adapter } = (await call("describe_capabilities", {})).structuredContent;
  const op = adapter.operations.find((op) => op.tool === "review_character");
  assert.ok(op.readOnly);
  assert.equal((await client.listTools()).tools.find((t) => t.name === op.tool).annotations.readOnlyHint, true);
  const query = { worldContext, operation: op.id, revision: op.revision, input: verify };
  const result = await call("query_system", query);
  assert.equal(result.structuredContent.execution.status, "complete");
  assert.equal(result.structuredContent.result.verified, false);
  assert.deepEqual(
    (await call(op.tool, { ...verify, worldContext })).structuredContent.result,
    result.structuredContent.result,
  );
  assert.ok((await call("invoke_system", query)).isError);
  assert.ok((await call("query_system", { ...query, eligibility: true })).isError);
  for (const extra of [
    { goals: [] },
    { goals: [target, target] },
    { subjectUuid: "Scene.a.Token.b" },
    { proposal: plan.proposal },
    { apply: true },
    { goals: [{ ...target, key: "system.int" }] },
  ]) {
    assert.ok((await call(op.tool, { ...verify, worldContext, ...extra })).isError, JSON.stringify(extra));
  }
  assert.equal(actor.system.abilities.int.value, 16);
});
