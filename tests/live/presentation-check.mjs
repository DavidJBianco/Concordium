import { followTurn } from "./presentation.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";
import { dnd5e, watchtowerActors } from "./dnd5e.mjs";

test("Both carousels follow initiative with chat open and only GM combat cues", { timeout: 120000 }, (t) =>
  runWorld(
    t,
    dnd5e,
    async ({ gm, player, call }) => {
      const { scene, hero, sentry } = await watchtowerActors(gm);
      const owner = await player.evaluate(() => game.user.id);
      await gm.evaluate(
        ({ hero, owner }) =>
          fromUuidSync(hero)
            .update({ ["ownership." + owner]: 3 })
            .then(() => true),
        { hero, owner },
      );
      await call("switch_scene", { operation: "activate", sceneUuid: scene });
      for (const p of [gm, player]) {
        await p.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, scene);
        await p.evaluate(() => {
          window.cues = [];
          const play = game.audio.play.bind(game.audio);
          game.audio.play = async (src, ...args) => {
            const sound = await play(src, ...args);
            if (String(src).includes("sounds/combat/")) window.cues.push([src, !!sound?.playing]);
            return sound;
          };
        });
      }
      const { combatUuid, placements } = await call("stage_encounter", {
        sceneUuid: scene,
        key: "carousel",
        name: "Carousel check",
        placements: [hero, hero, sentry].map((actorUuid, i) => ({
          actorUuid,
          x: 600 + 200 * i,
          y: 600,
          actorLink: false,
          name: ["First", "Second", "Guard"][i],
        })),
      });
      await gm.evaluate(async (scene) => {
        const doc = fromUuidSync(scene);
        await doc.update({ tokenVision: true });
        await doc.updateEmbeddedDocuments(
          "Token",
          doc.tokens.map((t) => ({ _id: t.id, "sight.enabled": true, "sight.range": 60 })),
        );
      }, scene);
      for (const [i, p] of placements.entries())
        await call("set_initiative", { combatantUuid: p.combatantUuid, initiative: 18 - i });
      for (const [i, p] of placements.entries()) {
        const turn = await call("invoke_action", { name: i ? "combat.next_turn" : "combat.start", combatUuid });
        await followTurn(gm, call, turn.current, placements.slice(0, 2));
        assert.deepEqual(
          await gm.evaluate(() => canvas.tokens.controlled.map((t) => t.document.uuid)),
          i < 2 ? [placements[i].tokenUuid] : [],
        );
        if (i === 2)
          await gm.waitForFunction(
            () => {
              const r = canvas.dimensions.sceneRect;
              const a = canvas.stage.toGlobal({ x: r.x, y: r.y });
              const b = canvas.stage.toGlobal({ x: r.x + r.width, y: r.y + r.height });
              return a.x >= 0 && a.y >= 0 && b.x <= innerWidth - 300 && b.y <= innerHeight;
            },
            undefined,
            { timeout: 4000 },
          );
        for (const view of [gm, player]) {
          await view.waitForFunction(
            (uuid) => {
              const portrait = document.querySelector(".combatant-portrait.active");
              return (
                ui.combat.viewed?.combatant?.uuid === uuid &&
                portrait?.dataset.combatantId === uuid.split(".").at(-1) &&
                portrait.checkVisibility()
              );
            },
            p.combatantUuid,
            { timeout: 7000 },
          );
          assert.equal(await view.evaluate(() => ui.sidebar.expanded && ui.chat.element.checkVisibility()), true);
        }
        await gm.waitForTimeout(600);
        console.log("Cue", i, await gm.evaluate(() => window.cues));
      }
      const cues = await gm.evaluate(() => window.cues);
      assert.deepEqual(
        cues.map(([src]) => src.match(/epic-(start|next|turn)/)?.[1]),
        ["start", "next", "turn"],
      );
      assert.ok(cues.every(([, playing]) => playing));
      assert.deepEqual(await player.evaluate(() => window.cues), []);
      const next = await call("invoke_action", { name: "combat.next_turn", combatUuid });
      await followTurn(gm, call, next.current, placements.slice(0, 2));
      assert.equal(await gm.evaluate(() => canvas.tokens.controlled[0]?.document.uuid), placements[0].tokenUuid);
    },
    { presentation: true, single: true },
  ),
);
