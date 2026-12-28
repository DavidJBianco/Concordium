import assert from "node:assert/strict";
import { test } from "node:test";
import { inspectActivity, damageSource } from "../dist/systems/dnd5e/cards.js";

function fixture() {
  const tokens = ["a", "b"].map(id => ({ token: "Scene.s.Token." + id, actor: "Actor." + id }));
  const scene = { documentName: "Scene", getEmbeddedCollection: () => ({
    get(id) { return { uuid: "Scene.s.Token." + id, documentName: "Token", actor: {
      uuid: "Actor." + id, effects: { contents: [{ uuid: "Effect." + id, system: { origin: { message: "ChatMessage.use" } } }] }
    }}; }
  }) };
  const gm = { id: "gm", isGM: true, active: true };
  const base = { visible: true, isContentVisible: true, blind: false, whisper: ["gm"], author: gm };
  const activity = { id: "save", type: "save", item: { uuid: "Actor.m.Item.i" },
    save: { ability: new Set(["dex"]), dc: { value: 15 } }, damage: { onSave: "half" } };
  const saves = [];
  const usage = { ...base, uuid: "ChatMessage.use", type: "usage", system: { targets: tokens }, speaker: {},
    getAssociatedActivity: () => activity, getAssociatedActor: () => ({ uuid: "Actor.m" }),
    getAssociatedRolls: type => type === "save" ? saves : type === "damage" ? [damage] : [] };
  const damage = { ...base, uuid: "ChatMessage.damage", type: "damage", system: { targets: tokens },
    rolls: [{ total: 8, options: { type: "fire" } }], getOriginatingMessage: () => usage,
    getFlag: () => undefined };
  function save(id, token, success) {
    return { ...base, uuid: "ChatMessage." + id, type: "save", speaker: { scene: "s", token },
      system: { ability: "dex" }, rolls: [{ total: success ? 18 : 7, options: { target: 15 }, isSuccess: success }],
      getOriginatingMessage: () => usage };
  }
  globalThis.game = { user: gm, users: { contents: [gm] }, messages: new Map([["use", usage], ["damage", damage]]),
    collections: new Map([["Scene", new Map([["s", scene]])]]) };
  return { saves, save, damage, usage, tokens };
}

test("activity review retains repeats, resistance choices and unmatched saves without exposing hidden rolls", () => {
  const { saves, save, usage } = fixture();
  const review = () => inspectActivity(usage.uuid, true);
  saves.push(save("one", "a", true), save("two", "b", false));
  assert.deepEqual(review().targets.map(t => t.saveStatus), ["success", "failure"]);
  assert.equal(review().targets[0].effects[0].effectUuid, "Effect.a");
  saves[1].system.canResist = true;
  saves.push(save("three", "a", false), save("outside", "c", true),
    { ...save("hidden", "b", true), isContentVisible: false, get rolls() { throw Error("hidden"); } });
  const result = review();
  assert.deepEqual(result.targets.map(t => t.saveStatus), ["review", "review"]);
  assert.equal(result.targets[0].saves.length, 2);
  assert.equal(result.unmatchedSaves.length, 1);
  assert.equal(result.expected, undefined);
  assert.doesNotMatch(JSON.stringify(result), /hidden/);
  saves[0].getOriginatingMessage = () => ({ uuid: "ChatMessage.other" });
  assert.throws(review, /ambiguous/);
  usage.isContentVisible = false;
  assert.throws(review, /visible/);
});

test("damage reservation requires reviewed HP, exact card, sole active GM and a distinct recipient", () => {
  const { damage, tokens } = fixture();
  const source = { messageUuid: damage.uuid, expectedHP: 8, expectedTemp: 0, confirmedUnused: true };
  const check = (i, hp = 8, marker) => damageSource({ subjectUuid: tokens[i].token, amount: 8, type: "fire", source },
    tokens[i].actor, { value: hp, temp: 0 }, marker);
  const key = check(0).key;
  damage.getFlag = (_, k) => k === key ? "attempt" : undefined;
  assert.throws(() => check(0), /reservation/);
  assert.equal(check(0, 8, "attempt").card, damage);
  assert.notEqual(check(1).key, key);
  assert.throws(() => check(1, 5), /HP/);
  // The same token list can now refer to different actors. An unrelated
  // recipient must also pause until the GM reviews the changed packet.
  damage.system.targets = [{ ...tokens[0], actor: "Actor.replacement" }, tokens[1]];
  assert.throws(() => check(1), /exact targets/);
  damage.system.targets = tokens;
  game.users.contents.push({ id: "other", isGM: true, active: true });
  assert.throws(() => check(1), /single active GM/);
  game.users.contents.pop();
  damage.whisper = [];
  assert.throws(() => check(1), /self-only/);
});

test("a linked roll never discloses an origin to another audience", async () => {
  const { activityLink } = await import("../dist/systems/dnd5e/cards.js");
  const { damage, usage } = fixture();
  assert.deepEqual(activityLink(damage), { usageMessageUuid: usage.uuid });
  usage.whisper = ["other"];
  assert.equal(activityLink(damage), undefined);
  usage.whisper = [];
  assert.equal(activityLink(damage), undefined);
  damage.whisper = [];
  usage.isContentVisible = false;
  assert.equal(activityLink(damage), undefined);
});
