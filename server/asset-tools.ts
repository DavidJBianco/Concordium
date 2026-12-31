import type { ServerActivity } from "./activity.js";
import type { McpServer } from "@modelcontextprotocol/server";
import { randomUUID, createHash } from "node:crypto";
import { copyFile, constants, mkdtemp, rm, stat } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { z } from "zod";
import { FoundryBridge, targetContext, DeliveryError } from "./foundry-bridge.js";
import type { CampaignWorkspace } from "./campaign-files.js";
import { confined, missing, segment } from "./campaign-paths.js";
import {
  Bucket,
  GM,
  Picker,
  assetPath,
  media,
  digest,
  checkSize,
  type Store,
  type Info,
} from "./asset-store.js";
import { publicRoot, matchesLibrary, type SharedLibrary, type StorageConfig } from "./storage-config.js";
import type { DependencyScan } from "../shared/assets.js";
import { foundryAssetPath, parseAssetReference } from "../shared/asset-path.js";
import { archiveDir, archives, backup, unpack } from "./asset-archives.js";
import { copyShared, listShared, sharedRoot, sharedSource } from "./shared-assets.js";

const name = z.string().min(1).max(1024);
const base = z.object({ campaign: name.optional() });
const review = z.string().min(1).optional();
const choices = new Map<
  string,
  { gm: GM; scope: string; transfer: string; target: string; expires: number; file?: string; dir?: string }
>();
const locks = new Set<string>();
const token = (...values: unknown[]) => createHash("sha256").update(JSON.stringify(values)).digest("hex");
async function locked<T>(key: string, run: () => Promise<T>) {
  if (locks.has(key)) throw new Error("Operation in progress. Inspect the result before retrying.");
  locks.add(key);
  try {
    return await run();
  } finally {
    locks.delete(key);
  }
}
async function scratch<T>(fn: (dir: string) => Promise<T>) {
  const dir = await mkdtemp(path.join(tmpdir(), "concordium-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
function required<T>(value: T | undefined, message: string): T {
  if (!value) throw new Error(message);
  return value;
}
function problem(error: unknown) {
  if (error instanceof DeliveryError) return { status: error.outcome, message: error.message };
  if (error && typeof error === "object" && ("$metadata" in error || "request" in error))
    return {
      status: "error",
      message: "Storage request failed: " + (error instanceof Error ? error.name : "unknown"),
    };
  return { status: "error", message: error instanceof Error ? error.message : "Operation failed" };
}
export function allowsImage(storage: Record<string, StorageConfig> | undefined, ref: string, required?: SharedLibrary) {
  if (!ref.startsWith("https://")) return true;
  const campaign = targetContext.getStore()?.campaign;
  for (const [key, c] of Object.entries(storage ?? {})) {
    if (required && !matchesLibrary(required, c)) continue;
    if (c.provider !== "s3" || (campaign && key !== campaign)) continue;
    const root = publicRoot(c);
    if (ref.startsWith(root) && new URL(ref).href === ref && !/[?#]/.test(ref)) {
      try {
        assetPath(decodeURIComponent(ref.slice(root.length)));
        return true;
      } catch {
        return false;
      }
    }
  }
  return false;
}
class Context {
  gm?: GM;
  campaign: string;
  config: StorageConfig;
  private readonly session: number;
  constructor(
    readonly bridge: FoundryBridge,
    readonly backups: string,
    readonly ws: CampaignWorkspace,
    campaign?: string,
    readonly signal?: AbortSignal,
    readonly progress?: (progress: number, total: number, message: string) => Promise<void>,
    localOnly = false,
  ) {
    this.session = bridge.session;
    const bound = targetContext.getStore()?.campaign;
    if (bound && campaign && campaign !== bound) throw new Error("Wrong campaign for this endpoint");
    const storage = ws.config.storage;
    const required = localOnly ? undefined : bridge.library;
    if (required?.provider === "filepicker") {
      this.campaign = segment(bound ?? campaign ?? "default");
      const local = storage[this.campaign];
      this.config = local?.provider === "filepicker" ? local : required;
      return;
    }
    const names = Object.keys(storage).filter(k => !required || matchesLibrary(required, storage[k]));
    if (!bound && !campaign && names.length > 1)
      throw new Error("Specify the campaign for this asset library.");
    this.campaign = segment(bound ?? campaign ?? names[0] ?? "default");
    this.config = Object.hasOwn(storage, this.campaign) ? storage[this.campaign] : { provider: "filepicker" };
    if (required && !matchesLibrary(required, this.config))
      throw new DeliveryError("Open Storage in Concordium and connect this world’s shared bucket.", "not_started");
  }
  async connect() {
    if (this.bridge.session !== this.session)
      throw new DeliveryError("The GM connection changed. Reopen the intended world.", "not_started");
    const gm = (this.gm ??= await GM.connect(this.bridge));
    const targets = Object.values(this.ws.config.targets).filter((t) => t.campaign === this.campaign);
    if (
      targets.length &&
      !targets.some(
        (t) =>
          t.world === gm.world &&
          t.origin === (targetContext.getStore()?.origin ?? this.bridge.defaultOrigin),
      )
    )
      throw new Error("Connect the configured campaign world.");
    return gm;
  }
  async store(): Promise<Store> {
    if (this.config.provider !== "s3") return new Picker(await this.connect(), this.config);
    const bucket = new Bucket(this.config);
    // A bulk operation may span multiple requests. Never start the next one
    // under a different pairing or after a world storage change.
    bucket.client.middlewareStack.add(next => async args => {
      if (this.session !== this.bridge.session)
        throw new DeliveryError("The GM connection changed. Check the files before continuing.", "not_started");
      this.bridge.assetScope?.();
      return next(args);
    }, { step: "initialize", name: "checkWorldLibrary" });
    return bucket;
  }
  scope() {
    return token(targetContext.getStore(), this.campaign, this.gm?.world, this.gm?.session);
  }
  async local(key: string, parents = false) {
    return confined(this.ws.root, this.campaign + "/" + key, parents);
  }
  async scan(source?: string, replacements?: Record<string, string>, packs?: string[], scene?: string) {
    const gm = await this.connect();
    return gm.send({ action: "asset_scan", world: gm.world, source, replacements, packs, scene });
  }
}
async function read(store: Store, key: string, dir: string) {
  const file = path.join(dir, randomUUID());
  const info = await store.get(assetPath(key), file);
  return { file, info: { ...info, sha256: await digest(file) } };
}
async function existing(store: Store, key: string, dir: string) {
  return (await store.info(key)) ? (await read(store, key, dir)).info : null;
}
async function storeFile(
  store: Store,
  key: string,
  file: string,
  before: Info | null,
  dir: string,
  hash: string,
) {
  return locked(store.root + key, async () => {
    const current = await store.info(key);
    if (!!current !== !!before || current?.etag !== before?.etag || current?.version !== before?.version)
      throw new Error("Destination changed. Review again.");
    if ((await digest(file)) !== hash) throw new Error("Source changed. Review again.");
    try {
      const saved = await store.put(key, file, before);
      const { info } = await read(store, saved.path, dir);
      if (info.sha256 !== hash) throw new Error();
      return { ...info, reference: saved.reference, previousVersion: before?.version };
    } catch {
      throw new DeliveryError(
        "Write unconfirmed. Inspect " + key + " and verify its hash before retrying.",
        "unknown",
      );
    }
  });
}
async function upload(c: Context, store: Store, key: string, file: string, dir: string, approved?: string) {
  media(assetPath(key));
  const size = (await stat(file)).size;
  checkSize(size, c.config.maxBytes);
  const sha256 = await digest(file);
  const before = await existing(store, key, dir);
  if (before?.sha256 === sha256) return { status: "reused", ...before };
  const warn = !!c.config.warnBytes && size > c.config.warnBytes;
  const versioning = before ? await store.versioning() : undefined;
  const id = token(c.scope(), store.root, key, sha256, before, versioning);
  if ((before || warn) && (approved !== id || (before && !store.remove)))
    return {
      status: "review",
      path: key,
      size,
      sha256,
      before,
      versioning,
      review: id,
      choices: before && !store.remove ? ["rename", "skip"] : ["confirm", "rename", "skip"],
      warning: [
        warn ? "Above configured warning size." : "",
        before ? "All users of this URL will see the replacement." : "",
        before && versioning !== "Enabled" ? "No verified native rollback." : "",
      ]
        .join(" ")
        .trim(),
    };
  return { status: "uploaded", ...(await storeFile(store, key, file, before, dir, sha256)) };
}
async function expireChoice(id: string) {
  const item = choices.get(id);
  choices.delete(id);
  if (item?.dir) await rm(item.dir, { recursive: true, force: true });
  if (item) await item.gm.io({ op: "release", transfer: item.transfer }).catch(() => {});
}
const uploadSchema = base.extend({
  localPath: name.optional(),
  destination: name.optional(),
  requestId: name.optional(),
  cancel: z.boolean().optional(),
  review,
});
async function uploadInput(c: Context, i: z.infer<typeof uploadSchema>, dir: string) {
  const store = await c.store();
  if (i.localPath) {
    if (i.requestId || i.cancel) throw new Error("Choose a local path or a pending selection.");
    if (media(i.localPath) !== media(i.destination ?? i.localPath))
      throw new Error("Asset types must match.");
    const file = await c.local(assetPath(i.localPath));
    const info = await stat(file);
    if (!info.isFile()) throw new Error("Expected a local file");
    checkSize(info.size, c.config.maxBytes);
    const staged = path.join(dir, randomUUID());
    await copyFile(file, staged, constants.COPYFILE_EXCL);
    return upload(c, store, i.destination ?? i.localPath, staged, dir, i.review);
  }
  const gm = await c.connect();
  if (!i.requestId) {
    if (i.cancel) throw new Error("Specify the pending request ID.");
    const target = assetPath(required(i.destination, "Specify the destination filename."));
    media(target);
    const { transfer } = await gm.io({
      op: "choose",
      destination: store.root + target,
      maxBytes: c.config.maxBytes,
    });
    const requestId = randomUUID();
    choices.set(requestId, {
      gm,
      scope: c.scope(),
      transfer: String(transfer),
      target,
      expires: Date.now() + 600000,
    });
    setTimeout(() => void expireChoice(requestId), 600000).unref();
    return { status: "pending", requestId, world: gm.world, destination: store.root + target };
  }
  const id = i.requestId;
  const item = required(choices.get(id), "Unknown or expired file request");
  if (
    item.scope !== c.scope() ||
    item.expires < Date.now() ||
    (i.destination && item.target !== i.destination)
  )
    throw new Error("Request context changed. Select the file again.");
  return locked(id, async () => {
    if (i.cancel) {
      await expireChoice(id);
      return { status: "cancelled" };
    }
    if (!item.file) {
      const state = await gm.io({ op: "status", transfer: item.transfer });
      if (state.status !== "ready") {
        if (state.status !== "pending") await expireChoice(id);
        return { status: state.status };
      }
      if (media(segment(String(state.name))) !== media(item.target))
        throw new Error("Selected file type does not match the destination.");
      item.dir = await mkdtemp(path.join(tmpdir(), "concordium-choice-"));
      const file = path.join(item.dir, "upload");
      await gm.receive(item.transfer, Number(state.size), file, c.config.maxBytes);
      item.file = file;
    }
    const result = await upload(c, store, item.target, item.file, dir, i.review);
    if (result.status !== "review") await expireChoice(id);
    return result;
  });
}
const manageSchema = base.extend({
  operation: z.enum([
    "list_shared",
    "copy_shared",
    "capabilities",
    "list",
    "stat",
    "download",
    "folder",
    "copy",
    "move",
    "rename",
    "delete",
  ]),
  path: name.optional(),
  destination: name.optional(),
  query: z.string().optional(),
  offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(500).default(100),
  review,
  packs: z.array(name).optional(),
});
async function manage(c: Context, i: z.infer<typeof manageSchema>, dir: string) {
  const op = i.operation;
  if (op === "list_shared") return listShared(await sharedRoot(c.ws), i);
  if (op === "copy_shared") {
    const campaign = required(i.campaign, "Specify the destination campaign.");
    const source = required(i.path, "Specify the shared asset path.");
    const destination = required(i.destination, "Specify a new campaign-relative destination.");
    const { file, size, sha256 } = await sharedSource(await sharedRoot(c.ws), source, destination);
    const target = await c.local(destination);
    const details = { campaign, source, destination, size, sha256 };
    const review = token(op, file, target, details);
    if (!i.review) return { status: "review", ...details, review };
    if (i.review !== review) throw new Error("Shared file or destination changed. Review again.");
    await copyShared(file, await c.local(destination, true), sha256);
    return { status: "copied", ...details };
  }
  const store = await c.store();
  if (op === "move" || op === "rename") {
    await c.connect();
    c.bridge.require?.("asset_scan", "asset_repair");
  }
  if (op === "capabilities") {
    let pickerAccess = "connected";
    if (c.config.provider === "s3") {
      pickerAccess = "unverified";
      try {
        const gm = await c.connect();
        if (gm.inventory) {
          const { bucket, prefix } = c.config;
          const probe = await gm.send({ action: "asset_picker_access", world: gm.world, bucket, prefix });
          pickerAccess = probe.access === "readable" ? "readable" : "unavailable";
        }
      } catch {
        /* A failed picker probe does not disable verified bucket access. */
      }
    }
    return {
      campaign: c.campaign,
      provider: c.config.provider,
      root: store.root,
      world: c.gm?.world,
      workspace: true,
      delete: !!store.remove,
      versioning: await store.versioning(),
      warnBytes: c.config.warnBytes,
      maxBytes: c.config.maxBytes,
      pickerAccess,
    };
  }
  if (op === "list") {
    const files = (await store.list(i.path ?? "")).filter((key) =>
      key.toLowerCase().includes((i.query ?? "").toLowerCase()),
    );
    return { total: files.length, files: files.slice(i.offset, i.offset + i.limit) };
  }
  const key = assetPath(required(i.path, "Specify path"));
  if (op === "folder") {
    await store.folder(key);
    return { status: "created", path: key };
  }
  const { file, info } = await read(store, key, dir);
  if (op === "stat") return info;
  if (op === "download") {
    const id = token(c.scope(), op, info, i.destination);
    if (c.config.warnBytes && (info.size ?? 0) > c.config.warnBytes && i.review !== id)
      return { status: "review", warning: "Above configured warning size.", info, review: id };
    if (i.destination) {
      await copyFile(file, await c.local(assetPath(i.destination), true), constants.COPYFILE_EXCL);
      return { ...info, localPath: i.destination };
    }
    return {
      ...info,
      ...(await (await c.connect()).transmit(file, "campaign-assets-" + c.gm!.world + "/" + key, true)),
    };
  }
  if (i.destination && media(i.destination) !== media(key)) throw new Error("Asset types must match.");
  if (op === "copy")
    return upload(c, store, required(i.destination, "Specify destination"), file, dir, i.review);
  const deleting = op === "delete";
  if (deleting && !store.remove) throw new Error("FilePicker does not support deletion.");
  const dest = deleting ? undefined : assetPath(required(i.destination, "Specify destination"));
  if (dest === key) throw new Error("Choose a different destination");
  const scan = await c.scan(info.reference, undefined, i.packs);
  const blocked = deleting && ["confirmed", "possible", "errors"].some((k) => (scan[k] as unknown[]).length);
  const before = dest ? await existing(store, dest, dir) : null;
  const id = token(c.scope(), op, info, dest, before, scan);
  if (blocked || (before && before.sha256 !== info.sha256) || i.review !== id)
    return {
      status: blocked ? "in_use" : before && before.sha256 !== info.sha256 ? "choose_another_path" : "review",
      source: info,
      destination: dest,
      scan,
      review: id,
      originalRetained: !deleting,
    };
  if (deleting) {
    await locked(store.root + key, async () => {
      const current = await store.info(key);
      if (!current || current.etag !== info.etag || current.version !== info.version)
        throw new Error("File changed");
      try {
        await store.remove!(info);
      } catch {
        throw new DeliveryError("Inspect before retrying delete.", "unknown");
      }
    });
    if (await store.info(key)) throw new DeliveryError("Deletion unconfirmed. Inspect the file.", "unknown");
    return { status: "deleted", path: key };
  }
  const saved = before ?? (await storeFile(store, dest!, file, null, dir, info.sha256));
  return {
    status: "copied",
    originalRetained: true,
    saved,
    references: await prepare(
      c,
      { [info.reference]: saved.reference },
      i.packs,
      new Map([[saved.reference, info.sha256]]),
    ),
  };
}

const pending = new Map<
  string,
  {
    destinations: Record<string, string>;
    scope: string;
    replacements: Record<string, string>;
    packs?: string[];
    expires: number;
  }
>();
async function verifyTargets(c: Context, replacements: Record<string, string>) {
  const store = await c.store();
  const targets: Record<string, string> = {};
  for (const ref of new Set(Object.values(replacements))) {
    if (!ref.startsWith(store.root)) throw new Error("Destination outside the managed library.");
    const path = assetPath(decodeURIComponent(ref.slice(store.root.length)));
    media(path);
    targets[ref] = await scratch(async (dir) => (await read(store, path, dir)).info.sha256);
  }
  return targets;
}
async function prepare(
  c: Context,
  replacements: Record<string, string>,
  packs?: string[],
  expected?: Map<string, string>,
) {
  const destinations = await verifyTargets(c, replacements);
  if (expected)
    for (const [ref, hash] of expected) {
      if (destinations[ref] !== hash)
        throw new Error("Destination changed after copying. Inspect before repairing links.");
    }
  const scan = await c.scan(undefined, replacements, packs);
  if (typeof scan.review === "string") {
    const id = scan.review;
    pending.set(id, { destinations, scope: c.scope(), replacements, packs, expires: Date.now() + 1800000 });
    setTimeout(() => pending.delete(id), 1800000).unref();
  }
  return { ...scan, replacements };
}
// A copy verifies bytes only. Keep the reference review and post-write scan
// separate so an incomplete scan can never be reported as a clean migration.
function referenceSummary(scans: Record<string, unknown>[], changes?: Record<string, unknown>) {
  const rows = (name: string) => scans.flatMap(s => Array.isArray(s[name]) ? s[name] : []);
  const confirmed = rows("confirmed"), possible = rows("possible").length;
  const locked = confirmed.filter(use => use.locked).length;
  const unchecked = new Set(rows("unchecked")).size;
  const errors = new Set(rows("errors")).size + scans.filter(s => !Array.isArray(s.confirmed)).length;
  const results = Array.isArray(changes?.results) ? changes.results : [];
  const count = (status: string) => results.filter(r => r.status === status).length;
  const conflicts = count("conflict"), unknown = count("unknown");
  const status = !changes && confirmed.length > locked ? "pending_review" :
    unknown ? "unknown" : conflicts || confirmed.length || possible ? "unresolved" :
    errors || unchecked ? "partial" : "clear_in_scanned_scope";
  return { status, updated: count("updated"), undone: count("undone"), conflicts, unknown,
    confirmed: confirmed.length, possible, locked, unchecked, errors };
}
const refsSchema = base.extend({
  operation: z.enum(["readiness", "scan", "preview", "apply", "undo"]),
  source: name.optional(),
  destination: name.optional(),
  packs: z.array(name).optional(),
  review,
});
async function references(c: Context, i: z.infer<typeof refsSchema>) {
  if (i.operation === "readiness") {
    const gm = await c.connect();
    c.bridge.require?.("asset_readiness");
    return gm.send({ action: "asset_scan", world: gm.world, readiness: true, packs: i.packs });
  }
  if (i.operation === "scan")
    return c.scan(required(i.source, "Specify the exact asset reference"), undefined, i.packs);
  if (i.operation === "preview") {
    await c.connect();
    c.bridge.require?.("asset_scan", "asset_repair");
    const source = parseAssetReference(required(i.source, "Specify the original reference"),
      targetContext.getStore()?.origin ?? c.bridge.defaultOrigin);
    if (source.reason) throw new Error("Manual link review required (" + source.reason + ").");
    const store = await c.store();
    const info = required(
      (await store.info(assetPath(required(i.destination, "Specify the destination path")))) ?? undefined,
      "Destination unavailable.",
    );
    return prepare(c, { [source.path]: info.reference }, i.packs);
  }
  const gm = await c.connect();
  c.bridge.require?.("asset_scan", "asset_repair");
  const id = required(i.review, "Preview first.");
  const state = required(pending.get(id), "Review expired. Rescan first.");
  if (state.scope !== c.scope() || Date.now() > state.expires)
    throw new Error("Review expired or target changed.");
  const undo = i.operation === "undo";
  if (!undo && token(await verifyTargets(c, state.replacements)) !== token(state.destinations))
    throw new Error("Destination changed. Preview again.");
  const changes = await gm.send({ action: "asset_repair", world: gm.world, review: id, undo });
  const remaining = [];
  for (const src of new Set(undo ? Object.values(state.replacements) : Object.keys(state.replacements))) {
    try {
      remaining.push({ source: src, scan: await c.scan(src, undefined, state.packs) });
    } catch (error) {
      remaining.push({ source: src, scan: { error: problem(error) } });
      break;
    }
  }
  return { changes, remaining, referenceSummary: referenceSummary(remaining.map(r => r.scan), changes),
    originalRetained: true };
}
const migrateSchema = base.extend({
  scene: name.optional(),
  paths: z.array(name).optional(),
  directory: name.optional(),
  review,
  packs: z.array(name).optional(),
});
async function migrate(c: Context, i: z.infer<typeof migrateSchema>, dir: string) {
  if (c.config.provider !== "s3") throw new Error("Choose a configured S3 campaign.");
  const gm = await c.connect();
  c.bridge.require?.("asset_scan", "asset_repair", "asset_readiness");
  const src = new Picker(gm, c.config, true),
    store = await c.store();
  const found = i.scene ? await c.scan(undefined, undefined, undefined, i.scene) : undefined;
  const origin = targetContext.getStore()?.origin ?? c.bridge.defaultOrigin;
  const requested = (i.paths ?? []).map(ref => foundryAssetPath(ref, origin));
  const paths = [...new Set([...requested, ...((found?.sceneAssets ?? []) as string[])])];
  if (!paths.length) throw new Error("Specify Foundry data paths or a scene with assets");
  type Staged = Awaited<ReturnType<typeof read>> & {
    dest: string;
    before: Awaited<ReturnType<typeof existing>>;
    scan: Record<string, unknown>;
  };
  const staged: Staged[] = [],
    skipped: string[] = [];
  const checked = new Set<string>();
  let progress = 0;
  const total = paths.length * 2 + 1;
  for (const source of paths) {
    c.signal?.throwIfAborted();
    await c.progress?.(++progress, total, "Checking source and destination");
    if (/^(?:[a-z]+:|\/\/)/i.test(source) || /[?#*{}]/.test(source)) {
      skipped.push(source.split(/[?#]/, 1)[0]);
      continue;
    }
    try {
      const decoded = decodeURI(source).replace(/^\//, "");
      if (/^(worlds|config|logs|backups|modules|systems|icons|fonts|ui|scripts)\//i.test(decoded) ||
          /[*{}]/.test(decoded)) {
        skipped.push(source);
        continue;
      }
      const key = assetPath(decoded);
      if (checked.has(key)) continue;
      checked.add(key);
      media(key);
      const root = "campaign-assets-" + gm.world + "/";
      const dest = assetPath(
        (i.directory ? i.directory + "/" : "") + (key.startsWith(root) ? key.slice(root.length) : key),
      );
      const { file, info } = await read(src, key, dir);
      const before = await existing(store, dest, dir);
      const scan = await c.scan(info.reference, undefined, i.packs);
      staged.push({ file, info, dest, before, scan });
    } catch (error) {
      return {
        status: "incomplete",
        phase: "inspect",
        failed: source,
        error: problem(error),
        checked: staged.map((s) => s.info.path),
        originalRetained: true,
        retry: "No writes in this request. Inspect the source, then run the preview again.",
      };
    }
  }
  if (!staged.length) return { status: "skipped", skipped, originalRetained: true };
  const preview = staged.map(({ file, ...rest }) => rest);
  const id = token(c.scope(), store.root, preview, skipped);
  const conflict =
    staged.some(({ before, info }) => before && before.sha256 !== info.sha256) ||
    new Set(staged.map((s) => s.dest)).size !== staged.length;
  if (conflict || i.review !== id)
    return { status: conflict ? "choose_another_directory" : "review", preview, skipped, review: id };
  const replacements: Record<string, string> = {};
  const expected = new Map<string, string>();
  const results: { source: string; destination: string; sha256: string; status: string }[] = [];
  const fileSummary = () => ({
    copied: results.filter(r => r.status === "copied").length,
    reused: results.filter(r => r.status === "reused").length,
    skipped: skipped.length, unverified: staged.length - results.length,
  });
  const partial = (phase: string, index: number, error: unknown) => ({
    status: "incomplete",
    phase,
    fileSummary: fileSummary(),
    referenceSummary: { status: "not_started", updated: 0 },
    results,
    skipped,
    originalRetained: true,
    failed: staged[index]?.dest,
    notStarted: staged.slice(index + 1).map((s) => s.dest),
    error: problem(error),
    retry:
      "Inspect any unconfirmed destination. Repeat the original preview without review. Identical files will be reused. No document changes were sent.",
  });
  for (const [idx, { file, info, dest, before }] of staged.entries()) {
    try {
      c.signal?.throwIfAborted();
      if (c.bridge.session !== gm.session) throw new Error("GM session changed.");
      const saved = before
        ? await existing(store, dest, dir)
        : await storeFile(store, dest, file, null, dir, info.sha256);
      if (!saved || saved.sha256 !== info.sha256) throw new Error("Destination changed. Review again.");
      expected.set(saved.reference, info.sha256);
      replacements[info.reference] = saved.reference;
      results.push({
        source: info.path,
        destination: saved.path,
        sha256: saved.sha256,
        status: before ? "reused" : "copied",
      });
      await c.progress?.(++progress, total, "Verified " + saved.path);
    } catch (error) {
      return partial("copy", idx, error);
    }
  }
  try {
    c.signal?.throwIfAborted();
    const references = await prepare(c, replacements, i.packs, expected);
    await c.progress?.(total, total, "Reference review ready");
    return { status: "copied", fileSummary: fileSummary(), referenceSummary: referenceSummary([references]),
      results, replacements, originalRetained: true, skipped, references };
  } catch (error) {
    return partial("references", staged.length, error);
  }
}
const restoreSchema = base.extend({
  archive: name,
  scope: z.enum(["workspace", "assets"]).default("assets"),
  file: name.optional(),
  directory: name.optional(),
  destination: name.optional(),
  review,
  packs: z.array(name).optional(),
});
async function restore(c: Context, i: z.infer<typeof restoreSchema>, dir: string) {
  const local = i.scope === "workspace";
  const store = local ? undefined : await c.store();
  const archive = await confined(await archiveDir(c.backups, c.campaign), segment(i.archive));
  const { manifest, files } = await unpack(archive, c.campaign, dir, i, c.config.maxBytes);
  async function inspect(key: string) {
    if (store) return existing(store, key, dir);
    try {
      return { sha256: await digest(await c.local(key)) };
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
  }
  const steps = [];
  for (const item of files) {
    const key = (i.destination ? assetPath(i.destination) + "/" : "") + item.path;
    if (!local) media(assetPath(key));
    const current = await inspect(key);
    const ext = path.posix.extname(key);
    const dest =
      current && current.sha256 !== item.sha256
        ? key.slice(0, key.length - ext.length) + "-restored-" + item.sha256.slice(0, 12) + ext
        : key;
    const before = dest === key ? current : await inspect(dest);
    if (before && before.sha256 !== item.sha256) throw new Error("Restore name already in use: " + dest);
    steps.push({
      source: item.path,
      dest,
      sha256: item.sha256,
      previous: current?.sha256,
      status: before ? "reuse" : dest !== key ? "rename" : "restore",
    });
  }
  if (new Set(steps.map((s) => s.dest)).size !== steps.length)
    throw new Error("Conflicting restore destinations");
  const id = token(c.scope(), store?.root, i.archive, i.scope, steps, manifest);
  if (id !== i.review)
    return {
      status: "review",
      review: id,
      steps,
      omissions: manifest.omissions,
      destination: store?.root ?? "local workspace",
    };
  if (store instanceof Picker && steps.some((step, index) =>
    files[index].reference && files[index].reference !== encodeURI(store.root + step.dest)))
    c.bridge.require?.("asset_scan", "asset_repair");
  const expected = new Map<string, string>();
  const replacements: Record<string, string> = {},
    results = [];
  for (const [idx, item] of files.entries()) {
    const step = steps[idx],
      dest = step.dest;
    try {
      if (store) {
        const saved =
          step.status === "reuse"
            ? await existing(store, dest, dir)
            : await storeFile(store, dest, item.staged, null, dir, item.sha256);
        if (!saved || saved.sha256 !== item.sha256) throw new Error("Destination changed.");
        if (item.reference && item.reference !== saved.reference) {
          expected.set(saved.reference, item.sha256);
          replacements[item.reference] = saved.reference;
        }
        results.push({ ...step, reference: saved.reference });
      } else {
        if (step.status !== "reuse")
          await copyFile(item.staged, await c.local(dest, true), constants.COPYFILE_EXCL);
        if ((await digest(await c.local(dest))) !== item.sha256) throw new Error("Local verification failed");
        results.push(step);
      }
    } catch (error) {
      return { status: "incomplete", results, failed: step, error: problem(error), replacements };
    }
  }
  const refs = Object.keys(replacements).length
    ? await prepare(c, replacements, i.packs, expected).catch((error) => ({
        status: "reconnect_and_preview",
        error: problem(error),
      }))
    : undefined;
  return { status: "restored", results, replacements, references: refs };
}

const backupSchema = base.extend({
  operation: z.enum(["create", "list", "download", "verify"]),
  archive: name.optional(),
  includeWorkspace: z.boolean().default(false),
  packs: z.array(name).optional(),
});
async function archive(c: Context, i: z.infer<typeof backupSchema>, dir: string) {
  if (i.operation === "list") return { archives: await archives(c.backups, c.campaign) };
  if (i.operation === "create") {
    const store = await c.store();
    let scan: DependencyScan | undefined;
    try {
      const gm = await c.connect();
      if (gm.inventory)
        scan = (await gm.send({
          action: "asset_scan",
          inventory: true,
          world: gm.world,
          packs: i.packs,
        })) as DependencyScan;
    } catch {
      /* Archive a standalone bucket even if world inspection is unavailable. */
    }
    return backup(
      c.backups,
      store,
      c.campaign,
      dir,
      i.includeWorkspace ? c.ws : undefined,
      scan,
    );
  }
  const name = segment(required(i.archive, "Specify an archive"));
  const file = await confined(await archiveDir(c.backups, c.campaign), name);
  const { manifest } = await unpack(file, c.campaign, dir);
  if (i.operation === "verify") return { verified: true, manifest, sha256: await digest(file) };
  if (manifest.files.some((f) => f.scope === "workspace"))
    throw new Error("Keep workspace archives local. Retrieve the ZIP from the private backup directory.");
  const gm = await c.connect();
  return gm.transmit(file, "campaign-assets-" + gm.world + "/" + name, true);
}
export function registerAssetTools(
  server: McpServer,
  bridge: FoundryBridge,
  { backups, activity, workspace: ws }: {
    activity?: ServerActivity;
    backups: string;
    workspace: CampaignWorkspace;
  },
) {
  function tool<S extends z.ZodObject>(
    name: string,
    description: string,
    schema: S,
    execute: (c: Context, input: z.infer<S>, dir: string) => Promise<unknown>,
  ) {
    server.registerTool(
      name,
      { description, inputSchema: schema.safeExtend({ worldContext: z.string().describe("Required for live assets. Copy from describe_capabilities.").optional() }) as z.ZodObject },
      async (input: unknown, ctx) => {
        try {
          const { worldContext, ...args } = input as Record<string, unknown>;
          const i = schema.parse(args);
          const req = ctx?.mcpReq;
          const progressToken = req?._meta?.progressToken;
          const readiness = name === "asset_references" && (i as { operation: string }).operation === "readiness";
          const shared = name === "asset_library" && ["list_shared", "copy_shared"].includes((i as { operation: string }).operation);
          const withoutLibrary = shared || readiness || (name === "asset_backup" && ["list", "verify"].includes((i as { operation: string }).operation))
            || (name === "restore_assets" && (i as { scope: string }).scope === "workspace");
          if (!withoutLibrary || readiness) bridge.checkContext?.(worldContext);
          if (!withoutLibrary) bridge.assetScope?.();
          const c = new Context(
            bridge,
            backups,
            ws,
            (i as { campaign?: string }).campaign ?? (readiness ? targetContext.getStore()?.campaign ?? "default" : undefined),
            req?.signal,
            async (progress, total, message) => {
              if (progressToken !== undefined)
                await req
                  .notify({
                    method: "notifications/progress",
                    params: { progressToken, progress, total, message },
                  })
                  .catch(() => {});
            },
            withoutLibrary,
          );
          const run = () => scratch((dir) => execute(c, i, dir));
          const result = await (activity ? activity.track(run) : run());
          return {
            content: [{ type: "text" as const, text: JSON.stringify(result) }],
            structuredContent: result as Record<string, unknown>,
          };
        } catch (e) {
          const error = problem(e);
          return {
            isError: true,
            content: [{ type: "text" as const, text: JSON.stringify(error) }],
            structuredContent: error,
          };
        }
      },
    );
  }
  tool(
    "asset_library",
    "Offline list_shared searches workspace Assets by path or query. For copy_shared supply campaign, shared path and new campaign-relative destination, then repeat with review after GM confirmation. For the live library list recursively, hash with stat, download to a new local destination or the GM browser. Move, rename and delete require a reviewed preview. Moves retain originals and return a reference review.",
    manageSchema,
    manage,
  );
  tool(
    "upload_campaign_asset",
    "Upload a workspace localPath or omit it to request a GM file selection for a destination. Poll with requestId. On conflict ask before passing review, choose a new name or skip.",
    uploadSchema,
    uploadInput,
  );
  tool(
    "asset_references",
    "Use readiness before migration to report supported, unresolved, excluded and unscanned references without copying files. Scan an exact saved source URL or Foundry path. Preview repairs to a library destination. Apply or undo by review ID after GM approval. Specify packs for full compendium scans.",
    refsSchema,
    references,
  );
  tool(
    "migrate_assets",
    "Preview moving a scene's assets or specific Foundry data paths to S3. Confirm with review to copy, then approve asset_references separately. On interruption preview again to verify and reuse completed copies.",
    migrateSchema,
    migrate,
  );
  tool(
    "asset_backup",
    "Create, list, verify or download private asset archives. Create reports outside dependencies from the connected world and optional packs. Workspace files optional and local only. World backups are separate in Foundry Setup.",
    backupSchema,
    archive,
  );
  tool(
    "restore_assets",
    "Preview archive recovery by file, directory or complete library. Confirm with review. Conflicts preserve both versions. Approve any reference repairs separately.",
    restoreSchema,
    restore,
  );
}
