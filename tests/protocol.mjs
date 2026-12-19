import { sceneControls } from "./helpers/scene-controls.mjs";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { promisify } from "node:util";
import { WebSocket } from "ws";
import { cli, connectGM, greeting, origin, startNative } from "./helpers/native.mjs";

const receive = async socket => JSON.parse((await once(socket, "message"))[0]);
test("protocol confirmation gates GM operations and rejected peers cannot replace the GM", { timeout: 20000 }, async t => {
  const { address, connect, profile, env } = await startNative(t);
  const status = async () => JSON.parse((await promisify(execFile)(process.execPath,
    [cli, "status", "--profile", profile], { env })).stdout).bridge;
  const client = await connect("compatibility");
  const read = () => client.callTool({ name: "read_journal_title", arguments: {} });
  const open = () => new WebSocket("ws://" + address + "/concordium/bridge", { origin });
  const legacy = new WebSocket("ws://" + address + "/bridge", { origin });
  assert.match((await once(legacy, "error"))[0].message, /426/);
  assert.equal((await status()).issue, "module");
  for (const [override, issue] of [[{ protocol: 2 }, "companion"], [{ protocol: undefined }, "unknown"],
    [{ protocol: 0 }, "unknown"], [{ environment: "other" }, "environment"], [{ version: "" }, "unknown"]]) {
    const socket = open();
    await once(socket, "open");
    socket.send(JSON.stringify(await greeting(override)));
    assert.equal((await receive(socket)).issue, issue);
    const state = await status();
    assert.equal(state.issue, issue);
    assert.equal(state.connected, false);
    assert.match((await read()).content[0].text, /checkout/);
  }
  const pending = open();
  await once(pending, "open");
  pending.send(JSON.stringify(await greeting()));
  assert.equal((await receive(pending)).type, "welcome");
  assert.equal((await read()).structuredContent.status, "not_started");
  pending.send(JSON.stringify({ type: "confirm", nonce: "other" }));
  assert.equal((await receive(pending)).issue, "unknown");
  const slow = open();
  const timeout = receive(slow);
  const socket = await connectGM(address, { features: ["asset_io", "asset_scan", "future"] });
  t.after(() => socket.terminate());
  const calls = [];
  socket.on("message", raw => {
    const { id, action } = JSON.parse(raw);
    calls.push(action);
    const result = action === "describe_capabilities"
      ? { data: { world: "test-world", isGM: true, assetProtocol: 1 } }
      : { world: "test-world", foundryVersion: "14.371", journal: null };
    socket.send(JSON.stringify({ id, result }));
  });
  const move = await client.callTool({ name: "asset_library", arguments: { operation: "move", path: "x.png", destination: "y.png" } });
  assert.equal(move.structuredContent.status, "not_started");
  assert.match(move.structuredContent.message, /asset_repair/);
  assert.deepEqual(calls, ["describe_capabilities"]);
  assert.equal((await receive(open())).issue, "busy");
  assert.equal((await timeout).issue, "unknown");
  const state = await status();
  assert.equal(state.connected, true);
  assert.equal(state.issue, undefined);
  assert.equal(state.moduleVersion, "0.3.7");
  assert.equal((await read()).structuredContent.world, "test-world");
});

test("compiled GM module rejects incompatible servers and commands before ready", async () => {
  let socket;
  globalThis.game = { user: { isGM: true }, system: { id: "test" }, world: { id: "sandbox" } };
  globalThis.ui = { notifications: { warn() {}, info() { assert.fail("unexpected connection") } } };
  globalThis.WebSocket = class {
    sent = [];
    constructor() { socket = this; }
    send(raw) { this.sent.push(JSON.parse(raw)); }
    close(code, reason) { this.reason = reason; this.onclose({ code }); }
  };
  const button = (await sceneControls()).render();
  // No real help dialog in this wire protocol test.
  delete globalThis.document;
  for (const protocol of [2, 1]) {
    button.click();
    socket.onopen();
    const deliver = msg => socket.onmessage({ data: JSON.stringify(msg) });
    await deliver({ type: "welcome", protocol, version: "1.2.3", environment: socket.sent[0].environment, nonce: "challenge" });
    if (protocol === 1) await deliver({ action: "create_journal_page", id: "forbidden" });
    assert.deepEqual(socket.sent.map(m => m.type), protocol === 1 ? ["hello", "confirm"] : ["hello"]);
    assert.equal(button["aria-pressed"], "false");
    assert.equal(socket.reason, protocol === 1 ? "unknown" : "module");
  }
});

test("asset scans work independently of optional file transfer support", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("partial");
  const socket = await connectGM(address, { features: ["asset_scan"] });
  t.after(() => socket.terminate());
  const calls = [];
  socket.on("message", raw => {
    const { id, action } = JSON.parse(raw);
    calls.push(action);
    const data = action === "describe_capabilities"
      ? { world: "test-world", isGM: true, assetProtocol: 1 }
      : { confirmed: [] };
    socket.send(JSON.stringify({ id, result: { data } }));
  });
  const scan = await client.callTool({ name: "asset_references", arguments: { operation: "scan", source: "x.png" } });
  assert.deepEqual(scan.structuredContent.confirmed, []);
  const list = await client.callTool({ name: "asset_library", arguments: { operation: "list" } });
  assert.match(list.structuredContent.message, /asset_io/);
  assert.deepEqual(calls, ["describe_capabilities", "asset_scan", "describe_capabilities"]);
});
