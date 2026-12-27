import assert from "node:assert/strict";
import { test } from "node:test";
import { startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import { bindAttackDamage, useActivity } from "../dist/systems/dnd5e/activity.js";
import { handlePlay } from "../dist/module/play.js";
import { inventoryItem } from "../dist/systems/dnd5e/sheet.js";
import { handleSession } from "../dist/module/session.js";
import { activityInput } from "../dist/systems/dnd5e/contract.js";
import { selectionInput } from "../dist/shared/play.js";
import { sheetInput } from "../dist/shared/session.js";

function fixture() {
  const calls = [];
  const activity = { id: "fire", name: "Fire", type: "attack", canUse: true, labels: { toHit: "+4" },
    consumption: { targets: [] },
    async use(...args) { calls.push(["use", ...args]); return { message: { id: "m", uuid: "ChatMessage.m" } }; },
    async rollAttack(...args) { calls.push(["attack", ...args]); return [{ total: 17,
      parent: { uuid: "ChatMessage.attack", system: { evaluatedTargets: [{ token:"Scene.s.Token.b", ac:12, isMiss:false }] } } }]; } };
  const item = { uuid: "Scene.s.Token.a.Actor.x.Item.b", type: "weapon", name: "Bow",
    system: { properties: new Set(["amm"]), activities: { contents: [activity] }, attackModes: [{ value: "twoHanded" }],
      ammunitionOptions: [{ value: "arrow" }], uses: { value: 1, max: 2, spent: 1, recovery: [{ period: "lr" }] } } };
  const actor = { name: "Archer", uuid: "Scene.s.Token.a.Actor.x", items: { contents: [item] },
    system: { traits: { dr: { value: new Set(["fire"]) } }, spells: { pact: { value: 1, level: 3, max: 2, type: "pact" } } },
    effects: [{ uuid: "effect", origin: "item", disabled: false, duration: { remaining: 2 } }] };
  const base = { ...actor, documentName: "Actor", uuid: "Actor.x", items: { contents: [] }, system: {},
    toObject: () => ({ flags: { ignored: true }, system: { details: "a".repeat(25000) } }) };
  const tokens = new Map();
  const scene = { id: "s", uuid: "Scene.s", documentName: "Scene", getEmbeddedCollection: () => tokens };
  const controlled = new Set();
  const objects = new Map();
  for (const id of ["a", "b", "c"]) {
    const document = { id, uuid: "Scene.s.Token." + id, documentName: "Token", hidden: id === "c", actor };
    tokens.set(id, document);
    objects.set(id, { id, document, isInteractable: true, control() { controlled.add(this); return true; }, release() { controlled.delete(this); } });
  }
  const scenes = new Map([["s", scene]]);
  const combats = new Map();
  const actors = { contents: [base], get: id => id === "x" ? base : undefined };
  const targets = new Set([objects.get("c")]);
  Object.assign(game, { actors, collections: new Map([["Scene", scenes], ["Actor", actors], ["Combat", combats]]) });
  game.user.targets = targets;
  let handler;
  globalThis.Hooks = { on(name, fn) { handler = fn; return 1; }, off() { handler = undefined; } };
  globalThis.canvas = { scene, ready: true, tokens: { active: true, get controlled() { return [...controlled]; },
    get: id => objects.get(id), setTargets(ids) { targets.clear(); for (const id of ids) targets.add(objects.get(id)); handler?.(game.user); } } };
  globalThis.ChatMessage = { getSpeaker: ({ token }) => ({ token: token.id }) };
  CONFIG.DND5E = { ...CONFIG.DND5E, spellcasting: {} };
  const input = { subjectUuid: "Scene.s.Token.a", itemUuid: item.uuid, targetUuids: ["Scene.s.Token.b"] };
  const use = (args = {}) => useActivity({ action: "use_activity", ...activityInput.parse({ ...input, ...args }) }).then(data => ({ data }));
  return { scene, scenes, combats, actor, actors, item, activity, input, calls, use, targets };
}

test("compiled MCP exposes a clone, exact selection, native attack and confirmed end including cancellation", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("play");
  await openGMTab(t, address);
  const { scene, scenes, combats, input, calls, targets, item } = fixture();
  let worldContext;
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: {worldContext, ...args} });
    assert.ok(!r.isError, r.content[0].text);
    if (name === "describe_capabilities") worldContext = r.structuredContent.worldContext;
    return r.structuredContent;
  };
  const caps = await call("describe_capabilities");
  assert.ok(caps.actions.includes("use_activity"));
  assert.ok(caps.bridgeFeatures.includes("structured_saves"));
  scene.clone = async (data, options) => {
    assert.equal(options.save, true);
    const copy = { ...scene, ...data, uuid: "Scene.copy", tokens: { contents: [] } };
    scenes.set("copy", copy);
    return copy;
  };
  const copy = await call("clone_scene", { sceneUuid: scene.uuid, name: "Tower" });
  assert.deepEqual([copy.uuid, copy.active, copy.navigation], ["Scene.copy", false, false]);
  const state = await call("set_token_selection", { sceneUuid: scene.uuid, kind: "selected", tokenUuids: [input.subjectUuid] });
  assert.equal(state.selected[0].uuid, input.subjectUuid);
  assert.equal((await call("inspect_token_selection")).targeted[0].hidden, true);
  assert.equal((await call("inspect_actor", { name: "Archer" })).actorUuid, "Actor.x");
  item.system.activities.contents.push({
    id: "burst", type: "save", name: "Burst", ability: "int", canUse: true,
    labels: { save: "DC 14 Intelligence" }, save: { ability: new Set(["dex"]), dc: { value: 14, calculation: "spellcasting" } },
    damage: { onSave: "none" }
  });
  const sheet = await call("inspect_actor", { subjectUuid: input.subjectUuid });
  assert.equal(sheet.inventory[0].extensions.dnd5e.activities[0].save, undefined);
  assert.deepEqual(sheet.inventory[0].extensions.dnd5e.activities[1].save, {
    abilities: ["dex"], dc: 14, dcCalculation: "spellcasting", dcAbility: "int", damageOnSuccess: "none"
  });
  assert.equal(sheet.extensions.dnd5e.spellSlots.pact.value, 1);
  assert.deepEqual(sheet.extensions.dnd5e.defenses.resistances.value, ["fire"]);
  assert.equal(sheet.extensions.dnd5e.effects[0].duration.remaining, 2);
  assert.equal(sheet.inventory[0].extensions.dnd5e.uses.recovery[0].period, "lr");
  const { result, execution } = await call("use_activity", { ...input, activityId: sheet.inventory[0].extensions.dnd5e.activities[0].id,
    attackMode: "twoHanded", ammunitionId: "arrow" });
  assert.equal(execution.status, "pending");
  assert.deepEqual(result.attackTotals, [17]);
  assert.equal(result.temporaryTargets, "restored");
  assert.equal([...targets][0].id, "c");
  assert.equal(calls[0][1].subsequentActions, false);
  assert.equal(calls[0][3].data.speaker.token, "a");
  assert.deepEqual(calls[1].slice(1, 3), [{ attackMode: "twoHanded", ammunition: "arrow" }, { configure: false }]);
  assert.equal(calls[1][3].rollMode, "self");
  const combat = { id: "c", uuid: "Combat.c", documentName: "Combat", turns: [], endCombat() {} };
  combats.set("c", combat);
  const end = () => call("invoke_action", { combatUuid: combat.uuid, name: "combat.end" });
  assert.equal((await end()).status, "still_present");
  combat.endCombat = () => combats.delete("c");
  assert.equal((await end()).status, "ended");
  assert.equal(scenes.size, 2);
});

function local() {
  globalThis.game = { user: {}, system: { id: "dnd5e", version: "6.1.2" } };
  globalThis.CONFIG = {};
  return fixture();
}
test("actor detail is paged, named matches are unique and item lookup is scoped", async () => {
  const { actors, input, use } = local();
  const read = args => handleSession({ action: "inspect_actor", ...sheetInput.parse(args) });
  const first = (await read({ name: "archer", detail: "system" })).data;
  const next = (await read({ name: "Archer", detail: "system", offset: first.nextOffset })).data;
  const value = JSON.parse(first.json + next.json);
  assert.equal(value.source.details.length, 25000);
  assert.equal(value.flags, undefined);
  actors.contents.push(actors.contents[0]);
  await assert.rejects(read({ name: "archer" }), /one world actor/);
  await assert.rejects(use({ subjectUuid: "Actor.x" }), /inventory/);
  assert.throws(() => sheetInput.parse({ name: "archer", subjectUuid: input.subjectUuid }));
});
test("activity checks resources before targeting and hands unresolved choices to Foundry", async () => {
  const { activity, item, actor, calls, use, targets } = local();
  Object.assign(activity, { type: "save", requiresSpellSlot: true, consumption: { spellSlot: true } });
  Object.assign(item.system, { method: "spell", level: 2 });
  await assert.rejects(use({ spellSlot: "spell1" }), /slot/);
  assert.equal(calls.length, 0);
  assert.equal([...targets][0].id, "c");
  await use({ spellSlot: "pact" });
  assert.equal(calls[0][1].spell.slot, "pact");
  assert.equal(calls[0][2].configure, false);
  await use();
  assert.equal(calls[1][2].configure, true);
  actor.system.spells.pact.value = 0;
  await assert.rejects(use({ spellSlot: "pact" }), /slot/);
  game.system.id = "other";
  await assert.rejects(use(), /D&D5e/);
});
test("intervening targets survive and uncertain outcomes are never retried", async () => {
  const { activity, use, targets } = local();
  let count = 0;
  activity.use = async () => {
    count++;
    assert.equal([...targets][0].id, "b");
    canvas.tokens.setTargets(["a"]);
    throw new Error("interrupted");
  };
  const r = await use();
  assert.equal(r.data.status, "unknown");
  assert.equal(r.data.temporaryTargets, "skipped");
  assert.equal([...targets][0].id, "a");
  assert.equal(count, 1);
  activity.use = async () => undefined;
  assert.equal((await use()).data.temporaryTargets, "restored");
  assert.throws(() => selectionInput.parse({ sceneUuid: "Scene.s", kind: "targeted", tokenUuids: ["Scene.s.Token.b", "Scene.s.Token.b"] }));
  await assert.rejects(use({ targetUuids: ["Scene.other.Token.b"] }), /unavailable/);
  assert.equal([...targets][0].id, "a");
});

test("same-name tokens keep the attack target through the roll and restore the GM target afterwards", async () => {
  const { activity, input, use, targets } = local();
  for (const id of ["b", "c"]) canvas.tokens.get(id).document.name = "Twin";
  const current = () => [...targets].map(t => t.document.uuid);
  const original = current();
  const observed = [];
  activity.use = async () => {
    observed.push(current());
    return { message: { id: "card", uuid: "ChatMessage.card" } };
  };
  activity.rollAttack = async (_roll, _dialog, message) => {
    observed.push(current());
    assert.equal(message.data.system.origin, "card");
    return [{ total: 20 }];
  };
  const { data } = await use({ ammunitionId: "arrow" });
  assert.deepEqual(observed, [input.targetUuids, input.targetUuids]);
  assert.equal(data.messageUuid, "ChatMessage.card");
  assert.equal(data.temporaryTargets, "restored");
  assert.deepEqual(current(), original);
  assert.notDeepEqual(current(), observed[1]);
});

test("linked damage uses the attack snapshot even after restoration, clearing, or later retargeting", async () => {
  const { calls, use, targets, actor } = local();
  await use({ ammunitionId: "arrow" });
  const flags = calls[0][3].data.flags;
  const original = { token: "Scene.s.Token.b", actor: actor.uuid, name: "Twin", ac: 15 };
  const usage = {
    getFlag: (scope, key) => flags[scope][key],
    getAssociatedRolls: kind => kind === "attack" ? [{ system: { targets: [original] } }] : []
  };
  const updates = [];
  const damage = { type: "damage", getOriginatingMessage: () => usage, updateSource: d => updates.push(d) };
  for (const ids of [["c"], [], ["a"]]) {
    canvas.tokens.setTargets(ids);
    bindAttackDamage(damage);
    assert.deepEqual(updates.at(-1)["system.targets"], [original]);
    assert.deepEqual([...targets].map(t => t.id), ids);
  }
  bindAttackDamage({ ...damage, type: "healing" });
  bindAttackDamage({ ...damage, getOriginatingMessage: () => ({ getFlag: () => undefined }) });
  assert.equal(updates.length, 3);
  globalThis.ui = { notifications: { warn() {} } };
  canvas.tokens.get("b").document.actor = { uuid: "Actor.changed" };
  assert.equal(bindAttackDamage(damage), false);
  assert.equal(updates.length, 3);
});

test("targeted damage stops when the linked attack is missing, even after retargeting", async () => {
  const { calls, use, activity, targets } = local();
  await use({ ammunitionId: "arrow" });
  const flags = calls[0][3].data.flags;
  const warnings = [];
  globalThis.ui = { notifications: { warn: text => warnings.push(text) } };
  canvas.tokens.setTargets(["a"]);
  const selection = [...targets];
  const sources = [
    () => activity,
    () => ({ type: "custom", isLike: kind => kind === "attack" }),
    () => undefined,
    () => { throw new Error("Missing activity"); }
  ];
  for (const getAssociatedActivity of sources) {
    const usage = {
      getFlag: (scope, key) => flags[scope][key],
      getAssociatedActivity,
      getAssociatedRolls: () => []
    };
    const damage = { type: "damage", getOriginatingMessage: () => usage,
      updateSource: () => assert.fail("No verified recipients") };
    assert.equal(bindAttackDamage(damage), false);
    assert.deepEqual([...targets], selection);
  }
  assert.equal(warnings.length, sources.length);
  for (const warning of warnings) assert.match(warning, /cancelled/i);
});

test("area damage refuses edited recipients and never falls back to the current selection", () => {
  const { actor } = local();
  const target = id => ({ token: "Scene.s.Token." + id, actor: actor.uuid });
  const usage = { getFlag: (_, key) => key === "areaTargets" ? ["Scene.s.Token.b"] : undefined,
    system: { targets: [target("b")] } };
  const updates = [];
  const damage = { type: "damage", getOriginatingMessage: () => usage, updateSource: d => updates.push(d) };
  globalThis.ui = { notifications: { warn() {} } };
  bindAttackDamage(damage);
  assert.deepEqual(updates, [{ "system.targets": [target("b")] }]);
  for (const edited of [[], [target("c")], [target("b"), target("c")]]) {
    usage.system.targets = edited;
    assert.equal(bindAttackDamage(damage), false);
  }
  assert.equal(updates.length, 1);
});

test("damage follows the latest linked attack and rejects the whole preview if one target is stale", async () => {
  const { actor, use, calls } = local();
  await use({ ammunitionId: "arrow" });
  const flags = calls[0][3].data.flags;
  const target = id => ({ token: "Scene.s.Token." + id, actor: actor.uuid, name: "Twin" });
  const recipients = [target("a"), target("b")];
  const usage = {
    getFlag: (scope, key) => flags[scope][key],
    getAssociatedRolls: () => [{ system: { targets: [target("c")] } }, { system: { targets: recipients } }]
  };
  const updates = [];
  const damage = { type: "damage", getOriginatingMessage: () => usage, updateSource: d => updates.push(d) };
  bindAttackDamage(damage);
  assert.deepEqual(updates, [{ "system.targets": recipients }]);
  globalThis.ui = { notifications: { warn() {} } };
  recipients[1].token = "Scene.other.Token.b";
  assert.equal(bindAttackDamage(damage), false);
  assert.equal(updates.length, 1);
  assert.equal(updates[0]["system.targets"][1].token, "Scene.s.Token.b");
});

test("a GM target change during usage prevents automatic attack against a replacement", async () => {
  const { activity, use, calls, targets } = local();
  activity.use = async () => {
    canvas.tokens.setTargets(["a"]);
    return { message: { id: "card", uuid: "ChatMessage.card" } };
  };
  const { data } = await use({ ammunitionId: "arrow" });
  assert.equal(data.attack, "not_confirmed");
  assert.equal(data.status, "used");
  assert.equal(data.temporaryTargets, "skipped");
  assert.equal([...targets][0].id, "a");
  assert.deepEqual(calls, []);
});

test("actual d20s, native thresholds, card UUID and per-token outcomes survive serialization", async () => {
  const { activity, use } = local();
  activity.rollAttack = async config => {
    assert.equal(config.advantage, true);
    assert.equal(config.disadvantage, true);
    return [
      { total: 20, d20: { results: [{ result: 14, active: true }] }, isCritical: false,
        isFumble: false, hasAdvantage: false, hasDisadvantage: false },
      { total: 25, d20: { results: [{ result: 1, active: false }, { result: 19, active: true }] },
        isCritical: true, isFumble: false, hasAdvantage: true, parent: { uuid: "ChatMessage.a",
          system: { evaluatedTargets: [{ token: "Scene.s.Token.b", ac: 26, isMiss: false }] } } },
      { total: 7, d20: { results: [{ result: 1 }, { result: 20, discarded: true }] },
        isCritical: false, isFumble: true, hasDisadvantage: true },
      { total: 22 }
    ];
  };
  const { data } = await use({ ammunitionId: "arrow", advantage: true, disadvantage: true });
  assert.deepEqual(data.attackTotals, [20, 25, 7, 22]);
  const rolls = JSON.parse(JSON.stringify(data.attackRolls));
  assert.deepEqual(rolls.map(r => [r.d20, r.mode, r.critical, r.fumble]), [
    [14, "normal", false, false], [19, "advantage", true, false], [1, "disadvantage", false, true],
    [null, null, null, null]
  ]);
  assert.equal(rolls[1].messageUuid, "ChatMessage.a");
  assert.deepEqual(rolls[1].targets, [{ tokenUuid: "Scene.s.Token.b", ac: 26, hit: true }]);
});

test("weapon ranges preserve normal distance, long distance, reach and activity overrides", () => {
  const { item, activity } = local();
  const range = () => inventoryItem(item, true).activities[0].range;
  activity.range = { value: 320, long: 320, units: "ft", labels: { simple: "320 ft" } };
  item.system.range = { value: 80, long: 320, units: "ft" };
  assert.deepEqual(range(), { value: 80, normal: 80, long: 320, reach: null, units: "ft", override: false });
  item.system.range = { value: 20, long: 60, reach: 5, units: "ft" };
  assert.deepEqual([range().normal, range().long, range().reach], [20, 60, 5]);
  item.system.range = { reach: 10, units: "ft" };
  assert.deepEqual([range().value, range().normal, range().long], [10, null, null]);
  activity.range = { override: true, value: 30, units: "ft" };
  assert.deepEqual(range(), activity.range);
});

test("selected movement sums native waypoint costs without assuming speed or exposing GM history on targets", async () => {
  local();
  const history = [{ action: "walk", cost: 0 }, { action: "walk", cost: 5 }, { action: "walk", cost: 10 }];
  for (const id of ["a", "c"]) canvas.tokens.get(id).document.movementHistory = history;
  const { data } = await handlePlay({ action: "set_token_selection", kind: "selected",
    sceneUuid: "Scene.s", tokenUuids: ["Scene.s.Token.a"] });
  assert.deepEqual(data.selected[0].movement, { recordedCost: 15, actions: ["walk"] });
  assert.equal(data.targeted[0].movement, undefined);
  history.length = 0;
  assert.equal((await handlePlay({ action: "inspect_token_selection" })).data.selected[0].movement, undefined);
});

test("depleted ammunition and a blank scroll cannot start usage or broadcast temporary targets", async () => {
  const { item, calls, use } = local();
  let broadcasts = 0;
  canvas.tokens.setTargets = () => { broadcasts++; };
  item.system.ammunitionOptions[0].disabled = true;
  await assert.rejects(use({ ammunitionId: "arrow" }), /available ammunition/);
  item.type = "consumable";
  item.name = "Spell Scroll, 1st Level";
  item.system = { quantity: 1, activities: { contents: [] } };
  await assert.rejects(use(), /No matching usable activity/);
  assert.equal(item.system.quantity, 1);
  assert.equal(broadcasts, 0);
  assert.deepEqual(calls, []);
});

test("a usage card from the activity picker does not confirm an attack or redirect unrelated damage", async () => {
  const { item, use, calls } = local();
  item.system.activities.contents.push({ id: "burst", type: "save", canUse: true });
  item.use = async () => ({ message: { id: "usage", uuid: "ChatMessage.usage" } });
  const { data } = await use();
  assert.equal(data.messageUuid, "ChatMessage.usage");
  assert.equal(data.attack, "not_confirmed");
  assert.equal(data.attackRolls, undefined);
  assert.deepEqual(calls, []);
  assert.equal(data.temporaryTargets, "restored");
  const usage = { getFlag: (_, key) => key === "attackTargets", getAssociatedRolls: () => [],
    getAssociatedActivity: () => item.system.activities.contents.find(a => a.id === "burst") };
  assert.equal(bindAttackDamage({ type: "damage", getOriginatingMessage: () => usage,
    updateSource: () => assert.fail("No linked attack") }), undefined);
});

test("cancelling a multi-activity picker leaves no confirmed card or attack and restores targets", async () => {
  const { item, use, calls, targets } = local();
  item.system.activities.contents.push({ id: "burst", type: "save", canUse: true });
  let choices = 0;
  item.use = async (usage, dialog) => {
    choices++;
    assert.equal(usage.chooseActivity, true);
    assert.equal(dialog.configure, true);
    return undefined;
  };
  const { data } = await use();
  assert.equal(choices, 1);
  assert.equal(data.status, "unknown");
  assert.match(data.message, /Cancelled/);
  assert.equal(data.messageUuid, undefined);
  assert.equal(data.attackTotals, undefined);
  assert.deepEqual(calls, []);
  assert.equal(data.temporaryTargets, "restored");
  assert.deepEqual([...targets].map(t => t.id), ["c"]);
});

test("subject checks cannot execute, failed rechecks spend nothing, and native uncertainty never invites replay", async t => {
  const {address,connect}=await startNative(t);
  const client=await connect("eligibility");
  await openGMTab(t,address);
  const {calls,activity,input,targets,item}=fixture();
  const caps=(await client.callTool({name:"describe_capabilities",arguments:{}})).structuredContent;
  assert.ok(caps.adapter.itemOptions.properties.quantity);
  const args={worldContext:caps.worldContext,operation:"dnd5e.use_activity",revision:1,input:{...input,activityId:activity.id}};
  const invoke=()=>client.callTool({name:"invoke_system",arguments:args});
  const check=()=>client.callTool({name:"query_system",arguments:{...args,eligibility:true}});
  assert.equal((await check()).structuredContent.result.eligible,true);
  const invalid=await client.callTool({name:"give_actor_item",arguments:{worldContext:caps.worldContext,
    actorUuid:"Actor.x",itemUuid:item.uuid,overrides:{quantity:0,forbidden:true}}});
  assert.equal(invalid.structuredContent.status,"not_started");
  activity.canUse=false;
  assert.equal((await check()).structuredContent.result.eligible,false);
  assert.equal((await invoke()).structuredContent.execution.status,"not_started");
  activity.canUse=true;
  const attack=activity.rollAttack;
  delete activity.rollAttack;
  assert.equal((await check()).structuredContent.result.eligible,false);
  assert.equal(calls.length,0);
  assert.deepEqual([...targets].map(t=>t.id),["c"]);
  activity.rollAttack=async()=>[];
  const partial=(await invoke()).structuredContent;
  assert.equal(partial.execution.status,"partial");
  assert.deepEqual(partial.execution.completedSteps,["usage_card"]);
  assert.equal(partial.execution.retrySafe,false);
  activity.rollAttack=async()=>[{total:17}];
  const noTargets=(await invoke()).structuredContent;
  assert.equal(noTargets.execution.status,"unknown");
  assert.deepEqual(noTargets.execution.completedSteps,["usage_card","attack"]);
  activity.rollAttack=attack;
  activity.use=async()=>{throw new Error("lost native acknowledgement")};
  const unknown=(await invoke()).structuredContent;
  assert.equal(unknown.delivery,"confirmed");
  assert.equal(unknown.execution.status,"unknown");
  assert.equal(unknown.execution.retrySafe,false);
  assert.deepEqual([...targets].map(t=>t.id),["c"]);
});

test("derived saves and attacks use the same eligibility gates as their native kinds", async t => {
  const {address,connect}=await startNative(t);
  const client=await connect("derived");
  await openGMTab(t, address, { world: "custom" },config=>{
    delete config.DND5E.activityTypes.save;
    delete config.ChatMessage.documentClass.prototype.getAssociatedRolls;
  });
  const {calls,activity,input}=fixture();
  const caps=(await client.callTool({name:"describe_capabilities",arguments:{}})).structuredContent;
  for(const kind of ["save","attack"]) {
    for(const type of [kind,"custom"]) {
      activity.type=type;
      activity.isLike=key=>key===kind;
      const args={worldContext:caps.worldContext,operation:"dnd5e.use_activity",revision:1,input};
      const result=await client.callTool({name:"query_system",arguments:{...args,eligibility:true}});
      assert.equal(result.structuredContent.result.status,"ineligible");
      const denied=await client.callTool({name:"invoke_system",arguments:args});
      assert.equal(denied.structuredContent.execution.status,"not_started");
    }
  }
  assert.equal(calls.length,0);
});

test("known simple utilities complete, derived attacks retain target binding and manual steps reference the card", async t => {
  const {address,connect}=await startNative(t);
  const client=await connect("progress");
  await openGMTab(t,address);
  const {activity,input,calls}=fixture();
  const {worldContext}=(await client.callTool({name:"describe_capabilities",arguments:{}})).structuredContent;
  const invoke=async()=> (await client.callTool({name:"use_activity",arguments:{worldContext,...input}})).structuredContent;
  activity.type="custom";
  activity.isLike=key=>key==="attack";
  const attack=await invoke();
  assert.equal(attack.result.attack,"rolled");
  assert.equal(calls[0][3].data.flags.concordium.attackTargets,true);
  assert.equal(attack.execution.pendingSteps[0].sourceUuid,"ChatMessage.m");
  assert.equal(attack.execution.pendingSteps[0].id,"review_damage");
  activity.isLike=key=>key==="save";
  const save=await invoke();
  assert.equal(save.execution.pendingSteps[0].decisionMaker,"participant");
  delete activity.isLike;
  Object.assign(activity,{type:"utility",roll:{formula:""},effects:[]});
  const utility=await invoke();
  assert.equal(utility.execution.status,"complete");
  assert.deepEqual(utility.execution.pendingSteps,[]);
  activity.roll.formula="1d4";
  assert.equal((await invoke()).execution.status,"pending");
});

test("MCP distinguishes forwarded casting costs and isolates invalid activities and adapter failures", async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("forwarded");
  await openGMTab(t, address);
  const { input, activity, item, actor, calls, targets } = fixture();
  const { worldContext } = (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent;
  const request = (name, args) => client.callTool({ name, arguments: { worldContext, ...args } });
  const inspect = async () => (await request("inspect_actor", { subjectUuid: input.subjectUuid })).structuredContent;
  Object.assign(activity, {
    type: "utility",
    duration: { concentration: false },
    range: { value: 60 },
    requiresConcentration: false,
    requiresSpellSlot: true,
    consumption: { spellSlot: true, targets: [] },
  });
  const forward = {
    id: "free",
    type: "forward",
    activity: { id: activity.id },
    canUse: true,
    activation: { type: "reaction" },
    consumption: { spellSlot: true, targets: [{}] },
    get requiresConcentration() {
      throw Error("PRIVATE getter");
    },
    use() {
      calls.push("free");
    },
  };
  item.system.activities.contents.push(forward);
  const [normal, grant] = (await inspect()).inventory[0].extensions.dnd5e.activities;
  assert.equal(normal.consumesSlot, true);
  assert.equal(grant.consumesSlot, false);
  assert.equal(grant.requiresNative, true);
  assert.equal(grant.forwardsTo, activity.id);
  assert.equal(grant.activation.type, "reaction");
  assert.deepEqual(
    [grant.duration, grant.range, grant.concentration, grant.resourceTargets],
    [normal.duration, normal.range, false, 1],
  );
  for (const args of [{}, { activityId: forward.id }]) {
    const result = await request("use_activity", { ...input, ...args });
    assert.equal(result.structuredContent.execution.status, "not_started");
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(
    [...targets].map((t) => t.id),
    ["c"],
  );
  forward.canUse = false;
  assert.equal((await request("use_activity", input)).structuredContent.execution.status, "not_started");
  assert.equal(calls.length, 0);
  forward.canUse = true;
  const faulty = {
    id: "bad",
    type: "utility",
    get canUse() {
      throw Error("PRIVATE token and stack");
    },
  };
  const link = (id, to) => ({ id, type: "forward", activity: { id: to } });
  item.system.activities.contents.push(
    faulty,
    link("lost", "missing"),
    link("first", "second"),
    link("second", "first"),
  );
  const partial = await inspect();
  assert.doesNotMatch(JSON.stringify(partial), /PRIVATE/);
  const row = partial.inventory[0];
  assert.deepEqual(row.extensions.dnd5e.activities.slice(0, 2), [normal, grant]);
  assert.deepEqual(
    row.extensionIssues.map((i) => [i.index, i.code]),
    [
      [2, "unreadable"],
      [3, "missing_reference"],
      [4, "cyclic_reference"],
      [5, "cyclic_reference"],
    ],
  );
  assert.ok(
    row.extensionIssues.every(
      (i) =>
        i.adapter === "dnd5e" &&
        i.scope === "inventory" &&
        i.field === "activities" &&
        i.subjectUuid === item.uuid &&
        i.guidance,
    ),
  );
  const check = async (activityId) =>
    (
      await request("query_system", {
        operation: "dnd5e.use_activity",
        revision: 1,
        eligibility: true,
        input: { ...input, activityId },
      })
    ).structuredContent.result;
  assert.equal((await check("lost")).eligible, false);
  assert.equal((await check(activity.id)).eligible, true);
  Object.defineProperty(actor.system, "attributes", {
    get() {
      throw Error("PRIVATE sheet");
    },
  });
  Object.defineProperty(item.system, "quantity", {
    get() {
      throw Error("PRIVATE cost");
    },
  });
  const broken = await inspect();
  assert.doesNotMatch(JSON.stringify(broken), /PRIVATE/);
  assert.equal(broken.extensionIssues[0].subjectUuid, input.subjectUuid);
  assert.equal(broken.extensionIssues[0].scope, "actor");
  assert.equal(broken.inventory[0].extensionIssues[0].scope, "inventory");
  assert.equal(broken.inventory[0].uuid, item.uuid);
  assert.match(broken.inventory[0].extensionError, /inventory/);
});
