import { carousel, installCarousel, configurePresentation, scenarioBrowsers, gmOnly } from "./presentation.mjs";
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile, realpath } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir, homedir } from "node:os";
import { join as path } from "node:path";
import { fileURLToPath } from "node:url";
import { startNative, control } from "../helpers/native.mjs";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const root = process.env.FOUNDRY_APP_PATH || "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app";
const data = process.env.FOUNDRY_DATA_PATH || path(homedir(), "Library/Application Support/FoundryVTT");
const worldId = fixture => fixture.world ?? (fixture.broadcast ? "last-broadcast" : fixture.watchtower ? "bell-watchtower-five" : "concordium-local-test");

export async function loopbackPort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Never accept a server URL. Only a fresh process we started may receive a browser session.
async function launch(t, fixture, presentation) {
  const world = worldId(fixture);
  assert.match(world, /^[a-z][a-z0-9-]*$/);
  const systemDir = fixture.directory ?? path(data, "Data", "systems", fixture.id);
  const system = JSON.parse(await readFile(path(systemDir, "system.json"), "utf8"));
  assert.equal(system.id, fixture.id);
  assert.match(system.id, /^[a-zA-Z0-9_-]+$/);
  const dir = await realpath(await mkdtemp(path(tmpdir(), "concordium-live-")));
  const coreVersion = JSON.parse(await readFile(path(root, "package.json"), "utf8"))
    .version.split(".")
    .slice(0, 2)
    .join(".");
  assert.match(coreVersion, /^14[.]\d+$/);
  const port = fixture.port ?? await loopbackPort();
  let child, closed;
  t.after(async () => {
    if (child?.pid) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
        const timer = setTimeout(() => child.kill("SIGKILL"), 6000);
        try {
          await closed;
        } finally {
          clearTimeout(timer);
        }
      }
    }
    // Preserve only a requested run or a verified preparation. Never copy config, modules or license.
    if ((fixture.watchtower || fixture.broadcast || fixture.prize) && fixture.archive && child?.pid) {
      if (fixture.broadcast || fixture.prize) {
        const assets = "campaign-assets-" + world;
        await cp(path(dir,"Data",assets),path(fixture.archive,assets),{recursive:true,force:false,errorOnExist:true});
      }
      await cp(path(dir,"Data","worlds",world), path(fixture.archive,"worlds",world),
        {recursive:true,force:false,errorOnExist:true});
    }
    await rm(dir, { recursive: true, force: true });
  });
  const config = path(dir, "Config");
  const folder = path(dir, "Data", "worlds", world);
  await mkdir(config, { recursive: true });
  await mkdir(folder, { recursive: true });
  await cp(path(data, "Config", "license.json"), path(config, "license.json"));
  if (fixture.s3) {
    assert.match(fixture.s3.endpoint, /^http:\/\/127\.0\.0\.1:\d+$/);
    await writeFile(path(config, "aws.json"), JSON.stringify(fixture.s3), { mode: 0o600 });
  }
  await writeFile(
    path(config, "options.json"),
    JSON.stringify({ dataPath: dir, port, world, upnp: false, telemetry: false, hostname: "127.0.0.1",
      ...(fixture.s3 && { awsConfig: "aws.json" }) }),
  );
  if ((fixture.broadcast || fixture.prize) && fixture.baseline) {
    for (const name of ["worlds", "campaign-assets-" + world])
      await cp(path(fixture.baseline, "Data", name), path(dir, "Data", name), { recursive: true });
  } else if (fixture.watchtower) {
    const base = "Data/watchtower-five/baseline/Data";
    for (const name of ["worlds", "campaign-assets-bell-watchtower-five"])
      await cp(path(base, name), path(dir, "Data", name), { recursive: true });
  } else await writeFile(
    path(folder, "world.json"),
    JSON.stringify({
      id: world,
      coreVersion,
      title: fixture.prize ? "The Prize Is Probably Safe" : fixture.broadcast ? "The Last Broadcast" : "Concordium local test",
      system: system.id,
      systemVersion: system.version,
      compatibility: { minimum: "14", verified: "14" },
    }),
  );
  await cp(systemDir, path(dir, "Data", "systems", system.id), { recursive: true, dereference: true });
  if (fixture.adventure) {
    const { id, archive } = fixture.adventure;
    assert.match(id, /^[a-z][a-z0-9-]+$/);
    // Only a ZIP just built by the offline test, in an isolated installation.
    const folder = path(dir, "Data", "modules", id);
    await mkdir(folder, { recursive: true });
    execFileSync("unzip", ["-q", archive, "-d", folder]);
  } else {
    await cp(process.env.TEST_MODULE_PATH || "dist/module", path(dir, "Data", "modules", "concordium"), {
      recursive: true,
    });
  }
  if (presentation) await installCarousel(dir);
  child = spawn(
    process.execPath,
    [
      "--require",
      fileURLToPath(new URL("loopback.cjs", import.meta.url)),
      path(root, "main.js"),
      "--dataPath=" + dir,
      "--port=" + port,
      "--world=" + world,
      "--noupdate",
    ],
    { cwd: dir, stdio: ["ignore", "pipe", "pipe"] },
  );
  closed = once(child, "close");
  child.stderr.resume();
  let ready = false,
    log = "";
  child.stdout.on("data", (buf) => {
    log = (log + buf).slice(-1800);
    if (log.includes("listening on port " + port)) ready = true;
  });
  for (let i = 0; i < 450 && !ready && child.exitCode === null; i++) await wait(100);
  assert.ok(ready && child.exitCode === null, "Local Foundry did not start. Check app, license, and available port.");
  return { origin: "http://127.0.0.1:" + port, version: system.version };
}

export async function runWorld(t, fixture, scenario, { positionWindow, presentation = !!positionWindow, single = !!positionWindow && gmOnly() } = {}) {
  const world = worldId(fixture);
  const { origin, version } = await launch(t, fixture, presentation);
  const { address, connect } = fixture.server ?? await startNative(t, { origin, app: process.env.CONCORDIUM_TEST_APP });
  const client = fixture.client ?? await connect("adapter-test");
  const openPage = await scenarioBrowsers(t, chromium, positionWindow, presentation, single);
  async function join(role, {background = false, bridgeAddress = address} = {}) {
    assert.match(bridgeAddress, /^127\.0\.0\.1:\d+$/);
    const page = await openPage(role === "Gamemaster", background);
    await page.route("**/*", (r) => {
      const url = r.request().url();
      const allowed = url.startsWith(origin + "/") || (fixture.s3 && url.startsWith(fixture.s3.endpoint + "/"));
      return allowed ? r.continue() : r.abort();
    });
    page.on("pageerror", (e) => console.log("browser:", e.message.slice(0, 140)));
    await page.addInitScript((address) => {
      const Original = window.WebSocket;
      window.WebSocket = class extends Original {
        constructor(url, ...rest) {
          super(String(url).replace("127.0.0.1:8765", address), ...rest);
        }
      };
    }, bridgeAddress);
    await page.goto(origin + "/join");
    await page.waitForSelector("select option", { state: "attached", timeout: 8000 });

    await page.locator("select").first().selectOption({ label: role });
    await page
      .locator("select")
      .first()
      .evaluate((el) => el.form.requestSubmit());
    await page.waitForFunction(() => window.game?.ready === true, undefined, { timeout: 20000 });
    return page;
  }
  const gm = await join("Gamemaster");
  if (fixture.adventure) {
    const info = await gm.evaluate(() => [
      game.world.id, game.system.id, game.system.version, game.user.isGM, game.modules.has("concordium"),
    ]);
    assert.deepEqual(info, [world, fixture.id, version, true, false]);
    await gm.evaluate(async (id) => {
      if (!game.modules.has(id)) throw Error("Missing adventure module");
      await game.settings.set("core", "moduleConfiguration", { [id]: true });
    }, fixture.adventure.id);
    await gm.reload();
    await gm.waitForFunction(() => window.game?.ready === true);
    await gm.evaluate(() => User.create({ name: "Reader", role: 1 }).then((u) => u.id));
    return scenario({ gm, player: await join("Reader") });
  }
  const reload = await gm.evaluate(
    async ({ settings, world, modules }) => {
      if (game.world.id !== world || !game.user.isGM) throw Error("Expected disposable local GM");
      const enabled = modules.every(id => game.modules.get(id)?.active);
      if (!enabled)
        await game.settings.set("core", "moduleConfiguration", {
          ...game.settings.get("core", "moduleConfiguration"),
          ...Object.fromEntries(modules.map(id => [id, true])),
        });
      let changed = false;
      for (const [key, value] of Object.entries(settings)) {
        if (game.settings.get(game.system.id, key) === value) continue;
        await game.settings.set(game.system.id, key, value);
        changed = true;
      }
      return changed || !enabled;
    },
    { settings: fixture.settings ?? {}, world, modules: presentation ? ["concordium", carousel] : ["concordium"] },
  );
  if (reload) {
    await gm.reload();
    await gm.waitForFunction(() => window.game?.ready === true, undefined, { timeout: 25000 });
  }
  await gm.waitForSelector("#concordium-control button", { timeout: 6000 });
  const code = await gm.locator("#concordium-code strong").textContent({ timeout: 6000 });
  const { bridge } = await control(address, "status");
  await control(address, "pair", { id: bridge.pending.id, code });
  await gm.waitForFunction(
    () => document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
    undefined,
    { timeout: 6000 },
  );
  for (let i = 0; i < 20; i++) {
    if ((await control(address, "status")).bridge.connected) break;
    await gm.waitForTimeout(120);
  }
  let context;
  const call = async (name, args = {}, expect = false) => {
    const result = await client.callTool({ name, arguments: name === "describe_capabilities" ? args : { worldContext: context, ...args } });
    if (expect) {
      assert.ok(result.isError);
      return result.content[0].text;
    }
    if (result.isError) throw new Error(name + " " + result.content[0].text);
    if (name === "describe_capabilities") context = result.structuredContent.worldContext;
    return result.structuredContent;
  };
  const caps = await call("describe_capabilities");

  assert.equal(caps.world, world);
  assert.equal(caps.systemVersion, version);
  assert.match(caps.foundryVersion, /^14\./);
  assert.equal(caps.system, fixture.id);
  console.log("Local", caps.foundryVersion, caps.system, caps.systemVersion, caps.adapter.support);
  const user = fixture.prize && fixture.baseline ? "Mira Lane" : fixture.watchtower ? "Watchtower player" :
    fixture.broadcast && fixture.baseline ? "Tomas Reed" : await gm.evaluate(async () => {
    const name = "Fixture " + Date.now();
    await User.create({ name, role: 1 });
    return name;
  });
  const player = await join(user);
  if (presentation) {
    await configurePresentation(gm, true);
    await configurePresentation(player, false);
  }
  const refresh = async () =>
    assert.equal((await control(address, "compatibility")).bridge.compatibilityReport, caps.compatibilityReport);
  await scenario({ gm, player, caps, call, refresh, join, client });
}
