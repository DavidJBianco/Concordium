import path from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, readdir, stat, writeFile, rename, link, rm } from "node:fs/promises";
import { confined, filePath, folders, missing, relative, segment, validateConfig, type Placement } from "./campaign-paths.js";
export { validateConfig } from "./campaign-paths.js";

const textLimit = 1024 * 1024;
const locks = new Set<string>();
async function exclusive<T>(key: string, operation: () => Promise<T>) {
  if (locks.has(key)) throw new Error("Another operation is in progress on this file.");
  locks.add(key);
  try { return await operation(); } finally { locks.delete(key); }
}
async function textAt(file: string) {
  const info = await stat(file);
  if (!info.isFile() || info.size > textLimit) throw new Error("Expected a text file up to 1 MiB.");
  return new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(await readFile(file));
}
export class CampaignWorkspace {
  readonly config: ReturnType<typeof validateConfig>;
  constructor(config: unknown, readonly root: string) {
    this.config = validateConfig(config);
    if (!path.isAbsolute(root)) throw new Error("Campaign root must be absolute.");
  }
  async context(campaign: string) {
    const p = await confined(this.root, segment(campaign) + "/AGENTS.md");
    const instructions = await textAt(p).catch(e => { if (!missing(e)) throw e; return null; });
    return { campaign, instructions, folders, targets: Object.keys(this.config.targets).filter(n => this.config.targets[n].campaign === campaign) };
  }
  async locate(input: Placement) {
    const name = filePath(input);
    const inside = segment(input.campaign) + "/" + name;
    await confined(this.root, inside);
    return { campaign: input.campaign, path: name, hostPath: path.join(this.config.campaignRoot, inside) };
  }
  async read(input: {campaign: string; path: string}) {
    const location = await this.locate(input);
    return { ...location, text: await textAt(path.join(this.root, input.campaign, location.path)) };
  }
  async write(input: Placement & { text: string; expectedText?: string }) {
    const location = await this.locate(input);
    if (Buffer.byteLength(input.text) > textLimit) throw new Error("Text exceeds 1 MiB.");
    const file = await confined(this.root, input.campaign + "/" + location.path, true);
    return exclusive(file, async () => {
      const temp = path.join(path.dirname(file), ".concordium-" + randomUUID());
      await writeFile(temp, input.text, { flag: "wx", mode: 0o600 });
      try {
        if (input.expectedText === undefined) await link(temp, file);
        else {
          if (await textAt(file) !== input.expectedText) throw new Error("File changed. Read before editing.");
          await rename(temp, file);
        }
      } finally { await rm(temp, {force:true}); }
      return location;
    });
  }
  async list({campaign, directory, query = ""}: {campaign: string; directory?: string; query?: string}) {
    const base = await confined(this.root, [segment(campaign),directory && relative(directory)].filter(Boolean).join("/"));
    const files: string[] = [];
    async function visit(dir: string, prefix: string) {
      for (const f of await readdir(dir, { withFileTypes: true })) {
        if (f.name.startsWith(".") || f.isSymbolicLink()) continue;
        const name = path.posix.join(prefix, f.name);
        if (f.isDirectory()) await visit(path.join(dir, f.name), name);
        else if (f.isFile() && name.toLowerCase().includes(query.toLowerCase())) files.push(name);
      }
    }
    await visit(base, directory ?? "");
    return { campaign, files: files.sort() };
  }
}
