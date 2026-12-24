import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { corePolicy, coreMethods, blockedAction } from "../dist/shared/core.js";
import { effectiveChecks } from "../dist/shared/systems.js";
import { installed } from "../dist/module/installed.js";
import { activate, deactivate, invokeSystem, probe } from "../dist/module/adapters.js";
import { startNative, control } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

test("core policy has no D&D minimum and a missing native method only disables its dependents", () => {
  const native = Object.keys(coreMethods).filter((key) => key !== "set_condition");
  for (const foundry of ["13.351", "14.371-beta", "15.1", undefined]) {
    const result = corePolicy(foundry, { native, modules: [] });
    assert.equal(result.tier, "unsupported");
    assert.ok(result.checks.every((c) => !c.available));
  }
  const result = corePolicy(
    "14.366",
    { native, modules: [] },
    { coreRestrictions: { "combat.next_turn": "Native phases only." } },
  );
  assert.equal(result.tier, "compatible");
  assert.match(blockedAction(result, { action: "set_condition" }), /unavailable/);
  assert.equal(blockedAction(result, { action: "invoke_action", name: "combat.next_turn" }), "Native phases only.");
  assert.equal(blockedAction(result, { action: "set_initiative" }), undefined);
  assert.equal(blockedAction(result, { action: "inspect_actor", name: "set_condition" }), undefined);
});

test("dependency resolution is order independent and closes missing and cyclic paths", () => {
  const contract = {
    compatibility: () => "compatible",
    checks: { leaf: "a", child: "b", root: "c", x: "x", y: "y", other: "other" },
    dependencies: { leaf: ["child"], child: ["root"], x: ["y"], y: ["x"], other: ["absent"] },
  };
  const checks = (native) =>
    effectiveChecks(contract, "1", "14.371", native)
      .filter((c) => c.available)
      .map((c) => c.id);
  assert.deepEqual(checks(Object.keys(contract.checks)), ["leaf", "child", "root"]);
  assert.deepEqual(checks(["leaf", "child"]), []);
});

test("MCP, hooks, core action guards and the sanitized local report agree under partial support", async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("dependencies");
  const gm = await openGMTab(t, address, { world: "private-world" }, (config) => {
    delete config.DND5E.activityTypes.attack.documentClass.prototype.rollAttack;
    delete config.Combat.documentClass.prototype.nextTurn;
    game.modules = new Map([
      ["midi-qol", { active: true, version: "12.3.4", title: "private title" }],
      ["dae", { active: true, version: "secret-location" }],
      ["tidy5e-sheet", { active: false, version: "1.2.3" }],
      ["private-module", { active: true, version: "42.3" }],
    ]);
  });
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const caps = (await call("describe_capabilities")).structuredContent;
  assert.ok(!caps.bridgeFeatures.includes("linked_damage"));
  assert.equal(gm.events.preCreateChatMessage, undefined);
  assert.ok(caps.actions.includes("use_activity"));
  assert.ok(!caps.actions.includes("combat.next_turn"));
  assert.ok(caps.actions.includes("combat.previous_turn"));
  assert.equal(caps.core.tier, "verified");
  const denied = await call("invoke_action", {
    worldContext: caps.worldContext,
    name: "combat.next_turn",
    combatUuid: "Combat.x",
  });
  assert.equal(denied.structuredContent.status, "not_started");
  const report = (await control(address, "compatibility")).bridge.compatibilityReport;
  assert.equal(report, caps.compatibilityReport);
  assert.match(report, /linked_damage · Requires attack_details/);
  assert.match(report, /midi-qol 12\.3\.4/);
  assert.match(report, /dae unknown/);
  assert.doesNotMatch(JSON.stringify([caps.core, report]), /secret|private|tidy5e/);
});

test("await checks, distinguish decisions and reject stale revisions or sessions before a handler can run", async (t) => {
  const op = {
    id: "delay.act",
    revision: 1,
    input: z.strictObject({}),
    output: z.strictObject({}),
    readOnly: false,
    eligibility: true,
  };
  let check,
    runs = 0;
  const fake = {
    contract: { id: "delay", operations: [op], compatibility: () => "compatible" },
    fingerprint: "test",
    profile: () => ({}),
    check: () => check(),
    run: async () => {
      runs++;
      return {};
    },
  };
  installed.push(fake);
  t.after(() => {
    deactivate();
    installed.splice(installed.indexOf(fake), 1);
  });
  globalThis.game = {
    version: "14.371",
    system: { id: "delay", version: "1.0" },
    world: { id: "old" },
    user: { isGM: true },
  };
  activate(probe());
  const cmd = { action: "system_operation", operation: op.id, revision: 1, input: {}, readOnly: false };
  const ask = async () => (await invokeSystem({ ...cmd, readOnly: true, eligibility: true })).data;
  check = async () => {
    throw Error("unexpected resolver failure");
  };
  assert.equal((await ask()).status, "unknown");
  await assert.rejects(invokeSystem(cmd), /Unable to verify/);
  check = async () => ({ status: "requires_decision", reason: "Player chooses", decisionMaker: "player" });
  assert.equal((await ask()).decisionMaker, "player");
  await assert.rejects(invokeSystem(cmd), /Player chooses/);
  check = async () => ({ status: "eligible", current: () => false });
  assert.equal((await ask()).status, "ineligible");
  await assert.rejects(invokeSystem(cmd), /Subject changed/);
  const delay = Promise.withResolvers();
  check = () => delay.promise;
  const pending = invokeSystem(cmd);
  assert.equal(runs, 0);
  game.world.id = "replacement";
  activate(probe());
  delay.resolve({ status: "eligible", current: () => true });
  await assert.rejects(pending, /Session changed/);
  assert.equal(runs, 0);
  check = async () => ({ status: "eligible", current: () => true });
  assert.equal((await ask()).eligible, true);
  assert.equal(runs, 0);
  await invokeSystem(cmd);
  assert.equal(runs, 1);
});
