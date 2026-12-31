// Run separately on a logged-in Apple Silicon Mac. Both launches use a disposable
// home and the actual installed app, with no Node or npm on the app's search path.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, readlink, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { buildRelease } from "../scripts/release.mjs";
import { origin, registerCLI } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

async function until(check, message) {
  for (let i = 0; i < 50; i++) {
    if (await check()) return;
    await delay(150);
  }
  assert.fail(message());
}

test("install, eject, launch, pair, replace and reconnect from the DMG", { timeout: process.env.CONCORDIUM_LIVE_RELEASE ? 420000 : 120000 }, async t => {
  const { version, buildNumber, moduleVersion } = await buildRelease();
  const current = resolve(process.env.CONCORDIUM_CANDIDATE_DIR || join("dist/macos", version + "-" + buildNumber));
  const previous = process.env.CONCORDIUM_PREVIOUS_DIR ? resolve(process.env.CONCORDIUM_PREVIOUS_DIR) : current;
  const home = await realpath(await mkdtemp(join(tmpdir(), "Concordium test ")));
  const mount = join(home, "Disk image");
  const app = join(home, "Applications/Concordium.app");
  const node = join(app, "Contents/MacOS/node");
  const cli = join(app, "Contents/Resources/dist/server/cli.mjs");
  const env = { HOME: home, CFFIXED_USER_HOME: home, PATH: "/usr/bin:/bin:/usr/sbin:/sbin" };
  const run = (...args) => execFileSync(node, [cli, ...args], { cwd: home, env, encoding: "utf8", timeout: 5000 });
  const status = () => JSON.parse(run("status"));
  const config = () => JSON.parse(run("client-config")).mcpServers.concordium;
  let child, client, mounted = false;
  async function stop() {
    await client?.close();
    client = undefined;
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, "close");
      child.kill("SIGTERM");
      await closed;
    }
    if (child) await until(() => !status().running, () => "Server survived companion exit");
    child = undefined;
  }
  t.after(async () => {
    try { await stop(); }
    finally { if (!mounted) await rm(home, { recursive: true, force: true }); }
  });
  async function install(dir) {
    const image = (await readdir(dir)).find(file => file.endsWith(".dmg"));
    assert.ok(image, "Build with npm run package:macos first.");
    execFileSync("shasum", ["-a", "256", "-c", "SHA256SUMS.txt"], { cwd: dir });
    execFileSync("hdiutil", ["attach", "-readonly", "-nobrowse", "-mountpoint", mount, join(dir, image)]);
    mounted = true;
    try {
      assert.equal(await readlink(join(mount, "Applications")), "/Applications");
      if (dir === current) {
        assert.equal(execFileSync("GetFileInfo", ["-aC", mount], { encoding: "utf8" }).trim(), "1");
        const icon = await readFile(join(mount, ".VolumeIcon.icns"));
        assert.equal(icon.toString("ascii", 0, 4), "icns");
        assert.ok(!icon.equals(await readFile(join(mount, "Concordium.app/Contents/Resources/Concordium.icns"))));
      }
      execFileSync("ditto", [join(mount, "Concordium.app"), app]);
    } finally {
      execFileSync("hdiutil", ["detach", mount]);
      mounted = false;
    }
    execFileSync("codesign", ["--verify", "--deep", "--strict", app]);
    if (dir === current) {
      const info = JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", join(app, "Contents/Info.plist")]));
      assert.equal(info.ConcordiumProductVersion, version);
      assert.equal(info.CFBundleVersion, String(buildNumber));
      assert.equal(info.CFBundleShortVersionString, version.split("-")[0]);
    }
    const resources = join(app, "Contents/Resources");
    const files = await readdir(resources, { recursive: true });
    assert.ok(files.includes("Third-party notices.txt") && files.includes("Node-LICENSE.txt"));
    assert.ok(files.includes("dist/module/setup.html"));
    assert.ok(!files.some(f => /(^|\/)(\.env|node_modules|\.git)|\.map$/.test(f)));
    assert.deepEqual(await readdir(join(resources, "dist/server")), ["cli.mjs"]);
    assert.equal(execFileSync(node, ["-p", "process.arch"], { env, encoding: "utf8" }).trim(), "arm64");
  }
  async function launch(registration) {
    let log = "";
    child = spawn(join(app, "Contents/MacOS/Concordium"), [], { env, cwd: home, stdio: ["ignore", "ignore", "pipe"] });
    child.stderr.on("data", chunk => log += chunk);
    await until(() => status().running, () => "Installed app did not start its server. Check port 8765. " + log);
    const state = status();
    assert.equal(state.companionPid, child.pid);
    const address = "127.0.0.1:" + state.port;
    registerCLI(address, cli, registration.args[3], env, node);
    client = new Client({ name: "installed-test", version: "1" });
    await client.connect(new StdioClientTransport({ ...registration, env, cwd: home }));
    return address;
  }

  await mkdir(join(home, "Applications"));
  await install(previous);
  const registration = config();
  assert.equal(JSON.parse(run("settings")).origin, "");
  assert.equal(JSON.parse(run("settings")).configured, false);
  assert.equal(registration.command, node);
  assert.equal(registration.args[0], cli);
  assert.equal(registration.args[3], join(home, "Library/Application Support/Concordium/installed"));
  const profile = registration.args[3];
  const campaign = join(home, "Custom campaign folder");
  await mkdir(campaign);
  await writeFile(join(campaign, "keep.txt"), "keep");
  run("setup", "--root", campaign);
  if (previous !== current) run("configure", "--origin", origin);
  for (const name of ["chatgpt", "claude"]) run("client-config", "configure", name);
  const address = await launch(registration);
  const browser = new Map();
  async function loadModule(dir, folder, endpoint) {
    const unpack = join(home, folder);
    execFileSync("ditto", ["-x", "-k", join(dir, "concordium.zip"), unpack]);
    const manifest = JSON.parse(await readFile(join(unpack, "module.json")));
    if (dir === current) assert.equal(manifest.version, moduleVersion);
    const tab = await openGMTab(t, endpoint, { moduleEntry: pathToFileURL(join(unpack, "bridge.js")).href, savedPairings: browser, automatic: dir === current });
    const { bridge } = status();
    assert.equal(bridge.moduleVersion, manifest.version);
    assert.equal(bridge.serverBuildNumber, Number(manifest.version.split(".")[3]));
    return tab;
  }
  const gm = await loadModule(previous, "first-module", address);
  const paired = status().bridge.paired[0];
  assert.equal(paired.world, "test-world");
  assert.equal(gm.approvals, 1);
  await gm.disconnect();
  await stop();
  await rename(app, join(home, "Previous.app"));
  await install(current);
  assert.deepEqual(config(), registration);
  assert.equal(JSON.parse(run("settings")).campaignRoot, campaign);
  assert.equal(await readFile(join(campaign, "keep.txt"), "utf8"), "keep");
  for (const name of ["chatgpt", "claude"]) assert.equal(JSON.parse(run("client-config", "status", name)).state, "configured");
  const updated = await launch(registration);
  assert.equal(status().bridge.paired[0].id, paired.id);
  const replacement = await loadModule(current, "new-module", updated);
  assert.equal(status().bridge.id, paired.id);
  assert.equal(replacement.approvals, 0);
  assert.equal(client.getServerVersion().version, version);
  const caps = await client.callTool({ name: "describe_capabilities", arguments: {} });
  assert.equal(caps.structuredContent.productVersion, version);
  assert.equal(caps.structuredContent.buildNumber, buildNumber);
  assert.equal(caps.structuredContent.moduleVersion, moduleVersion);
  assert.equal(caps.structuredContent.world, "test-world");
  assert.equal(caps.structuredContent.system, "dnd5e");
  assert.ok(caps.structuredContent.adapter.operations.some(op => op.id === "dnd5e.use_activity"));
  assert.ok((await client.listTools()).tools.some(tool => tool.name === "use_activity"));
  const guide = await client.callTool({ name: "get_skill", arguments: { skill: "dnd5e" } });
  assert.equal(guide.content[0].text, await readFile("systems/dnd5e/guide.md", "utf8"));
  for (const skill of ["setup", "content", "combat", "delivery", "storage", "review", "foundry-adventure-publication"]) {
    const result = await client.callTool({ name: "get_skill", arguments: { skill } });
    assert.equal(result.content[0].text, await readFile(join(app, "Contents/Resources/skills/concordium-" + skill + "/SKILL.md"), "utf8"));
  }
  assert.equal(JSON.parse(run("settings")).profile, profile);
  await replacement.disconnect();
  await stop();
  if (process.env.CONCORDIUM_LIVE_RELEASE) {
    const live = { ...process.env, CONCORDIUM_TEST_APP: app, TEST_MODULE_PATH: join(home, "new-module") };
    // Node skips nested test runs if the parent test runner markers are inherited.
    delete live.NODE_TEST_CONTEXT;
    delete live.NODE_TEST_WORKER_ID;
    execFileSync(process.execPath, ["--test", "--test-concurrency=1", "tests/live/about.mjs", "tests/live/watchtower.mjs"], {
      env: live,
      stdio: "inherit", timeout: 290000
    });
  }
  t.diagnostic(previous === current ? "Same-build replacement" : "Upgrade from " + previous);
});
