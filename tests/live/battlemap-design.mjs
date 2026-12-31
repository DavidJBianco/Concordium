import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("the Battlemap Design example imports privately and survives repeat setup", { timeout: 100000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, client, call, caps }) => {
    const guide = await client.callTool({ name: "get_skill", arguments: { skill: "battlemap-design" } });
    const map = JSON.parse(guide.content[0].text.split("### Legacy export example")[1].match(/```json\n([\s\S]+?)\n```/)[1]);
    // Draw the alignment proof from the same coordinates as the import.
    const base64 = await gm.evaluate(plan => {
      const image = document.createElement("canvas");
      image.width = plan.width;
      image.height = plan.height;
      const ctx = image.getContext("2d");
      ctx.fillStyle = "#c1af95";
      ctx.fillRect(0, 0, image.width, image.height);
      ctx.lineWidth = 12;
      for (const { c: [x1, y1, x2, y2], door, sense } of plan.walls) {
        ctx.strokeStyle = door ? "#804326" : sense ? "#28251f" : "#6299bc";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      return image.toDataURL().split(",")[1];
    }, map);
    await call("create_asset_folder", { directory: "" });
    const { path: background } = await call("upload_asset", {
      directory: "", filename: "counting-hall.png", expectedWorld: caps.world, base64,
    });
    const request = { key: "counting-hall", background, map };
    const active = await gm.evaluate(() => game.scenes.active?.uuid);
    const { sceneUuid, levelId, reused } = await call("import_dungeon_alchemist_map", request);
    assert.equal(reused, false);
    const inspect = () => gm.evaluate(id => {
      const s = fromUuidSync(id);
      return {
        active: game.scenes.active?.uuid, navigation: s.navigation, background: s.initialLevel.background.src,
        levelId: s.initialLevel.id, grid: s.grid.size, lights: s.lights.map(l => [l.x, l.y, l.config.bright, l.config.dim]),
        walls: s.walls.map(w => [w.c, w.door, w.ds, w.move, w.sight, w.light]).sort((a, b) => a[0][1] - b[0][1]),
        tokens: s.tokens.map(t => [t.uuid, t.x, t.y, t.level]),
      };
    }, sceneUuid);
    assert.deepEqual(await inspect(), {
      active, navigation: false, background, levelId, grid: 100, lights: [[450, 550, 10, 20]],
      walls: map.walls.map(w => [w.c, w.door, 0, 20, w.sense * 20, w.sense * 20]), tokens: [],
    });
    const create = async (type, data, parentUuid) => {
      const { results } = await call("apply_document_batch", { operations: [{ op: "create", type, data, parentUuid }] });
      return results[0].document;
    };
    const actor = await create("Actor", { name: "Clerk", type: "character" });
    const userId = await player.evaluate(() => game.user.id);
    await call("set_document_ownership", { uuid: actor.uuid, userId, level: "owner" });
    const watcher = await create("Token", {
      name: "Clerk", actorId: actor.id, actorLink: true, level: levelId, x: 100, y: 200,
      "sight.enabled": true, "sight.range": 90, hidden: false,
    }, sceneUuid);
    // The same image alone must not acquire inferred geometry.
    const flat = await create("Scene", {
      name: "Paper plan", width: map.width, height: map.height, padding: 0, navigation: false,
      "grid.size": map.grid, "grid.distance": map.gridDistance, "grid.units": map.gridUnits,
    });
    const { documents: [floor] } = await call("find_documents", { type: "Level", parentUuid: flat.uuid });
    await call("apply_document_batch", { operations: [
      { op: "update", uuid: floor.uuid, data: { "background.src": background } },
    ] });
    assert.deepEqual(await gm.evaluate(id => {
      const s = fromUuidSync(id);
      return [s.active, s.navigation, s.initialLevel.background.src, s.grid.size, s.walls.size, s.lights.size];
    }, flat.uuid), [false, false, background, 100, 0, 0]);

    // Only this isolated fixture may be activated. Both clients check the same partition.
    await call("switch_scene", { sceneUuid, levelId, operation: "activate" });
    for (const page of [gm, player]) {
      await page.waitForFunction(id => canvas.ready && canvas.scene?.uuid === id, sceneUuid);
    }
    const check = async (door, glass) => {
      await player.waitForFunction(({ id, door, glass }) => {
        const token = fromUuidSync(id).object;
        return !game.user.isGM && token.vision?.active && token.vision.los.contains(750, 250) === door
          && token.vision.los.contains(750, 550) === glass;
      }, { id: watcher.uuid, door, glass }, { timeout: 5000 });
    };
    await check(false, false);
    await gm.evaluate(async id => {
      const token = fromUuidSync(id);
      await token.parent.walls.find(w => w.door === 1).update({ ds: 1 });
    }, watcher.uuid);
    await check(true, false);
    await gm.evaluate(async id => { await fromUuidSync(id).update({ y: 500 }); }, watcher.uuid);
    // The sightline can clear while the token is still moving on either client.
    for (const page of [gm, player]) {
      await page.waitForFunction(id => fromUuidSync(id).y === 500, watcher.uuid, { timeout: 5000 });
    }
    await check(false, true);
    const expectations = ["sight", "movement"].map(kind => ({
      fromTokenUuid: watcher.uuid, to: { x: 750, y: 550 }, kind, expected: kind === "sight" ? "clear" : "blocked",
    }));
    const result = await call("check_scene_readiness", { sceneUuid, levelId, expectations });
    assert.deepEqual(result.predictions.map(p => p.status), ["match", "match"]);
    const edited = await inspect();
    assert.equal(edited.walls[1][2], 1);
    assert.deepEqual(edited.tokens, [[watcher.uuid, 100, 500, levelId]]);
    const retry = await call("import_dungeon_alchemist_map", request);
    assert.equal(retry.sceneUuid, sceneUuid);
    assert.equal(retry.reused, true);
    assert.deepEqual(await inspect(), edited);
  }));
