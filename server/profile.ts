import { createHash, randomBytes } from "node:crypto";
import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { missing, validateConfig } from "./campaign-paths.js";

export const checkout = fileURLToPath(new URL("../../", import.meta.url));
// The standalone CLI is compiled with this flag. Never select a profile from
// a launch environment variable, the current directory or a file beside the app.
declare const CONCORDIUM_INSTALLED: boolean;
export const installed = typeof CONCORDIUM_INSTALLED !== "undefined" && CONCORDIUM_INSTALLED;

export function applicationDirectory(home = homedir(), platform = process.platform) {
  const base = platform === "darwin" ? path.join(home, "Library", "Application Support")
    : platform === "win32" ? path.join(home, "AppData", "Local") : path.join(home, ".config");
  return path.join(base, "Concordium");
}

export function profileDirectory(root = checkout, home = homedir(), platform = process.platform) {
  if (installed) return path.join(applicationDirectory(home, platform), "installed");
  const id = createHash("sha256").update(root).digest("hex").slice(0, 16);
  return path.join(applicationDirectory(home, platform), "development", id);
}

export async function defaultCampaignRoot(profile: string) {
  // A generated registration passes the normal profile explicitly. Compare
  // canonical paths so it gets the same default as a direct CLI launch.
  const normal = await realpath(profileDirectory()).catch(error => {
    if (!missing(error)) throw error;
  });
  if (profile !== normal) return profile + "-campaigns";
  return path.join(homedir(), "Documents", "Concordium", "Campaigns");
}

// Only the standard layout has a known parent. A custom campaign path grants
// no access to adjacent directories, even if its last component is Campaigns.
export async function selectedWorkspace(profile: string, settings: ReturnType<typeof validateConfig>) {
  if (settings.workspaceRoot) return settings.workspaceRoot;
  const standard = await defaultCampaignRoot(profile);
  if (settings.campaignRoot === standard && path.basename(standard) === "Campaigns")
    return path.dirname(standard);
}

export async function privateDirectory(directory: string) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const info = await lstat(directory);
  if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o077))
    throw new Error("Expected a private directory owned by you (0700): " + directory);
  return realpath(directory);
}

export async function readPrivate(file: string) {
  const info = await lstat(file);
  if (!info.isFile() || info.uid !== process.getuid?.() || (info.mode & 0o077))
    throw new Error("Expected a regular file owned by you (0600): " + file);
  return readFile(file, "utf8");
}

export async function httpToken(file: string) {
  try {
    await writeFile(file, randomBytes(32).toString("hex") + "\n", { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  const token = (await readPrivate(file)).trim();
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("Invalid HTTP credential in " + file);
  return token;
}

export function configFile(profile: string) {
  return path.join(profile, "config.json");
}

export async function readConfig(profile: string) {
  const settings = validateConfig(JSON.parse(await readPrivate(configFile(profile))));
  if (!path.isAbsolute(settings.campaignRoot)) throw new Error("Use an absolute campaign root.");
  return settings;
}

export function contains(root: string, child: string) {
  const rel = path.relative(root, child);
  return !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep);
}

export async function workspacePath(profile: string, root: string) {
  const resolved = await realpath(root);
  // A campaign must never expose the server's configuration, backups or credentials.
  if (contains(resolved, profile) || contains(profile, resolved) || !(await lstat(resolved)).isDirectory())
    throw new Error("Choose a campaign folder separate from the private profile.");
  return resolved;
}

export async function openWorkspace(profile: string, root?: string) {
  const requested = root ? path.resolve(root) : await defaultCampaignRoot(profile);
  const file = configFile(profile);
  const existing = await lstat(file).catch(error => {
    if (!missing(error)) throw error;
  });
  if (!existing) await mkdir(requested, { recursive: true, mode: 0o700 });
  const settings = existing ? await readConfig(profile) : validateConfig({ campaignRoot: requested });
  const resolved = await workspacePath(profile, settings.campaignRoot);
  const workspace = await selectedWorkspace(profile, settings);
  if (workspace) {
    const parent = await workspacePath(profile, workspace);
    if (resolved !== path.join(parent, "Campaigns")) throw new Error("Expected a real Campaigns folder within the workspace.");
    settings.workspaceRoot = parent;
    settings.campaignRoot = resolved;
  }
  if (existing && root) {
    const selected = await realpath(requested).catch(error => {
      if (!missing(error)) throw error;
    });
    if (selected !== resolved) throw new Error("Configuration already exists. Use workspace use PATH to change folders.");
  }
  if (!existing) {
    const config = { campaignRoot: requested, targets: {} };
    await writeFile(file, JSON.stringify(config, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  }
  return { settings, root: resolved };
}

export async function setup(profile: string, root?: string) {
  return (await openWorkspace(profile, root)).root;
}
