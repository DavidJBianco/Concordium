import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";

const fixture = { id: "CoC7", directory: process.env.COC7_PATH };

// The harness creates a fresh world. One investigator belongs to the player.
// Both opponents come from the same NPC but have independent HP and ammunition.
async function createActors(owner) {
  async function actor(type, name, ownership) {
    const characteristics = { str: 50, con: 70, siz: 70, dex: 50, app: 50, int: 50, pow: 50, edu: 50 };
    const system = {
      characteristics: Object.fromEntries(Object.entries(characteristics).map(([k, value]) => [k, { value }])),
      attribs: { hp: { value: 14 }, armor: { value: "1" }, lck: { value: 50 }, san: { value: 50 } },
    };
    const a = await Actor.create({ type, name, ownership, system }, { renderSheet: false });
    await a.update({ "system.attribs.armor.value": "1" });
    return a;
  }
  const investigator = await actor("character", "Courier", { [owner]: 3 });
  const guard = await actor("npc", "Guard", {});
  await game.users.get(owner).update({ character: investigator.id });
  async function equip(a, name, ranged = false) {
    const properties = ranged ? { firearm: true } : { fighting: true };
    const [skill] = await a.createEmbeddedDocuments("Item", [
      {
        type: "skill",
        name: ranged ? "Firearms (Handgun)" : "Fighting (Brawl)",
        system: { base: 0, adjustments: { personal: 60 }, properties },
      },
    ]);
    const [weapon] = await a.createEmbeddedDocuments("Item", [
      {
        type: "weapon",
        name,
        system: {
          skill: { main: { id: skill.id, name: skill.name } },
          properties: { rngd: ranged, addb: false, ahdb: false },
          range: { normal: { value: ranged ? "20" : "1", damage: "1d6" } },
          ...(ranged ? { ammo: 8, bullets: 8, malfunction: 97, usesPerRound: { normal: "1", max: "3" } } : {}),
        },
      },
    ]);
    return weapon.id;
  }
  return {
    investigator: investigator.uuid,
    guard: guard.uuid,
    counter: await equip(investigator, "Cane"),
    melee: await equip(guard, "Staff"),
    pistol: await equip(guard, "Sidearm", true),
  };
}

const timeout = 8000;
const wait = async (page, predicate, arg) => {
  const result = await page.waitForFunction(predicate, arg, { timeout });
  return result.jsonValue();
};

// Use real keyboard input. Some CoC7 handlers consult currentTarget after
// awaiting the native card. Limit deterministic dice to the one rolling client.
async function press(page, uuid, action, { set, faces, sides = 10 } = {}) {
  const message = page.locator('li.chat-message[data-message-id="' + uuid.split(".")[1] + '"]').last();
  const content = message.locator(".message-content");
  await content.evaluate((e) => e.classList.add("expanded"), undefined, { timeout });
  const selector = '[data-action="' + action + '"]' + (set ? '[data-set="' + set + '"]' : "");
  const button = content.locator("button" + selector).last();
  await button.waitFor({ state: "visible", timeout });
  assert.ok(await button.isEnabled(), action);
  if (faces) {
    await page.evaluate(
      ({ faces, sides }) => {
        const original = CONFIG.Dice.randomUniform;
        const next = () => {
          const face = faces.shift();
          if (!faces.length) CONFIG.Dice.randomUniform = original;
          return 1 - (face - 0.5) / sides;
        };
        CONFIG.Dice.randomUniform = next;
        setTimeout(() => {
          if (CONFIG.Dice.randomUniform === next) CONFIG.Dice.randomUniform = original;
        }, 2500);
      },
      { faces, sides },
    );
  }
  await button.press("Enter", { timeout });
}

test("CoC7 native combat preserves participants, shot results and CON checks", { timeout: 150000 }, (t) =>
  runWorld(t, fixture, async ({ gm, player, call, caps }) => {
    assert.equal(caps.adapter.id, "CoC7");
    assert.ok(caps.actions.includes("inspect_coc7_card"));
    const ids = await gm.evaluate(createActors, await player.evaluate(() => game.user.id));
    const scene = await call("apply_document_batch", {
      operations: [{ op: "create", type: "Scene", data: { name: "Courtyard", tokenVision: false } }],
    });
    const sceneUuid = scene.results[0].document.uuid;
    await call("switch_scene", { sceneUuid, operation: "activate" });
    for (const page of [gm, player]) {
      await wait(page, (uuid) => canvas.ready && canvas.scene.uuid === uuid, sceneUuid);
      await page.evaluate(() => {
        ui.sidebar.changeTab("chat", "primary");
        ui.sidebar.expand();
      });
    }
    async function place(key, actorUuid, x, actorLink) {
      const { tokenUuid } = await call("place_actor_token", { sceneUuid, key, actorUuid, x, y: 800, actorLink });
      const actor = await gm.evaluate((uuid) => fromUuidSync(uuid).actor.uuid, tokenUuid);
      return { tokenUuid, actor };
    }
    const pc = await place("courier", ids.investigator, 800, true);
    const east = await place("east", ids.guard, 1000, false);
    const west = await place("west", ids.guard, 600, false);
    assert.notEqual(east.actor, west.actor);
    await wait(player, (id) => game.user.character?.uuid === id && fromUuidSync(id).isOwner, pc.actor);
    const read = async (messageUuid) => (await call("inspect_coc7_card", { messageUuid })).result;
    const sheet = async (t) => (await call("inspect_actor", { subjectUuid: t.tokenUuid })).extensions.CoC7;
    const target = (t) => call("set_token_selection", { sceneUuid, kind: "targeted", tokenUuids: [t.tokenUuid] });

    async function attack(t, weaponId) {
      await target(pc);
      const old = await gm.evaluate(
        async ({ tokenUuid, weaponId }) => {
          const a = fromUuidSync(tokenUuid).actor;
          const old = game.messages.map((m) => m.id);
          await a.weaponRoll(a.items.get(weaponId), a.uuid);
          return old;
        },
        { tokenUuid: t.tokenUuid, weaponId },
      );
      return wait(
        gm,
        ({ old, actor, weaponId }) =>
          game.messages.find((m) => {
            const s = m.flags.CoC7?.load;
            return !old.includes(m.id) && s?.actorUuid === actor && s.itemUuid === actor + ".Item." + weaponId;
          })?.uuid,
        { old, actor: t.actor, weaponId },
      );
    }

    async function fightBack(t, faces) {
      const strike = await attack(t, ids.melee);
      await press(gm, strike, "attackerRoll", { faces });
      const defense = await wait(
        gm,
        (id) => {
          const m = fromUuidSync(id);
          const other = game.messages.get(m.flags.CoC7.load.targetMessageId);
          return other?.flags.CoC7.load.attackerMessageId === m.id && other.uuid;
        },
        strike,
      );
      const hidden = await read(strike);
      assert.equal(hidden.melee.checkRevealed, false);
      assert.equal(hidden.melee.counterpartUuid, defense);
      assert.ok((await sheet(pc)).recentCards.find((c) => c.messageUuid === strike).private);
      await press(player, defense, "setFightBack");
      const menu = player.locator("#dropdown-" + defense.split(".")[1]);
      await menu.locator('[data-item-id="' + ids.counter + '"]').press("Enter", { timeout });
      await press(player, defense, "targetRoll", { faces: [2, 5] });
      // A player can record the damage ID on their own defense alone.
      const result = await wait(
        gm,
        (id) => {
          const s = fromUuidSync(id).flags.CoC7.load;
          return s.responded && s.damageMessageId && game.messages.get(s.damageMessageId)?.uuid;
        },
        defense,
      );
      const [a, b, d] = await Promise.all([read(strike), read(defense), read(result)]);
      assert.equal(a.melee.damageMessageUuid, result);
      assert.equal(b.melee.damageMessageUuid, result);
      assert.equal(b.melee.counterpartUuid, strike);
      assert.equal(b.participants[0].grade, "hard");
      assert.equal(d.damage.attackMessageUuid, strike);
      assert.equal(d.damage.defenseMessageUuid, defense);
      return d;
    }
    const tie = await fightBack(east, [2, 6]);
    assert.equal(tie.damage.sourceUuid, east.actor);
    assert.equal(tie.damage.recipientUuid, pc.actor);
    const counter = await fightBack(west, [5, 8]);
    assert.equal(counter.damage.sourceUuid, pc.actor);
    assert.equal(counter.damage.recipientUuid, west.actor);
    await target(east);
    await press(gm, counter.messageUuid, "rollDamage", { faces: [5], sides: 6 });
    await wait(gm, (id) => fromUuidSync(id).rolls.length === 1, counter.messageUuid);
    assert.equal((await read(counter.messageUuid)).damage.rolledTotal, 5);
    await press(gm, counter.messageUuid, "dealDamage");
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.isDamageInflicted, counter.messageUuid);
    await wait(player, (id) => fromUuidSync(id).actor.system.attribs.hp.value === 10, west.tokenUuid);
    assert.equal((await sheet(west)).hp.value, 10);
    assert.equal((await sheet(east)).hp.value, 14);
    assert.ok((await read(counter.messageUuid)).damage.applied);
    assert.ok(!(await read(tie.messageUuid)).damage.applied);

    const ammo = () =>
      gm.evaluate(({ actor, pistol }) => fromUuidSync(actor).items.get(pistol).system.ammo, {
        actor: east.actor,
        pistol: ids.pistol,
      });
    async function aim() {
      const id = await attack(east, ids.pistol);
      await press(gm, id, "toggleTargetValue", { set: "baseRange" });
      await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.targets[0].baseRange, id);
      assert.equal((await read(id)).ranged.targets[0].targetUuid, pc.actor);
      return id;
    }
    const single = await aim();
    await press(gm, single, "range-initiator-roll", { faces: [3, 4] });
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.weaponRolled, single);
    assert.equal((await read(single)).participants[0].total, 34);
    assert.equal(await ammo(), 7);
    await press(gm, single, "roll-range-damage", { faces: [5], sides: 6 });
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.damageRolled, single);
    assert.deepEqual((await read(single)).ranged.damage, [{ targetUuid: pc.actor, totals: [5], dealt: false }]);
    await press(gm, single, "deal-range-damage");
    await wait(player, (id) => fromUuidSync(id).system.attribs.hp.value === 10, pc.actor);
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.damageDealt, single);
    assert.equal((await read(single)).ranged.damage[0].dealt, true);

    const multi = await aim();
    await press(gm, multi, "toggleValue", { set: "multipleShots" });
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.multipleShots, multi);
    for (const count of [1, 2]) {
      await press(gm, multi, "range-initiator-shoot");
      await wait(gm, ([id, n]) => fromUuidSync(id).flags.CoC7.load.shots.length === n, [multi, count]);
    }
    await press(gm, multi, "range-initiator-roll", { faces: [9, 9, 9] });
    await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.weaponRolled, multi);
    const stopped = await read(multi);
    assert.deepEqual(
      stopped.ranged.shots.map((s) => s.malfunction),
      [true, null],
    );
    assert.deepEqual(
      stopped.participants.map((p) => p.total),
      [99, null],
    );
    assert.equal(stopped.pending, false);
    assert.equal(await ammo(), 6);

    async function conCheck(purpose, faces, passed) {
      const id = await wait(
        gm,
        ({ actor, survival }) =>
          game.messages.find((m) => {
            const s = m.flags.CoC7?.load;
            return s?.as === "CoC7ConCheck" && s.actorUuid === actor && s.stayAlive === survival;
          })?.uuid,
        { actor: pc.actor, survival: purpose === "survival" },
      );
      const before = await read(id);
      assert.ok(before.pending);
      assert.equal(before.constitution.purpose, purpose);
      await press(player, id, "rollConCheck", { faces });
      await wait(gm, (id) => fromUuidSync(id).flags.CoC7.load.dicePool.rolledDice[0].rolled, id);
      const after = await read(id);
      assert.notEqual(after.revision, before.revision);
      assert.equal(after.participants[0].actorUuid, pc.actor);
      assert.equal(after.participants[0].passed, passed);
      assert.equal(after.pending, false);
    }
    // The native sheet calls for CON on a major wound and again for survival at zero.
    await gm.evaluate((id) => fromUuidSync(id).dealDamage(7, { ignoreArmor: true }), pc.actor);
    await conCheck("consciousness", [1, 10], true);
    assert.equal((await sheet(pc)).hp.value, 3);
    await gm.evaluate(async (id) => {
      const actor = fromUuidSync(id);
      await actor.dealDamage(3, { ignoreArmor: true });
      await actor.sheet.checkForDeath();
    }, pc.actor);
    assert.ok((await sheet(pc)).conditions.includes("dying"));
    await conCheck("survival", [8, 7], false);
    await wait(player, (id) => fromUuidSync(id).system.conditions.dead.value, pc.actor);
    assert.ok((await sheet(pc)).conditions.includes("dead"));
  }),
);
