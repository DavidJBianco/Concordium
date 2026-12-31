import { randomUUID } from "node:crypto";
import { chmod, constants, copyFile, link, lstat, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { isLocalSessionSource } from "../shared/session-sources.mjs";
import { assetPath, digest, media } from "./asset-store.js";
import { confined, missing, referenceFile } from "./campaign-paths.js";
import type { CampaignWorkspace } from "./campaign-files.js";

// Shared files are local sources only. A legacy campaign root grants no sibling access.
export async function sharedRoot(ws: CampaignWorkspace) {
  if (!ws.config.workspaceRoot) return;
  const root = await confined(ws.config.workspaceRoot, "Assets");
  const info = await lstat(root).catch(e => { if (!missing(e)) throw e; });
  if (!info) return;
  if (!info.isDirectory()) throw new Error("Expected a shared Assets directory.");
  return root;
}

export async function listShared(root: string | undefined, input: {
  path?: string; query?: string; offset: number; limit: number;
}) {
  if (!root) return { available: false, files: [], nextOffset: null };
  const files: string[] = [];
  const query = input.query?.toLowerCase() ?? "";
  const prefix = input.path ?? "";
  if (isLocalSessionSource(prefix + "/")) throw new Error("Private session folder.");
  const start = prefix ? await referenceFile(root, prefix) : root;
  let skipped = 0;
  async function visit(folder: string, parent: string): Promise<boolean> {
    const items = await readdir(folder, { withFileTypes: true });
    for (const item of items.sort((a, b) => a.name.localeCompare(b.name))) {
      if (item.name.startsWith(".") || item.name.includes("\\") || item.isSymbolicLink()) continue;
      const name = path.posix.join(parent, item.name);
      if (item.isDirectory()) {
        if (!isLocalSessionSource(name + "/") && await visit(path.join(folder, item.name), name)) return true;
      } else if (item.isFile() && name.toLowerCase().includes(query)) {
        if (skipped++ < input.offset) continue;
        if (files.length === input.limit) return true;
        files.push(name);
      }
    }
    return false;
  }
  const more = await visit(start, prefix);
  return { available: true, root, files, nextOffset: more ? input.offset + files.length : null };
}

export async function sharedSource(root: string | undefined, name: string, destination: string) {
  if (!root) throw new Error("Select a workspace with a shared Assets folder.");
  if (isLocalSessionSource(name) || /(^|\/)AGENTS\.md$/i.test(destination))
    throw new Error("Cannot import session sources or campaign instructions.");
  if (media(name) !== media(assetPath(destination))) throw new Error("Keep the asset type when copying.");
  const file = await referenceFile(root, name);
  const info = await lstat(file);
  if (!info.isFile()) throw new Error("Choose a regular shared asset.");
  return { file, size: info.size, sha256: await digest(file) };
}

// Install only the reviewed bytes. An intervening destination must survive.
export async function copyShared(source: string, target: string, sha256: string) {
  const temp = path.join(path.dirname(target), ".concordium-" + randomUUID());
  await copyFile(source, temp, constants.COPYFILE_EXCL);
  try {
    await chmod(temp, 0o600);
    if (await digest(temp) !== sha256) throw new Error("Source changed. Review it again.");
    await link(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
}
