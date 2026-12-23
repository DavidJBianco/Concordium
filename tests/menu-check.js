import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cpSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const home = realpathSync(mkdtempSync(path.join(tmpdir(), "concordium-menu-")));
const env = { HOME: home, PATH: "/usr/bin:/bin" };
const cli = (...args) => execFileSync(process.execPath,
  ["dist/server/cli.js", ...args, "--profile", path.join(home, "profile")], { env, encoding: "utf8" });
// The launcher verifies that the app and server belong to the same dist directory.
const app = "dist/MenuCheck-" + randomUUID() + ".app";
try {
  cpSync("dist/Concordium.app", app, { recursive: true });
  execFileSync("plutil", ["-replace", "CFBundleIdentifier", "-string", "dev.concordium.menu-test",
    app + "/Contents/Info.plist"]);
  const executable = app + "/Contents/MacOS/Concordium";
  cpSync("dist/menu-check", executable);
  cli("configure", "--origin", "https://foundry.example");
  const config = cli("client-config");
  const status = async check => {
    for (let i = 0; i < 70; i++) {
      const state = JSON.parse(cli("status"));
      if (check(state)) return state;
      await wait(80);
    }
    assert.fail("Companion and server did not reach the expected state");
  };
  execFileSync(executable, [config], { env, stdio: "inherit", timeout: 45000 });
  await status(s => !s.running);
  const companion = spawn(executable, [config], { env: { ...env, CONCORDIUM_TEST_CRASH: "1" }, stdio: "inherit" });
  const closed = once(companion, "close");
  try {
    const { pid, companionPid } = await status(s => s.running);
    assert.equal(companionPid, companion.pid);
    const { command, args } = JSON.parse(config).mcpServers.concordium;
    const client = spawn(command, args, { env });
    const disconnected = once(client, "close");
    try {
      await status(s => s.pid === pid && s.activity.stdio === 1);
      companion.kill("SIGKILL");
      assert.deepEqual(await closed, [null, "SIGKILL"]);
      await status(s => !s.running);
      await Promise.race([disconnected, wait(3000, null, { ref: false }).then(() => assert.fail("Client stayed open"))]);
      assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
      console.log("Quit and force quit both stopped the server. The active AI connection closed.");
    } finally { client.stdin.end(); }
  } finally {
    if (companion.exitCode === null && companion.signalCode === null) companion.kill();
    await closed;
  }
} finally {
  try { cli("stop"); }
  finally {
    for (const dir of [home, app]) rmSync(dir, { recursive: true, force: true });
  }
}
