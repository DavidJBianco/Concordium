import assert from "node:assert/strict";

// Minimal v14 layer list. Render through the same hook as a scene change.
export async function sceneControls() {
  let render, ready, item;
  const settings = new Map();
  globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
  globalThis.game.settings = {
    registerMenu() {},
    register(module, key, spec) { settings.set(key, { spec, value: spec.default }); },
    get(module, key) { return settings.get(key).value; },
    set(module, key, value) {
      const setting = settings.get(key);
      setting.value = value;
      setting.spec.onChange(value);
    }
  };
  const layers = {
    querySelector(selector) {
      assert.equal(selector, "#concordium-control");
      return item;
    },
    append(child) { assert.equal(item, undefined); item = child; }
  };
  const root = { querySelector(selector) {
    assert.equal(selector, "#scene-controls-layers");
    return layers;
  } };
  globalThis.Hooks = {
    on(name, fn) { assert.equal(name, "renderSceneControls"); render = fn; },
    once(name, fn) {
      if (name === "ready") ready = fn;
      if (name === "init") fn();
    }
  };
  globalThis.document = {
    createElement(tag) {
      if (tag === "li") return {
        append(child) { this.button = child; },
        querySelector() { return this.button; },
        remove() { item = undefined; }
      };
      assert.equal(tag, "button");
      return {
        dataset: {}, style: {},
        addEventListener(name, handler) { this[name] = handler; },
        setAttribute(name, value) { this[name] = value; },
        parts: { ".anvil": {}, ".progress-ring": {} },
        querySelector(selector) {
          return { setAttribute: (key, value) => { this.parts[selector][key] = value; } };
        }
      };
    }
  };
  const choices = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => choices.get(key), setItem: (key, value) => choices.set(key, value),
    removeItem: key => choices.delete(key)
  } });
  await import("../../dist/module/bridge.js");
  return {
    ready, choices,
    render() { render({}, root); return item?.button; }
  };
}
