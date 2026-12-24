import assert from "node:assert/strict";
import { test } from "node:test";
import { readinessInput } from "../dist/shared/session.js";
import { startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

const list = (contents = []) => ({ contents, get: (id) => contents.find((doc) => doc.id === id) });
const level = { id: "base" };
const token = (id, x) => {
  const t = {
    id,
    uuid: "Scene.s.Token." + id,
    level: level.id,
    hidden: false,
    sight: { enabled: true },
    getMovementOrigin: () => ({ x, y: 20, elevation: 1 }),
    getVisionOrigin: () => ({ x, y: 20, elevation: 2 }),
  };
  t.object = { document: t };
  return t;
};

test("core-only MCP predicts directed segments, reports uncertainty and never grants player verification", async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("scene-expectations");
  await openGMTab(t, address, { system: { id: "no-adapter", version: "1.0.0" } });
  const caps = (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent;
  assert.equal(caps.adapter.operations.length, 0);
  const from = token("a", 5),
    target = token("b", 105);
  const scene = {
    uuid: "Scene.s",
    id: "s",
    documentName: "Scene",
    tokenVision: true,
    initialLevel: level,
    levels: list([level]),
    notes: list(),
    regions: list(),
    tokens: list([from, target]),
  };
  game.collections = new Map([["Scene", list([scene])]]);
  game.combats = list();
  globalThis.canvas = { ready: true, scene, level };
  const query = async (...expectations) => {
    const r = await client.callTool({
      name: "check_scene_readiness",
      arguments: { worldContext: caps.worldContext, sceneUuid: scene.uuid, expectations },
    });
    assert.ok(!r.isError, r.content[0].text);
    assert.equal(r.structuredContent.playerViewVerified, false);
    return r.structuredContent;
  };
  let opaque = false;
  const calls = [];
  from.object.checkCollision = (point, { type, mode, origin }) => {
    calls.push([type, mode, origin, point]);
    return type === "move" || opaque;
  };
  const visible = { fromTokenUuid: from.uuid, to: target.uuid, kind: "visibility", expected: "visible" };
  const sight = { ...visible, kind: "sight", expected: "clear" };
  const movement = { ...visible, kind: "movement", expected: "blocked", to: { x: 101, y: 20 } };
  const report = await query(visible, sight, movement);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(
    report.predictions.map((p) => p.predicted),
    ["visible", "clear", "blocked"],
  );
  assert.deepEqual(calls, [
    ["sight", "any", from.getVisionOrigin(), target.getVisionOrigin()],
    ["sight", "any", from.getVisionOrigin(), target.getVisionOrigin()],
    ["move", "any", from.getMovementOrigin(), movement.to],
  ]);
  opaque = true;
  assert.deepEqual(
    (await query(visible, movement)).findings.map((f) => f.code),
    ["expectation_mismatch"],
  );
  opaque = false;
  target.hidden = true;
  assert.deepEqual(
    (await query(visible, sight)).predictions.map((p) => p.reason),
    ["target_hidden", "no_collision"],
  );
  target.hidden = false;
  from.sight.enabled = false;
  assert.equal((await query(visible)).predictions[0].reason, "observer_sight_disabled");
  scene.tokenVision = false;
  assert.equal((await query(visible)).predictions[0].reason, "scene_vision_unrestricted");
  scene.tokenVision = from.sight.enabled = true;
  from.object.checkCollision = () => {
    throw Error("PRIVATE native data");
  };
  const failure = await query(sight, { ...visible, to: "Scene.other.Token.b" }, { ...visible, to: from.uuid });
  assert.deepEqual(
    failure.predictions.map((p) => p.reason),
    ["collision_unavailable", "token_not_in_scene", "same_token"],
  );
  assert.equal(failure.findings.length, 3);
  assert.ok(failure.findings.every((f) => f.code === "expectation_unknown"));
  assert.doesNotMatch(JSON.stringify(failure), /PRIVATE/);
  target.level = "upper";
  assert.equal((await query(sight)).predictions[0].reason, "wrong_level");
  target.level = level.id;
  for (const bad of [{ ready: false }, { scene: { ...scene } }, { level: { id: "other" } }]) {
    globalThis.canvas = { ready: true, scene, level, ...bad };
    assert.equal((await query(sight)).predictions[0].reason, "view_scene_level_first");
  }
});

test("scene expectation input enforces exact endpoints, meaningful expectations and a bounded list", () => {
  const valid = { kind: "visibility", fromTokenUuid: "Scene.s.Token.a", to: "Scene.s.Token.b", expected: "visible" };
  const parse = (expectations) => readinessInput.safeParse({ sceneUuid: "Scene.s", expectations }).success;
  assert.ok(parse([valid]));
  for (const invalid of [
    { to: { x: 20, y: 50 } },
    { expected: "clear" },
    { fromTokenUuid: "" },
    { kind: "movement" },
    { actorUuid: "Actor.a" },
  ])
    assert.equal(parse([{ ...valid, ...invalid }]), false);
  assert.equal(parse(Array(81).fill(valid)), false);
});
