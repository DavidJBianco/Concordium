import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { lookup } from "mime-types";
import {
  S3Client,
  HeadObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  GetBucketVersioningCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { isLocalSessionSource } from "../shared/session-sources.mjs";
import type { AssetCommand } from "../shared/assets.js";
import { relative } from "./campaign-paths.js";
import { publicRoot, type S3Config, type StorageConfig } from "./storage-config.js";
import { FoundryBridge, DeliveryError } from "./foundry-bridge.js";

export function assetPath(value: string) {
  const name = relative(value);
  if (/["<>]/.test(name)) throw new Error("Unsafe asset filename.");
  if (isLocalSessionSource(name) || /^(worlds|config|logs|backups)\//i.test(name))
    throw new Error("Private or restricted path.");
  return name;
}
export function media(name: string) {
  const type = lookup(name);
  if (
    !type ||
    !/\.(png|webp|jpe?g|bmp|gif|svg|avif|apng|tiff?|ico|mp3|ogg|oga|opus|wav|flac|aac|m4a|webm|mp4|ogv|m4v|mov|pdf|glb|gltf|usdz|json|txt|md|csv|woff2?|ttf|otf)$/i.test(
      name,
    )
  )
    throw new Error("Unsupported asset type");
  return type;
}
export function checkSize(n: number, max?: number) {
  if (!Number.isSafeInteger(n) || n < 0 || (max && n > max))
    throw new Error("Invalid size or configured byte limit exceeded.");
}
export async function digest(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
export type Info = {
  path: string;
  reference: string;
  size?: number;
  etag?: string;
  version?: string;
  mime?: string;
};
export interface Store {
  config: StorageConfig;
  root: string;
  list(dir: string): Promise<string[]>;
  info(key: string): Promise<Info | null>;
  get(key: string, to: string): Promise<Info>;
  put(key: string, from: string, before: Info | null): Promise<Info>;
  versioning(): Promise<string>;
  remove?(before: Info): Promise<void>;
  folder(dir: string): Promise<void>;
}
export function s3Client(c: S3Config) {
  return new S3Client({
    region: c.region,
    endpoint: c.endpoint,
    forcePathStyle: c.forcePathStyle,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    maxAttempts: 1,
  });
}
export class Bucket implements Store {
  readonly client: S3Client;
  readonly root: string;
  constructor(readonly config: S3Config) {
    this.client = s3Client(config);
    this.root = publicRoot(config);
  }
  private key(path: string) {
    return (this.config.prefix ? this.config.prefix + "/" : "") + (path ? assetPath(path) : "");
  }
  private params(path: string) {
    return { Bucket: this.config.bucket, Key: this.key(path) };
  }
  private ref(path: string) {
    return this.root + path.split("/").map(encodeURIComponent).join("/").replaceAll("'", "%27");
  }
  async list(dir: string) {
    const Prefix = this.key(dir) + (dir ? "/" : "");
    const files: string[] = [];
    let token: string | undefined;
    do {
      const r = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix, ContinuationToken: token }),
      );
      for (const item of r.Contents ?? []) {
        if (!item.Key?.startsWith(Prefix)) throw new Error("Invalid listing");
        if (!item.Key.endsWith("/")) files.push(assetPath(item.Key.slice(this.key("").length)));
      }
      token = r.NextContinuationToken;
      if (r.IsTruncated && !token) throw new Error("Incomplete listing");
    } while (token);
    return files.sort();
  }
  async folder(dir: string) {
    const p = this.params(dir);
    await this.client.send(new PutObjectCommand({ ...p, Key: p.Key + "/", Body: "", IfNoneMatch: "*" }));
  }
  async versioning() {
    try {
      return (
        (await this.client.send(new GetBucketVersioningCommand({ Bucket: this.config.bucket }))).Status ??
        "Disabled"
      );
    } catch {
      return "Unknown";
    }
  }
  async info(path: string) {
    try {
      const h = await this.client.send(new HeadObjectCommand(this.params(path)));
      return {
        path,
        reference: this.ref(path),
        size: h.ContentLength,
        etag: h.ETag,
        version: h.VersionId,
        mime: h.ContentType,
      };
    } catch (e) {
      if (e instanceof Error && e.name === "NotFound") return null;
      // Prefix-restricted IAM may return 403 for an absent object. Confirm absence via a scoped listing.
      if (e instanceof Error && e.name === "Forbidden") {
        const prefix = this.key(path);
        const list = await this.client.send(
          new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: prefix, MaxKeys: 1 }),
        );
        if (!list.Contents?.some((i) => i.Key === prefix)) return null;
      }
      throw e;
    }
  }
  async get(path: string, to: string) {
    const res = await this.client.send(new GetObjectCommand(this.params(path)));
    const max = this.config.maxBytes;
    let size = 0;
    if (!res.Body) throw new Error("Empty response");
    await pipeline(
      res.Body as NodeJS.ReadableStream,
      new Transform({
        transform(chunk, _, cb) {
          size += chunk.length;
          if (max && size > max) return cb(new Error("Configured byte limit exceeded."));
          cb(null, chunk);
        },
      }),
      createWriteStream(to, { flags: "wx", mode: 0o600 }),
    );
    if (res.ContentLength !== undefined && res.ContentLength !== size) throw new Error("Incomplete download");
    return {
      path,
      reference: this.ref(path),
      size,
      version: res.VersionId,
      etag: res.ETag,
      mime: res.ContentType,
    };
  }
  async put(path: string, from: string, before: Info | null) {
    const size = (await stat(from)).size;
    checkSize(size, this.config.maxBytes);
    if (before && !before.etag) throw new Error("Cannot guard overwrite without an ETag.");
    const params = {
      ...this.params(path),
      ACL: this.config.objectPublicRead ? ("public-read" as const) : undefined,
      ContentType: media(path),
      ContentLength: size,
      Body: createReadStream(from),
      ...(before ? { IfMatch: before.etag } : { IfNoneMatch: "*" }),
    };
    const result =
      size < 32 * 1024 * 1024
        ? await this.client.send(new PutObjectCommand(params))
        : await new Upload({
            client: this.client,
            params,
            queueSize: 2,
            partSize: Math.max(8 * 1024 * 1024, Math.ceil(size / 9999)),
          }).done();
    return {
      path,
      reference: this.ref(path),
      size,
      version: result.VersionId,
      etag: result.ETag,
      mime: params.ContentType,
    };
  }
  async remove(before: Info) {
    if (!before.etag) throw new Error("Cannot guard deletion without an ETag.");
    await this.client.send(new DeleteObjectCommand({ ...this.params(before.path), IfMatch: before.etag }));
  }
}
type IO = Omit<Extract<AssetCommand, { action: "asset_io" }>, "action" | "world">;
export class GM {
  readonly session: number;
  constructor(
    readonly bridge: FoundryBridge,
    readonly world: string,
    session = bridge.session,
    readonly inventory = false,
  ) {
    this.session = session;
  }
  static async connect(bridge: FoundryBridge) {
    const session = bridge.session;
    const caps = await bridge.run({ action: "describe_capabilities" }, session);
    if (!("data" in caps) || !caps.data.isGM || typeof caps.data.world !== "string")
      throw new Error("Expected a connected GM.");
    if (caps.data.assetProtocol !== 1)
      throw new Error("Rebuild and reinstall the Concordium bridge to enable asset transfers.");
    return new GM(bridge, caps.data.world, session, caps.data.assetInventory === true && (bridge.supports?.("asset_inventory") ?? true));
  }
  async send(command: AssetCommand) {
    const reply = await this.bridge.run(command, this.session);
    if (!("data" in reply)) throw new Error("Unexpected asset response.");
    return reply.data;
  }
  io(r: IO) {
    return this.send({ ...r, action: "asset_io", world: this.world });
  }
  async receive(transfer: string, size: number, to: string, max?: number) {
    checkSize(size, max);
    const f = await open(to, "wx", 0o600);
    try {
      for (let offset = 0; offset < size; ) {
        const r = await this.io({ op: "chunk", transfer, offset });
        const data = Buffer.from(String(r.bytes), "base64");
        if (!data.length || offset + data.length > size) throw new Error("Invalid transfer size");
        await f.writeFile(data);
        offset += data.length;
      }
    } finally {
      await f.close();
      await this.io({ op: "release", transfer }).catch(() => {});
    }
  }
  async transmit(from: string, path: string, download = false) {
    const size = (await stat(from)).size;
    const { transfer } = (await this.io({
      op: "startWrite",
      path,
      mime: lookup(path) || "application/octet-stream",
    })) as { transfer: string };
    try {
      let offset = 0;
      for await (const chunk of createReadStream(from, { highWaterMark: 512 * 1024 })) {
        await this.io({ op: "append", transfer, offset, bytes: chunk.toString("base64") });
        offset += chunk.length;
      }
      return await this.io({ op: "finish", transfer, size, download });
    } finally {
      await this.io({ op: "release", transfer }).catch(() => {});
    }
  }
}
export class Picker implements Store {
  readonly root: string;
  constructor(
    readonly gm: GM,
    readonly config: StorageConfig = { provider: "filepicker" },
    readonly external = false,
  ) {
    gm.bridge.require?.("asset_io");
    this.root = external ? "" : "campaign-assets-" + gm.world + "/";
  }
  private full(path: string) {
    return this.root + assetPath(path);
  }
  async versioning() {
    return "Unavailable";
  }
  async folder(path: string) {
    await this.gm.io({ op: "folder", path: this.full(path) });
  }
  private async browse(dir: string) {
    const base = this.root + (dir ? assetPath(dir) + "/" : "");
    const r = await this.gm.io({ op: "list", path: base.slice(0, -1) });
    const parse = (list: unknown) =>
      (list as string[]).map((key) => {
        if (!key.startsWith(base) || key.slice(base.length).includes("/"))
          throw new Error("Unexpected directory entry.");
        return assetPath(key.slice(this.root.length));
      });
    return { files: parse(r.files), dirs: parse(r.dirs) };
  }
  async list(dir: string) {
    const todo = [dir],
      files: string[] = [];
    while (todo.length) {
      const entries = await this.browse(todo.pop()!);
      files.push(...entries.files);
      todo.push(...entries.dirs);
    }
    return files.sort();
  }
  async info(path: string) {
    const listing = await this.browse(path.split("/").slice(0, -1).join("/"));
    return listing.files.includes(path) ? { path, reference: encodeURI(this.full(path)) } : null;
  }
  async get(path: string, to: string) {
    const r = await this.gm.io({ op: "startRead", path: this.full(path), maxBytes: this.config.maxBytes });
    await this.gm.receive(String(r.transfer), Number(r.size), to, this.config.maxBytes);
    return {
      path,
      reference: encodeURI(this.full(path)),
      size: Number(r.size),
      mime: lookup(path) || undefined,
    };
  }
  async put(path: string, from: string, before: Info | null) {
    if (before || this.external) throw new Error("Choose a new FilePicker destination.");
    media(path);
    const r = await this.gm.transmit(from, this.full(path));
    if (typeof r.path !== "string" || !r.path.startsWith(this.root))
      throw new DeliveryError("Inspect the uploaded path.", "unknown");
    return { path: assetPath(r.path.slice(this.root.length)), reference: String(r.reference) };
  }
}
