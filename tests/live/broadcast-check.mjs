import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { runWorld } from "./harness.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { broadcastControls, keeperLog } from "./broadcast-controls.mjs";

test("Last Broadcast • individual owners, Keeper actions, map and recap", { timeout: 150000 }, async (t) => {
  const baseline = process.env.BROADCAST_BASELINE;
  assert.ok(baseline, "Provide a fresh paused BROADCAST_BASELINE");
  const manifest = JSON.parse(await readFile(baseline + "/manifest.json", "utf8"));
  const { maps, actors, door, journals } = manifest;
  await runWorld(t, { id: "CoC7", broadcast: true, baseline, directory: process.env.COC7_PATH }, async (session) => {
    const dir = await mkdtemp(join(tmpdir(), "broadcast-check-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const { gm, player } = session;
    const { frame, call, answer, prompt, contest, say, pages, powerOff, recap } = await broadcastControls(
      session,
      manifest,
      keeperLog(dir),
    );
    assert.equal(new Set(await Promise.all(Object.values(pages).map((p) => p.evaluate(() => game.user.id)))).size, 4);
    const ordinary = async (key, name) => {
      const { messageUuid } = await prompt(key, name);
      await assert.rejects(answer("RB", messageUuid), /matching pending/);
      const result = await answer(key, messageUuid);
      assert.equal(result.pending, false);
      assert.equal(result.participants[0].actorUuid, actors[key].uuid);
      await assert.rejects(answer(key, messageUuid), /matching pending/);
      return result;
    };
    await frame();
    await ordinary("TR", "Spot Hidden");
    await say("TR", "There are two different times here.");
    const opposed = await contest("RB", "Persuade", "HC", "Psychology");
    const halfway = await answer("RB", opposed.messageUuid, true);
    assert.equal(halfway.participants.find((p) => p.actorUuid === actors.RB.uuid).rolled, false);
    assert.equal((await answer("RB", opposed.messageUuid)).pending, false);
    await say("RB", "When did the launch leave?");
    const { sceneUuid, tokens } = maps[1];
    await call("switch_scene", { sceneUuid, operation: "activate" });
    for (const page of [gm, ...Object.values(pages)])
      await page.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid, { timeout: 10000 });
    await frame("ES");
    await ordinary("ES", "Electrical Repair");
    const first = await ordinary("LP", "First Aid");
    if (first.participants[0].passed)
      assert.equal(
        (
          await call("apply_coc7_first_aid", {
            healerUuid: actors.LP.uuid,
            patientUuid: actors.AM.uuid,
            expectedHP: 7,
            keeperConfirmed: true,
            expectedRevision: first.revision,
            messageUuid: first.messageUuid,
          })
        ).result.after,
        8,
      );
    const crew = [tokens.W1, tokens.W2, tokens.W3];
    const batch = (changes) =>
      call("apply_document_batch", { operations: changes.map(([uuid, data]) => ({ op: "update", uuid, data })) });
    assert.ok(await player.evaluate((ids) => ids.every((id) => !fromUuidSync(id).object.visible), crew));
    await batch([[door, { ds: 1 }]]);
    await batch([
      [tokens.TR, { x: 1900, y: 500 }],
      [tokens.RB, { x: 1200, y: 500 }],
    ]);
    await batch([[tokens.RB, { x: 1700, y: 500 }]]);
    await batch([[tokens.RB, { x: 1800, y: 400 }]]);
    await frame("TR");
    await batch(crew.map((id) => [id, { hidden: false }]));
    for (const page of [gm, player])
      await page.waitForFunction(
        ({ tokens, actors }) =>
          Object.entries(tokens).every(([k, id]) => {
            const d = fromUuidSync(id);
            return (
              d?.displayName === CONST.TOKEN_DISPLAY_MODES.ALWAYS &&
              d.texture.src === actors[k].img &&
              (!k.startsWith("W") ||
                (d.object?.visible && d.object.nameplate?.visible && d.object.nameplate.text === actors[k].name))
            );
          }),
        { tokens, actors },
        { timeout: 7000 },
      );
    for (const [i, id] of crew.entries()) await batch([[id, { x: 1700 + i * 100, y: 700 }]]);
    await frame();
    await powerOff("loudspeakers");
    await powerOff("transmitter");
    const pageUuid = await recap("Three crew crossed.", "A battery radio clicked.");
    await assert.rejects(recap("Duplicate", "Ending"), /Keeper log/);
    await gm.evaluate(async (id) => {
      const page = fromUuidSync(id);
      await page.sheet.render({ force: true });
      await page.sheet.close();
      await page.sheet.render({ force: true });
    }, pageUuid);
    await gm.waitForFunction(
      (id) => fromUuidSync(id).sheet.element.querySelector("code-mirror")?.value.includes("A battery radio clicked."),
      pageUuid,
      { timeout: 5000 },
    );
    for (const p of Object.values(pages))
      assert.equal(await p.evaluate((id) => !!fromUuidSync(id)?.visible, journals[1].journalUuid), false);
    const log = await readFile(join(dir, "actions.jsonl"), "utf8");
    const events = log
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.ok(events.some((e) => e.via === "MCP" && e.action === "start_coc7_opposed"));
    assert.doesNotMatch(log, /A battery radio clicked|two different times/);
    assert.deepEqual(
      events.filter((e) => e.via === "native" && e.status === "returned").map((e) => e.role),
      ["TR", "Keeper", "RB", "ES", "LP"],
    );
  });
});
