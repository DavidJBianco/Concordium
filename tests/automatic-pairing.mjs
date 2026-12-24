import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { control, greeting, startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import { sceneControls } from "./helpers/scene-controls.mjs";

test("unpaired GM retries while the companion is away, respects cancel, decline and opt-out", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const sockets = [], codes = [];
  globalThis.game = { user: { id: "gm", isGM: true }, world: { id: "harbor" }, system: { id: "dnd5e" } };
  globalThis.ui = { notifications: { warn() {} } };
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key)
  };
  t.after(() => { delete globalThis.sessionStorage; });
  globalThis.WebSocket = class {
    constructor() { sockets.push(this); }
    send(raw) { this.hello = JSON.parse(raw); }
    close() { this.onclose(); }
    pending() {
      this.onopen();
      const { environment, version, protocol, mode } = this.hello;
      assert.equal(mode, "pair");
      return this.onmessage({ data: JSON.stringify({ type: "pending", environment, version, protocol }) });
    }
  };
  const controls = await sceneControls(code => codes.push(code), "../../dist/module/bridge.js?retry");
  const button = controls.render();
  controls.ready();
  sockets[0].close();
  t.mock.timers.tick(3000);
  await sockets[1].pending();
  assert.match(codes[0], /^\d{6}$/);
  controls.cancelPairing();
  controls.ready();
  t.mock.timers.tick(310000);
  assert.equal(sockets.length, 2);
  button.click();
  await sockets[2].pending();
  await sockets[2].onmessage({ data: JSON.stringify({ type: "reject", issue: "pairing", reason: "declined" }) });
  controls.ready();
  assert.equal(sockets.length, 3);
  assert.equal(controls.secrets.size, 0);
  button.click();
  await sockets[3].pending();
  t.mock.timers.tick(300000);
  assert.equal(button["aria-pressed"], "false");
  game.world.id = "other";
  game.settings.set("concordium", "rememberConnection", false);
  controls.ready();
  assert.equal(sockets.length, 4);
});

test("a running companion pairs new sites and worlds, resumes and recovers from a profile reset", { timeout: 30000 }, async t => {
  const server = await startNative(t, { pinned: false });
  const client = await server.connect("before-first-pair");
  const http = await server.connect("before-first-pair-http", "/mcp");
  const browser = new Map();
  const contexts = new Map();
  async function enter(address, site, world, approvals, storage = browser) {
    const system = world === "tower" ? { id: "unknown", version: "1" } : { id: "dnd5e", version: "6.1.2" };
    const tab = await openGMTab(t, address, { site, world, system, savedPairings: storage });
    assert.equal(tab.approvals, approvals);
    const status = await control(address, "status");
    assert.equal(status.origin, site);
    assert.equal(status.bridge.world, world);
    if (address === server.address) {
      for (const c of [client, http]) {
        const reply = await c.callTool({ name: "describe_capabilities", arguments: {} });
        assert.equal(reply.structuredContent.world, world);
        const hasAdapter = system.id === "dnd5e";
        assert.equal((await c.listTools()).tools.some(tool => tool.name === "use_activity"), hasAdapter);
        const read = worldContext => c.callTool({ name: "read_journal_title", arguments: { worldContext } });
        if (contexts.has(c)) assert.equal((await read(contexts.get(c))).structuredContent.status, "not_started");
        const { worldContext } = reply.structuredContent;
        assert.equal((await read(worldContext)).structuredContent.journal.uuid, tab.entry.uuid);
        contexts.set(c, worldContext);
      }
    }
    await tab.disconnect();
    return status.bridge.id;
  }
  const site = "https://first.example";
  const first = await enter(server.address, site, "harbor", 1);
  await enter(server.address, site, "tower", 1);
  await enter(server.address, "http://localhost:30000", "harbor", 1, new Map());
  assert.equal(await enter(server.address, site, "harbor", 0), first);
  assert.equal((await control(server.address, "status")).bridge.paired.length, 3);
  const reset = await startNative(t, { pinned: false });
  assert.notEqual(await enter(reset.address, site, "harbor", 1), first);
});

test("untrusted origins can only request approval and decline leaves no pairing", { timeout: 15000 }, async t => {
  const { address, connect } = await startNative(t, { pinned: false });
  const url = "ws://" + address + "/concordium/bridge";
  for (const origin of [undefined, "null", "http://remote.example", "https://example.org/game"]) {
    const [error] = await once(new WebSocket(url, { origin }), "error");
    assert.match(error.message, /403/);
  }
  const client = await connect("before-approval");
  const hello = await greeting({ origin: "https://forged.example" });
  const site = "https://new.example";
  async function request() {
    const socket = new WebSocket(url, { origin: site });
    t.after(() => socket.terminate());
    await once(socket, "open");
    socket.send(JSON.stringify(hello));
    return { socket, response: JSON.parse((await once(socket, "message"))[0]) };
  }
  const { socket, response } = await request();
  assert.equal(response.type, "pending");
  const status = async () => (await control(address, "status")).bridge;
  const pending = (await status()).pending;
  assert.equal(pending.origin, site);
  assert.equal(pending.browser, hello.id);
  assert.equal((await request()).response.issue, "busy");
  assert.equal((await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent.status, "not_started");
  const reply = once(socket, "message");
  await control(address, "forget", { id: pending.id });
  assert.equal(JSON.parse((await reply)[0]).reason, "declined");
  assert.equal((await status()).pending, undefined);
  assert.deepEqual((await status()).paired, []);
  assert.equal((await request()).response.type, "pending");
  const next = (await status()).pending;
  assert.notEqual(next.id, pending.id);
  await control(address, "forget", { id: pending.id });
  assert.equal((await status()).pending.id, next.id);
});
