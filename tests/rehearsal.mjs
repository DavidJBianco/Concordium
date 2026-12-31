import { test } from "node:test";
import assert from "node:assert/strict";
import { handleWorldCommand, checkWrite } from "../dist/module/documents.js";
import { chatInput } from "../dist/shared/session.js";
import { inspectSaves, resolveStep } from "../dist/systems/dnd5e/saves.js";

function fixture() {
  const actor = { uuid: "Actor.a", effects: { contents: [] }, statuses: new Set() };
  const pos = { x: 0, y: 100, hidden: false };
  const token = { documentName: "Token", actor, uuid: "Scene.s.Token.t", toObject: () => ({ ...pos }) };
  const scene = { documentName:"Scene", getEmbeddedCollection: () => new Map([["t", token]]) };
  globalThis.game = { collections: new Map([["Scene", new Map([["s", scene]])]]) };
  return { actor, token, pos };
}

test("changeLevel and teleportToken have separate fields and cannot replace another behavior in place", () => {
  const stairs = { toObject: () => ({ type: "changeLevel" }) };
  checkWrite("RegionBehavior", { type: "changeLevel", "system.movementActions": ["walk"] });
  checkWrite("RegionBehavior", { disabled: false }, stairs);
  checkWrite("RegionBehavior", { type: "teleportToken", "system.destinations": ["..landing"], "system.choice": false });
  for (const data of [{ type: "executeScript" }, { type: "changeLevel", "system.choice": true },
    { type: "teleportToken", "system.movementActions": ["walk"] }, { type: "changeLevel", "system.movementActions": [1] }]) {
    assert.throws(() => checkWrite("RegionBehavior", data), /Unsupported|movement actions/);
  }
  assert.throws(() => checkWrite("RegionBehavior", { type: "teleportToken" }, stairs), /in place/);
  assert.throws(() => checkWrite("RegionBehavior", { disabled: true }, { toObject: () => ({ type: "executeScript" }) }), /Unsupported/);
});

test("journal folders support manual sorting while entries carry their own position", () => {
  checkWrite("Folder", { name: "Handouts", type: "JournalEntry", sorting: "m" });
  checkWrite("Folder", { sorting: "a" });
  checkWrite("JournalEntry", { folder: "handouts", sort: 100000 });
  assert.throws(() => checkWrite("JournalEntry", { sorting: "m" }), /Unsupported write field/);
  assert.throws(() => checkWrite("Folder", { ownership: {} }), /Unsupported write field/);
});

test("partial movement and committed errors return evidence without replaying", async () => {
  const { token, pos } = fixture();
  let calls = 0;
  const move = (data) =>
    handleWorldCommand({ action: "mutate_document", operation: { op: "update", uuid: token.uuid, data } });
  token.update = async () => {
    calls++;
    pos.x += 100;
    throw Error("native interruption");
  };
  const first = (await move({ x: 200 })).data.movement;
  assert.equal(first.status, "partial");
  assert.deepEqual(first.position, { x: 100, y: 100 });
  assert.equal(first.retrySafe, false);
  assert.equal(calls, 1);
  assert.equal((await move({ x: 200 })).data.movement.status, "unknown");
  assert.equal(calls, 2);
  token.update = async () => null;
  assert.equal((await move({ x: 200, hidden: true })).data.movement.status, "unknown");
  assert.equal((await move({ x: 200 })).data.uuid, token.uuid);
});

test("overlapping token updates stop until the pending move returns", async () => {
  const { token, pos } = fixture();
  let resume;
  token.update = () =>
    new Promise((resolve) => {
      resume = () => {
        pos.x = 200;
        resolve(token);
      };
    });
  const cmd = { action: "mutate_document", operation: { op: "update", uuid: token.uuid, data: { x: 200 } } };
  const active = handleWorldCommand(cmd);
  await assert.rejects(handleWorldCommand(cmd), /already|running/);
  resume();
  assert.equal((await active).data.fields.x, 200);
});

test("dialogue uses explicit identity and audience, map props allow only simple fields", () => {
  const line = { speakerUuid: "Scene.s.Token.t", text: "Come on!", audience: { kind: "public" } };
  assert.ok(chatInput.safeParse(line).success);
  for (const patch of [{ speakerUuid: "Item.a" }, { alias: "Guard" }, { audience: undefined }, { author: "Player" }])
    assert.ok(!chatInput.safeParse({ ...line, ...patch }).success);
  checkWrite("Tile", { x: 0, y: 0, width: 120, height: 120, levels: ["ground"], "texture.src": "icons/lantern.webp" });
  assert.throws(() => checkWrite("Tile", { "flags.other.action": "trigger" }), /Unsupported/);
});

function hold() {
  const { actor, token } = fixture();
  actor.system = { details: { type: { value: "humanoid" } } };
  const focus = { id: "f", uuid: "Actor.c.ActiveEffect.f" };
  const caster = { uuid: "Actor.c", concentration: { effects: new Set([focus]) } };
  const save = {
    uuid: "ChatMessage.r", visible: true, isContentVisible: true,
    speaker: { token: "t", scene: "s" },
    flags: {},
    system: { ability: "wis" },
    rolls: [{ total: 5, options: { target: 15 }, isSuccess: false }],
  };
  const card = {
    uuid: "ChatMessage.usage", visible: true, isContentVisible: true,
    whisper: [],
    system: { concentration: "f", targets: [{ token: token.uuid, actor: actor.uuid }] },
    getAssociatedActivity: () => ({
      item: { system: { identifier: "hold-person" } },
      save: { ability: new Set(["wis"]), dc: { value: 15 } },
    }),
    getAssociatedActor: () => caster,
    getAssociatedRolls: () => [save],
  };
  game.messages = new Map([["usage", card]]);
  const inspect = () => inspectSaves(card.uuid);
  return { actor, focus, card, save, inspect, token };
}

test("resist decisions, changed DCs, duplicate targets and stale outcomes never authorize applying paralysis", async () => {
  const { card, save, inspect, token } = hold();
  const { expected, targets } = inspect();
  assert.equal(targets[0].next, "apply");
  const [focus] = card.getAssociatedActor().concentration.effects;
  focus.duration = { secondsRemaining: 0 };
  assert.equal(inspect().targets[0].next, null);
  assert.equal(inspect().expired, true);
  delete focus.duration;
  save.system.canResist = true;
  assert.equal(inspect().targets[0].next, null);
  save.system.canResist = false;
  save.system.forceSuccess = true;
  assert.ok(inspect().canFinish);
  await assert.rejects(
    resolveStep({ messageUuid: card.uuid, expected, targetUuid: token.uuid, step: "apply" }, () => true),
    /changed/,
  );
  save.rolls[0].options.target = 16;
  assert.throws(inspect, /Ambiguous/);
  save.rolls[0].options.target = 15;
  card.system.targets.push(card.system.targets[0]);
  assert.throws(inspect, /Ambiguous/);
});

test("release requires matching card, concentration and a unique single-status effect", () => {
  const { actor, card, save, focus, inspect } = hold();
  save.rolls[0] = { total: 17, isSuccess: true, options: { target: 15 } };
  const effect = {
    uuid: "Effect.e",
    origin: focus.uuid,
    statuses: new Set(["paralyzed"]),
    system: { origin: { message: card.uuid } },
  };
  actor.effects.contents.push(effect);
  assert.equal(inspect().targets[0].next, "release");
  for (const patch of [
    { system: {} },
    { disabled: true },
    { origin: "another" },
    { statuses: new Set(["paralyzed", "prone"]) },
  ]) {
    actor.effects.contents = [{ ...effect, ...patch }];
    assert.equal(inspect().targets[0].next, null);
    assert.equal(inspect().canFinish, false);
  }
  actor.effects.contents = [effect, effect];
  assert.equal(inspect().targets[0].next, null);
});

test("Hold Person binds creature type, immunity and cast level to the reviewed decision", async () => {
  const { actor, card, token, inspect } = hold();
  const previous = inspect();
  const apply = () => resolveStep({ messageUuid: card.uuid, targetUuid: token.uuid,
    step: "apply", expected: previous.expected }, () => true);
  actor.system.traits = { ci: { value: new Set(["paralyzed"]) } };
  assert.equal(inspect().targets[0].next, null);
  assert.ok(inspect().canFinish);
  await assert.rejects(apply(), /changed/);
  actor.system.traits.ci.value.clear();
  actor.system.details.type.value = "beast";
  assert.equal(inspect().targets[0].next, null);
  await assert.rejects(apply(), /changed/);
  delete actor.system.details.type;
  assert.equal(inspect().targets[0].next, null);
  assert.equal(inspect().canFinish, false);
  actor.system.details.type = { value: "humanoid" };
  card.system.scaling = 1;
  assert.equal(inspect().maxTargets, 2);
  await assert.rejects(apply(), /changed/);
  card.system.scaling = 0;
  card.system.targets.push({ token: "Scene.s.Token.b", actor: "Actor.b" });
  assert.throws(inspect, /target count/);
});

test("concealed linked saves cannot authorize a follow-up", () => {
  const { save, inspect } = hold();
  save.isContentVisible = false;
  assert.throws(inspect, /Ambiguous/);
});
