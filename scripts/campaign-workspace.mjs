import { readFileSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

function absolute(value, home) {
  if (typeof value !== "string") throw new Error("Expected an absolute host path.");
  const expanded = value.startsWith("~/") ? path.join(home, value.slice(2)) : value;
  if (!path.isAbsolute(expanded)) throw new Error("Expected an absolute host path.");
  return path.normalize(expanded);
}

export function hostPaths({ home = homedir(), platform = process.platform, env = process.env } = {}) {
  const prefs = path.isAbsolute(env.XDG_CONFIG_HOME ?? "") ? env.XDG_CONFIG_HOME : path.join(home, ".config");
  const configDir = platform === "darwin" ? path.join(home, "Library/Application Support/Concordium") : path.join(prefs, "concordium");
  let documents = path.join(home, "Documents");
  if (platform === "linux") {
    try {
      const contents = readFileSync(path.join(prefs, "user-dirs.dirs"), "utf8");
      const entry = /^XDG_DOCUMENTS_DIR="([^"\n]*)"/m.exec(contents)?.[1];
      const value = entry?.replace(/^\$HOME(?=\/|$)/, () => home);
      if (value && path.isAbsolute(value) && value !== home) documents = value;
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return { configFile: path.join(configDir, "config.json"), campaignRoot: path.join(documents, "Campaigns"), home };
}

export async function setup(paths, root) {
  const campaignRoot = absolute(root ?? paths.campaignRoot, paths.home);
  await mkdir(path.dirname(paths.configFile), { recursive: true, mode: 0o700 });
  try {
    await writeFile(paths.configFile, JSON.stringify({ campaignRoot, targets: {} }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  } catch (error) { if (error.code !== "EEXIST") throw error; }
  const existing = JSON.parse(await readFile(paths.configFile, "utf8"));
  const configured = absolute(existing.campaignRoot, paths.home);
  if (root && configured !== campaignRoot) throw new Error("Configuration exists. Edit campaignRoot in " + paths.configFile);
  await mkdir(configured, { recursive: true });
  return configured;
}

export async function up(paths, run = spawnSync, storageOnly = false) {
  const config = JSON.parse(await readFile(paths.configFile, "utf8"));
  const root = absolute(config.campaignRoot, paths.home);
  if (!storageOnly && !(await stat(root)).isDirectory()) throw new Error("Expected a campaign directory.");
  const rclone = !storageOnly && config.rcloneConfig && absolute(config.rcloneConfig, paths.home);
  if (rclone && !(await stat(rclone)).isFile()) throw new Error("Expected an rclone config file.");
  const backups = path.join(path.dirname(paths.configFile), "backups");
  await mkdir(backups, {recursive:true,mode:0o700});
  if (config.storage && ((await stat(paths.configFile)).mode & 0o077)) throw new Error("Set config.json permissions to 0600.");
  const result = run("docker", ["compose", "-f", "compose.yaml", "-f", storageOnly ? "compose.storage.yaml" : "compose.campaigns.yaml", "up", "-d", "--build", "--force-recreate"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit",
    env: { ...process.env, CONCORDIUM_HOST_ROOT: root, CONCORDIUM_HOST_BACKUPS: backups, CONCORDIUM_HOST_CONFIG: paths.configFile,
      CONCORDIUM_HOST_RCLONE: rclone || "/dev/null", CONCORDIUM_UID: String(process.getuid()), CONCORDIUM_GID: String(process.getgid()) }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Docker Compose exited with " + (result.status ?? result.signal));
}

async function main([command, ...args]) {
  const paths = hostPaths();
  if (command === "setup" && (!args.length || (args.length === 2 && args[0] === "--root"))) {
    const root = await setup(paths, args[1]);
    console.log("Config:", paths.configFile, "\nCampaigns:", root);
    return;
  }
  if (command === "up" && args.length === 1 && args[0] === "--storage-only") return up(paths, spawnSync, true);
  if (command !== "up" || args.length) throw new Error("Usage: campaign-workspace.mjs setup [--root PATH] | up [--storage-only]");
  await up(paths);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
