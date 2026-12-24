import { nativeAPIs } from "./adapter.mjs";
import { sceneControls } from "./scene-controls.mjs";
import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { WebSocket } from "ws";
import { origin, control } from "./native.mjs";

// Run the compiled module against a minimal Foundry fixture. Only the test
// server address changes. Use the GM's actual toolbar button for both transitions.
export async function openGMTab(t, address, system = { id: "dnd5e", version: "6.1.2" }, world = "test-world", configure) {
  let moduleSocket;
  globalThis.WebSocket = class extends WebSocket {
    constructor(url) {
      super(url.replace("127.0.0.1:8765", address), { origin });
      moduleSocket = this;
    }
  };
  const entry = { name: "The old watchtower", uuid: "JournalEntry.example" };
  const socket = Object.assign(new EventEmitter(), { connected: true, session: { sessionId: "demo", userId: "gm" } });
  globalThis.game = { socket, user: { id: "gm", isGM: false }, system, world: { id: world }, version: "14.371", journal: { contents: [entry] } };
  globalThis.CONFIG = { ...nativeAPIs(), Canvas: { visionModes: {} } };
  globalThis.CONST = { FOG_EXPLORATION_MODES: {} };
  function connect(nextAddress) {
    address = nextAddress;
    const ready = Promise.withResolvers();
    globalThis.ui = { notifications: { info: ready.resolve, warn: ready.reject } };
    toggle();
    return ready.promise;
  }
  const controls = await sceneControls(async code => {
    const {bridge} = await control(address, "status");
    await control(address, "pair", {id:bridge.pending.id,code});
  });
  // Populate fixture APIs after sceneControls creates the Foundry namespace and before pairing.
  configure?.(CONFIG);
  assert.equal(controls.render(), undefined);
  game.user.isGM = true;
  const button = controls.render();
  controls.ready();
  const toggle = () => button.click();
  t.after(() => {
    if (button["aria-pressed"] === "true") toggle();
    moduleSocket?.terminate();
  });
  await connect(address);
  async function waitForGame(connected) {
    for (let i = 0; i < 10; i++) {
      const status = await control(address, "status");
      if (status.bridge.connected === connected) {
        assert.equal(status.activity.gm, 1);
        return;
      }
    }
    assert.fail("Companion did not get the game status.");
  }
  const first = moduleSocket;
  return {
    entry, connect, events: controls.events,
    async loseGame() {
      socket.connected = false;
      socket.emit("disconnect");
      assert.match(button["aria-label"], /Foundry disconnected/);
      await waitForGame(false);
      assert.equal(moduleSocket.readyState, WebSocket.OPEN);
    },
    async restoreGame() {
      socket.connected = true;
      socket.emit("session", socket.session);
      await waitForGame(true);
      assert.equal(first, moduleSocket);
      assert.match(button["aria-label"], /^Concordium connected/);
    },
    async disconnect() {
      const closed = once(moduleSocket, "close");
      toggle();
      await closed;
    }
  };
}
