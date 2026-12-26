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
