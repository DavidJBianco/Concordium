import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runWorld } from "./harness.mjs";
import { dnd5e } from "./dnd5e.mjs";
import { fitMap } from "./presentation.mjs";
import { setupWatchtower, waitForMove } from "./showcase.mjs";

test("Fresh showcase copy: lighting, interrupted movement, entry and exit", { timeout: 120000 }, async (t) => {
  const m = JSON.parse(await readFile("Data/watchtower-five/baseline/manifest.json", "utf8"));
  await runWorld(
    t,
    { ...dnd5e, watchtower: true },
    async (session) => {
      const { gm, player, caps } = session;
      assert.equal(caps.world, "bell-watchtower-five");
      assert.equal(await player.evaluate(() => game.user.id), m.player);
      const { call, art, freeOrin, leave, say } = await setupWatchtower(session, m, true);
      const s = m.scenes.watchtower,
        tokens = m.tokens.watchtower;
      await call("switch_scene", { operation: "activate", sceneUuid: s.uuid });
      const update = (uuid, data) => call("apply_document_batch", { operations: [{ op: "update", uuid, data }] });
      for (const p of [gm, player]) {
        await p.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, s.uuid);
        await p.evaluate(() => canvas.tokens.releaseAll());
        await fitMap(p);
        assert.equal(await p.locator(".combatant-portrait:visible").count(), 0);
        assert.equal(await p.evaluate(() => ui.sidebar.expanded), true);
      }
      for (const hidden of [false, true, false]) {
        await update(s.light, { hidden });
        for (const p of [gm, player]) {
          await p.waitForFunction(
            ({ art, hidden }) => {
              const tile = fromUuidSync(art.lantern);
              return tile?.texture.src.includes("-lit-") === !hidden && tile.object?.mesh?.texture?.width > 1;
            },
            { art, hidden },
            { timeout: 5000 },
          );
          await p.waitForTimeout(350);
          if (process.env.SHOWCASE_EVIDENCE)
            await p.screenshot({
              path: "Data/showcase-cache/" + (p === gm ? "gm" : "player") + (hidden ? "-dark" : "-lit") + ".png",
            });
        }
        assert.equal(
          await player.evaluate(() => canvas.visibility.testVisibility({ x: 1050, y: 950 }, { tolerance: 0 })),
          !hidden,
        );
      }
      console.log("Lit, dark, relit and verified both client textures");
      const id = tokens.orin.tokenUuid;
      // Simulate a native rejection after the first waypoint, without relying on a particular core bug.
      await gm.evaluate((id) => {
        const token = fromUuidSync(id),
          update = token.update.bind(token);
        Object.defineProperty(token, "update", {
          configurable: true,
          value: async () => {
            delete token.update;
            await update({ x: 2600, y: 800 });
            throw Error("Interrupted after first waypoint");
          },
        });
      }, id);
      const error = await call(
        "apply_document_batch",
        {
          operations: [
            { op: "update", uuid: id, data: { x: 2500, y: 800 } },
            { op: "update", uuid: id, data: { hidden: true } },
          ],
        },
        true,
      );
      const [partial, skipped] = JSON.parse(error);
      assert.equal(partial.status, "partial");
      assert.equal(partial.movement.position.x, 2600);
      assert.equal(partial.movement.distanceToGoal, 5);
      assert.equal(skipped.status, "not_started");
      for (const p of [gm, player]) await waitForMove(p, id, partial.movement.position);
      for (const p of [gm, player])
        assert.deepEqual(
          await p.evaluate((id) => {
            const o = fromUuidSync(id);
            return [o.x, o.hidden];
          }, id),
          [2600, false],
        );
      await update(id, { x: 2700, y: 800 });
      for (const page of [gm, player]) assert.equal(await page.evaluate((id) => fromUuidSync(id).x, id), 2700);
      console.log("Confirmed movement evidence and stopped batch");
      for (const [i, k] of ["ivo", "door", "nessa", "bell"].entries())
        await call("set_initiative", { combatantUuid: tokens[k].combatantUuid, initiative: 18 - i });
      await call("invoke_action", { name: "combat.start", combatUuid: m.combat });
      await update(s.walls.find((w) => w.ds === 2).uuid, { ds: 1 });
      await say("nessa", "Come on, this is a rescue!", { kind: "public" });
      const orin = await freeOrin();
      assert.equal((await freeOrin()).uuid, orin.uuid);
      const after = await leave("ivo");
      assert.equal(after.roster.length, 4);
      assert.ok(
        await gm.evaluate(() => {
          const rect = canvas.dimensions.sceneRect;
          const a = canvas.stage.toGlobal({ x: rect.x, y: rect.y });
          const b = canvas.stage.toGlobal({ x: rect.right, y: rect.bottom });
          return a.x >= 60 && a.y >= 150 && b.x <= innerWidth - 330 && b.y <= innerHeight - 80;
        }),
        "NPC camera must fit the map beside chat",
      );
      assert.ok(after.current !== tokens.ivo.combatantUuid);
      console.log("Orin joined once. Ivo left without skipping anyone.");
    },
    { presentation: true, single: true },
  );
});
