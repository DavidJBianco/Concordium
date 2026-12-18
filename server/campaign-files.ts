import { isLocalSessionSource } from "../shared/session-sources.mjs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, stat, writeFile, rename, link, mkdtemp, rm } from "node:fs/promises";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { confined, filePath, folders, missing, relative, segment, validateConfig, type Placement, type Target } from "./campaign-paths.js";
export { validateConfig } from "./campaign-paths.js";

const execute = promisify(execFile);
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
async function localHash(file: string) {
  const info = await stat(file).catch(e => { if (!missing(e)) throw e; });
  if (!info) return null;
  if (!info.isFile()) throw new Error("Expected a regular file.");
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export interface Transfer { target: string; direction: "upload"|"download"; paths: string[]; apply?: boolean; downloadDirectory?: string }
export class CampaignWorkspace {
  readonly config: ReturnType<typeof validateConfig>;
  constructor(config: unknown, readonly root: string, readonly rcloneConfig?: string) {
    this.config = validateConfig(config);
    if (!path.isAbsolute(root)) throw new Error("Campaign root must be absolute.");
  }
  target(name: string) {
    const t = this.config.targets[name];
    if (!t) throw new Error("Unknown campaign target.");
    return t;
  }
  async context(campaign: string) {
    const p = await confined(this.root, segment(campaign) + "/AGENTS.md");
    const instructions = await textAt(p).catch(e => { if (!missing(e)) throw e; return null; });
    return { campaign, instructions, folders, targets: Object.keys(this.config.targets).filter(n => this.target(n).campaign === campaign) };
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
  private remote(t: Target, suffix: string) {
    if (!t.remote) throw new Error("Configure a remote for legacy rclone transfers.");
    return t.remote + ":" + [t.dataRoot, suffix].filter(Boolean).join("/");
  }
  private args(args: string[]) {
    if (!this.rcloneConfig) throw new Error("Configure rcloneConfig and restart campaign workspace.");
    return ["--config", this.rcloneConfig, "--retries", "1", "--low-level-retries", "1", ...args];
  }
  private async run(args: string[]) {
    return (await execute("rclone", this.args(args), {maxBuffer: 16 * 1024 * 1024})).stdout;
  }
  private async checkRoot(t: Target) {
    const data = JSON.parse(await this.run(["lsjson","--stat",this.remote(t, "") + (t.dataRoot ? "/" : "")]));
    if (!data?.IsDir) throw new Error("Remote dataRoot must be a directory.");
  }
  private async info(remote: string) {
    try { return JSON.parse(await this.run(["lsjson", "--stat", remote])); }
    catch (e) {
      if ([3,4].includes((e as {code:number}).code)) return null;
      throw e;
    }
  }
  async remoteFiles({target, directory}: {target:string; directory?:string}) {
    const t = this.target(target);
    await this.checkRoot(t);
    const remote = this.remote(t, path.posix.join(t.directory, directory ? relative(directory) : "")) + "/";
    if (!await this.info(remote)) return {target, files: []};
    const rows: {Path:string}[] = JSON.parse(await this.run(["lsjson","--recursive","--files-only",remote]));
    return {target, files: rows.map(row=>path.posix.join(directory ?? "",row.Path)).sort()};
  }
  private async remoteHash(remote: string) {
    const info = await this.info(remote);
    if (!info) return null;
    if (info.IsDir) throw new Error("Remote destination is a directory.");
    const child = spawn("rclone", this.args(["cat", remote]), {stdio:["ignore","pipe","ignore"]});
    const hash = createHash("sha256");
    child.stdout.on("data", chunk => hash.update(chunk));
    await new Promise<void>((resolve,reject)=>{
      child.once("error",reject);
      child.once("close",code => code === 0 ? resolve() : reject(new Error("Could not verify remote file bytes.")));
    });
    return hash.digest("hex");
  }
  private async upload(file: string, remote: string, expectedHash: string) {
    try {
      await this.run(["copyto", "--ignore-existing", "--header-upload", "If-None-Match: *", file, remote]);
      return await this.remoteHash(remote) === expectedHash ? "copied" : "unknown";
    } catch {
      // The backend may have accepted the write even if rclone lost its reply.
      return "unknown";
    }
  }

  private async download(localName: string, remote: string, expectedHash: string) {
    const file = await confined(this.root, localName, true);
    const temp = await mkdtemp(path.join(path.dirname(file), ".concordium-"));
    try {
      const copy = path.join(temp, "download");
      await this.run(["copyto", remote, copy]);
      if (await localHash(copy) !== expectedHash) return "conflict";
      try {
        await link(copy, file);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") return "conflict";
        throw error;
      }
      return "copied";
    } finally {
      await rm(temp, {recursive: true, force: true});
    }
  }

  async transfer(input: Transfer) {
    const target = this.target(input.target);
    const uploading = input.direction === "upload";
    if (uploading && input.downloadDirectory !== undefined) throw new Error("downloadDirectory is for downloads only.");
    const names = input.paths.map(relative);
    if (uploading && names.some(isLocalSessionSource))
      throw new Error("Session recordings and transcripts are local-only. Remove them from the upload selection.");
    if (!names.length || new Set(names).size !== names.length) throw new Error("Choose distinct files.");
    const prefix = input.downloadDirectory === undefined ? "" : relative(input.downloadDirectory) + "/";
    const results = [];
    let stopped = false;
    await this.checkRoot(target);
    for (const name of names) {
      const foundryPath = target.directory + "/" + name;
      const item = {path: name, foundryPath, localPath: prefix + name};
      if (stopped) {
        results.push({...item, status: "not_started"});
        continue;
      }
      try {
        const localName = target.campaign + "/" + item.localPath;
        const file = await confined(this.root, localName);
        const remote = this.remote(target, foundryPath);
        const status = await exclusive(uploading ? remote : file, async () => {
          const [local, hosted] = await Promise.all([localHash(file), this.remoteHash(remote)]);
          const [source, destination] = uploading ? [local, hosted] : [hosted, local];
          if (source === null) return "missing_source";
          if (source === destination) return "identical";
          if (destination !== null) return "conflict";
          if (!input.apply) return "would_copy";
          return uploading ? this.upload(file, remote, source) : this.download(localName, remote, source);
        });
        results.push({...item, status});
        stopped = status === "unknown";
      } catch (error) {
        results.push({...item, status: "failed", error: error instanceof Error ? error.message : "Transfer failed."});
        stopped = true;
      }
    }
    return { target: input.target, campaign: target.campaign, direction: input.direction, results };
  }
}
