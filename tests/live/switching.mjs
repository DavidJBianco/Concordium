import assert from "node:assert/strict";
import { test } from "node:test";
import { loopbackPort, runWorld } from "./harness.mjs";
import { startNative } from "../helpers/native.mjs";
import { installed } from "../../dist/shared/installed.js";

const dnd = "dnd5e",
  coc = "CoC7",
  alien = "alienrpg",
  carl = "dungeon-crawler-carl";
const fixtures = {
  [dnd]: [process.env.DND5E_PATH, "character", "use_activity"],
  [coc]: [process.env.COC7_PATH, "character", "check_coc7_skill"],
  [alien]: [process.env.ALIEN_PATH, "character"],
  [carl]: [process.env.CARL_PATH, "pc", "change_carl_health"],
};
const sharedId = "RepeatedActor001";
const invoke = (client, name, args = {}) => client.callTool({ name, arguments: args });
test("Two retained clients follow one companion across local Foundry worlds", { timeout: 280000 }, async (t) => {
  const port = await loopbackPort(),
    server = await startNative(t, { origin: "http://127.0.0.1:" + port });
  const clients = [await server.connect("switch-stdio"), await server.connect("switch-http", "/mcp")];
  const previous = [];
  let firstPair, review;
  for (const [i, id] of [dnd, coc, coc, alien, carl, dnd].entries()) {
    // A fresh GM profile per world exercises explicit pairing. Respect five new prompts per minute.
    if (i === 5) await new Promise((r) => setTimeout(r, Math.max(0, firstPair + 61000 - Date.now())));
    const [directory, type, tool] = fixtures[id];
    const world = "session-" + i;
    await t.test(world + " " + id, async (child) => {
      await runWorld(
        child,
        { id, directory, world, port, server, client: clients[0] },
        async ({ gm, player, caps, call }) => {
          firstPair ??= Date.now();
          const subjectUuid = await gm.evaluate(
            async ({ type, world, sharedId }) =>
              (await Actor.create({ _id: sharedId, name: world, type }, { keepId: true, renderSheet: false })).uuid,
            { type, world, sharedId },
          );
          assert.equal(subjectUuid, "Actor." + sharedId);
          for (const [j, c] of clients.entries()) {
            const state = j ? (await invoke(c, "describe_capabilities")).structuredContent : caps;
            assert.equal(state.world, world);
            assert.equal(state.system, id);
            const names = (await c.listTools()).tools.map((t) => t.name);
            for (const op of ["check_coc7_skill", "start_coc7_opposed", "use_activity", "set_actor_hp"])
              assert.equal(
                names.includes(op),
                tool === "use_activity"
                  ? ["use_activity", "set_actor_hp"].includes(op)
                  : tool === "check_coc7_skill" && ["check_coc7_skill", "start_coc7_opposed"].includes(op),
              );
            assert.equal(names.includes("change_carl_health"), id === carl);
            const skills = installed.find(a => a.id === id)?.skills ?? [];
            assert.deepEqual(state.adapter.skills, skills.map(({ id, description }) => ({ id, description })));
            const design = state.adapter.skills.filter(s => s.id.endsWith(".mechanics-design"));
            assert.deepEqual(design.map(s => s.id), tool ? [id + ".mechanics-design"] : []);
            assert.ok(!(await invoke(c, "get_skill", { skill: "mechanics-design" })).isError);
            for (const skill of skills)
              assert.equal((await invoke(c, "get_skill", { skill: skill.id })).content[0].text, skill.text);
            if (tool) {
              assert.equal(state.adapter.guide, id);
              assert.ok(!(await invoke(c, "get_skill", { skill: id })).isError);
            } else assert.equal(state.adapter.support, "core_only");
            if (previous[j]) {
              const stale = await invoke(c, "inspect_actor", { subjectUuid, worldContext: previous[j] });
              assert.ok(stale.isError || stale.structuredContent?.status === "not_started");
            }
            const sheet = (await invoke(c, "inspect_actor", { subjectUuid, worldContext: state.worldContext }))
              .structuredContent;
            assert.equal(sheet.name, world);
            if (!tool) assert.equal(sheet.extensions, undefined);
            previous[j] = state.worldContext;
          }
          if (review) {
            const rejected = await invoke(clients[0], "use_update_preview", {
              operation: "apply",
              previewId: review,
              worldContext: caps.worldContext,
            });
            assert.ok(rejected.isError || rejected.structuredContent?.status === "not_started");
            assert.equal(await gm.evaluate((id) => fromUuidSync(id).name, subjectUuid), world);
          }
          review = (
            await call("preview_document_updates", {
              updates: [{ uuid: subjectUuid, data: { name: "Another world" } }],
            })
          ).previewId;
          assert.ok(review);
          const operationId = "3cbbcfc6-5330-4b78-9468-9a1446f74576";
          const privateChat = await call("post_chat", {
            operationId,
            text: "Private assignment",
            speakerUuid: subjectUuid,
            audience: { kind: "gm" },
          });
          // Simulate a lost response. A fresh client knows only the original
          // operation ID and expected world, not the just-created message UUID.
          const recovery = await server.connect("recovery-" + i);
          const recoveredWorld = (await invoke(recovery, "describe_capabilities")).structuredContent;
          assert.equal(recoveredWorld.world, world);
          const count = await gm.evaluate(() => game.messages.size);
          const recovered = (await invoke(recovery, "read_chat_history", {
            worldContext: recoveredWorld.worldContext, operationId, audience: "whisper"
          })).structuredContent;
          assert.deepEqual(recovered.messages.map(m => m.messageUuid), [privateChat.messageUuid]);
          assert.equal(await gm.evaluate(() => game.messages.size), count);
          const history = await call("read_chat_history", { audience: "whisper", speakerUuid: subjectUuid });
          assert.equal(history.messages[0].messageUuid, privateChat.messageUuid);
          const exact = await call("read_chat_history", { operationId, audience: "whisper" });
          assert.deepEqual(exact.messages.map(m => m.messageUuid), [privateChat.messageUuid]);
          assert.equal(history.messages[0].text, "Private assignment");
          assert.deepEqual((await call("read_chat_history", { speakerUuid: subjectUuid })).messages, []);
          assert.equal(
            await player.evaluate((id) => !!fromUuidSync(id)?.isContentVisible, privateChat.messageUuid),
            false,
          );
          if (i === 0) {
            await gm.reload();
            await gm.waitForFunction(
              () =>
                window.game?.ready &&
                document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
              undefined,
              { timeout: 18000 },
            );
            const fresh = await rediscover(call);
            assert.equal(fresh.system, id);
            assert.notDeepEqual(fresh.worldContext, caps.worldContext);
            const expired = await invoke(clients[0], "inspect_actor", { subjectUuid, worldContext: caps.worldContext });
            assert.ok(expired.isError || expired.structuredContent?.status === "not_started");
          }
          if (id === alien) await alienChecks(gm, player, call, subjectUuid);
          if (id === carl) await carlChecks(gm, call, subjectUuid);
          await player.close();
          await gm.close();
        },
      );
      for (const c of clients) assert.ok(!(await invoke(c, "get_skill", { skill: "setup" })).isError);
    });
  }
});
async function rediscover(call) {
  for (let i = 0; i < 80; i++) {
    try {
      return await call("describe_capabilities");
    } catch (e) {
      if (!e.message.includes("disconnected")) throw e;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw Error("GM session did not return");
}
async function alienChecks(gm, player, call, subjectUuid) {
  const ids = await gm.evaluate(async (id) => {
    const actors = await Actor.createDocuments(
      [
        { type: "synthetic", name: "Pilot" },
        { type: "spacecraft", name: "Tug" },
        { type: "creature", name: "Fast", "system.attributes.speed.value": 2 },
      ],
      { renderSheet: false },
    );
    const [s, ship, b] = ["synthetic", "spacecraft", "creature"].map(type => actors.find(a => a.type === type));
    return {
      s: s.uuid,
      ship: ship.uuid,
      b: b.uuid,
      speed: b.system.attributes.speed.value,
      mode: game.settings.get("alienrpg", "evolved"),
      table: !!game.tables.getName("Stress Response Table"),
    };
  }, subjectUuid);
  assert.equal(ids.mode, true);
  assert.equal(ids.speed, 2);
  console.log("Native response table", ids.table);
  for (const sub of [ids.s, ids.ship, ids.b])
    assert.equal((await call("inspect_actor", { subjectUuid: sub })).extensions, undefined);
  const sceneUuid = (
    await call("apply_document_batch", {
      operations: [{ op: "create", type: "Scene", data: { name: "Tug", tokenVision: false } }],
    })
  ).results[0].document.uuid;
  await call("switch_scene", { sceneUuid, operation: "activate" });
  for (const p of [gm, player]) await p.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid);
  const { tokenUuid } = await call("place_actor_token", {
    sceneUuid,
    actorUuid: ids.b,
    actorLink: true,
    key: "fast",
    hidden: true,
    x: 600,
    y: 600,
  });
  const combatUuid = await gm.evaluate(async (id) => {
    const t = fromUuidSync(id);
    const c = await Combat.create({ scene: t.parent.id });
    await c.createEmbeddedDocuments("Combatant", [
      { actorId: t.actorId, tokenId: t.id, sceneId: t.parent.id, hidden: true },
    ]);
    return c.uuid;
  }, tokenUuid);
  const roster = await call("inspect_encounter", { combatUuid });
  assert.equal(roster.roster.length, 2);
  assert.equal(await gm.evaluate((id) => fromUuidSync(id).combatants.size, combatUuid), 2);
  await call("apply_document_batch", { operations: [{ op: "update", uuid: tokenUuid, data: { x: 700, y: 600 } }] });
  assert.equal(await player.evaluate((id) => !!fromUuidSync(id).object?.visible, tokenUuid), false);
  const checks = await gm.evaluate(async (id) => {
    const a = fromUuidSync(id),
      { yze } = await import("/systems/alienrpg/module/helpers/YZEDiceRoller.mjs");
    const rng = CONFIG.Dice.randomUniform;
    const replies = [];
    // Simulate a missing pack without deleting any data. Limit the lookup override to this test roll.
    const get = game.tables.getName;
    game.tables.getName = function (name) {
      return name === "Stress Response Table" ? undefined : get.call(this, name);
    };
    const native = a.rollResolve;
    a.rollResolve = function (...args) {
      replies.push("stress");
      return native.apply(this, args);
    };
    try {
      const faces = [0.01, 0.99];
      CONFIG.Dice.randomUniform = () => faces.shift() ?? 0.99;
      await yze.yzeRoll("character", false, false, "Repair", 1, "Black", 1, "Yellow", a.id);
      const result = [game.alienrpg.rollArr.r1Six, game.alienrpg.rollArr.r2One, replies.length];
      const [air] = await a.createEmbeddedDocuments(
        "Item",
        [
          {
            name: "Air",
            type: "item",
            system: { header: { active: "true" }, attributes: { airsupply: { value: 1 } } },
          },
        ],
        { renderSheet: false },
      );
      const supply = () => [Number(air.system.attributes.airsupply.value), Number(a.system.consumables.air.value)];
      const initial = supply();
      CONFIG.Dice.randomUniform = () => 0.01;
      await a.consumablesCheck(a, "air", "Air", air.id, {}, 0);
      const unchanged = supply();
      CONFIG.Dice.randomUniform = () => 0.99;
      await a.consumablesCheck(a, "air", "Air", air.id, {}, 0);
      for (let i = 0; i < 25 && supply().some(Boolean); i++) await new Promise((r) => setTimeout(r, 60));
      return { result, initial, unchanged, depleted: supply() };
    } finally {
      CONFIG.Dice.randomUniform = rng;
      delete a.rollResolve;
      game.tables.getName = get;
    }
  }, subjectUuid);
  console.log("Native stress and air", checks);
  assert.deepEqual(checks.result, [1, 1, 1]);
  assert.deepEqual(checks.initial, [1, 1]);
  assert.deepEqual(checks.unchanged, checks.initial);
  assert.deepEqual(checks.depleted, [0, 0]);
  await gm
    .evaluate(async () => {
      await game.settings.set("alienrpg", "autopanic", false);
      await game.settings.set("alienrpg", "evolved", false);
    })
    .catch((e) => {
      if (!/context was destroyed/.test(e.message)) throw e;
    });
  await gm.waitForFunction(
    () =>
      window.game?.ready &&
      game.settings.get("alienrpg", "evolved") === false &&
      document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
    undefined,
    { timeout: 16000 },
  );
  const refreshed = await rediscover(call);
  assert.equal(refreshed.adapter.support, "core_only");
}
async function carlChecks(gm, call, subjectUuid) {
  const evidence = await gm.evaluate(async (id) => {
    const [mob, cart] = await Actor.createDocuments(
      [
        { type: "mob", name: "Clerk" },
        { type: "vehicle", name: "Delivery cart" },
      ],
      { renderSheet: false },
    );
    const a = fromUuidSync(id);
    await a.update({ "system.armor": 2, "system.stats.constitution.base": 6 });
    const slots = [a.currentSlots];
    for (const n of [4, 9]) {
      await a.applyDamage(n);
      slots.push(a.currentSlots);
    }
    await a.healSlots(1);
    slots.push(a.currentSlots);
    const { openLootBox } = await import("/systems/dungeon-crawler-carl/module/rules/loot-boxes.mjs");
    const { canClaimRewards } = await import("/systems/dungeon-crawler-carl/module/rules/achievements.mjs");
    const prize = await Item.create({ type: "gear", name: "Voucher" }, { renderSheet: false });
    const created = await a.createEmbeddedDocuments(
      "Item",
      [
        { type: "achievement", name: "Rescue", system: { contents: [{ name: "Badge" }] } },
        {
          type: "lootBox",
          name: "Prepared",
          system: { contents: [{ uuid: prize.uuid, name: "Voucher" }, { name: "Tag" }] },
        },
        {
          type: "lootBox",
          name: "Incomplete",
          system: { contents: [{ uuid: "Item.MissingPrize0001", name: "Voucher" }, { name: "Tag" }] },
        },
        ...[4, 5].map((rank) => ({ type: "skill", name: "Test " + rank, system: { rank, mark: true } })),
      ],
      { renderSheet: false },
    );
    // Identify each embedded document independently of batch return order.
    const [award, box, bad, low, high] = ["Rescue", "Prepared", "Incomplete", "Test 4", "Test 5"].map(name => {
      const item = created.find(i => i.name === name);
      if (!item || item.parent !== a) throw Error("Missing Crawler fixture: " + name);
      return item;
    });
    if (box.type !== "lootBox" || bad.type !== "lootBox") throw Error("Expected two owned Loot Boxes.");
    const before = a.items.size;
    let missing = false;
    try {
      await openLootBox(bad);
    } catch {
      missing = a.items.size === before && a.items.has(bad.id);
    }
    await openLootBox(box);
    const rewards = ["Voucher", "Tag"].map((name) => a.items.filter((i) => i.name === name).length);
    await a.endSession();
    const marks = [low.system.mark, high.system.mark, a.system.pendingLevels];
    await a.endFloor();
    return {
      slots,
      missing,
      rewards,
      claimable: canClaimRewards(award),
      removed: !a.items.has(box.id),
      marks: [...marks, high.system.mark, a.system.floor, a.system.undoStack.length],
      screen: game.actors.some((a) => a.type === "gmscreen"),
      mob: mob.uuid,
      cart: cart.uuid,
    };
  }, subjectUuid);
  assert.deepEqual(evidence.slots, [10, 10, 8, 9]);
  assert.deepEqual(evidence.rewards, [1, 1]);
  assert.ok(evidence.missing && evidence.claimable && evidence.removed);
  assert.deepEqual(evidence.marks, [false, true, 1, false, 2, 2]);
  console.log("Configured GM screen", evidence.screen);
  for (const id of [evidence.mob, evidence.cart])
    assert.ok((await call("inspect_actor", { subjectUuid: id })).extensions[carl].revision);
}
