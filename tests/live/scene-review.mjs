import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runWorld } from "./harness.mjs";

test("core review preserves the lock, stale edits and independent wall choices", { timeout: 100000 }, async (t) => {
  // A minimal Foundry system with no code or Concordium adapter.
  const directory = await mkdtemp(join(tmpdir(), "core-system-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const id = "review-fixture";
  await writeFile(
    join(directory, "system.json"),
    JSON.stringify({
      id,
      title: "Review fixture",
      version: "1.0.0",
      compatibility: { minimum: "14", verified: "14" },
      documentTypes: { Actor: { witness: {} } },
    }),
  );
  await runWorld(t, { id, directory }, async ({ gm, player, call, caps }) => {
    assert.equal(caps.adapter.support, "core_only");
    assert.deepEqual(caps.adapter.operations, []);
    const create = async (type, data, parentUuid) => {
      const { results } = await call("apply_document_batch", {
        operations: [{ op: "create", type, parentUuid, data }],
      });
      return results[0].document;
    };
    const { uuid: sceneUuid } = await create("Scene", {
      name: "Guardhouse",
      width: 1600,
      height: 1000,
      padding: 0,
      "grid.size": 100,
      tokenVision: true,
      "environment.globalLight.enabled": true,
    });
    const {
      documents: [level],
    } = await call("find_documents", { type: "Level", parentUuid: sceneUuid });
    const levelId = level.id;
    const actor = await create("Actor", { name: "Lookout", type: "witness" });
    const userId = await player.evaluate(() => game.user.id);
    await call("set_document_ownership", { uuid: actor.uuid, userId, level: "owner" });
    const token = async (name, x, y, extra = {}) =>
      (
        await create(
          "Token",
          {
            name,
            level: levelId,
            x,
            y,
            hidden: false,
            ...extra,
          },
          sceneUuid,
        )
      ).uuid;
    const watcher = await token("Lookout", 200, 400, {
      actorId: actor.id,
      actorLink: true,
      "sight.enabled": true,
      "sight.range": 100,
    });
    const north = await token("North", 1200, 100);
    const south = await token("South", 1200, 700);
    const { normal, limited, none, door, locked, open, move } = await gm.evaluate(() => ({
      normal: CONST.EDGE_SENSE_TYPES.NORMAL,
      limited: CONST.EDGE_SENSE_TYPES.LIMITED,
      none: CONST.EDGE_SENSE_TYPES.NONE,
      door: CONST.WALL_DOOR_TYPES.DOOR,
      locked: CONST.WALL_DOOR_STATES.LOCKED,
      open: CONST.WALL_DOOR_STATES.OPEN,
      move: CONST.WALL_MOVEMENT_TYPES.NORMAL,
    }));
    const wall = async (c, extra = {}) =>
      (
        await create(
          "Wall",
          {
            c,
            levels: [levelId],
            move,
            sight: normal,
            light: normal,
            sound: normal,
            ...extra,
          },
          sceneUuid,
        )
      ).uuid;
    const pane = await wall([750, 0, 750, 450]);
    const gate = await wall([750, 450, 750, 1000], { door, ds: locked });
    // Only this fresh fixture is for both clients.
    await call("switch_scene", { sceneUuid, levelId, operation: "activate" });
    for (const page of [gm, player])
      await page.waitForFunction(
        ([scene, level]) => canvas.ready && canvas.scene?.uuid === scene && canvas.level?.id === level,
        [sceneUuid, levelId],
        { timeout: 10000 },
      );
    const view = async (visible) =>
      player.waitForFunction(
        ([a, b, c, expected]) =>
          !game.user.isGM &&
          fromUuidSync(a).object?.vision?.active &&
          fromUuidSync(b).object?.visible === expected &&
          fromUuidSync(c).object?.visible === false,
        [watcher, north, south, visible],
        { timeout: 6000 },
      );
    const fields = ["c", "levels", "door", "ds", "sight", "move", "light", "sound"];
    const read = async (uuid) => (await call("read_document", { uuid, fields })).fields;
    const originalPane = await read(pane);
    const originalGate = await read(gate);
    assert.deepEqual(originalGate.levels, [levelId]);
    assert.deepEqual(originalPane.levels, [levelId]);
    assert.equal(originalGate.ds, locked);
    assert.equal(originalGate.door, door);
    assert.equal(originalGate.move, move);
    assert.equal(originalPane.move, move);
    const check = async (expected, actual) => {
      const expectations = [north, south].flatMap((to) => [
        { fromTokenUuid: watcher, to, kind: "sight", expected },
        { fromTokenUuid: watcher, to, kind: "movement", expected: "blocked" },
      ]);
      const report = await call("check_scene_readiness", { sceneUuid, levelId, expectations });
      assert.equal(report.playerViewVerified, false);
      assert.deepEqual(
        report.predictions.map((p) => p.predicted),
        actual,
      );
      assert.deepEqual(
        report.predictions.map((p) => p.status),
        actual.map((v, i) => (v === expectations[i].expected ? "match" : "mismatch")),
      );
    };
    const blocked = ["blocked", "blocked", "blocked", "blocked"];
    await check("blocked", blocked);
    await view(false);

    // Review two independent sightlines. The GM excludes unlocking/opening the gate.
    const { previewId, rows } = await call("preview_document_updates", {
      updates: [
        { uuid: gate, data: { sight: none, sound: none, ds: open } },
        { uuid: pane, data: { sight: none, light: none } },
      ],
    });
    assert.equal(rows.find((r) => r.uuid === gate).fields.find((f) => f.path === "ds").before, locked);
    assert.deepEqual(await read(gate), originalGate);
    assert.deepEqual(await read(pane), originalPane);
    const chosen = [
      { uuid: gate, path: "sight" },
      { uuid: gate, path: "sound" },
      { uuid: pane, path: "sight" },
      { uuid: pane, path: "light" },
    ];
    const use = async (operation, fields) => {
      const { results } = await call("use_update_preview", { previewId, operation, fields });
      assert.equal(results.length, fields.length);
      return fields.map(({ uuid, path }) => results.find((r) => r.uuid === uuid && r.path === path)?.status);
    };
    // Simulate a competing native edit after the last review, before dispatch.
    const intervene = (uuid, field) =>
      gm.evaluate(
        ([id, key, value]) =>
          fromUuidSync(id)
            .update({ [key]: value })
            .then(() => true),
        [uuid, field, limited],
      );
    await intervene(gate, "sound");
    assert.deepEqual(await use("apply", chosen), ["skipped", "conflict", "applied", "applied"]);
    assert.deepEqual(await read(gate), { ...originalGate, sound: limited });
    assert.deepEqual(await read(pane), { ...originalPane, sight: none, light: none });
    // The gate branch and its dependent reveal remain unresolved. Don't retry it.
    await check("clear", ["clear", "blocked", "blocked", "blocked"]);
    await view(true);
    // A later lighting edit survives undo of the two applied fields.
    await intervene(pane, "light");
    assert.deepEqual(
      await use(
        "undo",
        chosen.filter((f) => f.uuid === pane),
      ),
      ["undone", "conflict"],
    );
    assert.deepEqual(await read(pane), { ...originalPane, light: limited });
    assert.deepEqual(await read(gate), { ...originalGate, sound: limited });
    await check("blocked", blocked);
    await view(false);
  });
});
