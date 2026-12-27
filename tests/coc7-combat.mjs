import { test } from "node:test";
import assert from "node:assert/strict";
import { adapter, inspect } from "../dist/systems/CoC7/adapter.js";

const attacker = "Scene.Yard.Token.First.Actor.Sentry";
const twin = "Scene.Yard.Token.Second.Actor.Sentry";
const target = "Actor.Defender";
const message = (id, load) => ({
  id,
  uuid: "ChatMessage." + id,
  blind: false,
  whisper: [],
  flags: { CoC7: { load } },
  rolls: [],
});
const state = (m) => m.flags.CoC7.load;
const schema = adapter.contract.operations.find((operation) => operation.tool === "inspect_coc7_card").output;
const read = async (m) => schema.parse(await inspect(m.uuid));

function setup(t, contents) {
  const original = globalThis.game;
  t.after(() => {
    if (original === undefined) delete globalThis.game;
    else globalThis.game = original;
  });
  globalThis.game = {
    messages: { contents, get: (id) => contents.find((m) => m.id === id) },
    CoC7: {
      messageResults(m) {
        const s = state(m);
        assert.notEqual(s.as, "CoC7ChatDamage");
        return (s.shots ?? [{}]).map((shot) => ({
          actorUuid: s.actorUuid,
          key: s.itemUuid,
          isRolled: !!shot.total,
          total: shot.total,
          isSuccess: shot.total === 24,
          isHardSuccess: shot.total === 24,
          isRegularFailure: shot.total === 99,
        }));
      },
    },
  };
}

function exchange(t) {
  const shared = {
    as: "CoC7ChatCombatMelee",
    attackerUuid: attacker,
    targetUuid: target,
    damageMessageId: "result",
    isNoResponse: false,
  };
  const a = message("attack", {
    ...shared,
    actorUuid: attacker,
    itemUuid: attacker + ".Item.Baton",
    participant: 0,
    targetMessageId: "defense",
    responded: false,
    checkRevealed: false,
  });
  const b = message("defense", {
    ...shared,
    actorUuid: target,
    itemUuid: target + ".Item.Club",
    participant: 1,
    attackerMessageId: "attack",
    responded: true,
    checkRevealed: true,
  });
  const d = message("result", {
    as: "CoC7ChatDamage",
    attackerUuid: target,
    itemUuid: state(b).itemUuid,
    targetUuid: attacker,
    rollDamage: true,
    isDamageInflicted: false,
    isCritical: false,
    isImpale: false,
    targetArmor: "1d3",
    ignoreArmor: false,
  });
  setup(t, [a, b, d]);
  return { a, b, d };
}

test("CoC7 Fight Back preserves the exact recipient and follows native damage through application", async (t) => {
  const { a, b, d } = exchange(t);
  const before = structuredClone(d);
  for (const m of [a, b]) assert.equal((await read(m)).melee.damageMessageUuid, d.uuid);
  const open = await read(d);
  assert.deepEqual(open.participants, []);
  assert.ok(open.combat && open.pending);
  assert.equal(open.damage.attackMessageUuid, a.uuid);
  assert.equal(open.damage.defenseMessageUuid, b.uuid);
  assert.equal(open.damage.sourceUuid, target);
  assert.equal(open.damage.recipientUuid, attacker);
  assert.equal(open.damage.armor, "1d3");
  assert.equal(open.damage.rolledTotal, null);
  assert.deepEqual(d, before);

  d.rolls.push({ total: 4 });
  state(d).targetArmor = 2;
  const rolled = await read(d);
  assert.equal(rolled.damage.rolledTotal, 4);
  assert.ok(rolled.pending && !rolled.damage.applied);
  assert.notEqual(rolled.revision, open.revision);
  state(d).isDamageInflicted = true;
  const applied = await read(d);
  assert.ok(applied.damage.applied && !applied.pending);
  assert.notEqual(applied.revision, rolled.revision);
  assert.deepEqual(await read(d), applied);
});

test("CoC7 follows a damage ID held only by the responding player through a reciprocal melee pair", async (t) => {
  const { a, b, d } = exchange(t);
  delete state(a).damageMessageId;
  assert.equal((await read(a)).melee.damageMessageUuid, d.uuid);
  assert.equal((await read(b)).melee.damageMessageUuid, d.uuid);
  assert.equal((await read(d)).damage.attackMessageUuid, a.uuid);
  assert.equal((await read(d)).damage.defenseMessageUuid, b.uuid);
  state(a).damageMessageId = "different";
  assert.equal((await read(b)).melee.damageMessageUuid, null);
  assert.equal((await read(d)).damage.attackMessageUuid, null);
  delete state(a).damageMessageId;
  state(a).targetMessageId = "different";
  assert.equal((await read(d)).damage.defenseMessageUuid, null);
});

test("CoC7 withholds ambiguous, broken, retargeted or mismatched melee links", async (t) => {
  const { a, b, d } = exchange(t);
  const unlinked = async () => {
    assert.equal((await read(a)).melee.damageMessageUuid, null);
    assert.equal((await read(d)).damage.attackMessageUuid, null);
    assert.equal((await read(d)).damage.defenseMessageUuid, null);
  };
  state(d).targetUuid = twin;
  await unlinked();
  state(d).targetUuid = attacker;
  state(d).itemUuid = target + ".Item.Other";
  await unlinked();
  state(d).itemUuid = state(b).itemUuid;
  state(b).attackerMessageId = "other";
  await unlinked();
  state(b).attackerMessageId = a.id;
  game.messages.contents.push(message("duplicate", { ...state(b) }));
  await unlinked();
  game.messages.contents.pop();
  game.messages.contents.splice(1, 1);
  await unlinked();
  assert.equal((await read(d)).damage.recipientUuid, attacker);
});

test("CoC7 does not treat reversed Dodge labels as a hit", async (t) => {
  const { a, d } = exchange(t);
  state(d).rollDamage = false;
  const result = await read(d);
  assert.equal(result.damage.attackMessageUuid, a.uuid);
  assert.equal(result.damage.recipientUuid, null);
  assert.equal(result.damage.sourceUuid, null);
  assert.ok(!result.pending && !result.damage.applied);
  state(d).isDamageInflicted = true;
  await assert.rejects(read(d), /Review this damage card/);
});

test("CoC7 only links a no-damage result to its own melee participants", async (t) => {
  const { a, b, d } = exchange(t);
  state(d).rollDamage = false;
  for (const [from, to] of [
    [attacker, twin],
    [twin, attacker],
    [target, target],
    [undefined, twin],
  ]) {
    Object.assign(state(d), { attackerUuid: from, targetUuid: to });
    assert.equal((await read(a)).melee.damageMessageUuid, null);
    assert.equal((await read(b)).melee.damageMessageUuid, null);
    assert.equal((await read(d)).damage.attackMessageUuid, null);
  }
  for (const [from, to] of [
    [attacker, target],
    [target, attacker],
    [undefined, attacker],
    [undefined, undefined],
  ]) {
    Object.assign(state(d), { attackerUuid: from, targetUuid: to });
    assert.equal((await read(d)).damage.attackMessageUuid, a.uuid);
  }
});

function firearm(t) {
  const m = message("ranged", {
    as: "CoC7ChatCombatRanged",
    actorUuid: attacker,
    itemUuid: attacker + ".Item.Pistol",
    targets: [{ uuid: target, active: true, longRange: true, poolKeys: ["cover"] }],
    aiming: true,
    multipleShots: true,
    burst: false,
    fullAuto: false,
    weaponRolled: false,
    shots: [],
    damageRolled: false,
    damageDealt: false,
    damage: [],
  });
  setup(t, [m]);
  return m;
}
const shot = (total) => ({
  targetUuid: target,
  bulletsShot: 1,
  transitBullets: 0,
  dicePool: { difficulty: 2, malfunctionThreshold: 96 },
  total,
});

test("CoC7 keeps each shot in order, including shots skipped after a malfunction", async (t) => {
  const m = firearm(t);
  const actor = (uuid) => adapter.actor("CoC7", { uuid, system: { attribs: {} } }).recentCards;
  assert.equal(actor(target)[0].messageUuid, m.uuid);
  assert.deepEqual(actor(twin), []);
  const open = await read(m);
  assert.ok(open.combat && open.pending);
  assert.deepEqual(open.participants, []);
  assert.equal(open.ranged.targets[0].range, "long");
  assert.deepEqual(open.ranged.targets[0].poolKeys, ["cover"]);
  state(m).shots.push(shot(99), shot());
  state(m).weaponRolled = true;
  state(m).badConsequence = true;
  const result = await read(m);
  assert.equal(result.pending, false);
  assert.deepEqual(
    result.participants.map((p) => p.total),
    [99, null],
  );
  assert.deepEqual(
    result.ranged.shots.map((s) => s.malfunction),
    [true, null],
  );
  assert.equal(result.participants[0].difficulty, "hard");
});

test("CoC7 leaves unexplained gaps in a finished shot sequence pending", async (t) => {
  const m = firearm(t);
  const s = state(m);
  s.weaponRolled = true;
  for (const shots of [[], [shot()], [shot(75), shot()], [shot(), shot(99)], [shot(99), shot(), shot(75)]]) {
    s.shots = shots;
    assert.ok((await read(m)).pending);
  }
  s.shots = [shot(75), shot(99), shot()];
  assert.equal((await read(m)).pending, false);
});

test("CoC7 cannot confirm missing or mismatched ranged damage from card flags alone", async (t) => {
  const m = firearm(t);
  const s = state(m);
  s.shots = [shot(24), shot(24)];
  s.weaponRolled = s.damageRolled = s.damageDealt = true;
  assert.ok((await read(m)).pending);
  s.damage.push({ targetUuid: target, parts: [{ total: 2 }], dealt: true });
  assert.ok((await read(m)).pending);
  s.damage.push({ targetUuid: twin, parts: [{ total: 2 }], dealt: true });
  assert.ok((await read(m)).pending);
  s.damage[1].targetUuid = target;
  assert.equal((await read(m)).pending, false);
  s.damage[1].parts = [];
  assert.ok((await read(m)).pending);
});

test("CoC7 reports per-hit totals and native ranged application independently", async (t) => {
  const m = firearm(t);
  const s = state(m);
  s.shots.push(shot(24));
  s.weaponRolled = true;
  assert.ok((await read(m)).pending);
  s.damageRolled = true;
  s.damage.push({ targetUuid: target, parts: [{ total: 3 }, { total: 2 }], dealt: false });
  const rolled = await read(m);
  assert.deepEqual(rolled.ranged.damage, [{ targetUuid: target, totals: [3, 2], dealt: false }]);
  assert.ok(rolled.pending);
  s.damageDealt = true;
  // The card-level flag alone does not confirm application to every recipient.
  assert.ok((await read(m)).pending);
  s.damage[0].dealt = true;
  const complete = await read(m);
  assert.ok(!complete.pending && complete.ranged.damage[0].dealt);
  assert.notEqual(rolled.revision, complete.revision);
  game.CoC7.messageResults = () => [];
  await assert.rejects(read(m), /Review these shots/);
});
