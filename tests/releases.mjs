import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildRelease, nextRelease, releaseInfo } from "../scripts/release.mjs";
import * as server from "../dist/shared/build-info.js";
import * as browser from "../dist/module/build-info.js";
import { isModuleVersion, mismatch, protocol } from "../dist/shared/bridge-protocol.js";
import { control, startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

test("one product version and independent build number across the packaged module, server and MCP", async t => {
  const { version, buildNumber, moduleVersion } = await buildRelease();
  const manifest = JSON.parse(await readFile(new URL("../dist/module/module.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, moduleVersion);
  for (const info of [server, browser]) {
    assert.equal(info.version, version);
    assert.equal(info.buildNumber, buildNumber);
    assert.equal(info.moduleVersion, moduleVersion);
  }
  const { address, connect } = await startNative(t);
  const client = await connect("release");
  assert.equal(client.getServerVersion().version, version);
  await openGMTab(t, address);
  const { bridge } = await control(address, "status");
  assert.equal(bridge.serverVersion, version);
  assert.equal(bridge.serverBuildNumber, buildNumber);
  assert.equal(bridge.moduleProductVersion, version);
  assert.equal(bridge.moduleVersion, moduleVersion);
  const caps = (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent;
  assert.equal(caps.productVersion, version);
  assert.equal(caps.buildNumber, buildNumber);
  assert.equal(caps.moduleVersion, moduleVersion);
  assert.equal(caps.bridgeProtocol, protocol);
});

test("named trials, prerelease labels and stable share a numeric build sequence", () => {
  let previous = releaseInfo({ version: "3.1.0-dev", buildNumber: 1 });
  for (const [version, buildNumber] of [
    ["3.1.0-trial.game-system-support.1", 2], ["3.1.0-alpha.1", 3],
    ["3.1.0-beta.3", 4], ["3.1.0-rc.4", 9], ["3.1.0", 10]
  ]) {
    const current = nextRelease(previous, { version, buildNumber });
    assert.equal(current.moduleVersion, "3.1.0." + buildNumber);
    assert.ok(isModuleVersion(current.moduleVersion, version));
    const peer = { version, protocol, environment: "test" };
    assert.equal(mismatch(peer, "test", "companion"), undefined);
    assert.equal(browser.mismatch(peer, "test", "module"), undefined);
    previous = current;
  }
  assert.throws(() => nextRelease(previous, { version: "3.1.0-alpha.2", buildNumber: 11 }), /stable/);
  assert.equal(nextRelease(previous, { version: "3.1.1", buildNumber: 1 }).moduleVersion, "3.1.1.1");
  assert.equal(nextRelease(previous, { version: "3.10.0-beta.1", buildNumber: 1 }).moduleVersion, "3.10.0.1");
});

test("reject malformed builds, reused numbers, regressions and ambiguous protocol metadata", () => {
  const rc = releaseInfo({ version: "0.8.0-rc.4", buildNumber: 9 });
  for (const version of ["v0.8.0", "00.8.0", "0.8", "0.8.0.9", "0.8.0-alpha.0", "0.8.0-beta",
    "0.8.0-trial..1", "0.8.0_game_system_support", "0.8.0-rc.1\n", "0.8.0+build.1"]) {
    assert.throws(() => releaseInfo({ version, buildNumber: 1 }), /product version/);
  }
  for (const buildNumber of [0, -1, 1.2, "2", NaN, Number.MAX_SAFE_INTEGER + 1, undefined]) {
    assert.throws(() => releaseInfo({ version: "0.8.0", buildNumber }), /buildNumber/);
  }
  for (const buildNumber of [8, 9]) assert.throws(() => nextRelease(rc, { version: "0.8.0", buildNumber }), /Increase/);
  assert.throws(() => nextRelease(rc, { version: "0.7.9", buildNumber: 10 }), /decrease/);
  for (const value of ["0.8.1.9", "0.8.0.0", "0.8.0.01", "0.8.0.9-rc.1", "0.8.0", null]) {
    assert.equal(isModuleVersion(value, rc.version), false);
  }
  const check = version => mismatch({ protocol, version, environment: "e" }, "e", "companion");
  assert.equal(check("0.7.6"), undefined);
  assert.equal(check("0.8.0-rc..4"), "unknown");
  assert.equal(check(rc.moduleVersion), "unknown"); // Manifest numbers never replace the product greeting.
});

test("a private build record must advance past the last allocated build", async t => {
  const folder = await mkdtemp(join(tmpdir(), "concordium-release-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = join(folder, "candidate.json");
  const previous = { version: "3.1.0-rc.4", buildNumber: 9 };
  const write = buildNumber => writeFile(file, JSON.stringify({ version: "3.1.0", buildNumber, previous }));
  await write(9);
  await assert.rejects(buildRelease(file), /Increase/);
  await write(10);
  assert.equal((await buildRelease(file)).moduleVersion, "3.1.0.10");
});
