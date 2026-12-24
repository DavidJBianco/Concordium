import { createRequire } from "node:module";
import { spawn } from "node:child_process";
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
const world = "concordium-local-test";

async function loopbackPort() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Never accept a server URL. Only a fresh process we started may receive a browser session.
async function launch(t, systemDir) {
  const system = JSON.parse(await readFile(path(systemDir, "system.json"), "utf8"));
  assert.equal(system.id, "dnd5e");
  const dir = await realpath(await mkdtemp(path(tmpdir(), "concordium-live-")));
  const coreVersion = JSON.parse(await readFile(path(root, "package.json"), "utf8"))
    .version.split(".")
    .slice(0, 2)
    .join(".");
  assert.match(coreVersion, /^14[.]\d+$/);
  const port = await loopbackPort();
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
    await rm(dir, { recursive: true, force: true });
  });
  const config = path(dir, "Config");
  const folder = path(dir, "Data", "worlds", world);
  await mkdir(config, { recursive: true });
  await mkdir(folder, { recursive: true });
  await cp(path(data, "Config", "license.json"), path(config, "license.json"));
  await writeFile(
    path(config, "options.json"),
    JSON.stringify({ dataPath: dir, port, world, upnp: false, telemetry: false, hostname: "127.0.0.1" }),
  );
  await writeFile(
    path(folder, "world.json"),
    JSON.stringify({
      id: world,
      coreVersion,
      title: "Concordium local test",
      system: system.id,
      systemVersion: system.version,
      compatibility: { minimum: "14", verified: "14" },
    }),
  );
  await cp(systemDir, path(dir, "Data", "systems", system.id), { recursive: true, dereference: true });
  await cp(process.env.TEST_MODULE_PATH || "dist/module", path(dir, "Data", "modules", "concordium"), {
    recursive: true,
  });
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

export async function runWorld(t, scenario) {
  const { origin, version } = await launch(t, process.env.DND5E_PATH || path(data, "Data/systems/dnd5e"));
  const edition = process.env.DND5E_EDITION || "modern";
  assert.ok(["modern", "legacy"].includes(edition));
  const { address, connect } = await startNative(t, { origin });
  const client = await connect("adapter-test");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--disable-background-networking"],
  });
  t.after(() => browser.close());
  async function join(role) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    await page.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(origin + "/")
        ? r.continue()
        : r.abort(),
    );
    page.on("pageerror", (e) => console.log("browser:", e.message.slice(0, 140)));
    await page.addInitScript((address) => {
      const Original = window.WebSocket;
      window.WebSocket = class extends Original {
        constructor(url, ...rest) {
          super(String(url).replace("127.0.0.1:8765", address), ...rest);
        }
      };
    }, address);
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
  const reload = await gm.evaluate(
    async ({ edition, world }) => {
      if (game.world.id !== world || !game.user.isGM) throw Error("Expected disposable local GM");
      const enabled = game.modules.get("concordium")?.active;
      if (!enabled)
        await game.settings.set("core", "moduleConfiguration", {
          ...game.settings.get("core", "moduleConfiguration"),
          concordium: true,
        });
      const changed = game.settings.get("dnd5e", "rulesVersion") !== edition;
      if (changed) await game.settings.set("dnd5e", "rulesVersion", edition);
      return changed || !enabled;
    },
    { edition, world },
  );
  if (reload) {
    await gm.reload();
    await gm.waitForFunction(() => window.game?.ready === true, undefined, { timeout: 25000 });
  }
  await gm.waitForSelector("#concordium-control button", { timeout: 6000 });
  await gm.locator("#concordium-control button").evaluate((el) => el.click());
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
    const result = await client.callTool({ name, arguments: { worldContext: context, ...args } });
    if (expect) {
      assert.ok(result.isError);
      return result.content[0].text;
    }
    if (result.isError) throw new Error(name + " " + result.content[0].text);
    const response = result.structuredContent;
    if (response.execution) {
      assert.equal(response.delivery, "confirmed");
      assert.equal(response.execution.status, name === "use_activity" ? "pending" : "complete");
      assert.equal(response.execution.retrySafe, name === "query_system");
      return response.result;
    }
    return response;
  };
  const caps = await call("describe_capabilities");
  context = caps.worldContext;

  assert.equal(caps.world, world);
  assert.equal(caps.systemVersion, version);
  assert.match(caps.foundryVersion, /^14\./);
  console.log("Local", caps.foundryVersion, caps.systemVersion, edition, caps.adapter.support);
  const user = await gm.evaluate(async () => {
    const name = "Fixture " + Date.now();
    await User.create({ name, role: 1 });
    return name;
  });
  const player = await join(user);
  assert.equal(caps.adapter.profile.edition, edition === "legacy" ? "2014" : "2024");
  const refresh = async () =>
    assert.equal((await control(address, "compatibility")).bridge.compatibilityReport, caps.compatibilityReport);
  await scenario({ gm, player, caps, call, edition, refresh });
}
