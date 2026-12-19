import { challenge, binding } from "../dist/shared/pairing-wire.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { sceneControls } from "./helpers/scene-controls.mjs";

test("the GM toggle survives rerenders, backs off, reconnects and cancels pending attempts", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const tick = ms => t.mock.timers.tick(ms);
  const sockets = [], warnings = [];
  globalThis.game = { user: { id: "gm", isGM: true }, world: { id: "one" }, system: { id: "test" } };
  globalThis.ui = { notifications: { info() {}, warn(message) { warnings.push(message); } } };
  globalThis.WebSocket = class {
    constructor() { sockets.push(this); }
    send(data) { if (data.startsWith("{")) this.last = JSON.parse(data); }
    close() { this.onclose(); }
    async confirm() {
      this.onopen();
      const auth = await challenge(binding(location.origin,this.last),"test-secret");
      await this.onmessage({data:JSON.stringify(auth.message)});
      const {message,channel} = await auth.verify(this.last);
      await this.onmessage({data:JSON.stringify(message)});
      let data;
      await channel.send(t => data=t,{type:"ready"});
      await this.onmessage({data});
    }
  };

  const controls = await sceneControls();
  const {pairKey} = await import("../dist/module/world.js");
  const save = () => controls.secrets.set(pairKey(),JSON.stringify({id:crypto.randomUUID(),secret:"test-secret"}));
  save();
  const button = controls.render();
  assert.equal(button["aria-pressed"], "false");
  controls.ready();
  assert.equal(sockets.length, 1);
  assert.equal(controls.render(), button);
  assert.match(button["aria-label"], /Waiting/);
  assert.equal(button.parts[".progress-ring"].visibility, "visible");
  assert.equal(button.parts[".anvil"].fill, "none");
  assert.equal(button["aria-pressed"], "true");
  assert.equal(controls.choices.size, 0);
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal(warnings.length, 0);
    assert.equal(sockets.length, attempt + 1);
    sockets.at(-1).close();
    tick(3000);
  }
  assert.equal(warnings.length, 1);
  sockets.at(-1).close();
  tick(14999);
  assert.equal(sockets.length, 11);
  tick(1);
  assert.equal(sockets.length, 12);
  await sockets.at(-1).confirm();
  assert.match(button["aria-label"], /^Concordium connected/);
  assert.equal(button.parts[".progress-ring"].visibility, "hidden");
  assert.equal(button.parts[".anvil"].fill, "currentColor");
  sockets.at(-1).close();
  tick(3000);
  assert.equal(sockets.length, 13);
  await sockets.at(-1).confirm();
  assert.match(button["aria-label"], /^Concordium connected/);
  assert.equal(button.parts[".progress-ring"].visibility, "hidden");
  assert.equal(button.parts[".anvil"].fill, "currentColor");
  sockets.at(-1).close();
  button.click();
  tick(60000);
  assert.equal(sockets.length, 13);
  assert.equal(warnings.length, 1);
  const [key] = controls.choices.keys();
  assert.equal(controls.choices.get(key), "off");
  controls.ready();
  assert.equal(sockets.length, 13);
  game.world.id = "two"; save();
  controls.ready();
  assert.equal(sockets.length, 14);
  button.click();
  game.world.id = "one";
  game.user.id = "other"; save();
  game.user.isGM = false;
  assert.equal(controls.render(), undefined);
  controls.ready();
  assert.equal(sockets.length, 14);
  game.user.isGM = true;
  controls.ready();
  assert.equal(sockets.length, 15);
  const pending = sockets.at(-1);
  controls.render().click();
  pending.onclose();
  tick(60000);
  assert.equal(sockets.length, 15);
  assert.equal(warnings.length, 1);

  controls.choices.clear();
  const anvil = controls.render();
  anvil.click();
  sockets.at(-1).close();
  tick(299999);
  assert.equal(anvil["aria-pressed"], "true");
  tick(1);
  assert.equal(anvil["aria-pressed"], "false");
  assert.equal(controls.choices.size, 0);
  assert.equal(anvil.parts[".anvil"].fill, "none");
  assert.equal(anvil.parts[".progress-ring"].visibility, "hidden");
  anvil.click();
  assert.equal(anvil.parts[".progress-ring"].visibility, "visible");
  await sockets.at(-1).confirm();
  assert.equal(anvil.parts[".anvil"].fill, "currentColor");
  anvil.click();
  assert.equal(anvil["aria-pressed"], "false");
  assert.equal(anvil.parts[".anvil"].fill, "none");
  game.settings.set("concordium", "rememberConnection", false);
  const count = sockets.length;
  controls.ready();
  assert.equal(sockets.length, count);
  game.settings.set("concordium", "retryMinutes", "0");
  anvil.click();
  assert.equal(controls.choices.size, 0);
  sockets.at(-1).close();
  assert.equal(anvil["aria-pressed"], "false");
  game.settings.set("concordium", "retryMinutes", "forever");
  anvil.click();
  tick(310000);
  assert.equal(anvil["aria-pressed"], "true");
  game.settings.set("concordium", "retryMinutes", "1");
  tick(1);
  assert.equal(anvil["aria-pressed"], "false");
});
