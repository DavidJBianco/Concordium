import { test } from "node:test";
import assert from "node:assert/strict";
import { runWorld } from "./harness.mjs";
import { id, tools, basic } from "./carl-tools.mjs";
test("Carl independent world, card privacy, exact sheet and interrupted rewards", { timeout: 160000 }, (t) =>
  runWorld(t, { id, directory: process.env.CARL_PATH }, async ({ gm, player, call, caps }) => {
    assert.ok(caps.actions.includes("roll_carl_action"), JSON.stringify(caps.adapter));
    const { create, ref, act, item, look, roll, sheet, take, advance, health } = tools(call);
    const pc = await create("Actor", { name: "Pat", type: "pc" }),
      mob = await create("Actor", { name: "Guard", type: "mob" }),
      car = await create("Actor", { name: "Truck", type: "vehicle" });
    const stale = await ref(pc);
    for (const [uuid, type] of [
      [pc, "pc"],
      [mob, "mob"],
      [car, "vehicle"],
    ])
      await act("configure_carl_actor", uuid, {
        build:
          type === "vehicle"
            ? { type, driverUuid: pc, speed: 2, drivingTarget: 2, armor: 1 }
            : { type, stats: basic, level: 1, armor: 2, floor: 1, ...(type === "mob" && { mobWhisper: true }) },
      });
    assert.match(
      await call("change_carl_health", { ...stale, change: { kind: "damage", points: 12 } }, true),
      /stale/i,
    );
    assert.equal((await look(pc)).slots, 10);
    for (const [points, n] of [
      [4, 10],
      [9, 8],
    ])
      assert.equal((await health(pc, { kind: "damage", points })).after, n);
    assert.equal((await health(pc, { kind: "heal", slots: 1 })).after, 9);
    const img = "icons/svg/item-bag.svg";
    const skills = [];
    for (const rank of [4, 5])
      skills.push(
        await item(pc, "Repair " + rank, img, {
          type: "skill",
          stat: "intelligence",
          mark: true,
          checkType: "unopposed",
          rank,
        }),
      );
    const attack = await item(mob, "Tongs", img, {
      type: "attack",
      rank: 1,
      die: "1d6",
      damageBonus: 3,
      stat: "strength",
      damageType: "pinch",
    });
    const check = await roll(pc, { kind: "skill", itemUuid: skills[0] });
    await player.waitForFunction((u) => fromUuidSync(u)?.isContentVisible, check.messageUuid);
    assert.match(
      await call(
        "roll_carl_action",
        { ...(await ref(mob)), action: { kind: "attack", itemUuid: attack }, audience: "public" },
        true,
      ),
      /audience/,
    );
    for (const kind of ["attack", "damage"]) {
      const card = await roll(mob, { kind, itemUuid: attack }, "gm");
      assert.ok(card.rolls.length);
      assert.equal(await player.evaluate((u) => !!fromUuidSync(u)?.isContentVisible, card.messageUuid), false);
    }
    for (const kind of ["drive", "race", "ram"]) assert.ok((await roll(car, { kind, driverUuid: pc })).rolls.length);
    const opponent = { ...(await ref(mob)), stat: "strength" };
    const arm = { kind: "stat", stat: "strength" };
    const untrained = { kind: "untrained", name: "Arm Wrestling", stat: "strength" };
    const before = await gm.evaluate((u) => fromUuidSync(u).toObject(), pc);
    const refuse = async (subject, action, reason) => {
      const count = await gm.evaluate(() => game.messages.size);
      assert.match(await call("roll_carl_action", { ...subject, action, audience: "public" }, true), reason);
      assert.equal(await gm.evaluate(() => game.messages.size), count);
    };
    const checkCard = async ({ messageUuid }, pattern) => {
      for (const page of [gm, player]) {
        await page.waitForFunction((u) => fromUuidSync(u)?.isContentVisible, messageUuid);
        const text = await page.evaluate(
          (u) =>
            new DOMParser().parseFromString(fromUuidSync(u).content, "text/html").body.textContent.replace(/\s+/g, " "),
          messageUuid,
        );
        assert.match(text, pattern);
      }
    };
    await refuse(await ref(pc), { ...untrained, name: " REPAIR 4 " }, /owned skill/i);
    await refuse(await ref(pc), { ...arm, opponent }, /whisper/i);
    await refuse(await ref(pc), { ...arm, opponent: { ...(await ref(pc)), stat: "strength" } }, /different/i);
    await act("configure_carl_actor", mob, {
      build: { type: "mob", stats: basic, level: 1, armor: 2, floor: 1, mobWhisper: false },
    });
    await refuse(await ref(pc), { ...arm, opponent }, /stale/i);
    Object.assign(opponent, await ref(mob));
    await refuse(await ref(pc), { ...arm, opponent, difficulty: 10 }, /manual difficulty/i);
    // Fix only each disposable world's next d20(s). A high first die must lose to a lower second die.
    const faces = async (...values) =>
      gm.evaluate((ds) => {
        const original = CONFIG.Dice.randomUniform;
        CONFIG.Dice.randomUniform = () => {
          const value = ds.shift();
          if (!ds.length) CONFIG.Dice.randomUniform = original;
          return 1 - (value - 0.5) / 20;
        };
      }, values);
    await faces(15, 5);
    const first = await roll(pc, { ...untrained, opponent });
    assert.equal(first.rolls.length, 1);
    assert.equal(first.rolls[0].total, 7);
    assert.match(first.rolls[0].formula, /2d20kl/);
    assert.deepEqual(first.check, {
      type: "opposed",
      difficulty: 13,
      floor: 1,
      natural: 5,
      degree: "failure",
      opponent: { subjectUuid: mob, stat: "strength", modifier: 2 },
    });
    await checkCard(first, /Arm Wrestling.*Opposed.*DC\s*13/i);
    for (const [die, degree] of [
      [11, "success"],
      [10, "nearMiss"],
      [1, "criticalFailure"],
      [20, "criticalSuccess"],
    ]) {
      await faces(die);
      const raw = await roll(pc, { ...arm, opponent });
      assert.equal(raw.check.natural, die);
      assert.equal(raw.check.degree, degree);
      assert.equal(raw.rolls[0].total, die + 2);
      await checkCard(raw, /Strength.*Opposed.*DC\s*13/i);
    }
    assert.equal((await roll(pc, arm)).check.difficulty, 11);
    const contest = await roll(pc, { kind: "skill", itemUuid: skills[0], opponent });
    await checkCard(contest, /Repair 4.*Opposed.*DC\s*13/i);
    assert.equal(contest.rolls[0].total, contest.check.natural + 6);
    assert.equal((await roll(pc, { kind: "skill", itemUuid: skills[0], difficulty: 16 })).check.difficulty, 16);
    assert.deepEqual(await gm.evaluate((u) => fromUuidSync(u).toObject(), pc), before);
    const talk = await item(pc, "Talk", img, {
      type: "skill",
      stat: "charisma",
      rank: 4,
      mark: false,
      checkType: "opposed",
    });
    await refuse(await ref(pc), { kind: "skill", itemUuid: talk }, /opponent/i);
    await checkCard(await roll(pc, { kind: "skill", itemUuid: talk, opponent }), /Talk.*Opposed.*DC\s*13/i);
    await gm.evaluate(() => game.settings.set("core", "messageMode", "gm"));
    const privateCard = await roll(pc, { ...untrained, opponent }, "gm");
    assert.equal(await player.evaluate((u) => !!fromUuidSync(u)?.isContentVisible, privateCard.messageUuid), false);
    await gm.evaluate(() => game.settings.set("core", "messageMode", "public"));
    const drive = { kind: "drive", driverUuid: pc };
    const carRef = await ref(car);
    await refuse(carRef, { ...drive, driverUuid: mob, maneuver: "stop" }, /driver/i);
    await gm.evaluate(
      (u) =>
        fromUuidSync(u)
          .update({ "system.speed": 3 })
          .then(() => true),
      car,
    );
    await refuse(carRef, { ...drive, maneuver: "stop" }, /stale/i);
    const v = await look(car);
    assert.equal(v.drivingMode, "accelerate");
    for (const [maneuver, dc, pattern] of [
      ["stop", 13, /stop.*DC\s*13/i],
      ["longhaul", 16, /Long-distance.*DC\s*16/i],
      ["accelerate", 12, /accelerate.*DC\s*12/i],
    ]) {
      const result = await roll(car, { ...drive, maneuver });
      assert.deepEqual(result.driving, { maneuver, driverUuid: pc, difficulty: dc });
      await checkCard(result, pattern);
      assert.deepEqual(await look(car), v);
    }
    await gm.evaluate(
      (u) =>
        fromUuidSync(u)
          .update({ "system.mobWhisper": true })
          .then(() => true),
      mob,
    );
    // A hit against an unlinked placed mob cannot touch the base Actor.
    const sceneUuid = await create("Scene", { name: "Loading bay", tokenVision: false });
    await call("switch_scene", { sceneUuid, operation: "activate" });
    await gm.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid);
    const { tokenUuid } = await call("place_actor_token", {
      actorUuid: mob,
      actorLink: false,
      key: "clerk",
      name: "North Clerk",
      sceneUuid,
      x: 600,
      y: 500,
      hidden: false,
    });
    // An unlinked token can have different stats and privacy from its base mob.
    await gm.evaluate(async (u) => {
      const t = fromUuidSync(u);
      await t.actor.update({ "system.stats.strength.base": 8, "system.mobWhisper": false });
      await t.update({ hidden: true });
    }, tokenUuid);
    const vsToken = async () => ({ ...arm, opponent: { ...(await ref(tokenUuid)), stat: "strength" } });
    await refuse(await ref(pc), await vsToken(), /hidden/i);
    await gm.evaluate(async (u) => {
      await fromUuidSync(u).update({ hidden: false });
    }, tokenUuid);
    const placed = await roll(pc, await vsToken());
    assert.equal(placed.check.opponent.subjectUuid, tokenUuid);
    assert.equal(placed.check.difficulty, 14);
    assert.equal((await look(mob)).stats.strength.modifier, 2);
    await gm.evaluate(async (u) => {
      await fromUuidSync(u).actor.update({ "system.mobWhisper": true });
    }, tokenUuid);
    const clone = await sheet(tokenUuid);
    const copyAttack = clone.inventory.find((row) => row.name === "Tongs").uuid;
    const card = await roll(tokenUuid, { kind: "attack", itemUuid: copyAttack }, "gm");
    assert.equal(
      await gm.evaluate((u) => fromUuidSync(u).speaker.token, card.messageUuid),
      tokenUuid.split(".").at(-1),
    );
    const initial = (await look(mob)).slots;
    assert.equal((await health(tokenUuid, { kind: "damage", points: 99 })).after, 0);
    assert.equal((await look(mob)).slots, initial);
    const gear = await item(null, "Ticket", img, { type: "gear" });
    const box = await item(null, "Parcel", img, {
      type: "lootBox",
      tier: "bronze",
      contents: [{ uuid: gear, name: "Ticket" }],
    });
    const award = await item(pc, "Reward", img, { type: "achievement", contents: [{ uuid: box, name: "Parcel" }] });
    const [ownedBox] = (await take(pc, award, "claim")).grants;
    const retry = async (itemUuid, step) =>
      call("resolve_carl_reward", { ...(await ref(pc)), itemUuid, step, gmConfirmed: true }, true);
    assert.match(await retry(award, "claim"), /claimed/);
    const [gift] = (await take(pc, ownedBox, "open")).grants;
    assert.equal(await gm.evaluate((u) => fromUuidSync(u).name, gift), "Ticket");
    // Exercise both native compensation outcomes without touching other awards.
    for (const rollbackFails of [false, true]) {
      const name = rollbackFails ? "Unreconciled" : "Rolled back";
      const parcel = await item(pc, name, img, {
        type: "lootBox",
        tier: "bronze",
        contents: [{ name: name + " prize" }],
      });
      await gm.evaluate(
        ({ parcel, rollbackFails }) => {
          const box = fromUuidSync(parcel);
          box.delete = async () => {
            throw Error("fixture removal interrupted");
          };
          if (rollbackFails)
            box.parent.deleteEmbeddedDocuments = async () => {
              throw Error("fixture compensation interrupted");
            };
        },
        { parcel, rollbackFails },
      );
      await retry(parcel, "open");
      await gm.evaluate((parcel) => {
        const box = fromUuidSync(parcel);
        delete box.delete;
        delete box.parent.deleteEmbeddedDocuments;
      }, parcel);
      assert.match(await retry(parcel, "open"), /interrupted/);
      const inventory = (await sheet(pc)).inventory;
      assert.ok(inventory.some((x) => x.uuid === parcel && x.extensions[id].reserved));
      assert.equal(inventory.filter((x) => x.name === name + " prize").length, Number(rollbackFails));
      assert.ok(inventory.some((x) => x.uuid === gift));
    }
    const broken = await item(pc, "Break", img, {
      type: "lootBox",
      tier: "gold",
      contents: [{ uuid: gear, name: "Ticket" }],
    });
    await gm.evaluate(
      (u) =>
        fromUuidSync(u)
          .delete()
          .then(() => true),
      gear,
    );
    assert.match(await retry(broken, "open"), /missing/i);
    const interrupted = await item(pc, "Interruption", img, { type: "achievement", contents: [{ name: "Fragile" }] });
    await gm.evaluate((u) => {
      const a = fromUuidSync(u);
      a.createEmbeddedDocuments = async () => {
        throw Error("fixture interruption");
      };
    }, pc);
    await retry(interrupted, "claim");
    await gm.evaluate((u) => {
      delete fromUuidSync(u).createEmbeddedDocuments;
    }, pc);
    assert.match(await retry(interrupted, "claim"), /interrupted/);
    assert.equal((await sheet(pc)).inventory.filter((x) => x.name === "Fragile").length, 0);
    for (const [i, checkpoint] of ["session", "floor"].entries()) {
      const r = await advance(pc, checkpoint);
      assert.deepEqual(Object.keys(r.rolls), [skills[i].split(".").at(-1)]);
      assert.equal(r.counter, i + 1);
    }
    assert.deepEqual(await gm.evaluate((ids) => ids.map((u) => fromUuidSync(u).system.mark), skills), [false, false]);
  }),
);
