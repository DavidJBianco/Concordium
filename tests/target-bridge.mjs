import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { FoundryBridge, targetContext } from "../dist/server/foundry-bridge.js";

test("a targeted write checks the exact server, world and tab session before sending it", async () => {
  const bridge = new FoundryBridge("https://default.example");
  const origin = "https://live.example";
  let world = "rehearsal", disconnect = false;
  const sent = [];
  const attach = () => {
    const socket = Object.assign(new EventEmitter(), { readyState: 1, send(raw) {
      const { id, action } = JSON.parse(raw);
      sent.push(action);
      socket.emit("message", Buffer.from(JSON.stringify({ id, result: { data: { world } } })));
      if (disconnect && action === "describe_capabilities") queueMicrotask(() => { socket.emit("close"); attach(); });
    } });
    bridge.connect(socket, origin, [], {
      async send(write, payload) { write(JSON.stringify(payload)); }, read: JSON.parse
    }, {provider:"filepicker"}, world);
  };
  attach();
  await assert.rejects(bridge.run({ action: "read_journal_title" }), /intended server/);
  const run = (expectedOrigin, expectedWorld) => targetContext.run({ origin: expectedOrigin, world: expectedWorld },
    () => bridge.run({ action: "reset_scene_fog", sceneUuid: "Scene.x" }));
  await assert.rejects(run("https://wrong.example","live"));
  assert.deepEqual(sent, []);
  await assert.rejects(run(origin,"live"));
  assert.deepEqual(sent, ["describe_capabilities"]);
  world = "live"; disconnect = true;
  await assert.rejects(run(origin,"live"));
  assert.equal(sent.includes("reset_scene_fog"), false);
  disconnect = false;
  await run(origin,"live");
  assert.deepEqual(sent.slice(-2), ["describe_capabilities","reset_scene_fog"]);
});
