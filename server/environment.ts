import { createHash } from "node:crypto";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { checkout } from "./profile.js";

// Keep resource discovery relative to the executing tree. The installer will
// supply its own layout here. Never search PATH, cwd or a global skills folder.
const root = path.resolve(checkout);
export const cli = path.join(root, "dist", "server", "cli.js");
const skillFiles = [
  "concordium-session/SKILL.md",
  "concordium-session/references/delivery.md",
  "concordium-storage/SKILL.md",
];

async function localFile(file: string) {
  if (await realpath(file) !== file || !(await stat(file)).isFile())
    throw new Error("Expected a regular file in this checkout: " + file);
  return readFile(file, "utf8");
}

export async function treeId() {
  const { dev, ino } = await stat(root, { bigint: true });
  return createHash("sha256").update(JSON.stringify(["development", root, String(dev), String(ino)]))
    .digest("hex").slice(0, 32);
}

export async function environmentId(profile: string) {
  const invokedRoot = await realpath(path.resolve(process.argv[1], "../../.."));
  if (invokedRoot !== root || await realpath(cli) !== cli || await realpath(process.argv[1]) !== cli)
    throw new Error("Run the CLI directly from its own checkout.");
  // A pinned client must also fail closed if a different tree replaces this path.
  const { dev, ino } = await stat(root, { bigint: true });
  return createHash("sha256").update(JSON.stringify(["development", root, String(dev), String(ino), profile]))
    .digest("hex").slice(0, 32);
}

export async function loadBundle() {
  const hash = createHash("sha256");
  for (const directory of ["server", "shared"]) {
    const folder = path.join(root, "dist", directory);
    for (const name of (await readdir(folder)).sort()) {
      if (!/\.m?js$/.test(name)) continue;
      hash.update(JSON.stringify([directory, name, await localFile(path.join(folder, name))]));
    }
  }
  const skills = await Promise.all(skillFiles.map(async name => ({
    name, text: await localFile(path.join(root, "skills", name))
  })));
  const build = hash.update(JSON.stringify(skills)).digest("hex");
  return { build, skills };
}
export type Bundle = Awaited<ReturnType<typeof loadBundle>>;
