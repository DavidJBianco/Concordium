import path from "node:path";
import { lstat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hostPaths } from "./campaign-workspace.mjs";

export async function admin([mode, arg, ...extra], config = hostPaths().configFile, run = spawnSync) {
  if (!["plan", "apply", "check", "check-write", "rotate"].includes(mode) || !arg || extra.length)
    throw new Error(
      "Use plan, apply or rotate with a private request file, or check/check-write with a campaign name.",
    );
  const audit = mode === "check" || mode === "check-write";
  const writable = mode === "apply" || mode === "rotate";
  const mounts = ["-v", path.dirname(config) + ":/settings" + (writable ? "" : ":ro")];
  for (const file of audit ? [config] : [config, arg]) {
    const info = await lstat(file);
    if (!info.isFile() || info.mode & 0o077) throw new Error("Use regular, owner-only files (0600).");
  }
  if (!audit) mounts.push("-v", path.resolve(arg) + ":/run/setup.json:ro");
  const result = run(
    "docker",
    [
      "compose",
      "run",
      "--rm",
      "--no-deps",
      "-T",
      "--user",
      process.getuid() + ":" + process.getgid(),
      ...mounts,
      "concordium",
      "node",
      "dist/server/storage-admin.js",
      mode,
      "/settings/" + path.basename(config),
      audit ? arg : "/run/setup.json",
    ],
    {
      cwd: fileURLToPath(new URL("../", import.meta.url)),
      stdio: "inherit",
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Inspect provider state before retrying setup.");
}
if (import.meta.main)
  admin(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
