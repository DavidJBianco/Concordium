import { deactivate } from "../dist/module/adapters.js";
import { activateFixture } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { dungeonMapInput, imagePageInput } from "../dist/shared/prep.js";
import { handlePrep } from "../dist/module/prep.js";
import { handleSession } from "../dist/module/session.js";
import { readinessInput } from "../dist/shared/session.js";

const list = (contents = []) => ({ contents, get: id => contents.find(d => d.id === id) });
const mapInput = {
  key: "inn", background: "maps/Wayside%20Inn.jpg",
  map: { name: "Wayside Inn", width: 900, height: 750, grid: 50, gridDistance: 5, gridUnits: "ft", padding: 0,
    shiftX: -5, shiftY: 10, darkness: 0.6, globalLight: false,
    walls: [{ c: [10, 30, 60, 30], sense: 2, door: 1, move: 1, sound: 0, ds: 2 }],
    lights: [{ x: 44, y: 95, dim: 20, bright: 10, tintColor: "#ffaa33", tintAlpha: 0.4 }] }
};

test("the offline Battlemap Design example fits the import schema and the approved plan", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const guide = (await loadBundle()).skills.find(s => s.id === "battlemap-design");
  const example = JSON.parse(guide.text.split('### Legacy export example')[1].match(/```json\n([\s\S]+?)\n```/)[1]);
  const request = { key: "counting-hall", background: "maps/hall.webp", map: example };
  const { map } = dungeonMapInput.parse(request);
  assert.deepEqual([map.width / map.grid, map.height / map.grid], [12, 8]);
  // The partition must reach both map edges without gaps, even at openings.
  let end = 0;
  for (const { c: [x1, y1, x2, y2], move, sense, door, ds } of map.walls) {
    assert.deepEqual([x1, x2, y1], [6 * map.grid, 6 * map.grid, end]);
    assert.ok(y2 > y1 && y2 % map.grid === 0);
    assert.equal(move, 1);
    for (let y = y1; y < y2; y += map.grid) {
      assert.equal(sense, y === 5 * map.grid ? 0 : 1);
      assert.equal(door, y === 2 * map.grid ? 1 : 0);
      if (door) assert.equal(ds, 0);
    }
    end = y2;
  }
  assert.equal(end, map.height);
  assert.equal(map.lights.length, 1);
  const [lamp] = map.lights;
  assert.equal(lamp.y / map.grid, 5.5);
  assert.ok(lamp.x < 6 * map.grid && lamp.x + lamp.bright / map.gridDistance * map.grid > 6 * map.grid);
  for (const extra of [{ levels: [] }, { grid: { size: 100 } }, { padding: 0.1 }, { traps: [] }]) {
    assert.equal(dungeonMapInput.safeParse({ ...request, map: { ...example, ...extra } }).success, false);
  }
});

test("map import recovers a lost creation reply without overwriting subsequent edits", async () => {
  const scenes = [];
  globalThis.game = { scenes: { contents: scenes } };
  globalThis.foundry = { documents: { BaseScene: { metadata: { defaultLevelId: "ground" } } } };
  globalThis.CONFIG = { Scene: { documentClass: { async create(data) {
    assert.equal(data.active, false);
    assert.equal(data.navigation, false);
    assert.deepEqual(data.walls[0], { c: [10, 30, 60, 30], door: 1, ds: 2, levels: ["ground"],
      sight: 10, light: 10, move: 20, sound: 0 });
    assert.deepEqual(data.lights[0], { x: 44, y: 95, levels: ["ground"],
      config: { dim: 20, bright: 10, color: "#ffaa33", alpha: 0.4 } });
    assert.equal(data.levels[0].background.src, mapInput.background);
    assert.deepEqual([data.grid.size, data.shiftX, data.shiftY, data.environment.darknessLevel], [50, -5, 10, 0.6]);
    scenes.push({ uuid: "Scene.inn", initialLevel: { id: "ground" }, walls: { size: 1 }, lights: { size: 1 },
      getFlag: (ns, key) => data.flags[ns][key] });
    throw new Error("reply lost");
  } } } };
  const request = { action: "import_dungeon_alchemist_map", ...dungeonMapInput.parse(mapInput) };
  await assert.rejects(handlePrep(request), /reply lost/);
  scenes[0].walls.size = 2;
  assert.deepEqual((await handlePrep(request)).data, { sceneUuid: "Scene.inn", levelId: "ground", reused: true, walls: 2, lights: 1 });
  await assert.rejects(handlePrep({ ...request, background: "maps/new.png" }), /key already used/);
  assert.equal(scenes.length, 1);
  for (const extra of [{ tokens: [{}] }, { padding: 0.25 }, { grid: { size: 50 } }]) {
    assert.equal(dungeonMapInput.safeParse({ ...mapInput, map: { ...mapInput.map, ...extra } }).success, false);
  }
});

test("an image page inherits its chosen journal's ownership and retains its original art and caption", async () => {
  const journal = { id: "j", uuid: "JournalEntry.j", documentName: "JournalEntry",
    async createEmbeddedDocuments(type, [data]) {
      assert.equal(type, "JournalEntryPage");
      assert.deepEqual(data, { name: "Seal", type: "image", src: "props/Seal.png", image: { caption: "Return at dusk." } });
      return [{ ...data, uuid: "JournalEntry.j.JournalEntryPage.art" }];
    } };
  globalThis.game = { collections: new Map([["JournalEntry", list([journal])]]) };
  const args = { journalUuid: journal.uuid, title: "Seal", src: "props/Seal.png", caption: "Return at dusk." };
  const result = await handlePrep({ action: "create_image_page", ...imagePageInput.parse(args) });
  assert.equal(result.data.pageUuid, "JournalEntry.j.JournalEntryPage.art");
  assert.equal(result.data.caption, args.caption);
  for (const src of ["../Seal.png", "props/../gm/Seal.png", "https://example.org/art.png", "props/file.html"]) {
    assert.equal(imagePageInput.safeParse({ ...args, src }).success, false);
  }
});

test("roster checks an exact token, one viable copy per actor, substitute control and missing companions", async () => {
  const actor = { id: "a", uuid: "Actor.a", documentName: "Actor" };
  const pet = { ...actor, id: "pet", uuid: "Actor.pet" };
  const player = { id: "p", active: true, isBanned: false };
  const owner = { testUserPermission: (u, permission) => u === player && permission === "OWNER" };
  const makeToken = (id, overrides) => ({ id, documentName: "Token", uuid: "Scene.s.Token." + id,
    level: "ground", actorId: "a", actor: owner, sight: { enabled: true }, hidden: false, ...overrides });
  const hidden = makeToken("one", { hidden: true });
  const visible = makeToken("two", { actor: { testUserPermission: () => false }, sight: { enabled: false } });
  const upstairs = makeToken("three", { level: "loft" });
  const tokens = list([hidden, visible, upstairs]);
  const scene = { id: "s", uuid: "Scene.s", documentName: "Scene", tokenVision: true, initialLevel: { id: "ground" },
    levels: list([{ id: "ground" }]), tokens, notes: list(), regions: list(), getEmbeddedCollection: () => tokens };
  globalThis.game = { collections: new Map([["Actor", list([actor, pet])], ["Scene", list([scene])]]),
    users: list([player]), combats: list() };
  const run = async subjectUuid => (await handleSession({ action: "check_scene_readiness", ...readinessInput.parse({
    sceneUuid: scene.uuid, roster: [{ userId: "p", subjectUuid }, { userId: "p", subjectUuid: pet.uuid, needsVision: false }]
  }) })).data;
  const failed = await run(actor.uuid);
  assert.equal(failed.playerViewVerified, false);
  assert.deepEqual(failed.roster[0].candidates.map(t => t.issues), [["hidden_token"], ["needs_owner", "vision_disabled"], ["wrong_level"]]);
  assert.equal(failed.roster[0].ready, false);
  assert.match(failed.findings[1].evidence, /missing_token/);
  hidden.hidden = false;
  assert.equal((await run(actor.uuid)).roster[0].ready, true);
  assert.equal((await run(visible.uuid)).roster[0].ready, false);
});

test("party inspection reports effective token spell preparation, senses and passive scores only for D&D5e", async () => {
  const actor = { uuid: "Actor.a", items: list([{ uuid: "Item.s", name: "Light", type: "spell", system: { prepared: 0, level: 0, method: "spell" } }]),
    system: { attributes: { senses: { ranges: { darkvision: 60 }, units: "ft" } }, skills: { prc: { passive: 13 } } } };
  const token = { actor, uuid: "Scene.s.Token.t", documentName: "Token" };
  const scene = { documentName: "Scene", getEmbeddedCollection: () => new Map([["t", token]]) };
  globalThis.game = { system: { id: "dnd5e", version: "6.1.2" }, collections: new Map([["Scene", new Map([["s", scene]])]]) };
  activateFixture();
  const read = async () => (await handleSession({ action: "inspect_actor", subjectUuid: token.uuid })).data;
  const sheet = await read();
  assert.equal(sheet.extensions.dnd5e.spells[0].prepared, 0);
  assert.deepEqual(sheet.extensions.dnd5e.passiveScores, { prc: 13 });
  assert.deepEqual(sheet.extensions.dnd5e.senses.ranges, { darkvision: 60 });
  game.system.id = "other";
  activateFixture();
  assert.equal((await read()).extensions, undefined);
  deactivate();
});

test("placing a companion recovers its prototype token and leaves later movement and visibility alone", async () => {
  const tokens = list();
  const actor = { id: "bird", uuid: "Actor.bird", documentName: "Actor",
    getTokenDocument: async overrides => ({ toObject: () => ({ texture: { src: "bird.webp" }, flags: { other: { variant: "blue" } }, ...overrides }) }) };
  const scene = { id: "s", uuid: "Scene.s", documentName: "Scene", levels: list([{ id: "upper" }]), tokens,
    async createEmbeddedDocuments(type, [data]) {
      assert.equal(type, "Token");
      tokens.contents.push({ ...data, uuid: "Scene.s.Token.pet", actorId: actor.id, getFlag: (s, k) => data.flags[s]?.[k] });
      throw Error("acknowledgement lost");
    } };
  globalThis.game = { collections: new Map([["Actor", list([actor])], ["Scene", list([scene])]]) };
  const args = { action: "place_actor_token", sceneUuid: scene.uuid, actorUuid: actor.uuid, levelId: "upper",
    key: "companion", x: 300, y: 200, hidden: true };
  await assert.rejects(handleSession(args), /acknowledgement lost/);
  const placed = tokens.contents[0];
  assert.equal(placed.texture.src, "bird.webp");
  assert.equal(placed.flags.other.variant, "blue");
  placed.hidden = false; placed.x = 600;
  const result = await handleSession(args);
  assert.equal(result.data.tokenUuid, placed.uuid);
  assert.equal(result.data.reused, true);
  assert.deepEqual([placed.hidden, placed.x, tokens.contents.length], [false, 600, 1]);
  await assert.rejects(handleSession({ ...args, x: 900 }), /conflicts/);
});
