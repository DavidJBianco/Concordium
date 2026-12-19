import { execFileSync } from "node:child_process";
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
  execFileSync(executable, [cli("client-config")], { env, stdio: "inherit", timeout: 45000 });
} finally {
  try { cli("stop"); }
  finally {
    for (const dir of [home, app]) rmSync(dir, { recursive: true, force: true });
  }
}
