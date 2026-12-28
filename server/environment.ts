import { createHash } from "node:crypto";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { checkout, installed } from "./profile.js";

// In the app, the resource root is Contents/Resources. Never search PATH,
// the current working directory or a global skills folder.
const root = path.resolve(checkout);
export const cli = path.join(root, "dist", "server", installed ? "cli.mjs" : "cli.js");
export const skillFiles = [
  {
    id: "setup", name: "concordium-setup/SKILL.md",
    description: "Get started, create a new Foundry world, load an existing campaign, assess or adopt a world, choose settings, pair a GM browser or troubleshoot the bridge."
  },
  {
    id: "content", name: "concordium-content/SKILL.md",
    description: "Import or update campaign content, journals, NPCs, actors, items, folders, compendiums and roll tables. Format read-aloud text, protect secrets, check ownership, token art and vision."
  },
  {
    id: "delivery", name: "concordium-delivery/SKILL.md",
    description: "Clone scenes, stage media, import maps from Dungeon Alchemist, align grids, place pins, share handouts, check journal permissions, reveal scenes or control playlists and audio."
  },
  {
    id: "combat", name: "concordium-combat/SKILL.md",
    description: "Operate Foundry combat, initiative, turns, player requests, sheet inspection, selection, targeting, rolls, checks, conditions and item use, token movement and party transitions."
  },
  {
    id: "storage", name: "concordium-storage/SKILL.md",
    description: "Manage campaign assets and the File Browser, connect S3, check GM keys, CORS and player access, migrate files, repair links, back up or restore assets and worlds."
  },
  {
    id: "review", name: "concordium-review/SKILL.md",
    description: "Use alongside task guides to plan and review related changes, verify a requested outcome or reconcile an interrupted operation."
  },
] as const;

async function localFile(file: string) {
  if (await realpath(file) !== file || !(await stat(file)).isFile())
    throw new Error((installed ? "Expected a regular file in the app bundle: " : "Expected a regular file in this checkout: ") + file);
  return readFile(file, "utf8");
}

// The world module is shared by all installed GMs. Its browser pairing key
// must survive builds made in different directories and on different runners.
export const installedModuleId = createHash("sha256").update("concordium:installed").digest("hex").slice(0, 32);
export async function treeId() {
  if (installed) return installedModuleId;
  const { dev, ino } = await stat(root, { bigint: true });
  return createHash("sha256").update(JSON.stringify(["development", root, String(dev), String(ino)]))
    .digest("hex").slice(0, 32);
}

export async function environmentId(profile: string) {
  const invokedRoot = await realpath(path.resolve(process.argv[1], "../../.."));
  if (invokedRoot !== root || await realpath(cli) !== cli || await realpath(process.argv[1]) !== cli)
    throw new Error("Run the CLI directly from its own copy of Concordium.");
  if (installed) {
    if (process.execPath !== path.resolve(root, "../MacOS/node"))
      throw new Error("Use the Node runtime inside Concordium.app.");
    // Replacing the bundle changes its inode. Keep registrations and pairings
    // pinned to the installation path and profile across in-place upgrades.
    return createHash("sha256").update(JSON.stringify(["installed", root, profile])).digest("hex").slice(0, 32);
  }
  // A pinned client must also fail closed if a different tree replaces this path.
  const { dev, ino } = await stat(root, { bigint: true });
  return createHash("sha256").update(JSON.stringify(["development", root, String(dev), String(ino), profile]))
    .digest("hex").slice(0, 32);
}

export async function loadBundle() {
  const hash = createHash("sha256");
  for (const directory of installed ? ["server"] : ["server", "shared"]) {
    const folder = path.join(root, "dist", directory);
    for (const name of (await readdir(folder)).sort()) {
      if (!/\.m?js$/.test(name)) continue;
      hash.update(JSON.stringify([directory, name, await localFile(path.join(folder, name))]));
    }
  }
  const core = await Promise.all(skillFiles.map(async skill => ({
    ...skill, uri: "concordium://skills/" + skill.name, text: await localFile(path.join(root, "skills", skill.name))
  })));
  const { installed: adapters } = await import("../shared/installed.js");
  const skills = [...core, ...adapters.flatMap(adapter => {
    const primary = { id: adapter.guide, text: adapter.guideText,
      description: adapter.guideText.match(/^description: (.+)$/m)?.[1] ?? "" };
    return [primary, ...adapter.skills].map(({ id, text, description }) => {
      const name = "concordium-" + id + "/SKILL.md";
      return { id, name, text, uri: "concordium://skills/" + name,
        description: "Only for " + adapter.id + " mechanics or explicit offline advice. " + description };
    });
  })];
  if (new Set(skills.map(s => s.id)).size !== skills.length) throw new Error("Duplicate adapter guide");
  const build = hash.update(JSON.stringify(skills)).digest("hex");
  return { build, skills };
}
export type Bundle = Awaited<ReturnType<typeof loadBundle>>;
