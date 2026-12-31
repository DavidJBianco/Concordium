import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { startNative } from "./helpers/native.mjs";
import { reviewScene } from "../dist/server/scene-json.js";
import { CampaignWorkspace } from "../dist/server/campaign-files.js";

const floor = "groundFloor00001";
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const map = {
  _stats: { coreVersion: "14.371", lastModifiedBy: "discard" },
  name: "Workshop", width: 500, height: 400, padding: 0,
  grid: { type: 1, size: 100, units: "ft", distance: 5 },
  initialLevel: floor, levels: [{ _id: floor, name: "Ground", elevation: { bottom: 0, top: 10 }, background: { src: png } }],
  walls: [{ levels: [floor], c: [200, 100, 200, 101], move: 20, light: 10, sight: 10, sound: 10 }],
  regions: [{ _id: "trapEntrance0001", name: "Trap", levels: [floor], elevation: { bottom: 0, top: 10 },
    shapes: [{ type: "rectangle", x: 100, y: 100, width: 100, height: 100 }] }]
};
const inline = scene => ({ source: { json: JSON.stringify(scene) } });
const validate = scene => reviewScene(null, inline(scene));

test("the Battlemap Design native example validates with an aligned stair and two referenced backgrounds", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const guide = (await loadBundle()).skills.find(s => s.id === "battlemap-design");
  const source = guide.text.split("### Native export")[1].match(/```json\n([\s\S]+?)\n```/)[1];
  const { report } = await reviewScene(null, { source: { json: source } });
  assert.equal(report.ready, true);
  assert.equal(report.stairs, 1);
  assert.deepEqual(report.floors.map(f => f.images[0].path), ["maps/mill.webp", "maps/loft.webp"]);
});

test("native scene review removes document identity, user access and imported keys and omits image data from reports", async () => {
  const { map: safe, report } = await validate({ ...map, _id: "anotherScene0001", navigation: true, active: true,
    ownership: { default: 3 }, flags: { concordium: { mapKey: "someone-else" } } });
  assert.deepEqual(safe._stats, { coreVersion: "14.371" });
  for (const prop of ["_id", "active", "navigation", "flags", "ownership"]) assert.ok(!(prop in safe));
  assert.equal(report.ready, true);
  assert.equal(report.floors[0].images[0].type, "png");
  assert.ok(!JSON.stringify(report).includes("base64"));
  assert.equal(report.movement.count, 0);
  assert.equal(safe.walls[0].sight, 10);
});

test("invalid movement needs a reviewed decision and changing any input changes the digest", async () => {
  const request = inline({ ...map, walls: [{ ...map.walls[0], move: 10 }] });
  const { report } = await reviewScene(null, request);
  assert.equal(report.ready, false);
  assert.equal(report.digest, undefined);
  assert.deepEqual(report.movement.firstIndices, [0]);
  const block = await reviewScene(null, { ...request, movement10: "block" });
  const pass = await reviewScene(null, { ...request, movement10: "pass" });
  assert.equal(block.map.walls[0].move, 20);
  assert.equal(pass.map.walls[0].move, 0);
  assert.equal(block.map.walls[0].sight, 10);
  assert.notEqual(block.report.digest, pass.report.digest);
  assert.notEqual(block.report.digest, (await validate(map)).report.digest);
});

test("reject unsupported content, invalid references and unsafe or malformed image sources before dispatch", async () => {
  const region = map.regions[0];
  for (const patch of [
    { _stats: undefined }, { _stats: { coreVersion: "13.345" } }, { grid: 100 },
    { initialLevel: "missingFloor0001" }, { levels: [...map.levels, ...map.levels] },
    { walls: [{ ...map.walls[0], move: 99 }] }, { walls: [{ ...map.walls[0], levels: ["missingFloor0001"] }] },
    { walls: [{ ...map.walls[0], c: [0, 0, 0, 0] }] }, { tokens: [{}] }, { tiles: [{}] },
    { flags: { extras: { script: "unexpected" } } }, { "flags.extra": 1 },
    { regions: [{ ...region, behaviors: [{ type: "executeScript", system: {} }] }] },
    { regions: [{ ...region, behaviors: [{ type: "changeLevel", system: {} }] }] },
    ...["..missingFloor0001", "..trapEntrance0001", "Scene.other.Region.trapEntrance0001"].map(dest =>
      ({ regions: [{ ...region, behaviors: [{ type: "teleportToken", system: { destinations: [dest] } }] }] })),
    ...["../bad.png", "https://example.org/file.jpg", "data:text/html;base64,AAAA", "data:image/png;base64,AAAA",
      "data:image/webp;base64,!!", png.replace("png", "jpeg")].map(src => ({ levels: [{ ...map.levels[0], background: { src } }] }))
  ]) await assert.rejects(validate({ ...map, ...patch }), /Invalid|unsupported|level|floor|wall|Duplicate|teleport|background/);
});

test("campaign scene files stay confined and limited to authorized maps", async t => {
  const root = await mkdtemp(join(tmpdir(), "map-source-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const ws = new CampaignWorkspace({ campaignRoot: root }, root);
  await mkdir(join(root, "Workshop"));
  await writeFile(join(root, "Workshop", "scene.json"), JSON.stringify(map));
  await symlink("scene.json", join(root, "Workshop", "alias.json"));
  const read = (path, bound = "Workshop") => reviewScene(ws, { source: { campaign: "Workshop", path } }, bound);
  assert.equal((await read("scene.json")).report.ready, true);
  await assert.rejects(read("scene.json", "Other"), /campaign/);
  for (const path of ["alias.json", "../scene.json", "notes/transcripts/scene.json", "scene.txt", "/scene.json"])
    await assert.rejects(read(path), /path|campaign/);
});

test("offline native map validation works over stdio and HTTP while import requires a world", async t => {
  const { connect } = await startNative(t);
  for (const transport of ["stdio", "/mcp"]) {
    const client = await connect("scene-review", transport);
    const result = await client.callTool({ name: "validate_scene_json", arguments: inline(map) });
    assert.ok(!result.isError, result.content[0].text);
    const { digest } = result.structuredContent;
    assert.match(digest, /^[a-f0-9]{64}$/);
    const blocked = await client.callTool({ name: "import_scene_json", arguments: { ...inline(map), digest, key: "workshop" } });
    assert.equal(blocked.structuredContent.status, "not_started");
  }
});
