import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, stat, link, unlink, readdir, copyFile, constants } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { text } from "node:stream/consumers";
import { ZipFile } from "yazl";
import { openPromise, type Entry } from "yauzl";
import { z } from "zod";
import { confined, relative, segment } from "./campaign-paths.js";
import { assetPath, checkSize, digest, type Store } from "./asset-store.js";
import type { CampaignWorkspace } from "./campaign-files.js";

import type { DependencyScan } from "../shared/assets.js";

const dependencySchema = z.object({
  status: z.enum(["unavailable", "scanned", "partial"]),
  world: z.string().optional(),
  errors: z.array(z.string()),
  unchecked: z.array(z.string()),
  truncated: z.boolean(),
  findings: z.array(
    z.object({
      reference: z.string(),
      uuid: z.string(),
      field: z.string(),
      locked: z.boolean(),
      reason: z.enum(["external", "not_archived", "pattern"]),
    }),
  ),
});

function reportDependencies(
  scan: DependencyScan | undefined,
  root: string,
  files: Manifest["files"],
): z.infer<typeof dependencySchema> {
  if (!scan) return { status: "unavailable", errors: [], unchecked: [], truncated: false, findings: [] };
  const prefix = decodeURI(root);
  const saved = new Set(files.flatMap((f) => (f.reference ? [decodeURI(f.reference)] : [])));
  const findings: z.infer<typeof dependencySchema>["findings"] = [];
  for (const use of scan.uses) {
    if (saved.has(use.reference)) continue;
    const reason = /[*{}]/.test(use.reference)
      ? "pattern"
      : use.reference.startsWith(prefix)
        ? "not_archived"
        : "external";
    findings.push({ ...use, reason });
  }
  const { world, errors, unchecked, truncated } = scan;
  return {
    world,
    errors,
    unchecked,
    truncated,
    findings,
    status: errors.length || truncated || unchecked.length ? "partial" : "scanned",
  };
}
const manifestSchema = z.object({
  format: z.literal(1),
  campaign: z.string(),
  library: z.string(),
  created: z.string(),
  files: z.array(
    z.object({
      scope: z.enum(["assets", "workspace"]),
      path: z.string(),
      size: z.number().int().nonnegative(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      reference: z.string().optional(),
      version: z.string().optional(),
    }),
  ),
  omissions: z.array(z.string()),
  dependencies: dependencySchema.optional(),
  consistency: z
    .object({
      checkedAt: z.string(),
      method: z.enum(["sha256", "provider_metadata", "mixed"]),
      changed: z.array(z.string()),
      unreadable: z.array(z.string()),
    })
    .optional(),
});
type Manifest = z.infer<typeof manifestSchema>;
export type Selection = { scope: "assets" | "workspace"; file?: string; directory?: string };
export async function archiveDir(campaign: string) {
  const root = process.env.CONCORDIUM_BACKUPS;
  if (!root || !path.isAbsolute(root)) throw new Error("Configure a private CONCORDIUM_BACKUPS directory.");
  const local = process.env.CONCORDIUM_CAMPAIGN_ROOT;
  if (local && (root === local || root.startsWith(local + "/")))
    throw new Error("Keep backups outside the campaign root.");
  await mkdir(root, { recursive: true, mode: 0o700 });
  const dir = await confined(root, segment(campaign));
  await mkdir(dir, { recursive: true, mode: 0o700 });
  return dir;
}
export async function archives(campaign: string) {
  return (await readdir(await archiveDir(campaign)))
    .filter((s) => s.endsWith(".zip"))
    .sort()
    .reverse();
}
export async function unpack(
  file: string,
  campaign: string,
  temp: string,
  selection?: Selection,
  max?: number,
) {
  const zip = await openPromise(file, {
    autoClose: false,
    lazyEntries: true,
    strictFileNames: true,
    validateEntrySizes: true,
  });
  const entries = new Map<string, Entry>();
  try {
    for await (const e of zip.eachEntry()) {
      const mode = (e.externalFileAttributes >>> 16) & 0o170000;
      if (entries.has(e.fileName) || (mode && mode !== 0o100000) || e.isEncrypted())
        throw new Error("Unsafe ZIP entry");
      entries.set(relative(e.fileName), e);
    }
    const index = entries.get("manifest.json");
    if (!index || index.uncompressedSize > 32 * 1024 * 1024) throw new Error("Invalid manifest");
    entries.delete("manifest.json");
    const manifest = manifestSchema.parse(JSON.parse(await text(await zip.openReadStreamPromise(index))));
    if (manifest.campaign !== campaign) throw new Error("Wrong campaign archive");
    if (selection?.file && selection.directory) throw new Error("Select either a file or a directory.");
    const files = [];
    for (const item of manifest.files) {
      const name = item.scope + "/" + (item.scope === "assets" ? assetPath(item.path) : relative(item.path));
      const e = entries.get(name);
      if (!e || e.uncompressedSize !== item.size) throw new Error("Manifest mismatch for " + name);
      entries.delete(name);
      if (
        selection &&
        (selection.scope !== item.scope ||
          (selection.file && selection.file !== item.path) ||
          (selection.directory && !item.path.startsWith(relative(selection.directory) + "/")))
      )
        continue;
      checkSize(item.size, max);
      const staged = path.join(temp, randomUUID());
      await pipeline(
        await zip.openReadStreamPromise(e),
        createWriteStream(staged, { flags: "wx", mode: 0o600 }),
      );
      if ((await digest(staged)) !== item.sha256) throw new Error("Hash mismatch for " + name);
      files.push({ ...item, staged });
    }
    if (entries.size) throw new Error("ZIP contains unlisted data");
    if (selection && !files.length) throw new Error("Selection did not match any archived files.");
    return { manifest, files };
  } finally {
    zip.close();
  }
}
export async function backup(
  store: Store,
  campaign: string,
  temp: string,
  workspace?: CampaignWorkspace,
  scan?: DependencyScan,
) {
  const dir = await archiveDir(campaign),
    created = new Date().toISOString();
  const name = created.replace(/[:.]/g, "-") + "-" + randomUUID() + ".zip";
  const staging = path.join(dir, name + ".partial");
  const zip = new ZipFile();
  const manifest: Manifest = { format: 1, campaign, library: store.root, created, files: [], omissions: [] };
  const assets = await store.list("");
  const localFiles = async () => (workspace ? (await workspace.list({ campaign, query: "" })).files : []);
  const local = await localFiles();
  const changed: string[] = [],
    unreadable: string[] = [];
  const captured: { item: Manifest["files"][number]; file: string; etag?: string }[] = [];
  for (const scope of ["assets", "workspace"] as const) {
    for (const key of scope === "assets" ? assets : local) {
      const file = path.join(temp, randomUUID());
      try {
        let reference, version, etag;
        if (scope === "assets") {
          const info = await store.get(key, file);
          ({ reference, version, etag } = info);
        } else {
          const source = await confined(workspace!.root, campaign + "/" + key);
          if (
            [process.env.CONCORDIUM_CONFIG, process.env.CONCORDIUM_RCLONE_CONFIG].includes(source) ||
            /(^|\/)(config\.json|rclone\.conf|[^/]+\.(pem|key|bak)|worlds|backups)(\/|$)/i.test(key)
          ) {
            manifest.omissions.push(scope + "/" + key);
            continue;
          }
          await copyFile(source, file, constants.COPYFILE_EXCL);
        }
        const size = (await stat(file)).size;
        captured.push({
          item: { scope, path: key, reference, version, size, sha256: await digest(file) },
          file,
          etag,
        });
      } catch {
        unreadable.push(scope + "/" + key);
      }
    }
  }
  // Validate after the last capture. A listing alone misses a same-name replacement.
  let hashes = false,
    metadata = false;
  for (const { item, file, etag } of captured) {
    const name = item.scope + "/" + item.path;
    let matches: boolean;
    try {
      if (item.scope === "workspace") {
        hashes = true;
        matches = item.sha256 === (await digest(await confined(workspace!.root, campaign + "/" + item.path)));
      } else if (etag || item.version) {
        metadata = true;
        const after = await store.info(item.path);
        matches = !!after && after.etag === etag && after.version === item.version;
      } else {
        hashes = true;
        const check = path.join(temp, randomUUID());
        try {
          await store.get(item.path, check);
          matches = (await digest(check)) === item.sha256;
        } finally {
          await unlink(check).catch(() => {});
        }
      }
    } catch {
      unreadable.push(name);
      continue;
    }
    if (!matches) {
      changed.push(name);
      continue;
    }
    manifest.files.push(item);
    zip.addFile(file, name, { compress: false });
  }
  for (const [scope, before, after] of [
    ["assets", assets, await store.list("")],
    ["workspace", local, await localFiles()],
  ] as const) {
    const old = new Set(before),
      current = new Set(after);
    for (const key of new Set([...old, ...current])) {
      if (old.has(key) !== current.has(key)) changed.push(scope + "/" + key);
    }
  }
  manifest.consistency = {
    checkedAt: new Date().toISOString(),
    method: metadata ? (hashes ? "mixed" : "provider_metadata") : "sha256",
    changed: [...new Set(changed)],
    unreadable,
  };
  manifest.omissions = [...new Set([...manifest.omissions, ...changed, ...unreadable])];
  manifest.dependencies = reportDependencies(scan, store.root, manifest.files);
  zip.addBuffer(Buffer.from(JSON.stringify(manifest)), "manifest.json");
  try {
    const output = createWriteStream(staging, { flags: "wx", mode: 0o600 });
    zip.on("error", (e) => output.destroy(e));
    const finished = pipeline(zip.outputStream, output);
    zip.end();
    await finished;
    await unpack(staging, campaign, temp);
    await link(staging, path.join(dir, name));
    return {
      archive: name,
      created,
      verified: true,
      complete: !manifest.omissions.length,
      files: manifest.files.length,
      omissions: manifest.omissions,
      consistency: manifest.consistency,
      dependencies: manifest.dependencies,
      sha256: await digest(staging),
    };
  } finally {
    await unlink(staging).catch(() => {});
  }
}
