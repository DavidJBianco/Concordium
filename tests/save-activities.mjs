import { activateFixture } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { invokeSystem } from "../dist/module/adapters.js";
import { handleSession } from "../dist/module/session.js";

const abilities = ["str", "dex", "con", "int", "wis", "cha"];

function actorWith(activities, type = "spell") {
  const actor = {
    uuid: "Actor.a", documentName: "Actor", name: "Test caster", type: "character",
    system: { abilities: Object.fromEntries(abilities.map(key => [key, {}])) },
    items: { contents: [{ uuid: "Actor.a.Item.i", type, system: { activities: { contents: activities } } }] }
  };
  globalThis.game = {
    system: { id: "dnd5e", version: "6.1.2" }, actors: { contents: [actor] },
    collections: new Map([["Actor", new Map([["a", actor]])]])
  };
  activateFixture();
  return actor;
}

async function inspect() {
  const { data } = await handleSession({ action: "inspect_actor", name: "Test caster" });
  return JSON.parse(JSON.stringify(data.inventory[0])).extensions?.dnd5e?.activities;
}

function saveActivity(choices, calculation, value, onSave, ability) {
  return {
    type: "save", ability, save: { ability: new Set(choices), dc: { calculation, value } },
    damage: { onSave }, labels: { save: "DC 99 Intelligence" }
  };
}

test("Ice Knife keeps the attack separate from the caster DC and defender save", async () => {
  actorWith([
    { type: "attack", labels: { toHit: "+6", save: "not a save" } },
    saveActivity(["dex"], "spellcasting", 14, "none", "int")
  ]);
  const [attack, burst] = await inspect();
  assert.equal(attack.toHit, "+6");
  assert.ok(!("save" in attack));
  assert.deepEqual(burst.save, {
    abilities: ["dex"], dc: 14, dcCalculation: "spellcasting", dcAbility: "int", damageOnSuccess: "none"
  });
});

for (const [index, key] of abilities.entries()) {
  test(key + " save uses the defender key even when a different ability sets the DC", async () => {
    const source = abilities[(index + 1) % abilities.length];
    const onSave = ["none", "half", "full"][index % 3];
    const activity = saveActivity([key], source, 17, onSave, source);
    const actor = actorWith([activity], "feat");
    const [{ save }] = await inspect();
    assert.deepEqual(save, {
      abilities: [key], dc: 17, dcCalculation: source, dcAbility: source, damageOnSuccess: onSave
    });
    let called = 0;
    actor.rollSavingThrow = async (config, dialog, message) => {
      called++;
      assert.deepEqual(config, { ability: key });
      assert.deepEqual(dialog, { configure: false });
      assert.deepEqual(message, { create: false });
      return [{ formula: "1d20", total: 11 }];
    };
    const result = await invokeSystem({ action: "system_operation", operation: "dnd5e.roll_actor_check", revision: 1, readOnly: false,
      input: { kind: "save", subjectUuid: actor.uuid, key: save.abilities[0] } });
    assert.equal(called, 1);
    assert.equal(result.data.rolls[0].total, 11);
  });
}

test("Grapple/Shove preserves both choices, independent effect settings and a private DC", async () => {
  const activity = saveActivity(["str", "dex"], "str", 17, "none", "str");
  activity.save.visible = false;
  activity.save.bonus = "1d4";
  activity.effects = [{ _id: "grapple", onSave: false }, { uuid: "ActiveEffect.independent", onSave: true }];
  actorWith([activity], "weapon");
  const [{ save }] = await inspect();
  assert.deepEqual(save, {
    abilities: ["str", "dex"], dc: 17, dcCalculation: "str", dcAbility: "str",
    visible: false, rollBonus: "1d4", damageOnSuccess: "none",
    effects: [{ id: "grapple", onSave: false }, { uuid: "ActiveEffect.independent", onSave: true }]
  });
});

test("fixed and custom DCs use the prepared value without treating the first defender choice as a DC ability", async () => {
  const fixed = saveActivity(["wis"], "", 13, "full", "wis");
  fixed.save.dc.formula = "13";
  const custom = saveActivity(["cha"], "", 19, "half", "cha");
  custom.save.dc.formula = "12 + @prof";
  custom.save.dc.bonus = "3";
  actorWith([fixed, custom], "consumable");
  assert.deepEqual((await inspect()).map(a => a.save), [
    { abilities: ["wis"], dc: 13, dcCalculation: "formula", dcAbility: null, dcFormula: "13", damageOnSuccess: "full" },
    { abilities: ["cha"], dc: 19, dcCalculation: "formula", dcAbility: null, dcFormula: "12 + @prof", damageOnSuccess: "half" }
  ]);
});

test("missing or unresolved data stays unknown and never falls back to a localized label", async () => {
  const activity = saveActivity([], "spellcasting", NaN, undefined, null);
  activity.labels.save = "DD 15 Sagesse";
  actorWith([activity, { type: "save", labels: { save: "DC 14 Intelligence" } }]);
  const [empty, missing] = await inspect();
  assert.deepEqual(empty.save, {
    abilities: [], dc: null, dcCalculation: "spellcasting", dcAbility: null, damageOnSuccess: null
  });
  assert.deepEqual(missing.save, { ...empty.save, dcCalculation: null });
});

test("recognize save-compatible activities and migrated choices without leaking D&D5e data to other systems", async () => {
  const activity = saveActivity([], "spellcasting", 12, "none", "wis");
  activity.type = "custom";
  activity.isLike = type => type === "save";
  activity.save.ability = "dex";
  actorWith([activity, { ...activity, save: { ...activity.save, ability: ["con", "wis"] } }]);
  assert.deepEqual((await inspect()).map(a => a.save.abilities), [["dex"], ["con", "wis"]]);
  game.system.id = "other";
  activateFixture();
  assert.equal((await inspect()), undefined);
});
