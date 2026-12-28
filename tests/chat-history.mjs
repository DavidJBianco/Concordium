import { test } from "node:test";
import assert from "node:assert/strict";
import { historyInput } from "../dist/shared/session.js";
import { handleSession } from "../dist/module/session.js";
import { connectGM, startNative } from "./helpers/native.mjs";
import { context } from "./helpers/adapter.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

const message = (id, extra = {}) => ({
  uuid: "ChatMessage." + id, type: "check", timestamp: 100, visible: true, isContentVisible: true,
  author: { id: "user", name: "Player" }, speaker: { alias: "Scout", actor: "a", scene: "s", token: "t" },
  whisper: [], blind: false, rolls: [], content: id, ...extra
});
const read = async options => (await handleSession({
  action: "read_chat_history", ...historyInput.parse(options)
})).data;

test("chat pages use visible boundaries, exact speakers and stable ties even after newer arrivals", async () => {
  const contents = [
    message("one", { timestamp: 90 }), message("two"), message("three", { author: null }),
    message("four", { speaker: { actor: "a", scene: "other", token: "t" } }),
    message("whisper", { whisper: ["gm"] }),
    { ...message("hidden"), isContentVisible: false, get content() { throw Error("hidden"); } },
    { ...message("invisible"), visible: false, get rolls() { throw Error("invisible"); } }
  ];
  globalThis.game = { user: { isGM: true }, messages: { contents } };
  const list = async options => (await read(options)).messages.map(m => m.text);
  const first = await read({ limit: 2 });
  assert.deepEqual(first.messages.map(m => m.text), ["four", "three"]);
  assert.equal(first.nextBeforeUuid, "ChatMessage.three");
  contents.push(message("latest", { timestamp: 110, speaker: {} }));
  assert.deepEqual(await list({ beforeUuid: first.nextBeforeUuid, afterUuid: "ChatMessage.one" }), ["two"]);
  assert.deepEqual(await list({ speakerUuid: "Scene.s.Token.t", since: 100 }), ["three", "two"]);
  assert.deepEqual(await list({ speakerUuid: "Actor.a", authorId: "user" }), ["four", "two", "one"]);
  assert.deepEqual(await list({ audience: "whisper" }), ["whisper"]);
  assert.deepEqual(await list({ audience: "visible", afterUuid: "ChatMessage.four" }), ["latest", "whisper"]);
  for (const id of ["hidden", "invisible", "missing", "whisper"])
    await assert.rejects(read({ afterUuid: "ChatMessage." + id }), /boundary unavailable/);
  for (const invalid of [{ limit: 26 }, { limit: 0 }, { limit: 1.5 }, { beforeUuid: "Actor.x" }, { edit: true }])
    assert.equal(historyInput.safeParse(invalid).success, false);
  game.user.isGM = false;
  await assert.rejects(read({}), /requires a connected GM/);
});

test("roll summaries never evaluate dice, copy options or include discarded results", async () => {
  const roll = { formula: "2d20kh + 3", total: 19, options: { private: "secret" },
    dice: [{ faces: 20, results: [{ result: 4, active: false }, { result: 11, discarded: true }, { result: 16 }] }],
    evaluate() { throw Error("reroll"); } };
  const m = message("long", { content: "a".repeat(2000), rolls: [roll], flags: { secret: true } });
  globalThis.game = { user: { isGM: true }, messages: { contents: [m, message("line")] } };
  const result = await read({ rollsOnly: true });
  assert.equal(result.messages.length, 1);
  const [entry] = result.messages;
  assert.equal(entry.text.length, 1200);
  assert.equal(entry.truncated, true);
  assert.deepEqual(entry.rolls[0].dice, [{ faces: 20, kept: [16], truncated: false }]);
  assert.doesNotMatch(JSON.stringify(result), /secret/);
  assert.equal(m.content.length, 2000);
});

test("a module without history support cannot receive history requests", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("older-module");
  const gm = await connectGM(address);
  t.after(() => gm.terminate());
  const worldContext = await context(client, gm);
  const reply = await client.callTool({ name: "read_chat_history", arguments: { worldContext } });
  assert.equal(reply.structuredContent.status, "not_started");
  assert.match(reply.content[0].text, /lacks chat_history/);
});

test("new lookup and operation fields never fall through to an older history bridge", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("history-only");
  const gm = await connectGM(address, { features: ["chat_history"] });
  t.after(() => gm.terminate());
  const worldContext = await context(client, gm);
  const operationId = crypto.randomUUID();
  for (const [name, args] of [
    ["read_chat_history", { messageUuids: ["ChatMessage.example"] }],
    ["read_chat_history", { operationId }],
    ["post_chat", { text: "Stop", audience: { kind: "public" }, operationId }],
    ["roll_dice", { formula: "1d20", audience: { kind: "gm" }, operationId }],
    ["inspect_encounter", { combatUuid: "Combat.test", recentActivity: { since: 0 } }]
  ]) {
    const result = await client.callTool({ name, arguments: { worldContext, ...args } });
    assert.equal(result.structuredContent?.status, "not_started");
    assert.match(result.content[0].text, /lacks chat_recovery/);
  }
});

test("history follows the active system and rejects an earlier world context", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("history");
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const tool = (await client.listTools()).tools.find(t => t.name === "read_chat_history");
  assert.equal(tool.annotations.readOnlyHint, true);
  let previous;
  for (const [id, version] of [["dnd5e","6.1.2"], ["CoC7","9.2"], ["dungeon-crawler-carl","2.0.0"], ["fixture","1"]]) {
    const tab = await openGMTab(t, address, { system: { id, version }, world: "world-" + id }, config => {
      game.messages = { contents: [message(id, { system: { skill: "ath", ability: "str", private: "secret" } })] };
      if (id === "CoC7") {
        game.CoC7 = { messageResults() {} };
        config.Actor.documentClass.prototype.skillCheck = () => {};
      }
    });
    const state = (await call("describe_capabilities")).structuredContent;
    assert.ok(state.actions.includes("read_chat_history"));
    assert.ok(state.bridgeFeatures.includes("chat_history"));
    if (previous) assert.ok((await call("read_chat_history", { worldContext: previous })).isError);
    const history = (await call("read_chat_history", { worldContext: state.worldContext })).structuredContent;
    assert.equal(history.messages.length, 1);
    const [entry] = history.messages;
    assert.equal(entry.text, id);
    assert.deepEqual(entry.extensions, id === "dnd5e" ? { dnd5e: { skill: "ath", ability: "str" } } : undefined);
    previous = state.worldContext;
    await tab.disconnect();
  }
});

test("direct lookups preserve order and privacy without scanning the loaded collection", async () => {
  const data = new Map(Array.from({length: 10000}, (_, i) => [String(i), message(String(i))]));
  data.set("hidden", { ...message("hidden"), visible: false, get content() { throw Error("hidden"); } });
  data.set("whisper", message("whisper", { whisper: ["gm"] }));
  let gets = 0;
  globalThis.game = { user: { isGM: true }, messages: {
    get contents() { throw Error("unnecessary history scan"); },
    get(id) { gets++; return data.get(id); }
  }};
  const messageUuids = ["70", "hidden", "1", "missing", "whisper", "88"].map(id => "ChatMessage." + id);
  assert.deepEqual((await read({ messageUuids })).messages.map(m => m.text), ["70", "1", "88"]);
  assert.equal(gets, messageUuids.length);
  assert.deepEqual((await read({ messageUuids, audience: "whisper" })).messages.map(m => m.text), ["whisper"]);
  for (const extra of [{ limit: 1 }, { beforeUuid: messageUuids[0] }, { since: 0 }, { operationId: crypto.randomUUID() },
    { messageUuids: [] }, { messageUuids: ["Actor.a"] }, { messageUuids: [...messageUuids, messageUuids[0]] },
    { messageUuids: Array.from({length: 26}, (_, i) => "ChatMessage." + i) }])
    assert.equal(historyInput.safeParse({ messageUuids, ...extra }).success, false);
});

test("posted IDs stay scoped to author and world, with one lazy scan and no automatic replay", async () => {
  const { diceInput, chatInput } = await import("../dist/shared/session.js");
  const { checkInput } = await import("../dist/systems/dnd5e/contract.js");
  const { reservePost } = await import("../dist/module/chat-operations.js");
  const operationId = crypto.randomUUID();
  assert.equal(diceInput.safeParse({ operationId, formula: "d20" }).success, false);
  assert.equal(checkInput.safeParse({ operationId, subjectUuid: "Actor.a", kind: "skill", key: "prc" }).success, false);
  assert.equal(chatInput.safeParse({ operationId: "internal note", text: "Test", audience: {kind:"public"} }).success, false);
  const marked = id => message(id, { flags: { concordium: { operationId, other: "unrelated" } } });
  const data = new Map([["card", marked("card")], ["fake", {...marked("fake"), author: {id:"another"}}]]);
  let scans = 0;
  const hooks = {};
  globalThis.Hooks = { on: (event, handler) => { hooks[event] = handler; } };
  globalThis.game = { user: { isGM: true, id: "user" }, messages: {
    get contents() { scans++; return [...data.values()]; }, get: id => data.get(id)
  }};
  reservePost();
  assert.equal(scans, 0);
  const query = () => read({ operationId });
  const initial = await query();
  assert.deepEqual(initial.messages.map(m => m.text), ["card"]);
  assert.doesNotMatch(JSON.stringify(initial), /unrelated|operationId/);
  assert.throws(() => reservePost(operationId), /already used/);
  for (let i = 0; i < 100; i++) reservePost(crypto.randomUUID());
  data.set("second", marked("second"));
  hooks.createChatMessage(data.get("second"));
  await assert.rejects(query(), /Ambiguous/);
  data.get("second").isContentVisible = false;
  data.get("card").flags = {};
  assert.deepEqual((await query()).messages, []);
  assert.equal(scans, 1);
  game.messages = { contents: [], get: () => undefined };
  assert.deepEqual((await query()).messages, []);
  reservePost(operationId);
  assert.throws(() => reservePost(operationId), /already used/);
});

test("successful ordinary posts and private dice never read history or create bookkeeping messages", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("ordinary-turn");
  let posts = 0;
  const tab = await openGMTab(t, address, {system: { id: "fixture", version: "1" }}, config => {
    game.messages = { get contents() { throw Error("unexpected history scan"); },
      get() { throw Error("unexpected history lookup"); } };
    config.ChatMessage.documentClass.create = async data => {
      assert.equal(data.flags, undefined);
      return { uuid: "ChatMessage.m" + ++posts, whisper: data.whisper };
    };
    globalThis.foundry = { ...globalThis.foundry, utils: { escapeHTML: text => text },
      dice: { Roll: { create: formula => ({ evaluate: async () => ({ formula, total: 4 }) }) } } };
  });
  const worldContext = await context(client);
  const run = async (name, input) => {
    const result = await client.callTool({ name, arguments: { worldContext, ...input } });
    assert.ok(!result.isError, result.content[0].text);
    return result.structuredContent;
  };
  await run("post_chat", { text: "Go", audience: { kind: "public" } });
  await run("roll_dice", { formula: "1d6", audience: { kind: "public" } });
  const roll = await run("roll_dice", { formula: "1d6" });
  assert.equal(roll.messageUuid, undefined);
  assert.equal(posts, 2);
  await tab.disconnect();
});
