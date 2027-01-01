import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { checkout, installed } from "./profile.js";

// In the app, the resource root is Contents/Resources. Never search PATH,
// the current working directory or a global skills folder.
// Foundation can pass a decomposed path while Node was invoked with the
// original spelling. Use the filesystem's spelling for pins and registration.
const root = realpathSync.native(checkout);
export const cli = path.join(root, "dist", "server", installed ? "cli.mjs" : "cli.js");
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
  if (path.resolve(checkout).normalize() !== root.normalize() || invokedRoot !== root ||
      await realpath(cli) !== cli || await realpath(process.argv[1]) !== cli)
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
  const { installed: adapters, skillFiles } = await import("../shared/installed.js");
  const core = await Promise.all(skillFiles.map(async skill => ({
    ...skill, uri: "concordium://skills/" + skill.name, text: await localFile(path.join(root, "skills", skill.name))
  })));
  const skills = [...core, ...adapters.flatMap(adapter => {
    const primary = { id: adapter.guide, text: adapter.guideText,
      description: adapter.guideText.match(/^description: (.+)$/m)?.[1] ?? "" };
    return [primary, ...adapter.skills].map(({ id, text, description }) => {
      const name = "concordium-" + id + "/SKILL.md";
      return { id, name, text, uri: "concordium://skills/" + name,
        description };
    });
  })];
  if (new Set(skills.map(s => s.id)).size !== skills.length) throw new Error("Duplicate adapter guide");
  const build = hash.update(JSON.stringify(skills)).digest("hex");
  return { build, skills };
}
export const guideSummary = (s: Bundle["skills"][number]) => `${s.id} — ${s.description}`;
export type Bundle = Awaited<ReturnType<typeof loadBundle>>;
