import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

const lower = "groundFloor00001";
const upper = "upperFloor000002";

function plan(images) {
  const ids = [lower, upper].slice(0, images.length);
  const levels = images.map((src, i) => ({
    _id: ids[i], name: i ? "Loft" : "Hall", sort: i * 100000,
    elevation: { bottom: 10 * i, top: 10 * (i + 1) }, background: { src },
  }));
  const partition = (a, b, extra) => ({
    levels: [lower], c: [600, a, 600, b], move: 20, sight: 20, light: 20, sound: 20, ...extra,
  });
  const walls = [
    partition(0, 200), partition(200, 300, { door: 1, ds: 0 }), partition(300, 500),
    partition(500, 600, { sight: 0, light: 0 }), partition(600, 800),
  ];
  const regions = [];
  if (images.length > 1) {
    walls.push({ levels: [upper], c: [800, 0, 800, 800], move: 20, sight: 20, light: 20, sound: 20 });
    regions.push({
      _id: "alignedStairs001", name: "Stairs", levels: ids, color: "#ffc35a", visibility: 2, highlightMode: "coverage",
      shapes: [{ type: "rectangle", x: 349, y: 249, width: 2, height: 2 }],
      elevation: { bottom: 0, top: 20, topInclusive: false },
      behaviors: [], // Author the behavior through MCP before export.
    });
    for (const [i, id] of ["trapEntrance0001", "trapDestination1"].entries()) {
      regions.push({
        _id: id, name: i ? "Landing" : "Trap", levels: [lower], visibility: 1,
        shapes: [{ type: "rectangle", x: i ? 902 : 102, y: 502, width: 96, height: 96 }],
        elevation: { bottom: 0, top: i ? 0 : 10, topInclusive: true },
        behaviors: i ? [] : [{
          type: "teleportToken", system: {
            destinations: ["..trapDestination1"], placement: "center", snap: true, choice: false, revealed: false,
          },
        }],
      });
    }
  }
  return {
    name: "Storehouse", width: 1200, height: 800, padding: 0, navigation: false, tokenVision: true,
    grid: { type: 1, size: 100, distance: 5, units: "ft" }, environment: { globalLight: { enabled: true } },
    levels, initialLevel: lower, walls, regions,
    lights: ids.map((id, i) => ({
      levels: [id], x: 450, y: i ? 350 : 550, elevation: i * 10,
      config: { bright: 10, dim: 20, color: i ? "#77bbff" : "#ffaa44", alpha: 0.4 },
    })),
  };
}

async function create(call, type, data, parentUuid) {
  const { results } = await call("apply_document_batch", { operations: [{ op: "create", type, data, parentUuid }] });
  return results[0].document;
}

// Exercise Foundry's own JSON entry points. Always import into a new, private blank scene.
async function importScene({ gm, call }, source) {
  const blank = await create(call, "Scene", { name: "Blank", navigation: false });
  await gm.evaluate(async ([id, json]) => {
    const scene = fromUuidSync(id);
    if (scene.active || scene.navigation || scene.name !== "Blank") throw Error("Unexpected target");
    await scene.importFromJSON(json);
  }, [blank.uuid, JSON.stringify(source)]);
  return blank.uuid;
}

async function exportScene(gm, id) {
  const download = gm.waitForEvent("download", { timeout: 10000 });
  await gm.evaluate(async id => { await fromUuidSync(id).exportToJSON(); }, id);
  const file = await download;
  return JSON.parse(await readFile(await file.path(), "utf8"));
}

async function validate({ client }, input) {
  const reply = await client.callTool({ name: "validate_scene_json", arguments: input });
  assert.ok(!reply.isError, reply.content[0].text);
  return reply.structuredContent;
}

test("a campaign export carries its own art into a clean world and stale file reviews cannot write", { timeout: 90000 }, t =>
  runWorld(t, dnd5e, async context => {
    const { gm, caps, client, call } = context;
    const png = await gm.evaluate(() => {
      const image = document.createElement("canvas");
      image.width = 1200;
      image.height = 800;
      image.getContext("2d").fillRect(0, 0, 1200, 800);
      return image.toDataURL();
    });
    const scene = plan([png]);
    scene._stats = { coreVersion: caps.foundryVersion };
    scene.active = scene.navigation = true;
    scene.walls[0].move = 10;
    const source = { campaign: "Mill", path: "maps/ground.json" };
    const text = JSON.stringify(scene);
    const write = async args => {
      const reply = await client.callTool({ name: "write_campaign_text", arguments: { ...source, ...args } });
      assert.ok(!reply.isError, reply.content[0].text);
    };
    await write({ text });
    const before = await gm.evaluate(() => game.scenes.size);
    const blocked = await validate(context, { source });
    assert.equal(blocked.ready, false);
    assert.equal(blocked.movement.count, 1);
    const options = { source, movement10: "block" };
    const { digest } = await validate(context, options);
    const request = { ...options, digest, key: "mill" };
    assert.match(await call("import_scene_json", { ...request, movement10: "pass" }, true), /changed/);
    await write({ expectedText: text, text: text + "\n" });
    assert.match(await call("import_scene_json", request, true), /changed/);
    assert.equal(await gm.evaluate(() => game.scenes.size), before);
    const refreshed = await validate(context, options);
    const result = await call("import_scene_json", { ...request, digest: refreshed.digest });
    assert.deepEqual([result.active, result.navigation, result.changes], [false, false, []]);
    const layer = result.levels[0];
    assert.ok(layer.background.startsWith("worlds/" + caps.world + "/"));
    const observed = await gm.evaluate(async id => {
      const level = fromUuidSync(id);
      const image = new Image();
      image.src = level.background.src;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight, level.parent.walls.size, level.parent.active, level.parent.navigation];
    }, layer.uuid);
    assert.deepEqual(observed, [1200, 800, 5, false, false]);
    const read = await client.callTool({ name: "read_campaign_text", arguments: source });
    assert.equal(read.structuredContent.text, text + "\n");
  }));

async function reviewedImport(context, scene, key) {
  const source = { json: JSON.stringify(scene) };
  const report = await validate(context, { source });
  assert.equal(report.ready, true);
  const input = { key, source, digest: report.digest };
  const result = await context.call("import_scene_json", input);
  assert.deepEqual([result.reused, result.active, result.navigation, result.changes], [false, false, false, []]);
  assert.equal(result.levels.length, scene.levels.length);
  return { input, uuid: result.sceneUuid };
}

async function images({ gm, call, caps }) {
  await call("create_asset_folder", { directory: "" });
  const result = [];
  for (const floor of [0, 1]) {
    const base64 = await gm.evaluate(i => {
      const image = document.createElement("canvas");
      image.width = 1200;
      image.height = 800;
      const ctx = image.getContext("2d");
      ctx.fillStyle = i ? "#7295a5" : "#ab8967";
      ctx.fillRect(0, 0, 1200, 800);
      ctx.fillStyle = "#292a29";
      ctx.fillRect(i ? 794 : 594, 0, 12, 800);
      if (!i) {
        ctx.fillStyle = "#713d15";
        ctx.fillRect(594, 200, 12, 100);
        ctx.fillStyle = "#a6dff2";
        ctx.fillRect(594, 500, 12, 100);
      }
      return image.toDataURL().split(",")[1];
    }, floor);
    const { path } = await call("upload_asset", { directory: "", expectedWorld: caps.world, filename: "floor-" + floor + ".png", base64 });
    result.push(path);
  }
  return result;
}

async function enter({ gm, player, call }, sceneUuid, levelId) {
  const actor = await create(call, "Actor", { name: "Guide", type: "character" });
  const userId = await player.evaluate(() => game.user.id);
  await call("set_document_ownership", { uuid: actor.uuid, userId, level: "owner" });
  const token = await create(call, "Token", {
    name: actor.name, actorId: actor.id, actorLink: true, x: 100, y: 200, level: levelId,
    elevation: 0, hidden: false, "sight.enabled": true, "sight.range": 90,
  }, sceneUuid);
  await call("switch_scene", { sceneUuid, levelId, operation: "activate" });
  for (const page of [gm, player]) {
    await page.waitForFunction(s => canvas.ready && canvas.scene.uuid === s, sceneUuid);
  }
  await player.bringToFront();
  await gm.evaluate(() => { game.togglePause(false, { broadcast: true }); });
  if (await player.getByText("Player Information", { exact: true }).count()) await player.keyboard.press("Escape");
  await player.evaluate(id => { fromUuidSync(id).object.control({ releaseOthers: true }); }, token.uuid);
  await player.waitForFunction(id => fromUuidSync(id).object?.vision?.active && !game.paused, token.uuid, { timeout: 8000 });
  return token.uuid;
}

async function drag(player, id, x, y) {
  await player.bringToFront();
  await player.evaluate(id => {
    fromUuidSync(id).object.control({ releaseOthers: true });
    canvas.pan({ x: 450, y: 350, scale: 1 });
  }, id);
  await player.waitForTimeout(450);
  const [a, b] = await player.evaluate(({ id, x, y }) =>
    [fromUuidSync(id).object.center, { x, y }].map(p => canvas.stage.worldTransform.apply(p)), { id, x, y });
  await player.mouse.move(920, 150);
  await player.mouse.move(a.x, a.y, { steps: 9 });
  await player.waitForTimeout(350);
  await player.mouse.down();
  await player.waitForTimeout(160);
  await player.mouse.move(a.x, a.y - 18);
  await player.waitForTimeout(250);
  await player.mouse.move(b.x, b.y, { steps: 12 });
  await player.waitForTimeout(400);
  await player.mouse.up();
}

async function checkPartition({ gm, player }, scene, token) {
  const sight = open => player.waitForFunction(({ token, open }) => {
    const vision = fromUuidSync(token).object?.vision;
    return vision?.active && vision.los.contains(750, 250) === open && vision.los.contains(750, 650);
  }, { token, open }, { timeout: 8000 });
  await sight(false);
  assert.equal(await player.evaluate(id => fromUuidSync(id).object.checkCollision({ x: 750, y: 650 }), token), true);
  await gm.evaluate(async id => { await fromUuidSync(id).walls.find(w => w.door === 1).update({ ds: 1 }); }, scene);
  await sight(true);
}

async function checkTravel({ gm, player }, scene, id) {
  const position = async (x, y, level) => {
    const elevation = level === lower ? 0 : 10;
    await player.waitForFunction(({ id, scene, x, y, level, elevation }) => {
      const token = fromUuidSync(id);
      return canvas.ready && canvas.scene.uuid === scene && canvas.level.id === level &&
        token.level === level && token.elevation === elevation && token.x === x && token.y === y &&
        token.object?.center.x === x + 50 && token.object.center.y === y + 50;
    }, { id, scene, x, y, level, elevation }, { timeout: 8000 });
    assert.deepEqual(await player.evaluate(() => [
      canvas.walls.placeables.length, canvas.lighting.placeables.map(l => l.document.y),
      canvas.scene.regions.filter(r => r.object?.visible).map(r => r.id),
    ]), [level === lower ? 5 : 1, [level === lower ? 550 : 350], ["alignedStairs001"]]);
  };
  const stairs = async (direction, answer) => {
    await drag(player, id, 350, 250);
    const dialog = player.locator("dialog[open]:visible").filter({ hasText: "Change Level" });
    const button = dialog.locator('button[data-action="yes"]');
    assert.match(await button.innerText({ timeout: 8000 }), new RegExp("Move " + direction, "i"));
    assert.match(await dialog.innerText(), direction === "Up" ? /Loft/ : /Hall/);
    await dialog.locator('button[data-action="' + answer + '"]').click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  };
  await position(100, 200, lower);
  await stairs("Up", "no");
  await position(300, 200, lower);
  // Return on a diagonal. Merely checking the destination floor misses off-grid landings.
  for (const [direction, start, end, x, y] of [["Up", lower, upper, 100, 200], ["Down", upper, lower, 200, 300]]) {
    await drag(player, id, x + 50, y + 50);
    await position(x, y, start);
    await stairs(direction, "yes");
    await position(300, 200, end);
  }
  await drag(player, id, 150, 550);
  await position(900, 500, lower);
  assert.equal(await player.locator("dialog[open]:visible").count(), 0);
  assert.deepEqual(await gm.evaluate(id => {
    const token = fromUuidSync(id);
    return [token.parent.uuid, token.x, token.y, token.level, token.elevation];
  }, id), [scene, 900, 500, lower, 0]);
}

test("native JSON round trip preserves playable single and multi-level scenes", { timeout: 120000 }, t =>
  runWorld(t, dnd5e, async context => {
    const { gm, call, caps } = context;
    const art = await images(context);
    assert.ok(caps.actions.includes("import_scene_json"));
    const before = await gm.evaluate(() => game.scenes.size);
    const missing = { source: { json: JSON.stringify({ ...plan(["maps/missing.png"]), _stats: { coreVersion: caps.foundryVersion } }) } };
    const { digest } = await validate(context, missing);
    assert.match(await call("import_scene_json", { ...missing, digest, key: "missing" }, true), /Cannot load/);
    assert.equal(await gm.evaluate(() => game.scenes.size), before);
    assert.ok(caps.regionBehaviorTypes.includes("changeLevel"));
    const schema = await call("describe_document_type", { type: "RegionBehavior" });
    assert.ok(schema.fields.some(f => f.path === "system.movementActions" && f.writable && f.fieldType));
    for (const n of [1, 2]) {
      const source = plan(art.slice(0, n));
      // Without a source version Foundry may migrate a new scene as pre-level data.
      source._stats = { coreVersion: caps.foundryVersion };
      const { uuid: original } = await reviewedImport(context, source, "original-" + n);
      if (n === 2) {
        await create(call, "RegionBehavior", { type: "changeLevel", "system.movementActions": ["walk"] },
          original + ".Region.alignedStairs001");
      }
      const saved = await exportScene(gm, original);
      const { uuid: copy, input } = await reviewedImport(context, saved, "copy-" + n);
      assert.notEqual(original, copy);
      const actual = await gm.evaluate(id => fromUuidSync(id).toObject(), copy);
      assert.equal(actual.initialLevel, lower);
      assert.deepEqual(actual.levels.map(l => [l._id, l.elevation.bottom, l.background.src]),
        source.levels.map(l => [l._id, l.elevation.bottom, l.background.src]));
      const walls = map => map.walls.map(w => [w.c, w.levels, w.move, w.sight, w.door ?? 0]);
      const lights = map => map.lights.map(l => [l.x, l.y, l.elevation, l.levels]);
      assert.deepEqual(walls(actual), walls(source));
      assert.deepEqual(lights(actual), lights(source));
      assert.equal(actual.regions.length, source.regions.length);
      if (n === 2) {
        const stairs = actual.regions.find(r => r._id === "alignedStairs001");
        assert.deepEqual(stairs.levels, [lower, upper]);
        assert.equal(stairs.behaviors[0].type, "changeLevel");
        assert.deepEqual(stairs.behaviors[0].system.movementActions, ["walk"]);
      }
      const token = await enter(context, copy, lower);
      if (n === 1) await checkPartition(context, copy, token);
      else await checkTravel(context, copy, token);
      assert.equal(await gm.evaluate(id => fromUuidSync(id).tokens.size, original), 0);
      const retry = await call("import_scene_json", input);
      assert.ok(retry.reused && retry.sceneUuid === copy);
      assert.equal(await gm.evaluate(id => fromUuidSync(id).tokens.size, copy), 1);
      if (n === 1) assert.equal(await gm.evaluate(id => fromUuidSync(id).walls.find(w => w.door === 1).ds, copy), 1);
      const changed = { source: { json: JSON.stringify({ ...saved, name: "Another map" }) } };
      assert.match(await call("import_scene_json", { ...input, ...changed }, true), /changed/);
      const revised = await validate(context, changed);
      assert.match(await call("import_scene_json", { ...input, ...changed, digest: revised.digest }, true), /key already used/);
    }
    assert.equal(await gm.evaluate(() => game.scenes.size), before + 4);
  }));

const fixture = process.env.DA_V14_SAMPLE;
test("Dungeon Alchemist v14 multi-level import and native reimport", { skip: !fixture, timeout: 90000 }, async t => {
  const source = JSON.parse(await readFile(fixture, "utf8"));
  // Only the reviewed, image-reduced public fixture linked in CREDITS.md.
  assert.equal(createHash("sha256").update(JSON.stringify(source)).digest("hex"),
    "2df0c5939a9ce26376283c8970d5227956eec78e61b4f72ebc54f96facdda8bc");
  await runWorld(t, dnd5e, async context => {
    const { gm } = context;
    const original = await importScene(context, source);
    const saved = await exportScene(gm, original);
    const copy = await importScene(context, saved);
    const levels = map => map.levels.map(l => [l._id, l.elevation.bottom, l.elevation.top]);
    const lights = map => map.lights.map(l => [l.levels, l.x, l.y, l.config.bright, l.config.dim]);
    const stairs = map => map.regions.map(r => [r._id, r.levels, r.elevation.bottom, r.elevation.top,
      r.behaviors.map(b => [b.type, b.system.movementActions, b.disabled])]);
    const wallKey = w => JSON.stringify([w.levels, w.c, w.move, w.light, w.sound, w.sight, w.door, w.ds]);
    const actual = await gm.evaluate(id => fromUuidSync(id).toObject(), copy);
    for (const scene of [saved, actual]) {
      assert.equal(scene.initialLevel, source.initialLevel);
      assert.deepEqual(levels(scene), levels(source));
      assert.deepEqual(lights(scene), lights(source));
      assert.deepEqual(stairs(scene), stairs(source));
    }
    const wallKeys = scene => scene.walls.map(wallKey).sort(); // Preserve duplicate segments.
    const bounds = scene => scene.regions.map(r => r.elevation.topInclusive);
    const movement = await gm.evaluate(() => Object.values(CONST.WALL_MOVEMENT_TYPES));
    const valid = source.walls.filter(w => movement.includes(w.move)).map(wallKey).sort();
    assert.equal(source.walls.length - valid.length, 9);
    for (const scene of [saved, actual]) {
      assert.deepEqual(wallKeys(scene), valid);
      assert.deepEqual(bounds(scene), source.regions.map(() => true));
    }

    // Diagnostic controls only. Keep the real file's movement intent and migration metadata intact.
    const inspect = async data => gm.evaluate(id => fromUuidSync(id).toObject(), await importScene(context, data));
    const corrected = structuredClone(source);
    for (const wall of corrected.walls) if (wall.move === 10) wall.move = 20;
    const withValidMovement = await inspect(corrected);
    assert.deepEqual(wallKeys(withValidMovement), wallKeys(corrected));
    assert.deepEqual(bounds(withValidMovement), bounds(actual));

    const request = { source: { json: JSON.stringify(source) } };
    const review = await validate(context, request);
    assert.equal(review.ready, false);
    assert.equal(review.movement.count, 9);
    assert.equal(review.digest, undefined);
    const approved = { ...request, movement10: "block" };
    const { digest } = await validate(context, approved);
    const imported = await context.call("import_scene_json", { ...approved, key: "stairs", digest });
    assert.equal(imported.changedBounds, 31);
    assert.deepEqual(imported.changes, []);
    const restored = await gm.evaluate(id => fromUuidSync(id).toObject(), imported.sceneUuid);
    assert.deepEqual(wallKeys(restored), wallKeys(corrected));
    assert.ok(restored.levels.every(l => l.background.src.startsWith("worlds/" + context.caps.world + "/")));

    const current = structuredClone(source);
    current._stats.coreVersion = context.caps.foundryVersion;
    const withoutMigration = await inspect(current);
    assert.deepEqual(wallKeys(withoutMigration), valid);
    assert.deepEqual(bounds(withoutMigration), bounds(source));
    const paths = actual.levels.map(l => l.background.src);
    assert.ok(paths.every(src => src.startsWith("worlds/" + context.caps.world + "/")));
    assert.equal(paths.length, 8);
    await gm.evaluate(async paths => {
      await Promise.all(paths.map(async src => {
        const image = new Image();
        image.src = src;
        await image.decode();
      }));
    }, paths);
  });
});
