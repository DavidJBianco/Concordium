import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { origin } from "./native.mjs";

// Run the compiled module against a minimal Foundry fixture. Only the test
// server address changes. Use the GM's actual plug for both transitions.
export async function openGMTab(t, address) {
  let moduleSocket;
  globalThis.WebSocket = class extends WebSocket {
    constructor(url) {
      super(url.replace("127.0.0.1:8765", address), { origin });
      moduleSocket = this;
    }
  };
  const entry = { name: "The old watchtower", uuid: "JournalEntry.example" };
  globalThis.game = { user: { isGM: false }, system: { id: "dnd5e" }, world: { id: "test-world" }, version: "14.test", journal: { contents: [entry] } };
  globalThis.CONFIG = { Canvas: { visionModes: {} } };
  globalThis.CONST = { FOG_EXPLORATION_MODES: {} };
  const ready = Promise.withResolvers();
  globalThis.ui = { notifications: { info: ready.resolve, warn: ready.reject } };
  let registerControls;
  globalThis.Hooks = { on(name, callback) {
    assert.equal(name, "getSceneControlButtons");
    registerControls = callback;
  } };
  await import("../../dist/module/bridge.js");
  const controls = { tokens: { tools: {} } };
  registerControls(controls);
  assert.equal(controls.tokens.tools.concordium, undefined);
  game.user.isGM = true;
  registerControls(controls);
  const toggle = controls.tokens.tools.concordium.onChange;
  toggle();
  t.after(() => moduleSocket.terminate());
  await ready.promise;
  return {
    entry,
    async disconnect() {
      const closed = once(moduleSocket, "close");
      toggle();
      await closed;
    }
  };
}
