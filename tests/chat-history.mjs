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
