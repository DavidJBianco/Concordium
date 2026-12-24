import { context } from "./helpers/adapter.mjs";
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
  let worldContext;
  const read = () => client.callTool({ name: "read_journal_title", arguments: {worldContext} });
  const open = () => new WebSocket("ws://" + address + "/concordium/bridge", { origin });
  const legacy = new WebSocket("ws://" + address + "/bridge", { origin });
  assert.match((await once(legacy, "error"))[0].message, /426/);
  assert.equal((await status()).issue, "module");
  for (const [override, issue] of [[{ protocol: 4 }, "companion"], [{ protocol: 1 }, "module"], [{ protocol: undefined }, "unknown"],
    [{ protocol: 0 }, "unknown"], [{ environment: "other" }, "environment"], [{ version: "" }, "unknown"]]) {
    const socket = open();
    await once(socket, "open");
    socket.send(JSON.stringify(await greeting(override)));
    assert.equal((await receive(socket)).issue, issue);
    const state = await status();
    assert.equal(state.issue, issue);
    assert.equal(state.connected, false);
    assert.match((await read()).content[0].text, /README/);
  }
  const pending = open();
  await once(pending, "open");
  pending.send(JSON.stringify(await greeting()));
  assert.equal((await receive(pending)).type, "pending");
  assert.equal((await read()).structuredContent.status, "not_started");
  pending.send(JSON.stringify({ type: "confirm", nonce: "other" }));
  assert.equal((await receive(pending)).issue, "pairing");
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
  worldContext = await context(client);
  calls.length = 0;
  const move = await client.callTool({ name: "asset_library", arguments: { worldContext, operation: "move", path: "x.png", destination: "y.png" } });
  assert.equal(move.structuredContent.status, "not_started");
  assert.match(move.structuredContent.message, /asset_repair/);
  const readiness = await client.callTool({ name: "asset_references", arguments: { worldContext, operation: "readiness" } });
  assert.match(readiness.structuredContent.message, /asset_readiness/);
  assert.deepEqual(calls, ["describe_capabilities", "describe_capabilities"]);
  const other = open();
  await once(other, "open");
  other.send(JSON.stringify(await greeting()));
  assert.equal((await receive(other)).issue, "busy");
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
  for (const protocol of [4, 3]) {
    button.click();
    socket.onopen();
    const deliver = msg => socket.onmessage({ data: JSON.stringify(msg) });
    await deliver({ type: "welcome", protocol, version: "1.2.3", environment: socket.sent[0].environment, nonce: "challenge" });

    assert.deepEqual(socket.sent.map(m => m.type), ["hello"]);
    assert.equal(button["aria-pressed"], "false");
    assert.equal(socket.reason, protocol === 3 ? "unknown" : "module");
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
  const worldContext = await context(client);
  calls.length = 0;
  const scan = await client.callTool({ name: "asset_references", arguments: { worldContext, operation: "scan", source: "x.png" } });
  assert.deepEqual(scan.structuredContent.confirmed, []);
  const list = await client.callTool({ name: "asset_library", arguments: { worldContext, operation: "list" } });
  assert.match(list.structuredContent.message, /asset_io/);
  assert.deepEqual(calls, ["describe_capabilities", "asset_scan", "describe_capabilities"]);
});
