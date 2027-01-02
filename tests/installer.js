// Run separately on a logged-in Apple Silicon Mac. Both launches use a disposable
// home and the actual installed app, with no Node or npm on the app's search path.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, readlink, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { buildRelease } from "../scripts/release.mjs";
import { nodeRuntime } from "../scripts/package-macos.mjs";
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
  // Older bundles cannot launch from decomposed Unicode paths. Exercise
  // that case on the current build independently of cross-build replacement.
  const prefix = previous === current ? "Concordium test Café 島 " : "Concordium test ";
  const home = await realpath(await mkdtemp(join(tmpdir(), prefix)));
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
        execFileSync("uv", ["run", "--cache-dir", "dist/uv-cache", "--locked", "--script",
          "scripts/installer-layout.py", "check", mount]);
        const art = execFileSync("tiffutil", ["-info", join(mount, ".background/installer.tiff")],
          { encoding: "utf8" });
        assert.match(art, /680.*416/);
        assert.match(art, /1360.*832/);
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
    if (dir === current) {
      assert.deepEqual(await readFile(join(resources, "dist/module/setup.html")), await readFile("module/setup.html"));
      assert.deepEqual(await readFile(join(resources, "LICENSE.txt")), await readFile("LICENSE"));
    }
    assert.ok(files.includes("Third-party notices.txt") && files.includes("Node-LICENSE.txt"));
    const notices = await readFile(join(resources, "Third-party notices.txt"), "utf8");
    assert.doesNotMatch(notices, /artificium-build/);
    if (dir === current) {
      const digest = async file => createHash("sha256").update(await readFile(file)).digest("hex");
      assert.equal(await digest(node), nodeRuntime.binarySHA256);
      assert.equal(await digest(join(resources, "Node-LICENSE.txt")), nodeRuntime.licenseSHA256);
      assert.equal(execFileSync(node, ["--version"], { env, encoding: "utf8" }).trim(), "v" + nodeRuntime.version);
      assert.ok(notices.includes(await readFile("node_modules/artificium-desktop/LICENSE", "utf8")));
      const bundled = await readdir(join(app, "Contents"), { recursive: true });
      assert.ok(!bundled.some(file => /\.swift$|artificium-(desktop|build)|node_modules|\.tgz$/.test(file)));
      for (const pkg of ["artificium-desktop", "artificium-clients", "artificium-server", "jsonc-parser", "@decimalturn/toml-patch"]) {
        assert.ok(notices.includes(pkg + " "), pkg);
      }
    }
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
  async function inspectActor(stale) {
    const actor = { uuid: "Actor.archer", name: "Archer", documentName: "Actor", type: "npc",
      system: { attributes: { hp: { value: 8, max: 8 } } }, items: { contents: [] } };
    game.collections = new Map([["Actor", new Map([["archer", actor]])]]);
    const inspect = (who, worldContext) => who.callTool({ name: "inspect_actor",
      arguments: { subjectUuid: actor.uuid, worldContext } });
    const discover = async who => (await who.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent.worldContext;
    const scope = await discover(client);
    if (stale) assert.equal((await inspect(client, stale)).structuredContent.status, "not_started");
    const other = new Client({ name: "second", version: "1" }, { versionNegotiation: { mode: { pin: "2026-07-28" } } });
    try {
      await other.connect(new StdioClientTransport({ ...registration, env, cwd: home }));
      assert.equal(other.getNegotiatedProtocolVersion(), "2026-07-28");
      assert.equal((await inspect(other, scope)).structuredContent.status, "not_started");
      assert.equal((await inspect(other, await discover(other))).structuredContent.actorUuid, actor.uuid);
    } finally { await other.close(); }
    assert.equal((await inspect(client, scope)).structuredContent.name, actor.name);
    return scope;
  }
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
  if (previous === current) await inspectActor();
  await gm.disconnect();
  await stop();
  await rename(app, join(home, "Previous.app"));
  await install(current);
  assert.deepEqual(config(), registration);
  assert.equal(JSON.parse(run("settings")).campaignRoot, campaign);
  assert.equal(await readFile(join(campaign, "keep.txt"), "utf8"), "keep");
  for (const name of ["chatgpt", "claude"]) assert.equal(JSON.parse(run("client-config", "status", name)).state, "configured");
  const project = join(home, "Test project");
  await mkdir(project);
  const setup = (action, review) => JSON.parse(run("client-config", action, "claude-code", "--project", project,
    ...(review ? ["--revision", review.revision] : [])));
  const saved = setup("configure", setup("status"));
  const entry = JSON.parse(await readFile(saved.file, "utf8")).mcpServers.concordium;
  assert.deepEqual(entry, { ...registration, type: "stdio" });
  const updated = await launch(entry);
  assert.equal((await fetch("http://" + updated + "/mcp")).status, 404);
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
  const { tools } = await client.listTools();
  assert.ok(tools.some(tool => tool.name === "use_activity"));
  for (const tool of tools) {
    assert.equal(tool.inputSchema.additionalProperties, false, tool.name);
    if (tool.name === "get_skill") assert.equal(tool.outputSchema, undefined);
    else assert.equal(tool.outputSchema?.type, "object", tool.name);
  }
  const guide = await client.callTool({ name: "get_skill", arguments: { skill: "dnd5e" } });
  assert.equal(guide.content[0].text, await readFile("systems/dnd5e/guide.md", "utf8"));
  for (const skill of ["setup", "content", "combat", "delivery", "storage", "review", "foundry-adventure-publication"]) {
    const result = await client.callTool({ name: "get_skill", arguments: { skill } });
    assert.equal(result.content[0].text, await readFile(join(app, "Contents/Resources/skills/concordium-" + skill + "/SKILL.md"), "utf8"));
  }
  assert.equal(JSON.parse(run("settings")).profile, profile);
  assert.equal(guide.structuredContent, undefined);
  assert.equal(setup("remove", saved).state, "missing");
  const stale = await inspectActor();
  await replacement.disconnect();
  await stop();
  run("configure", "--http");
  const restarted = await launch(registration);
  assert.equal((await client.callTool({ name: "get_skill", arguments: { skill: "setup" } })).content[0].text,
    await readFile(join(app, "Contents/Resources/skills/concordium-setup/SKILL.md"), "utf8"));
  const reconnected = await loadModule(current, "restart-module", restarted);
  assert.equal(reconnected.approvals, 0);
  assert.equal(status().bridge.id, paired.id);
  await inspectActor(stale);
  const endpoint = new URL("http://" + restarted + "/mcp");
  assert.equal((await fetch(endpoint)).status, 401);
  const token = (await readFile(status().tokenFile, "utf8")).trim();
  await Promise.all(["legacy", "auto", { pin: "2026-07-28" }].map(async mode => {
    const http = new Client({ name: "installed-http", version: "1" }, { versionNegotiation: { mode } });
    const transport = new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers: { Authorization: "Bearer " + token } }
    });
    try {
      await http.connect(transport);
      const result = await http.callTool({ name: "describe_capabilities", arguments: {} });
      assert.equal(http.getNegotiatedProtocolVersion(), mode === "legacy" ? "2025-11-25" : "2026-07-28");
      assert.equal(transport.sessionId, undefined);
      const read = await http.callTool({ name: "inspect_actor",
        arguments: { subjectUuid: "Actor.archer", worldContext: result.structuredContent.worldContext } });
      assert.equal(read.structuredContent.name, "Archer");
    } finally { await http.close(); }
  }));
  await reconnected.disconnect();
  await client.close();
  client = undefined;
  assert.equal(JSON.parse(run("stop")).running, false);
  await until(() => !status().running, () => "CLI stop did not release the installed server");
  assert.equal(child.exitCode, null);
  await stop();
  run("configure", "--no-http");
  // Keep the copied app available after ejecting the image. Exercise the
  // packaged CLI, native helpers and offline adventure builder in fresh homes.
  const installed = { ...process.env, CONCORDIUM_TEST_APP: app };
  // Node skips nested test runs if the parent test runner markers are inherited.
  delete installed.NODE_TEST_CONTEXT;
  delete installed.NODE_TEST_WORKER_ID;
  execFileSync(process.execPath, ["--test", "tests/publication.mjs", "tests/workspace-documents.mjs"], {
    env: installed, stdio: "inherit", timeout: 60000
  });
  if (process.env.CONCORDIUM_LIVE_RELEASE) {
    const live = { ...installed, TEST_MODULE_PATH: join(home, "new-module") };
    execFileSync(process.execPath, ["--test", "--test-concurrency=1", "tests/live/about.mjs", "tests/live/watchtower.mjs"], {
      env: live,
      stdio: "inherit", timeout: 290000
    });
  }
  t.diagnostic(previous === current ? "Same-build replacement" : "Upgrade from " + previous);
});
