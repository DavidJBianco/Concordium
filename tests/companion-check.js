import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const home = mkdtempSync(path.join(tmpdir(), "concordium-mac-"));
const env = { ...process.env, HOME: home };
const cli = args => execFileSync(process.execPath, ["dist/server/cli.js", ...args], { env, encoding: "utf8" });
try {
  const registration = cli(["client-config"]);
  execFileSync("dist/companion-check", [registration], { env, stdio: "inherit", timeout: 30000 });
} finally {
  try { cli(["stop"]); }
  finally { rmSync(home, { recursive: true, force: true }); }
}
