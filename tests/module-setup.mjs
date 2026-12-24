import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

test("the welcome is GM-only and appears once, with the same guide in settings and connection help", async () => {
  const hooks = {};
  globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; } };
  globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
  globalThis.location = { origin: "https://foundry.example" };
  let menu, welcomed = false, active;
  globalThis.game = {
    user: { isGM: false },
    settings: {
      register(module, key, config) {
        assert.deepEqual([module, key, config.scope, config.default], ["concordium", "welcomed", "client", false]);
      },
      registerMenu(module, key, config) { menu = config; },
      get: () => welcomed,
      set(module, key, value) {
        assert.deepEqual([module, key], ["concordium", "welcomed"]);
        welcomed = value;
      }
    }
  };
  globalThis.document = {
    getElementById: id => active?.id === id ? active : undefined,
    body: { append(dialog) { assert.equal(active, undefined); active = dialog; } },
    createElement(tag) {
      assert.equal(tag, "dialog");
      const parts = {};
      return {
        style: {}, setAttribute() {},
        querySelector: selector => parts[selector] ??= {},
        addEventListener(name, fn) { this[name] = fn; },
        showModal() { assert.equal(this, active); },
        remove() { active = undefined; }
      };
    }
  };
  const { connectionHelp } = await import("../dist/module/setup.js");
  hooks.init();
  assert.equal(menu.restricted, true);
  assert.equal(menu.name, "Concordium");
  await hooks.ready();
  connectionHelp("Disconnected");
  assert.equal(active, undefined);
  assert.equal(welcomed, false);

  game.user.isGM = true;
  await hooks.ready();
  assert.equal(welcomed, true);
  assert.match(active.innerHTML, /automatically/);
  const { version, buildNumber, moduleVersion } = await import("../dist/module/build-info.js");
  assert.ok(active.innerHTML.includes(`Concordium ${version} · Build ${buildNumber}`));
  assert.ok(active.innerHTML.includes(`Module ${moduleVersion}`));
  assert.equal(active.querySelector("b").textContent, location.origin);
  const guide = new URL("../dist/module/setup.html", import.meta.url).href;
  assert.equal(active.querySelector("a").href, guide);
  active.close();
  await hooks.ready();
  assert.equal(active, undefined);

  new menu.type().render();
  assert.equal(active.querySelector("a").href, guide);
  connectionHelp("Disconnected");
  assert.equal(active.querySelector(".detail").textContent, "Disconnected");
  const setup = await readFile(new URL(guide), "utf8");
  assert.match(setup, /Connect when I open this world/);
  assert.match(setup, /Keep trying to connect/);
  assert.match(setup, /Module Management/);
  assert.doesNotMatch(active.innerHTML + setup, /\b(?:Mac|macOS|Windows|Linux|Finder|Xcode|plug)\b|Token Controls/i);
  assert.equal(active.querySelector("a").href, guide);
});
