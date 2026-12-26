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

test("one product version determines the build across the packaged module, server and MCP", async t => {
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

test("the checkout has one version and the lockfile agrees", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const lock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
  assert.deepEqual(await buildRelease(null), releaseInfo({ version: pkg.version }));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
});

test("every numbered prerelease has a distinct ordered build within its base", () => {
  let previous = releaseInfo({ version: "0.7.9" });
  for (const [stage, offset] of [["dev", 0], ["alpha", 100], ["beta", 200], ["rc", 300]]) {
    for (let n = 1; n <= 99; n++) {
      const version = `0.8.0-${stage}.${n}`;
      const current = nextRelease(previous, { version });
      assert.equal(current.buildNumber, offset + n);
      assert.equal(current.moduleVersion, "0.8.0." + (offset + n));
      assert.ok(isModuleVersion(current.moduleVersion, version));
      const peer = { version, protocol, environment: "test" };
      assert.equal(mismatch(peer, "test", "companion"), undefined);
      assert.equal(browser.mismatch(peer, "test", "module"), undefined);
      previous = current;
    }
  }
  const stable = nextRelease(previous, { version: "0.8.0" });
  assert.equal(stable.moduleVersion, "0.8.0.400");
  assert.throws(() => nextRelease(stable, { version: "0.8.0-alpha.2" }), /stable/);
  assert.equal(nextRelease(stable, { version: "0.8.1-alpha.1" }).moduleVersion, "0.8.1.101");
  assert.equal(nextRelease(stable, { version: "0.8.1" }).moduleVersion, "0.8.1.400");
  assert.equal(nextRelease(stable, { version: "0.10.0-beta.1" }).moduleVersion, "0.10.0.201");
});

test("reject malformed versions, manual builds, regressions and ambiguous protocol metadata", () => {
  const rc = releaseInfo({ version: "0.8.0-rc.4" });
  for (const version of ["v0.8.0", "00.8.0", "0.8", "0.8.0.9", "0.8.0-alpha.0", "0.8.0-beta",
    "0.8.0-dev", "0.8.0-alpha.01", "0.8.0-dev.100", "0.8.0-beta.100", "0.8.0-rc.100",
    "0.8.0-nightly.20261224.1", "0.8.0-trial.topic.1", "0.8.0-rc.1\n", "0.8.0+build.1",
    "9007199254740992.0.0", null]) {
    assert.throws(() => releaseInfo({ version }), /product version/);
  }
  assert.throws(() => releaseInfo({ version: "0.8.0", buildNumber: 400 }), /buildNumber/);
  for (const version of ["0.8.0-beta.99", "0.8.0-rc.3", rc.version])
    assert.throws(() => nextRelease(rc, { version }), /later/);
  assert.throws(() => nextRelease(rc, { version: "0.7.9" }), /decrease/);
  for (const value of ["0.8.1.9", "0.8.0.0", "0.8.0.01", "0.8.0.9-rc.1", "0.8.0", null]) {
    assert.equal(isModuleVersion(value, rc.version), false);
  }
  const check = version => mismatch({ protocol, version, environment: "e" }, "e", "companion");
  assert.equal(check("0.7.6"), undefined);
  assert.equal(check("0.8.0-rc..4"), "unknown");
  assert.equal(check(rc.moduleVersion), "unknown"); // Manifest numbers never replace the product greeting.
});

test("a version-only candidate must advance past both checkout and previous release", async t => {
  const folder = await mkdtemp(join(tmpdir(), "concordium-release-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = join(folder, "candidate.json");
  const write = record => writeFile(file, JSON.stringify(record));
  await write({ version: (await buildRelease(null)).version });
  await assert.rejects(buildRelease(file), /later/);
  const previous = { version: "3.1.0-rc.4" };
  await write({ version: previous.version, previous });
  await assert.rejects(buildRelease(file), /later/);
  await write({ version: "3.1.0", previous, buildNumber: 10 });
  await assert.rejects(buildRelease(file), /buildNumber/);
  await write({ version: "3.1.0", previous: { ...previous, buildNumber: 9 } });
  await assert.rejects(buildRelease(file), /buildNumber/);
  await write({ version: "3.1.0", previous });
  assert.equal((await buildRelease(file)).moduleVersion, "3.1.0.400");
});
