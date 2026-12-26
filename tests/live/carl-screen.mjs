import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runWorld } from "./harness.mjs";
import { fixture, id } from "./carl-tools.mjs";

// Explicit opt-in experimental fixture. Never enable a screen in the saved world.
test("Carl optional GM screen, two owners and one independent crawler", { timeout: 90000 }, async (t) => {
  const baseline = process.env.PRIZE_BASELINE;
  assert.ok(baseline, "Supply the archived Prize opening");
  const m = JSON.parse(await readFile(baseline + "/manifest.json", "utf8"));
  const pcs = m.actors.slice(0, 2).map((a) => a.uuid);
  await runWorld(t, { ...fixture, baseline }, async ({ gm, player, join, call, caps, client }) => {
    assert.ok(caps.actions.includes("advance_carl_actor"));
    const kit = await join("Kit Rusk"),
      owners = [player, kit];
    for (const [j, p] of owners.entries()) assert.equal(await p.evaluate(() => game.user.character.uuid), pcs[j]);
    const fixtureIds = await gm.evaluate(async (id) => {
      if (
        game.world.id !== "prize-floor" ||
        !game.paused ||
        game.settings.get(id, "gmScreen") ||
        game.actors.some((a) => a.type === "gmscreen")
      )
        throw Error("Expected a paused independent copy.");
      const opts = { renderSheet: false };
      const control = await Actor.create({ name: "Independent", type: "pc" }, opts);
      const panel = await Actor.create({ name: "Experimental roster", type: "gmscreen" }, opts);
      await panel.sheet.render({ force: true });
      return { panel: panel.uuid, control: control.uuid };
    }, id);
    const { panel, control } = fixtureIds;
    await gm.waitForFunction((u) => fromUuidSync(u).sheet.rendered, panel, { timeout: 5000 });
    console.log("GM screen created and rendered in disposable copy");
    await gm.evaluate(
      async ({ id, panel }) => {
        const doc = fromUuidSync(panel);
        await doc.sheet.close();
        await game.settings.set(id, "gmScreen", doc.id);
      },
      { id, panel },
    );
    for (const p of [gm, ...owners])
      await p.waitForFunction(
        ({ id, panel }) => game.settings.get(id, "gmScreen") === fromUuidSync(panel)?.id,
        { id, panel },
        { timeout: 7000 },
      );
    const native = async (p, op) => p.evaluate(async (op) => !!(await game.user.character[op]()), op);
    const screen = async (op, uuid) =>
      gm.evaluate(
        async ({ op, panel, uuid }) => !!(await fromUuidSync(panel).system[op](uuid ? fromUuidSync(uuid) : undefined)),
        { op, panel, uuid },
      );
    const sync = async (seq, done, floors) =>
      Promise.all(
        [gm, ...owners].map((p) =>
          p.waitForFunction(
            ({ panel, pcs, seq, done, floors }) => {
              const s = fromUuidSync(panel)?.system;
              return (
                s?.floorEndSeq === seq &&
                pcs.every((u, j) => {
                  const a = fromUuidSync(u);
                  return (
                    a?.advancementGate().linked &&
                    a.advancementGate().available === seq - done[j] &&
                    a.system.floor === floors[j] &&
                    a.system.floorEndDone === done[j]
                  );
                })
              );
            },
            { panel, pcs, seq, done, floors },
            { timeout: 7000 },
          ),
        ),
      );
    for (const uuid of pcs) assert.ok(await screen("addToRoster", uuid));
    await sync(0, [0, 0], [1, 1]);
    assert.equal(await native(player, "endFloor"), false);
    assert.equal(await player.evaluate(async (panel) => !!(await fromUuidSync(panel).system.endFloor()), panel), false);
    assert.ok(
      await gm.evaluate(async (control) => {
        const a = fromUuidSync(control);
        return !a.advancementGate().linked && !!(await a.endFloor()) && a.system.floor === 2;
      }, control),
    );
    console.log("Roster active on all clients, player cannot issue group progress, independent PC ungated");
    // Reload the GM to discover the refreshed compatibility profile.
    await gm.reload();
    await gm.waitForFunction(
      () =>
        window.game?.ready &&
        document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
      undefined,
      { timeout: 17000 },
    );
    let fresh;
    for (let n = 0; n < 100; n++) {
      try {
        fresh = await call("describe_capabilities");
        break;
      } catch (e) {
        if (!e.message.includes("disconnected")) throw e;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.ok(fresh, "GM never reconnected");
    assert.ok(fresh.actions.includes("roll_carl_action") && !fresh.actions.includes("advance_carl_actor"));
    const listing = (await client.listTools()).tools;
    assert.ok(!listing.some((x) => x.name === "advance_carl_actor"));
    const sheet = await call("inspect_actor", { subjectUuid: pcs[0], worldContext: fresh.worldContext });
    assert.equal(sheet.extensions[id].independent, false);
    console.log("MCP retains Carl actions and withholds independent advancement");
    assert.ok(await screen("endFloor"));
    await sync(1, [0, 0], [1, 1]);
    assert.ok(await screen("undoEndFloor"));
    await sync(0, [0, 0], [1, 1]);
    assert.ok(await screen("endFloor"));
    await sync(1, [0, 0], [1, 1]);
    assert.ok(await native(player, "endFloor"));
    await sync(1, [1, 0], [2, 1]);
    assert.equal(await native(player, "endFloor"), false);
    assert.equal(await screen("undoEndFloor"), false);
    await sync(1, [1, 0], [2, 1]);
    assert.ok(await native(player, "undoAdvancement"));
    await sync(1, [0, 0], [1, 1]);
    assert.ok(await screen("undoEndFloor"));
    await sync(0, [0, 0], [1, 1]);
    console.log("Unused undo, blocked undo after use, player undo and restored GM undo passed");
    assert.ok(await screen("endFloor"));
    await sync(1, [0, 0], [1, 1]);
    for (const p of owners) {
      assert.ok(await native(p, "endFloor"));
      assert.equal(await native(p, "endFloor"), false);
    }
    await sync(1, [1, 1], [2, 2]);
    assert.equal(await screen("undoEndFloor"), false);
    console.log("One floor per owner, duplicates refused");
    assert.ok(await screen("endFloor"));
    await sync(2, [1, 1], [2, 2]);
    assert.ok(await native(player, "endFloor"));
    await sync(2, [2, 1], [3, 2]);
    assert.ok(await native(player, "endSession"));
    assert.equal(await native(player, "levelUp"), false);
    await gm.evaluate(async (u) => {
      await fromUuidSync(u).update({ "system.safehouse": true });
    }, panel);
    await player.waitForFunction(() => game.user.character.advancementGate().safehouse);
    assert.ok(await native(player, "levelUp"));
    assert.equal(await native(player, "levelUp"), false);
    await gm.waitForFunction(
      (u) => fromUuidSync(u).system.level === 2 && fromUuidSync(u).system.pendingLevels === 0,
      pcs[0],
      { timeout: 5000 },
    );
    console.log("Safehouse level-up checked with one pending level");
  });
});
