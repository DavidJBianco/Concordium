import { activate, probe } from "../../dist/module/adapters.js";
import assert from "node:assert/strict";

export function nativeAPIs() {
  return {
    Actor: { documentClass: { prototype: { toggleStatusEffect() {}, update() {}, rollSkill() {}, rollSavingThrow() {}, rollAbilityCheck() {}, applyDamage() {} } } },
    Combat: { documentClass: { prototype: { setInitiative() {}, rollInitiative() {}, activate() {}, startCombat() {}, nextTurn() {}, previousTurn() {}, endCombat() {} } } },
    ChatMessage: { documentClass: { prototype: { getAssociatedRolls() {}, getOriginatingMessage() {} } } },
    Item: { documentClass: { schema:{getField(){}}, prototype: { use() {} } } },
    DND5E: { activityTypes: {save:{},attack:{documentClass:{prototype:{rollAttack(){}}}}}, damageTypes: {}, healingTypes: {}, spellcasting: {} }
  };
}

export function activateFixture() {
  globalThis.CONFIG = { ...globalThis.CONFIG, ...nativeAPIs() };
  Object.assign(game, { user: { isGM: true }, version: "14.371" });
  globalThis.Hooks ??= { on() {}, off() {} };
  activate(probe());
}

export async function context(client, peer) {
  peer?.once("message", raw => {
    const {id, action} = JSON.parse(raw);
    assert.equal(action, "describe_capabilities");
    peer.send(JSON.stringify({id, result: {data: {world: peer.hello.world}}}));
  });
  const r = await client.callTool({name:"describe_capabilities", arguments:{}});
  assert.ok(r.structuredContent?.worldContext, r.content[0].text);
  return r.structuredContent.worldContext;
}
