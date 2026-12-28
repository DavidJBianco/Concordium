import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("GM history reads saved posts and dice without exposing hidden rolls or changing the log", { timeout: 90000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, caps, call }) => {
    assert.ok(caps.actions.includes("read_chat_history"));
    const read = (options = {}) => call("read_chat_history", options);
    const snapshot = () => gm.evaluate(() => game.messages.map(m => m.toObject()));
    const subjectUuid = await gm.evaluate(async () =>
      (await Actor.create({ name: "Guide", type: "character" }, { renderSheet: false })).uuid);
    const anchor = await call("post_chat", { text: "Start", audience: { kind: "public" } });
    const { result } = await call("roll_actor_check", {
      subjectUuid, kind: "skill", key: "ath", advantage: true, audience: { kind: "public" }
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
  }));
