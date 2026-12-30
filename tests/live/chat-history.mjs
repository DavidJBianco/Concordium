import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("private offline rolls match deterministic Foundry examples without touching either chat", { timeout: 90000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, caps, call, client }) => {
    assert.ok(caps.actions.includes("roll_dice"));
    assert.ok(caps.adapter.skills.some(s => s.id === "dnd5e.simulated-playthrough"));
    const chats = () => Promise.all([gm, player].map(page => page.evaluate(() => game.messages.map(m => m.id))));
    const before = await chats();
    for (const formula of ["{1,2,4,6}cs>=4", "{1,2,4,6}cf<3", "{1,2,4}kl2", "3d1dl1+2",
      "2d1xo1", "2d1r1", "2d1 + 1/2", "{1d1+4,2d1}kh1"]) {
      const native = await call("roll_dice", { formula });
      const local = await call("roll_dice", { engine: "offline", formula });
      assert.equal(local.rolls[0].total, native.rolls[0].total, formula);
    }
    const args = { name: "roll_dice", arguments: { engine: "offline", formula: "2d20kh1+5", seed: "watch" } };
    const replay = await client.callTool(args);
    assert.equal(replay.structuredContent.rolls[0].total, 12);
    assert.match(await call("roll_dice", { engine: "offline", formula: "d20+" }, true), /No dice were rolled/);
    assert.deepEqual(await chats(), before);
  }));

test("GM history reads saved posts and dice without exposing hidden rolls or changing the log", { timeout: 90000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, caps, call, client }) => {
    assert.ok(caps.actions.includes("read_chat_history"));
    const read = (options = {}) => call("read_chat_history", options);
    const snapshot = () => gm.evaluate(() => game.messages.map(m => m.toObject()));
    const subjectUuid = await gm.evaluate(async () =>
      (await Actor.create({ name: "Guide", type: "character" }, { renderSheet: false })).uuid);
    assert.ok(caps.bridgeFeatures.includes("chat_recovery"));
    const postId = crypto.randomUUID(), checkId = crypto.randomUUID();
    const anchor = await call("post_chat", { text: "Start", operationId: postId, audience: { kind: "public" } });
    const { result } = await call("roll_actor_check", {
      subjectUuid, operationId: checkId, kind: "skill", key: "ath", advantage: true, audience: { kind: "public" }
    });
    const secret = await call("post_chat", { text: "Winch <east> & gate\nKeep private", audience: { kind: "gm" } });
    const hidden = await player.evaluate(async () => {
      const own = { whisper: [game.user.id] };
      const line = await ChatMessage.create({ ...own, content: "Personal note" });
      const roll = await new Roll("1d6").evaluate();
      const card = await ChatMessage.create({ ...own, rolls: [roll], content: "Personal roll" });
      return [line.uuid, card.uuid];
    });
    await gm.waitForFunction(ids => ids.every(id => !!fromUuidSync(id)), hidden);
    assert.deepEqual(await gm.evaluate(ids => ids.map(id => {
      const m = fromUuidSync(id);
      return [m.visible, m.isContentVisible];
    }), hidden), [[false, false], [true, false]]);
    const last = await gm.evaluate(async () => (await ChatMessage.create({
      content: '<p>Hold the gate</p><section class="secret">Hidden clue</section><p>Now!</p>'
    })).uuid);
    const before = await snapshot();
    const options = { afterUuid: anchor.messageUuid };
    const publicHistory = await read(options);
    assert.deepEqual(publicHistory.messages.map(m => m.messageUuid), [last, result.messageUuid]);
    assert.equal(publicHistory.messages[0].text, "Hold the gate\nNow!");
    const page = await read({ ...options, audience: "visible", limit: 2 });
    assert.deepEqual(page.messages.map(m => m.messageUuid), [last, secret.messageUuid]);
    assert.equal(page.messages[1].text, "Winch <east> & gate\nKeep private");
    assert.deepEqual(page.messages[1].recipientIds, secret.recipientIds);
    assert.equal(page.nextBeforeUuid, secret.messageUuid);
    const older = await read({ ...options, audience: "visible", beforeUuid: page.nextBeforeUuid });
    assert.deepEqual(older.messages, publicHistory.messages.slice(1));
    assert.equal(older.nextBeforeUuid, null);
    const history = await read({ speakerUuid: subjectUuid, rollsOnly: true });
    assert.equal(history.messages.length, 1);
    const [entry] = history.messages;
    assert.equal(entry.extensions.dnd5e.skill, "ath");
    assert.equal(entry.rolls[0].total, result.rolls[0].total);
    assert.deepEqual(entry.rolls[0].dice[0].kept, [result.rolls[0].d20]);
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(await player.evaluate(ids => ids.map(id => fromUuidSync(id)?.isContentVisible),
      [secret.messageUuid, ...hidden, result.messageUuid]), [false, true, true, true]);
    const exact = await read({ messageUuids: [result.messageUuid, ...hidden, secret.messageUuid, last] });
    assert.deepEqual(exact.messages.map(m => m.messageUuid), [result.messageUuid, last]);
    assert.deepEqual((await read({ operationId: checkId })).messages, [entry]);
    assert.equal((await read({ operationId: postId })).messages[0].messageUuid, anchor.messageUuid);
    for (const page of [gm, player]) {
      await page.waitForFunction(id => !!fromUuidSync(id), result.messageUuid);
      assert.equal(await page.evaluate(id => document.body.innerText.includes(id), checkId), false);
      assert.deepEqual(await page.evaluate(id => fromUuidSync(id).flags.concordium, result.messageUuid), { operationId: checkId });
    }
    const operationId = crypto.randomUUID();
    const request = { operationId, formula: "1d20", audience: { kind: "gm" } };
    const attempts = await Promise.all([1,2].map(() => client.callTool({ name: "roll_dice",
      arguments: { ...request, worldContext: caps.worldContext } })));
    assert.equal(attempts.filter(r => !r.isError).length, 1);
    const rolled = attempts.find(r => !r.isError).structuredContent;
    assert.deepEqual((await read({ operationId })).messages, []);
    assert.equal((await snapshot()).length, before.length + 1);
    await gm.reload();
    await gm.waitForFunction(() => window.game?.ready &&
      document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true");
    let fresh;
    for (let i = 0; i < 60; i++) {
      fresh = (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent;
      if (fresh?.world === caps.world && fresh.worldContext !== caps.worldContext) break;
      await gm.waitForTimeout(100);
    }
    const worldContext = fresh.worldContext;
    assert.equal(fresh.world, caps.world);
    assert.notEqual(worldContext, caps.worldContext);
    const lookup = () => read({ operationId, audience: "whisper", worldContext });
    const restored = await lookup();
    assert.equal(restored.messages[0].messageUuid, rolled.messageUuid);
    assert.equal(restored.messages[0].rolls[0].total, rolled.rolls[0].total);
    assert.match(await call("roll_dice", { ...request, worldContext }, true), /already used/);
    assert.match(await call("post_chat", { text: "Changed", audience: { kind: "public" }, operationId: postId, worldContext }, true), /already used/);
    assert.equal((await snapshot()).length, before.length + 1);
    await gm.evaluate(id => fromUuidSync(id).delete(), rolled.messageUuid);
    assert.deepEqual((await lookup()).messages, []);
    assert.match(await call("roll_dice", { ...request, worldContext }, true), /already used/);
    assert.equal((await snapshot()).length, before.length);
  }));
