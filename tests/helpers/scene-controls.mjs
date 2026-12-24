import assert from "node:assert/strict";

// Minimal v14 layer list. Render through the same hook as a scene change.
export async function sceneControls(onCode) {
  globalThis.location = {origin:"https://foundry.example"};
  globalThis.CONST = {...globalThis.CONST, USER_ROLES:{GAMEMASTER:4,ASSISTANT:3}};
  Object.assign(game.user, {role:4, name:"Gamemaster", getFlag(){}, async setFlag(){}});
  const events = {};
  let render, ready, item;
  const settings = new Map();
  globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
  globalThis.game.settings = {
    registerMenu() {},
    register(module, key, spec) { settings.set(key, { spec, value: spec.default }); },
    get(module, key) { if (module === "dnd5e") return "modern"; return settings.get(key).value; },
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
    off(name) { delete events[name]; },
    on(name, fn) { events[name] = fn; if(name === "renderSceneControls") render = fn; },
    once(name, fn) {
      if (name === "ready") ready = fn;
      if (name === "init") fn();
    }
  };
  globalThis.document = {
    body: { append() {} },
    createElement(tag) {
      if (tag === "h2") return { style: {} };
      if (tag === "dialog") return {append(){},style:{}, addEventListener(){},removeEventListener(){},showModal(){},close(){},
        querySelector(s){ return s === "strong" ? {set textContent(code){onCode?.(code);}} : {}; }};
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
  const choices = new Map(), secrets = new Map();
  const store = k => k.includes("concordium-pair") ? secrets : choices;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => store(key).get(key), setItem: (key, value) => store(key).set(key, value),
    removeItem: key => store(key).delete(key)
  } });
  await import("../../dist/module/bridge.js?tab=" + crypto.randomUUID());
  return {
    ready, choices, secrets, events,
    render() { render({}, root); return item?.button; }
  };
}
