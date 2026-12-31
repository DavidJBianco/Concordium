import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("a discovery pin can identify a secret door to just one player", { timeout: 100000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, join, call }) => {
    await gm.evaluate(async () => { await User.create({ name: "Second explorer", role: 1 }); });
    const other = await join("Second explorer");
    const create = async (type, data, parentUuid) => {
      const { results } = await call("apply_document_batch", {
        operations: [{ op: "create", type, data, parentUuid }],
      });
      return results[0].document;
    };
    const { uuid: sceneUuid } = await create("Scene", {
      name: "Gallery", width: 1600, height: 1000, padding: 0, "grid.size": 100,
      tokenVision: true, "environment.globalLight.enabled": true,
    });
    const { documents: [level] } = await call("find_documents", { type: "Level", parentUuid: sceneUuid });
    const levelId = level.id;
    const door = await create("Wall", {
      c: [800, 0, 800, 1000], levels: [levelId], door: 2, ds: 0, move: 20, sight: 20,
    }, sceneUuid);
    const clients = [player, other];
    for (const [i, page] of clients.entries()) {
      const userId = await page.evaluate(() => game.user.id);
      const actor = await create("Actor", { name: "Explorer " + i, type: "character" });
      await call("set_document_ownership", { uuid: actor.uuid, userId, level: "owner" });
      await create("Token", {
        name: actor.name, actorId: actor.id, actorLink: true, level: levelId,
        x: 400, y: 300 + 300 * i, hidden: false, "sight.enabled": true, "sight.range": 90,
      }, sceneUuid);
    }
    const clue = await create("JournalEntry", { name: "A seam in the stone" });
    const pin = await create("Note", {
      entryId: clue.id, x: 750, y: 500, levels: [levelId], global: false, iconSize: 48,
      text: "A seam in the stone",
    }, sceneUuid);
    await call("switch_scene", { sceneUuid, levelId, operation: "activate" });
    for (const page of clients) {
      await page.waitForFunction(id => canvas.ready && canvas.scene?.uuid === id, sceneUuid);
      await page.evaluate(() => { canvas.notes.activate(); });
    }
    const check = async (page, expected) => {
      await page.waitForFunction(({ pin, door, expected }) => {
        const note = fromUuidSync(pin).object;
        const wall = fromUuidSync(door);
        const token = canvas.tokens.ownedTokens[0];
        return !game.user.isGM && token?.vision?.active && token.vision.los.contains(750, 500)
          && !token.vision.los.contains(850, 500) && wall.door === 2 && wall.ds === 0
          && !wall.object.doorControl?.visible && note?.visible === expected;
      }, { pin: pin.uuid, door: door.uuid, expected }, { timeout: 5000 });
    };
    for (const page of clients) await check(page, false);
    const userId = await player.evaluate(() => game.user.id);
    await call("set_document_ownership", { uuid: clue.uuid, userId, level: "limited" });
    await check(player, true);
    await check(other, false);
    await call("set_document_ownership", { uuid: clue.uuid, userId, level: "none" });
    for (const page of clients) await check(page, false);
  }));
