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
    const tick = { kind: "debuff", points: 4, portions: [{ type: "cold" }] };
    const plan = await act("preview_carl_damage", pc, { preview: tick });
    assert.deepEqual([plan.before, plan.absorbed, plan.after], [9, 0, 8]);
    assert.equal((await look(pc)).slots, 9);
    const change = { ...tick, eventId: crypto.randomUUID(), expectedAfter: plan.after };
    assert.equal((await health(pc, change)).after, 8);
    assert.match(
      await call(
        "change_carl_health",
        { ...(await ref(pc)), change: { ...change, eventId: change.eventId.toUpperCase(), expectedAfter: 7 } },
        true,
      ),
      /already applied/i,
    );
    assert.equal((await look(pc)).slots, 8);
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
        { ...(await ref(mob)), action: { kind: "damage", itemUuid: attack }, audience: "public" },
        true,
      ),
      /audience/,
    );
    assert.ok(Number.isFinite((await look(mob)).mobEvade));
    assert.ok(Number.isFinite((await sheet(mob)).inventory.find((row) => row.uuid === attack).extensions[id].mobToHit));
    assert.match(
      await call(
        "roll_carl_action",
        { ...(await ref(mob)), action: { kind: "attack", itemUuid: attack }, audience: "gm" },
        true,
      ),
      /fixed target/i,
    );
    {
      const card = await roll(mob, { kind: "damage", itemUuid: attack }, "gm");
      assert.ok(card.rolls.length);
      assert.equal(await player.evaluate((u) => !!fromUuidSync(u)?.isContentVisible, card.messageUuid), false);
    }
    for (const kind of ["drive", "race", "ram"])
      assert.ok((await roll(car, { kind, driverUuid: pc, nativeRules: true })).rolls.length);
    const opponent = { ...(await ref(mob)), stat: "strength" };
    const arm = { kind: "stat", stat: "strength" };
    const untrained = { kind: "untrained", name: "Arm Wrestling", stat: "strength" };
    const empty = await item(pc, "Pending", img, {
      type: "skill",
      stat: "strength",
      mark: false,
      checkType: "unopposed",
      rank: 0,
    });
    const spellId = await gm.evaluate(async (u) => {
      const actor = fromUuidSync(u);
      await actor.update({ "system.mana.value": 3 });
      const [spell] = await actor.createEmbeddedDocuments("Item", [
        {
          type: "spell",
          name: "Light Weaving",
          system: { rank: 2, stat: "intelligence", manaCost: 3, class: "Channeler", onHotlist: true },
        },
      ]);
      return spell.id;
    }, pc);
    const cost = (await look(pc)).spellReview[0];
    assert.equal(cost.nativeCost, 3);
    assert.equal(cost.nativeAffordable, true);
    assert.equal(cost.reviewClassCost, true);
    const linked = await item(pc, "Luminous strand", img, {
      type: "attack",
      rank: 1,
      stat: "intelligence",
      die: "1d6",
      damageBonus: 0,
      damageType: "light",
    });
    await gm.evaluate(([u, s]) => fromUuidSync(u).setAttackSource(s), [linked, spellId]);
    const link = (await sheet(pc)).inventory.find((row) => row.uuid === linked).extensions[id];
    assert.ok(!link.linkedSkill);
    assert.deepEqual(link.linkedItemIds, [spellId]);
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
    for (const kind of ["attack", "damage"]) await refuse(await ref(pc), { kind, itemUuid: linked }, /linked/);
    assert.equal((await look(pc)).mana.value, 3);
    await refuse(await ref(pc), { ...untrained, name: " REPAIR 4 " }, /owned skill/i);
    await refuse(await ref(pc), { ...untrained, name: "Light Weaving" }, /spell/i);
    await refuse(await ref(pc), { kind: "skill", itemUuid: empty }, /rank-zero/i);
    await refuse(await ref(pc), { ...arm, opponent }, /whisper/i);
    await refuse(await ref(pc), { ...arm, opponent: { ...(await ref(pc)), stat: "strength" } }, /different/i);
    await act("configure_carl_actor", mob, {
      build: { type: "mob", stats: basic, level: 1, armor: 2, floor: 1, mobWhisper: false },
    });
    await refuse(await ref(pc), { ...arm, opponent }, /stale/i);
    Object.assign(opponent, await ref(mob));
    await refuse(await ref(pc), { ...arm, opponent, difficulty: 10 }, /manual difficulty/i);
    await refuse(
      await ref(pc),
      { ...untrained, chase: true, opponent: { ...opponent, stat: "dexterity" } },
      /same stat/i,
    );
    await refuse(await ref(pc), { kind: "skill", itemUuid: skills[0], chase: true, opponent }, /same stat/i);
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
    await gm.evaluate(() => game.settings.set("core", "messageMode", "gm"));
    const secret = await roll(pc, { kind: "skill", itemUuid: talk, opponent }, "gm");
    assert.equal(secret.advancementMark, "review");
    assert.equal(await gm.evaluate((u) => fromUuidSync(u).system.mark, talk), false);
    assert.equal(await player.evaluate((u) => !!fromUuidSync(u)?.isContentVisible, secret.messageUuid), false);
    await gm.evaluate(() => game.settings.set("core", "messageMode", "public"));
    await faces(12, 5);
    const assisted = await roll(pc, {
      kind: "skill",
      itemUuid: talk,
      opponent,
      disadvantage: 1,
      modifier: 2,
      withholdOutcome: true,
    });
    assert.equal(assisted.advancementMark, "recorded");
    assert.equal(assisted.check.natural, 5);
    assert.equal(assisted.rolls[0].total, 13);
    assert.doesNotMatch(
      await gm.evaluate((u) => fromUuidSync(u).content, assisted.messageUuid),
      /DC\s*13|Success|Failure/i,
    );
    const trained = await roll(pc, { kind: "skill", itemUuid: talk, opponent });
    await checkCard(trained, /Talk.*Opposed.*DC\s*13/i);
    assert.equal(trained.advancementMark, "alreadyMarked");
    const compare = { subjectUuid: pc, messageUuid: assisted.messageUuid, replacementUuid: trained.messageUuid };
    const recovered = (await call("inspect_carl_card", compare)).result;
    assert.deepEqual(recovered.cards.map(c => c.rolls[0].total), [13, trained.rolls[0].total]);
    assert.equal(recovered.replacementLink, "unverified");
    assert.equal(recovered.favorSpent, "unknown");
    assert.equal(recovered.current.skills.find(s => s.itemUuid === talk).mark, true);
    await call("inspect_carl_card", { ...compare, subjectUuid: mob }, true);
    await gm.evaluate(() => game.settings.set("core", "messageMode", "gm"));
    const privateCard = await roll(pc, { ...untrained, opponent }, "gm");
    assert.equal(await player.evaluate((u) => !!fromUuidSync(u)?.isContentVisible, privateCard.messageUuid), false);
    await gm.evaluate(() => game.settings.set("core", "messageMode", "public"));
    const road = { driverUuid: pc, move: 50 };
    const brake = await roll(car, { ...road, kind: "drive", maneuver: "stop" });
    assert.equal(brake.vehicle.difficulty, 20);
    await checkCard(brake, /stop.*DC\s*20/i);
    const race = await roll(car, { ...road, kind: "race", advantage: 2 });
    assert.match(race.rolls[0].formula, /2d20kh/);
    const jump = await roll(car, { ...road, kind: "drive", maneuver: "accelerate", advantage: 1, difficulty: 14 });
    assert.match(jump.rolls[0].formula, /^1d20/);
    assert.equal(jump.vehicle.difficulty, 14);
    await refuse(await ref(car), { ...road, kind: "drive", maneuver: "stop", difficulty: 14 }, /determined by Move/i);
    await refuse(await ref(car), { kind: "race", driverUuid: pc, advantage: 1, nativeRules: true }, /native vehicle/i);
    await faces(20, 20);
    const ram = await roll(car, { ...road, kind: "ram", targetEvade: 13 });
    assert.equal(ram.rolls.length, 1);
    assert.equal(ram.vehicle.ramDice, 9);
    const collision = { kind: "ramDamage", ...road, confirmedHit: true };
    await call("roll_carl_action", { ...await ref(car), action: { ...collision, ramMessageUuid: race.messageUuid }, audience: "public" }, true);
    const impact = await roll(car, { ...collision, ramMessageUuid: ram.messageUuid });
    assert.equal(impact.ramMessageUuid, ram.messageUuid);
    await refuse(await ref(car), { kind: "race", driverUuid: pc }, /Move/);
    const drive = { kind: "drive", driverUuid: pc, nativeRules: true };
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
    const card = await roll(tokenUuid, { kind: "damage", itemUuid: copyAttack }, "gm");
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
    assert.match(await call("give_actor_item", { actorUuid: pc, itemUuid: box }, true), /releaseContents/);
    assert.match(
      await call(
        "resolve_carl_reward",
        { ...(await ref(pc)), step: "claim", itemUuid: award, gmConfirmed: true },
        true,
      ),
      /releaseContents/,
    );
    const [ownedBox] = (await take(pc, award, "claim")).grants;
    const retry = async (itemUuid, step) =>
      call(
        "resolve_carl_reward",
        { ...(await ref(pc)), itemUuid, step, gmConfirmed: true, ...(step === "claim" && { releaseContents: true }) },
        true,
      );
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
      assert.deepEqual(
        Object.keys(r.rolls).sort(),
        (i ? [skills[i]] : [skills[i], talk]).map((u) => u.split(".").at(-1)).sort(),
      );
      assert.equal(r.counter, i + 1);
      assert.ok(r.messageUuid);
      const review = (await call("inspect_carl_card", { subjectUuid: pc, messageUuid: r.messageUuid })).result;
      assert.equal(review.current[checkpoint === "session" ? "pendingLevels" : "floor"], r.counter);
      assert.deepEqual(review.cards[0].rolls.map(d => d.total).sort(), Object.values(r.rolls).sort());
    }
    assert.deepEqual(await gm.evaluate((ids) => ids.map((u) => fromUuidSync(u).system.mark), skills), [false, false]);
    // An interrupted mark must not turn a confirmed card into a retry.
    const practice = await item(pc, "Balance", img, {
      type: "skill",
      rank: 1,
      stat: "dexterity",
      mark: false,
      checkType: "unopposed",
    });
    await gm.evaluate((u) => {
      fromUuidSync(u).update = async () => {
        throw Error("interrupted");
      };
    }, practice);
    const hold = async (die) => {
      await faces(die);
      return call("roll_carl_action", {
        ...(await ref(pc)),
        action: { kind: "skill", itemUuid: practice, withholdOutcome: true },
        audience: "public",
      });
    };
    const pending = await hold(8);
    assert.equal(pending.result.advancementMark, "unknown");
    assert.equal(pending.execution.status, "unknown");
    assert.equal(pending.execution.retrySafe, false);
    assert.equal(pending.execution.pendingSteps[0].sourceUuid, pending.result.messageUuid);
    await checkCard(pending.result, /Balance/);
    await gm.evaluate((u) => {
      delete fromUuidSync(u).update;
    }, practice);
    const fumble = await hold(1);
    assert.equal(fumble.result.check.natural, 1);
    assert.equal(fumble.execution.pendingSteps.length, 0);
    const eligible = await hold(10);
    assert.equal(eligible.execution.status, "pending");
    assert.equal(eligible.execution.pendingSteps[0].decisionMaker, "player");
  }),
);
