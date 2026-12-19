import { sceneControls } from "./scene-controls.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { origin, control } from "./native.mjs";

// Run the compiled module against a minimal Foundry fixture. Only the test
// server address changes. Use the GM's actual toolbar button for both transitions.
export async function openGMTab(t, address) {
  let moduleSocket;
  globalThis.WebSocket = class extends WebSocket {
    constructor(url) {
      super(url.replace("127.0.0.1:8765", address), { origin });
      moduleSocket = this;
    }
  };
  const entry = { name: "The old watchtower", uuid: "JournalEntry.example" };
  globalThis.game = { user: { id: "gm", isGM: false }, system: { id: "dnd5e" }, world: { id: "test-world" }, version: "14.test", journal: { contents: [entry] } };
  globalThis.CONFIG = { Canvas: { visionModes: {} } };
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
  assert.equal(controls.render(), undefined);
  game.user.isGM = true;
  const button = controls.render();
  const toggle = () => button.click();
  t.after(() => {
    if (button["aria-pressed"] === "true") toggle();
    moduleSocket?.terminate();
  });
  await connect(address);
  return {
    entry, connect,
    async disconnect() {
      const closed = once(moduleSocket, "close");
      toggle();
      await closed;
    }
  };
}
