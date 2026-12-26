// Optional presentation for isolated Foundry worlds. Never install in a user's Foundry data folder.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import assert from "node:assert/strict";

const exec = promisify(execFile);
export const carousel = "combat-tracker-dock";
const version = "5.1.0";
const digest = "15bd6673a1ea4a4a0278647ae7265a80f268acbbaf58296584f2c9cafe7f51ea";
const url = "https://github.com/theripper93/" + carousel + "/releases/download/" + version + "/module.zip";
const cache = fileURLToPath(new URL("../../Data/showcase-cache/", import.meta.url));

export async function installCarousel(dir) {
  const modules = join(dir, "Data", "modules");
  const dest = join(modules, carousel);
  const archive = join(cache, "carousel-" + version + ".zip");
  await mkdir(cache, { recursive: true });
  const scratch = await mkdtemp(join(cache, "install-"));
  try {
    let zip = archive;
    if (!(await stat(archive).catch(() => null))) {
      zip = join(scratch, "download.zip");
      await exec("curl", ["-q", "-fsSL", "--proto", "=https", "--max-time", "45", "-o", zip, url]);
    }
    const hash = createHash("sha256")
      .update(await readFile(zip))
      .digest("hex");
    assert.equal(hash, digest, "Unexpected carousel package. Check the cached release before retrying.");
    if (zip !== archive) await rename(zip, archive);
    // Extract only the pinned archive. Fail if the existing world has another version.
    if (!(await stat(dest).catch(() => null))) {
      const stage = await mkdtemp(join(modules, ".carousel-"));
      try {
        await exec("unzip", ["-q", archive, "-d", stage]);
        await rename(stage, dest);
      } finally {
        await rm(stage, { recursive: true, force: true });
      }
    }
    const manifest = JSON.parse(await readFile(join(dest, "module.json"), "utf8"));
    assert.deepEqual([manifest.id, manifest.version], [carousel, version]);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

// Combat themes are client settings. Keep one audible interface for two displays.
export async function configurePresentation(page, isGM) {
  await page.evaluate(
    async ({ id, version, isGM }) => {
      const mod = game.modules.get(id);
      if (!mod?.active || mod.version !== version || game.user.isGM !== isGM)
        throw new Error("Unexpected showcase client or carousel version");
      await game.settings.set("core", "combatTheme", isGM ? "epic" : "none");
      await game.settings.set("core", "globalInterfaceVolume", isGM ? 0.5 : 0);
      await game.settings.set("core", "globalPlaylistVolume", 0);
      await game.settings.set("core", "globalAmbientVolume", 0);
      // Keep wide battlemaps fully visible beside chat on the next scene draw.
      CONFIG.Canvas.minZoom = 0.1;
      // The prepared roster exists before the breach. Keep portraits off screen until combat starts.
      const sync = () => document.body.classList.toggle("showcase-combat", !!game.combat?.started);
      for (const event of ["canvasReady", "createCombat", "updateCombat", "deleteCombat"])
        Hooks.on(event, () => requestAnimationFrame(sync));
      sync();
      document.querySelector("#concordium-help")?.close();
      ui.sidebar.changeTab("chat", "primary");
      ui.sidebar.expand();
    },
    { id: carousel, version, isGM },
  );
  await page.addStyleTag({
    content: `
    body:not(.showcase-combat) .combatant-portrait,
    .message:has(iframe[src*="2Iq_so_GsLA"]) {display:none!important}
  `,
  });
  const profile = page.locator(".application").filter({ hasText: "Save Player Configuration" });
  if (await profile.isVisible()) await profile.locator('[data-action="close"]').click({ timeout: 5000 });
  // Form submission during join is scripted. Foundry unlocks Web Audio on a trusted gesture.
  if (isGM) {
    await page.keyboard.press("Shift");
    await page.waitForFunction(() => !game.audio.locked && game.audio.interface?.state === "running", undefined, {
      timeout: 5000,
    });
  }
}

// In recording mode keep a real player client for permission and visibility checks.
export function gmOnly() {
  const mode = process.env.SHOWCASE_VIEW ?? "both";
  assert.ok(["gm", "both"].includes(mode), "SHOWCASE_VIEW must be gm or both");
  return mode === "gm";
}

export async function scenarioBrowsers(t, chromium, positionWindow, presentation, single) {
  const launch = async (visible) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || undefined,
      headless: !visible,
      args: [
        "--enable-unsafe-swiftshader",
        "--disable-background-networking",
        ...(!visible || !presentation ? ["--mute-audio"] : []),
        ...(visible ? ["--disable-renderer-backgrounding"] : []),
      ],
    });
    t.after(() => browser.close());
    return browser;
  };
  const gm = await launch(!!positionWindow);
  const player = single ? await launch(false) : gm;
  let extra = single || !positionWindow ? player : undefined;
  return async (isGM, background = false) => {
    const visible = !background && positionWindow && (isGM || !single);
    if (background && !extra) extra = await launch(false);
    const page = await (background ? extra : isGM ? gm : player).newPage({ viewport: visible ? null : { width: 1400, height: 900 } });
    if (visible) await positionWindow(page, isGM);
    return page;
  };
}

// The caller supplies the scenario's PC tokens. Never select an NPC for the GM.
export async function followTurn(gm, call, current, heroes) {
  const sceneUuid = await gm.evaluate((current) => {
    if (!current || game.combat?.combatant?.uuid !== current || game.combat.scene !== canvas.scene)
      throw Error("Check the encounter and current turn before changing vision");
    return canvas.scene.uuid;
  }, current);
  const uuid = heroes.find((h) => h.combatantUuid === current)?.tokenUuid;
  if (uuid) {
    const ready = await gm.evaluate((id) => {
      const token = fromUuidSync(id);
      return token?.object?.hasSight && !token.hidden && token.parent === canvas.scene && canvas.visibility.tokenVision;
    }, uuid);
    assert.ok(ready, "Check the active hero's vision on the current scene");
  }
  const selection = await call("set_token_selection", {
    sceneUuid,
    kind: "selected",
    tokenUuids: uuid ? [uuid] : [],
  });
  assert.equal(selection.status, "confirmed");
  await gm.waitForFunction(
    (id) => {
      if (!id) return !canvas.tokens.controlled.length && !canvas.tokens.placeables.some((t) => t.vision?.active);
      const token = fromUuidSync(id).object;
      return token.controlled && canvas.tokens.controlled.length === 1 && token.vision?.active;
    },
    uuid ?? null,
    { timeout: 4000 },
  );
  if (!uuid) await fitMap(gm);
}

export async function fitMap(gm) {
  await gm.evaluate(() => {
    // Keep the map clear of chat on the right, the top carousel, and the bottom controls.
    const r = canvas.dimensions.sceneRect;
    const left = 75,
      right = Math.max(365, document.querySelector("#sidebar")?.offsetWidth ?? 0) + 15;
    const top = 170,
      bottom = 95;
    const scale = Math.min((innerWidth - left - right) / r.width, (innerHeight - top - bottom) / r.height);
    canvas.pan({
      x: r.x + r.width / 2 + (right - left) / (2 * scale),
      y: r.y + r.height / 2 + (bottom - top) / (2 * scale),
      scale,
    });
  });
}
