import { test } from "node:test";
import assert from "node:assert/strict";
import { guardAdvancements, buildCharacter, checkBuilder, characterSummary } from "../dist/systems/dnd5e/character.js";
import { contract, configureInput, advanceInput } from "../dist/systems/dnd5e/contract.js";
import { effectiveChecks, permittedOperations } from "../dist/shared/systems.js";

const setup = { subjectUuid: "Actor.pc", expectedRevision: 4 };
const ability = { kind: "ability", key: "dex", expected: 10, value: 16 };
const rank = { kind: "skill", key: "ste", expected: 0, value: 1 };
const slot = { kind: "slot", key: "spell3", expected: 0, value: 2 };
const spell = { kind: "spell", itemUuid: "Actor.pc.Item.hold", expected: false, value: true };
const configure = (...changes) => ({ action: "configure_character", ...configureInput.parse({ ...setup, changes }) });
const advance = (step) => ({ action: "advance_character", ...advanceInput.parse({ ...setup, step }) });
const add = { kind: "add", sourceUuid: "Compendium.dnd5e.classes24.Item.rogue", levels: 5 };
function fixture() {
  const system = {
    details: { level: 0 },
    abilities: { dex: { value: 10, mod: 0 } },
    skills: { ste: { value: 0, total: 0 } },
    spells: { spell3: { value: 0, max: 2 } },
    metadata: { supportsAdvancement: true },
  };
  const book = { type: "spell", uuid: spell.itemUuid, system: { method: "spell", level: 2, prepared: 0 } };
  const actor = {
    type: "character",
    uuid: "Actor.pc",
    id: "pc",
    documentName: "Actor",
    _stats: { modifiedTime: 4 },
    items: { contents: [book] },
    system,
    toObject: () => structuredClone({ system }),
  };
  const writes = [];
  for (const doc of [actor, book])
    doc.update = async (patch) => {
      writes.push(patch);
      for (const [path, value] of Object.entries(patch)) {
        const parts = path.split(".");
        const key = parts.pop();
        parts.reduce((object, key) => object[key], doc)[key] = value;
      }
    };
  const source = { uuid: add.sourceUuid, documentName: "Item", type: "class" };
  globalThis.game = { collections: new Map([["Actor", new Map([["pc", actor]])]]), settings: { get: () => false } };
  globalThis.foundry = { applications: { instances: new Map() }, utils: { fromUuid: async () => source } };
  return { actor, book, writes, source };
}
test("Character operations restrict fields, values and subjects", () => {
  for (const patch of [
    { ...ability, key: "dex.value" },
    { ...ability, value: 31 },
    { ...rank, value: 3 },
    { ...slot, key: "pact" },
    { ...slot, key: "spell3.max" },
    { ...ability, data: {} },
  ])
    assert.throws(() => configure(patch));
  assert.throws(() => configureInput.parse({ ...setup, subjectUuid: "Scene.s.Token.t", changes: [ability] }));
  assert.throws(() => advance({ ...add, sourceUuid: "Actor.pc.Item.rogue" }));
  assert.throws(() => advance({ ...add, levels: 21 }));
});
test("Whole sheet batch is checked before writing, preserving unrelated fields and no-ops", async () => {
  const { actor, book, writes } = fixture();
  for (const bad of [ability, { ...rank, expected: 2 }, { ...rank, key: "constructor" }, spell, { ...slot, value: 3 }])
    assert.equal((await checkBuilder(configure(ability, bad))).status, "ineligible");
  assert.equal(writes.length, 0);
  const cmd = configure(ability, rank, slot);
  const checked = await checkBuilder(cmd);
  actor._stats.modifiedTime++;
  assert.equal(checked.current(), false);
  await assert.rejects(
    buildCharacter(cmd, () => true),
    /changed/,
  );
  actor._stats.modifiedTime--;
  await buildCharacter(cmd, () => true);
  assert.deepEqual(writes, [
    { "system.abilities.dex.value": 16, "system.skills.ste.value": 1, "system.spells.spell3.value": 2 },
  ]);
  assert.equal(characterSummary(actor).skills.ste.rank, 1);
  assert.equal((await buildCharacter(configure({ ...ability, expected: 16 }), () => true)).changed, false);
  assert.equal(writes.length, 1);
  assert.equal((await checkBuilder(configure({ ...spell, itemUuid: "Actor.other.Item.hold" }))).status, "ineligible");
  book.system.prepared = 2;
  assert.equal((await checkBuilder(configure(spell))).status, "ineligible");
  book.system.prepared = 0;
  await buildCharacter(configure(spell), () => true);
  assert.equal(book.system.prepared, 1);
  assert.equal((await checkBuilder(configure(spell))).status, "ineligible");
  actor.type = "npc";
  assert.equal((await checkBuilder(configure(slot))).status, "ineligible");
});
test("Advancement rejects stale, duplicate, mismatched and out-of-session requests", async () => {
  const { actor, source } = fixture();
  const cmd = advance(add);
  await assert.rejects(
    buildCharacter(cmd, () => false),
    /Session/,
  );
  foundry.applications.instances.set("app-12", { id: "actor-pc-advancement" });
  assert.equal(characterSummary(actor).advancementOpen, true);
  assert.equal((await checkBuilder(cmd)).status, "ineligible");
  foundry.applications.instances.clear();
  source.type = "weapon";
  assert.equal((await checkBuilder(cmd)).status, "ineligible");
  source.type = "class";
  const checked = await checkBuilder(cmd);
  actor._stats.modifiedTime++;
  assert.equal(checked.current(), false);
  actor._stats.modifiedTime--;
  const cls = { type: "class", uuid: "Actor.pc.Item.rogue", system: { levels: 4 } };
  actor.items.contents.push(cls);
  actor.system.details.level = 4;
  assert.equal((await checkBuilder(cmd)).status, "ineligible");
  const level = (levels) => advance({ kind: "level", itemUuid: cls.uuid, levels });
  assert.equal((await checkBuilder(level(4))).status, "ineligible");
  assert.equal((await checkBuilder(level(5))).status, "eligible");
  actor.system.details.level = 20;
  assert.equal((await checkBuilder(level(5))).status, "ineligible");
});
test("Character writes are gated by native support and D&D compatibility", () => {
  for (const [version, missing, expected] of [
    ["6.1.2", null, 2],
    ["6.1.2", "advancement", 1],
    ["6.1.2", "character_setup", 0],
    ["5.3.3", null, 0],
    ["6.2.0", null, 0],
  ]) {
    const keys = Object.keys(contract.checks).filter((k) => k !== missing);
    const checks = effectiveChecks(contract, version, "14.371", keys)
      .filter((x) => x.available)
      .map((x) => x.id);
    assert.equal(
      permittedOperations(contract, contract.compatibility(version, "14.371"), checks).filter((x) =>
        !x.readOnly && x.tool?.endsWith("_character"),
      ).length,
      expected,
    );
  }
});

test("The native commit guard covers only this GM's pending build and preserves later edits", async (t) => {
  const { actor, source } = fixture();
  actor.toObject = () => ({ name: actor.name });
  source.toObject = () => ({ type: "class", system: {} });
  const manager = { steps: [{}], rendered: true, async render() {} };
  game.dnd5e = { applications: { advancement: { AdvancementManager: { forNewItem: () => manager } } } };
  const listeners = new Map();
  globalThis.Hooks = {
    on: (name, fn) => {
      listeners.set(name, fn);
      return 1;
    },
    off: (name) => listeners.delete(name),
  };
  let warnings = 0;
  globalThis.ui = { notifications: { warn: () => warnings++ } };
  t.after(() => {
    delete globalThis.ui;
    delete globalThis.Hooks;
  });
  let cleanup;
  guardAdvancements((fn) => {
    cleanup = fn;
  });
  const result = await buildCharacter(advance(add), () => true);
  assert.equal(result.completed, false);
  assert.equal(listeners.size, 1);
  const beforeCommit = listeners.get("dnd5e.preAdvancementManagerComplete");
  assert.equal(beforeCommit(manager), undefined);
  actor.name = "Changed by the GM";
  assert.equal(beforeCommit({}), undefined);
  assert.equal(beforeCommit(manager), false);
  assert.equal(warnings, 1);
  cleanup();
  assert.equal(listeners.size, 0);
});
