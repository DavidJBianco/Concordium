import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { buildRelease } from "../../scripts/release.mjs";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("About Concordium shows the installed module identity to GMs only", { timeout: 90000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, caps }) => {
    const { version, buildNumber, moduleVersion } = await buildRelease();
    assert.equal(caps.productVersion, version);
    assert.equal(caps.buildNumber, buildNumber);
    assert.equal(caps.moduleVersion, moduleVersion);
    for (const page of [gm, player]) {
      await page.evaluate(async () => {
        await game.settings.sheet.render({ force: true });
      });
      const button = page.locator('button[data-key="concordium.about"]');
      if (page === player) {
        assert.equal(await button.count(), 0);
        continue;
      }
      await page.locator('[data-action="tab"][data-tab="concordium"]').click({ timeout: 4000 });
      assert.equal((await button.innerText({ timeout: 4000 })).trim(), "About Concordium");
      await button.click({ timeout: 4000 });
      const dialog = page.getByRole("dialog", { name: "About Concordium" });
      const text = await dialog.innerText({ timeout: 4000 });
      assert.ok(text.includes(`Concordium ${version} · Build ${buildNumber}`));
      assert.ok(text.includes(`Module ${moduleVersion} · Bridge protocol ${caps.bridgeProtocol}`));
      if (process.env.CONCORDIUM_ABOUT_PREVIEW) await dialog.screenshot({ path: process.env.CONCORDIUM_ABOUT_PREVIEW });
      const license = await readFile(new URL("../../LICENSE", import.meta.url), "utf8");
      assert.ok(text.includes("© " + license.match(/^Copyright \(c\) (.+)$/m)[1]));
      const summary = dialog.getByText("View MIT License");
      const paused = await page.evaluate(() => game.paused);
      await summary.focus();
      await summary.press("Enter");
      assert.ok(await dialog.locator("pre").isVisible());
      assert.equal(await dialog.locator("pre").textContent(), license);
      await summary.press("Space");
      assert.equal(await page.evaluate(() => game.paused), paused);
      await dialog.locator("pre").waitFor({ state: "hidden", timeout: 2000 });
      await summary.press("Space");
      assert.equal(await page.evaluate(() => game.paused), paused);
      await dialog.locator("pre").waitFor({ state: "visible", timeout: 2000 });
      await summary.press("Enter");
      await dialog.locator("pre").waitFor({ state: "hidden", timeout: 2000 });
      await dialog.getByRole("button", { name: "Close" }).click();
      await dialog.waitFor({ state: "detached" });
    }
  }));
