import { createHash } from "node:crypto";
import { lstat, readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { parseDocument } from "yaml";
import { z } from "zod";

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const metadata = z.strictObject({
  name: z.string().regex(slug),
  description: z.string().trim().min(1).transform(value => value.replace(/\s+/gu, " ")),
});

function parseSkill(file, text) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!header || !text.slice(header[0].length).trim())
    throw new Error(`${file} needs YAML front matter and a Markdown body`);
  const doc = parseDocument(header[1], { schema: "failsafe" });
  if (doc.errors.length || doc.warnings.length) throw new Error(`Invalid YAML in ${file}`);
  const result = metadata.safeParse(doc.toJS({ maxAliasCount: 0 }));
  if (!result.success) throw new Error(`${file} requires only a lowercase hyphenated name and a nonempty description`);
  return result.data;
}

// Keep only the reviewed file list and metadata in the server build. Both
// the checkout and the app read the Markdown from their own resource root.
export async function sharedSkillFiles(root = "skills") {
  if (!(await lstat(root)).isDirectory()) throw new Error("Expected a local skills directory");
  const skills = [];
  for (const folder of (await readdir(root)).sort()) {
    if (folder === ".DS_Store") continue;
    const id = folder.slice("concordium-".length);
    const dir = join(root, folder);
    if (!folder.startsWith("concordium-") || !slug.test(id) || !(await lstat(dir)).isDirectory())
      throw new Error("Invalid shared skill directory " + folder);
    const name = folder + "/SKILL.md";
    const file = join(dir, "SKILL.md");
    if (!(await lstat(file)).isFile()) throw new Error("Expected a regular file for " + name);
    const header = parseSkill(name, await readFile(file, "utf8"));
    if (header.name !== folder) throw new Error("Skill name must match its directory in " + name);
    skills.push({ id, name, description: header.description });
  }
  return skills;
}

// Hash exactly the same Markdown bytes that will be embedded in the server.
export async function adapterSources(id, root = join("systems", id)) {
  const files = new Set(), folders = new Set();
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    const file = relative(root, join(entry.parentPath, entry.name)).split(sep).join("/");
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink in ${id}/${file}`);
    if (file === "skills" && !entry.isDirectory()) throw new Error(`${id}/skills must be a directory`);
    if (/^skills\/[^/]+$/.test(file) && entry.name !== ".DS_Store") {
      if (!entry.isDirectory() || !slug.test(entry.name)) throw new Error(`Invalid skill directory ${id}/${file}`);
      folders.add(entry.name);
    }
    if (entry.isFile() && /\.(?:[cm]?[jt]s|md)$/.test(file)) files.add(file);
  }
  const hash = createHash("sha256");
  const markdown = new Map();
  for (const file of [...files].sort()) {
    const bytes = await readFile(join(root, file));
    hash.update(file).update(bytes);
    if (file.endsWith(".md")) markdown.set(file, bytes.toString("utf8"));
  }
  const guideText = markdown.get("guide.md");
  if (!guideText?.trim()) throw new Error(`Missing or empty ${id}/guide.md`);
  const skills = [];
  const names = new Set();
  for (const folder of [...folders].sort()) {
    const file = `skills/${folder}/SKILL.md`;
    const text = markdown.get(file);
    if (text === undefined) throw new Error(`Missing ${id}/${file}`);
    const { name, description } = parseSkill(`${id}/${file}`, text);
    if (names.has(name)) throw new Error(`Duplicate skill ${id}.${name}`);
    if (name !== folder) throw new Error(`Skill name must match its directory in ${id}/${file}`);
    names.add(name);
    skills.push({ id: id + "." + name, description, text });
  }
  return { fingerprint: hash.digest("hex"), guideText, skills };
}
