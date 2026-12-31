import { matchesLibrary } from "./storage-config.js";
import { createHash, randomUUID } from "node:crypto";
import { constants, copyFile, lstat, mkdir, readdir, realpath, rename, rmdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { missing, segment, validateConfig } from "./campaign-paths.js";
import { configFile, contains, defaultCampaignRoot, readPrivate, selectedWorkspace, setup, workspacePath } from "./profile.js";
import type { S3Config } from "./storage-config.js";

async function current(profile: string) {
  const raw = await readPrivate(configFile(profile)).catch(error => {
    if (!missing(error)) throw error;
  });
  if (raw === undefined) return;
  const config = JSON.parse(raw);
  const settings = validateConfig(config);
  const { campaignRoot } = settings;
  if (!path.isAbsolute(campaignRoot)) throw new Error("Use an absolute campaign root.");
  return { raw, config, campaignRoot, workspaceRoot: await selectedWorkspace(profile, settings) };
}

export async function workspaceInfo(profile: string) {
  const saved = await current(profile);
  const defaultRoot = await defaultCampaignRoot(profile);
  const workspaceRoot = saved ? saved.workspaceRoot : await selectedWorkspace(profile, validateConfig({campaignRoot:defaultRoot}));
  return { configFile: configFile(profile), configured: !!saved, defaultRoot, workspaceRoot,
    campaignRoot: saved?.campaignRoot ?? defaultRoot };
}

export function campaignName(value: string) {
  if (["__proto__", "constructor", "prototype"].includes(value)) throw new Error("Invalid campaign");
  return segment(value);
}

// Only enumerate folder names when the storage chooser is open.
export async function campaignFolders(profile: string, create?: string) {
  const { campaignRoot, workspaceRoot } = await workspaceInfo(profile);
  if (create !== undefined) {
    campaignName(create);
    await mkdir(campaignRoot, { recursive: true, mode: 0o700 });
  }
  const root = await workspacePath(profile, campaignRoot).catch(error => {
    if (create !== undefined || !missing(error)) throw error;
  });
  if (!root) return [];
  if (workspaceRoot && root !== path.join(await workspacePath(profile, workspaceRoot), "Campaigns"))
    throw new Error("Expected a real Campaigns folder within the workspace.");
  if (create !== undefined) await mkdir(path.join(root, create), { mode: 0o700 });
  const folders = await readdir(root, { withFileTypes: true });
  return folders.flatMap(entry => {
    if (!entry.isDirectory()) return [];
    try { return [campaignName(entry.name)]; } catch { return []; }
  }).sort((a, b) => a.localeCompare(b));
}

// Inventory the entire collection, including hidden files and empty directories.
// A link could point outside the collection. Never follow it during a move.
async function inventory(root: string, managed = false) {
  const { digest } = await import("./asset-store.js");
  const entries = new Map<string, string | null>();
  async function visit(folder: string) {
    for (const item of await readdir(path.join(root, folder), { withFileTypes: true })) {
      if (managed && !folder) {
        if (!["Campaigns", "System Rules", "Assets"].includes(item.name)) continue;
        if (!item.isDirectory()) throw new Error("Expected real directories for Campaigns, System Rules and Assets.");
      }
      const name = path.join(folder, item.name);
      if (item.isDirectory()) {
        entries.set(name, null);
        await visit(name);
      } else if (item.isFile()) {
        entries.set(name, await digest(path.join(root, name)));
      } else throw new Error("Cannot move links or special files: " + name);
    }
  }
  await visit("");
  if (managed && !entries.has("Campaigns")) throw new Error("Workspace is missing its Campaigns folder.");
  return entries;
}

async function copyWorkspace(source: string, destination: string, managed = false) {
  const entries = await inventory(source, managed);
  await mkdir(destination, { mode: 0o700 });
  for (const [name, hash] of entries) {
    const output = path.join(destination, name);
    if (hash === null) await mkdir(output, { mode: 0o700 });
    else await copyFile(path.join(source, name), output, constants.COPYFILE_EXCL);
  }
  for (const folder of [destination, source]) {
    const actual = await inventory(folder, managed);
    if (actual.size !== entries.size || [...entries].some(([name, hash]) => actual.get(name) !== hash))
      throw new Error("Workspace verification failed. Original files and settings are unchanged.");
  }
  return async () => {
    // A writer may still have edited the source since verification. Remove only
    // files still identical to the verified copies, and only empty directories.
    const { digest } = await import("./asset-store.js");
    for (const [name, hash] of [...entries].reverse()) {
      const file = path.join(source, name);
      const copy = path.join(destination, name);
      if (await realpath(file) !== file || await realpath(copy) !== copy) throw new Error("Path changed.");
      if (hash === null) await rmdir(file);
      else {
        if (await digest(file) !== hash || await digest(copy) !== hash) throw new Error("File changed.");
        await unlink(file);
      }
    }
    if (!managed || !(await readdir(source)).length) await rmdir(source);
  };
}

// The caller holds the server lock until the config switch and cleanup finish.
export async function changeWorkspace(profile: string, action: "use" | "move" | "reset" | "select" | "relocate", folder?: string) {
  const destination = action === "reset" ? await defaultCampaignRoot(profile) : folder;
  if (!destination || !path.isAbsolute(destination)) throw new Error("Choose a campaign folder.");
  const saved = await current(profile);
  let cleanup;
  if (action === "select" || action === "relocate") {
    let workspaceRoot: string;
    if (action === "select") {
      workspaceRoot = await workspacePath(profile, destination);
      if (saved && workspaceRoot === await realpath(saved.campaignRoot).catch(() => undefined))
        throw new Error("Choose the workspace containing Campaigns, not the campaign collection itself.");
      const campaigns = path.join(workspaceRoot, "Campaigns");
      await mkdir(campaigns, { recursive: true, mode: 0o700 });
      if ((await lstat(campaigns)).isSymbolicLink()) throw new Error("Cannot use a linked Campaigns folder.");
    } else {
      if (!saved) throw new Error("Select a workspace before moving it.");
      const from = saved.workspaceRoot ?? saved.campaignRoot;
      const source = await workspacePath(profile, from);
      if ((await lstat(from)).isSymbolicLink()) throw new Error("Cannot move a linked workspace.");
      workspaceRoot = path.join(await realpath(path.dirname(destination)), path.basename(destination));
      if (contains(source, workspaceRoot) || contains(workspaceRoot, source) || contains(profile, workspaceRoot))
        throw new Error("Choose a new folder outside the workspace and private profile.");
      if (saved.workspaceRoot) cleanup = await copyWorkspace(source, workspaceRoot, true);
      else {
        await mkdir(workspaceRoot, { mode: 0o700 });
        cleanup = await copyWorkspace(source, path.join(workspaceRoot, "Campaigns"));
      }
    }
    if (saved) await save(profile, saved, { workspaceRoot, campaignRoot: undefined });
    else await writeFile(configFile(profile), JSON.stringify({ workspaceRoot, targets: {} }, null, 2) + "\n",
      { flag: "wx", mode: 0o600 });
    try { await cleanup?.(); }
    catch { throw new Error("Switched to the verified workspace. Inspect remaining files in the original location."); }
    return workspaceInfo(profile);
  }
  if (action === "move") {
    if (!saved) throw new Error("Set up a workspace before moving it.");
    const source = await workspacePath(profile, saved.campaignRoot);
    if ((await lstat(saved.campaignRoot)).isSymbolicLink()) throw new Error("Cannot move a linked workspace.");
    const parent = await realpath(path.dirname(destination));
    const target = path.join(parent, path.basename(destination));
    if (contains(source, target) || contains(target, source) || contains(profile, target))
      throw new Error("Choose a new folder outside the workspace and private profile.");
    cleanup = await copyWorkspace(source, target);
  } else if (action === "reset") {
    await mkdir(destination, { recursive: true, mode: 0o700 });
  }
  const selected = await workspacePath(profile, destination);
  if (!saved) {
    await setup(profile, selected);
    return workspaceInfo(profile);
  }
  await save(profile, saved, { campaignRoot: selected, workspaceRoot: undefined });
  try { await cleanup?.(); }
  catch { throw new Error("Switched to the verified copy. Inspect remaining files at " + saved.campaignRoot); }
  return workspaceInfo(profile);
}


type Preferences = { origin?: string; http?: boolean };
async function save(profile: string, saved: NonNullable<Awaited<ReturnType<typeof current>>>,
  patch: Preferences & { campaignRoot?: string; workspaceRoot?: string; storage?: unknown }, stillCurrent?: () => boolean) {
  const config = configFile(profile);
  const temp = config + "." + randomUUID();
  const updated = { ...saved.config, ...patch };
  validateConfig(updated);
  await writeFile(temp, JSON.stringify(updated, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  try {
    if (await readPrivate(config) !== saved.raw || (stillCurrent && !stillCurrent())) throw new Error("Settings changed. Check them before retrying.");
    await rename(temp, config);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

export async function configure(profile: string, patch: Preferences) {
  let saved = await current(profile);
  if (!saved) {
    validateConfig({ campaignRoot: await defaultCampaignRoot(profile), ...patch });
    await setup(profile);
    saved = await current(profile);
  }
  if (!saved) throw new Error("Settings disappeared. Check the profile.");
  await save(profile, saved, patch);
}

export function revision(campaign: string, c: S3Config) {
  return createHash("sha256").update(JSON.stringify([campaign, c])).digest("hex");
}

export async function preferences(profile: string) {
  const saved = await current(profile);
  const settings = validateConfig(saved?.config ?? { campaignRoot: await defaultCampaignRoot(profile) });
  // Whitelist display fields. The companion never receives saved credentials.
  const libraries = Object.entries(settings.storage).flatMap(([campaign, c]) => {
    if (c.provider !== "s3") return [];
    const spacesRegion = c.endpoint && new URL(c.endpoint).hostname.match(/^([a-z0-9-]+)\.digitaloceanspaces\.com$/)?.[1];
    return [{ campaign, bucket: c.bucket, prefix: c.prefix, revision: revision(campaign, c),
      endpoint: c.endpoint, signingRegion: c.region, publicBaseUrl: c.publicBaseUrl, forcePathStyle: c.forcePathStyle,
      provider: spacesRegion ? "spaces" : c.endpoint ? "s3" : "aws",
      region: spacesRegion || c.region, publicUploads: c.objectPublicRead ?? false }];
  });
  return { origin: settings.origin, http: settings.http ?? false, libraries };
}

// Bind a reviewed edit (including retained keys) to the same profile snapshot
// for testing and committing. Saving still checks for changes during the test.
export async function reviewedLibrary(profile: string, campaign: string, expected: string) {
  const saved = await current(profile);
  const old = saved && validateConfig(saved.config).storage[campaignName(campaign)];
  if (!saved || old?.provider !== "s3" || revision(campaign, old) !== expected)
    throw new Error("Settings changed. Reopen Storage.");
  return {
    old,
    prepare(next?: S3Config) {
      const storage = { ...saved.config.storage };
      if (next) storage[campaign] = next;
      else delete storage[campaign];
      validateConfig({ ...saved.config, storage });
      return (stillCurrent?: () => boolean) => save(profile, saved, { storage }, stillCurrent);
    }
  };
}

// Add a mapping or replace credentials for an identical library. Keep the original snapshot through the network
// check so a concurrent edit cannot be overwritten when the key is saved.
export async function prepareLibrary(profile: string, campaign: string, library: S3Config, rotate = false) {
  const saved = await current(profile);
  const config = saved?.config ?? { campaignRoot: await defaultCampaignRoot(profile) };
  if (Object.hasOwn(config.storage ?? {}, campaign)) {
    const old = config.storage![campaign];
    if (!rotate || old.provider !== "s3" || !matchesLibrary(library, old))
      throw new Error("Campaign already has storage.");
    library = { ...old, accessKeyId: library.accessKeyId, secretAccessKey: library.secretAccessKey };
  }
  const storage = { ...config.storage, [campaign]: library };
  validateConfig({ ...config, storage });
  return async function commit() {
    if (saved) return save(profile, saved, { storage });
    if (await current(profile)) throw new Error("Settings changed. Check them before retrying.");
    await setup(profile);
    const created = await current(profile);
    if (!created || created.config.storage) throw new Error("Settings changed. Check them before retrying.");
    await save(profile, created, { storage });
  };
}
