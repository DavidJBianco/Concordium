import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readBrief } from "../../showcases/prize/inputs.mjs";
import { runWorld } from "./harness.mjs";
import { tools, fixture } from "./carl-tools.mjs";
for (const rescue of [true, false])
  test(rescue ? "Passenger and parcel" : "Shortcut and surrender", { timeout: 160000 }, async (t) => {
    const baseline = process.env.PRIZE_BASELINE;
    assert.ok(baseline, "Set PRIZE_BASELINE to a paused opening folder.");
    const m = JSON.parse(await readFile(baseline + "/manifest.json", "utf8"));
    assert.equal(m.brief, (await readBrief()).hash, "Rebuild the opening after editing the Prize brief.");
    await runWorld(t, { ...fixture, baseline }, async ({ gm, player, call, join, caps }) => {
      assert.equal(caps.systemVersion, m.system);
      const kit = await join("Kit Rusk"),
        owners = [player, kit],
        pages = [gm, ...owners];
      const { batch, update, sheet, look, roll, advance, take, health } = tools(call);
      const [mira, mechanic] = m.actors.map((a) => a.uuid);
      const wait = async (list, fn, arg) => Promise.all(list.map((p) => p.waitForFunction(fn, arg, { timeout: 8000 })));
      const arrive = async (n) => {
        const map = m.maps[n];
        if (n) await call("switch_scene", { sceneUuid: map.sceneUuid, operation: "activate" });
        await wait(
          pages,
          (map) =>
            canvas.ready &&
            canvas.scene.uuid === map.sceneUuid &&
            fromUuidSync(map.tile).texture.src === map.live &&
            fromUuidSync(map.door).ds !== 1,
          { ...map, live: m.assets.live },
        );
        await wait(
          owners,
          (map) =>
            map.hidden.every((k) => !fromUuidSync(map.tokens[k])?.object?.visible) &&
            !!fromUuidSync(map.tokens[game.user.name === "Kit Rusk" ? 1 : 0]).object?.nameplate?.visible,
          map,
        );
        return map.tokens;
      };
      const say = async (p, content) => {
        const uuid = await p.evaluate(
          async (content) =>
            (
              await ChatMessage.create(
                { speaker: ChatMessage.getSpeaker({ actor: game.user.character }), content },
                { messageMode: "ic" },
              )
            ).uuid,
          content,
        );
        await gm.waitForFunction(({ uuid, content }) => fromUuidSync(uuid)?.content.includes(content), {
          uuid,
          content,
        });
      };
      const move = async (uuid, x, y) => {
        await update(uuid, { x: 100 * x, y: 100 * y });
        await wait(pages, ({ uuid, x, y }) => fromUuidSync(uuid)?.x === x * 100 && fromUuidSync(uuid)?.y === y * 100, {
          uuid,
          x,
          y,
        });
      };
      const unlock = async (n) => {
        const { door, tile, light } = m.maps[n];
        await batch(
          ...[
            [door, { ds: 1 }],
            [tile, { "texture.src": m.assets.safe }],
            [light, { hidden: true }],
          ].map(([uuid, data]) => ({ op: "update", uuid, data })),
        );
        await wait(
          pages,
          ({ door, tile, light, safe }) =>
            fromUuidSync(door)?.ds === 1 && fromUuidSync(tile)?.texture.src === safe && fromUuidSync(light)?.hidden,
          { door, tile, light, safe: m.assets.safe },
        );
      };
      const show = async (uuid) => {
        await update(uuid, { hidden: false });
        await wait(owners, (u) => fromUuidSync(u)?.object?.nameplate?.visible, uuid);
      };
      const card = async (uuid, action) => {
        const r = await roll(uuid, action);
        assert.ok(r.rolls.length);
        await wait(owners, (u) => fromUuidSync(u)?.isContentVisible, r.messageUuid);
        assert.deepEqual(
          await gm.evaluate((u) => fromUuidSync(u).rolls.map((r) => r.total), r.messageUuid),
          r.rolls.map((r) => r.total),
        );
        return r;
      };
      const exit = async (tokens) => {
        for (const [j, y] of [
          [0, 5],
          [1, 6],
        ]) {
          await move(tokens[j], 11, y);
          await move(tokens[j], 17, y);
        }
      };
      const lobby = await arrive(0);
      assert.ok(await gm.evaluate(() => game.paused));
      await gm.evaluate(async () => {
        await game.togglePause(false, true);
      });
      for (const [j, p] of owners.entries()) {
        assert.deepEqual(
          await p.evaluate(
            (m) => [game.user.character.uuid, ...m.journals.map((x) => !!fromUuidSync(x.journalUuid)?.visible)],
            m,
          ),
          [m.actors[j].uuid, true, true, false],
        );
        assert.equal((await look(m.actors[j].uuid)).floor, 1);
      }
      await say(player, rescue ? "Pip, who signed the other line?" : "Stamp this receipt. We are in a hurry.");
      await card(lobby[0], { kind: "skill", itemUuid: m.skills[1] });
      await unlock(0);
      await exit(lobby);
      const returns = await arrive(1);
      await show(returns[2]);
      await say(kit, rescue ? "Jam it with the ratchet. She rides with us." : "I am taking the shutter shortcut.");
      if (rescue) {
        await move(returns[1], 5, 6);
        await card(returns[1], { kind: "skill", itemUuid: m.skills[2] });
      }
      await unlock(1);
      await show(returns[3]);
      if (!rescue) {
        assert.equal((await health(returns[1], { kind: "damage", points: 9 })).after, 8);
        assert.equal((await look(mechanic)).slots, 8);
      }
      await exit(returns);
      if (rescue) await move(returns[2], 16, 6);
      const road = await arrive(2);
      if (rescue) await show(road[2]);
      await update(road[3], { hidden: false });
      if (rescue) {
        await card(road[6], { kind: "drive", driverUuid: mira });
        await move(road[6], 10, 5);
        await card(road[6], { kind: "race", driverUuid: mira, move: 50 });
      } else {
        await card(road[1], { kind: "skill", itemUuid: m.skills[3] });
      }
      await unlock(2);
      await wait(owners, (u) => fromUuidSync(u)?.object?.visible, road[3]);
      if (rescue) await move(road[6], 18, 5);
      await exit(road);
      const safe = await arrive(3);
      if (rescue) {
        await show(safe[2]);
        const { uuid } = await call("give_actor_item", { actorUuid: mechanic, itemUuid: m.award, overrides: { releaseContents: true } });
        const parcel = await take(mechanic, uuid, "claim");
        const opened = await take(mechanic, parcel.grants[0], "open");
        assert.equal(opened.grants.length, 2);
        await kit.waitForFunction((ids) => ids.every((id) => !!fromUuidSync(id)), opened.grants);
      } else {
        await say(player, "Keep the ticket. Open the stairs.");
        await batch({ op: "delete", uuid: m.ticket });
        assert.ok(!(await sheet(mira)).inventory.some((row) => row.uuid === m.ticket));
      }
      const names = (await sheet(mechanic)).inventory.map((x) => x.name);
      assert.ok(!names.includes("Bronze Parcel"));
      for (const name of ["Passenger Pass", "Emergency Mint", "No One Left on the Shelf"])
        assert.equal(names.filter((n) => n === name).length, +rescue);
      await unlock(3);
      await exit(safe);
      for (const [j, uuid] of [mira, mechanic].entries()) {
        const r = await advance(uuid, "floor");
        assert.equal(r.counter, 2);
        assert.deepEqual(Object.keys(r.rolls), [m.skills[2 * j].split(".").at(-1)]);
        const state = await look(uuid);
        assert.equal(state.pendingLevels, 0);
        await owners[j].waitForFunction(
          ({ uuid, hi, lo }) =>
            fromUuidSync(uuid).system.floor === 2 && !fromUuidSync(hi).system.mark && fromUuidSync(lo).system.mark,
          { uuid, hi: m.skills[2 * j], lo: m.skills[2 * j + 1] },
        );
      }
      const { pageUuid } = await call("create_markdown_page", {
        journalUuid: m.journals[2].journalUuid,
        title: "Closing slip",
        markdown: rescue ? "Jo signed. Parcel opened." : "Ticket surrendered. No grant.",
      });
      for (const p of owners) assert.equal(await p.evaluate((u) => !!fromUuidSync(u)?.visible, pageUuid), false);
    });
  });
