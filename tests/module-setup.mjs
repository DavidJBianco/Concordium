import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

test("setup help is GM-only and does not compete with automatic pairing", async () => {
  const hooks = {};
  globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; } };
  globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
  globalThis.location = { origin: "https://foundry.example" };
  const menus = {};
  let active;
  globalThis.game = {
    user: { isGM: false },
    settings: {
      registerMenu(module, key, config) { menus[key] = config; }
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
        querySelector: selector => parts[selector] ??= {
          addEventListener(name, fn) { this[name] = fn; }
        },
        addEventListener(name, fn) { this[name] = fn; },
        showModal() { assert.equal(this, active); },
        remove() { active = undefined; }
      };
    }
  };
  const { connectionHelp } = await import("../dist/module/setup.js");
  hooks.init();
  const { setup: menu, about } = menus;
  assert.equal(about.label, "About Concordium");
  assert.equal(about.restricted, true);
  new about.type().render();
  assert.equal(active, undefined);
  assert.equal(menu.restricted, true);
  assert.equal(menu.name, "Concordium");
  assert.equal(hooks.ready, undefined);
  connectionHelp("Disconnected");
  assert.equal(active, undefined);

  game.user.isGM = true;
  new menu.type().render();
  assert.match(active.innerHTML, /automatically/);
  const { version, buildNumber, moduleVersion, protocol } = await import("../dist/module/build-info.js");
  assert.ok(active.innerHTML.includes(`Concordium ${version} · Build ${buildNumber}`));
  assert.ok(active.innerHTML.includes(`Module ${moduleVersion}`));
  assert.equal(active.querySelector("b").textContent, location.origin);
  const guide = new URL("../dist/module/setup.html", import.meta.url).href;
  assert.equal(active.querySelector("a").href, guide);
  active.close();
  assert.equal(active, undefined);

  new about.type().render();
  assert.equal(active.id, "concordium-about");
  assert.ok(active.innerHTML.includes("About Concordium"));
  assert.ok(active.innerHTML.includes(`Concordium ${version} · Build ${buildNumber}`));
  assert.ok(active.innerHTML.includes(`Module ${moduleVersion} · Bridge protocol ${protocol}`));
  assert.doesNotMatch(active.innerHTML, /pair/i);
  assert.equal(active.querySelector("pre").textContent.trim(),
    (await readFile(new URL("../LICENSE", import.meta.url), "utf8")).trim());
  const disclosure = active.querySelector("summary");
  let toggles = 0, prevented = 0, stopped = 0;
  disclosure.click = () => toggles++;
  const space = { key: " ", preventDefault() { prevented++; }, stopPropagation() { stopped++; } };
  disclosure.keydown(space);
  disclosure.keydown({ ...space, repeat: true });
  disclosure.keyup(space);
  disclosure.keydown({ key: "Enter" }); // native behavior
  assert.deepEqual({ toggles, prevented, stopped }, { toggles: 1, prevented: 3, stopped: 3 });
  active.close();
  assert.equal(active, undefined);

  new menu.type().render();
  assert.equal(active.querySelector("a").href, guide);
  connectionHelp("Disconnected");
  assert.equal(active.querySelector(".detail").textContent, "Disconnected");
  const setup = await readFile(new URL(guide), "utf8");
  assert.match(setup, /Connect when I open this world/);
  assert.match(setup, /Keep trying to connect/);
  assert.match(setup, /Module Management/);
  assert.match(setup, /AI Clients[\s\S]*Configure Automatically…[\s\S]*<strong>Configure<\/strong>[\s\S]*Review Changes…/);
  assert.ok(setup.includes("https://github.com/DavidJBianco/Concordium/releases"));
  assert.match(setup, /module\.json[\s\S]*Manifest URL/);
  assert.doesNotMatch(setup, /concordium\.zip|npm run|Data\/modules/);
  assert.doesNotMatch(active.innerHTML + setup, /\b(?:Mac|macOS|Windows|Linux|Finder|Xcode|plug)\b|Token Controls/i);
  assert.equal(active.querySelector("a").href, guide);
});
