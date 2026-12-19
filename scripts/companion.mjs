import { execFileSync, spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseArgs } from "node:util";

if (process.platform !== "darwin") throw new Error("This build of the companion doesn’t support your operating system. See the README for requirements.");
const { values } = parseArgs({ options: { profile: { type: "string" } } });
const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const cli = path.join(root, "dist/server/cli.js");
const app = path.join(root, "dist/Concordium.app/Contents/MacOS/Concordium");
for (const file of [cli, app]) {
  if (realpathSync(file) !== file) throw new Error("Rebuild this checkout. Unexpected link at " + file);
}
// Use the same registration clients receive, including the checkout/profile pin.
const flags = values.profile ? ["--profile", path.resolve(values.profile)] : [];
const registration = execFileSync(process.execPath, [cli, "client-config", ...flags], { encoding: "utf8" });
const result = spawnSync(app, [registration], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
