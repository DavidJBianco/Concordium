import { z } from "zod";
import { createWriteStream } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { ZipFile } from "yazl";
import { openPromise } from "yauzl";
import type { CampaignWorkspace } from "./campaign-files.js";
import { confined, missing, relative, segment } from "./campaign-paths.js";
import { digest } from "./asset-store.js";
import { prepareAdventure, sha, version } from "./publication-plan.js";

export const publicationRequest = z.strictObject({
  campaign: z.string(),
  adventure: z.string().describe("Folder name under adventures/"),
  operation: z.enum(["review", "build"]),
  version: version.optional(),
  rebuildCurrent: z.boolean().optional().describe("Rebuild the explicitly selected current personal version with identical published content."),
  reviewDigest: z.string().optional(),
  approved: z.boolean().optional(),
  acceptWarnings: z.boolean().optional(),
});
type Request = z.infer<typeof publicationRequest>;
const hashes = z.record(z.string(), z.string());
const receipt = z.object({
  id: z.string(),
  system: z.string(),
  version,
  sha256: z.string(),
  sources: hashes,
  files: hashes,
  documentIds: z.array(z.string()),
});
const historyName = "notes/publication/foundry-history.json";
const changeName = "notes/publication/CHANGELOG.md";
const directory = "dist/foundry",
  pack = "packs/adventure";
const lock = new Set<string>();
const serialize = (obj: unknown) => JSON.stringify(obj, null, 2) + "\n";
const optional = async (file: string) =>
  readFile(file, "utf8").catch((e) => {
    if (!missing(e)) throw e;
    return "";
  });
const exists = async (p: string) =>
  lstat(p).then(
    () => true,
    (e) => {
      if (!missing(e)) throw e;
      return false;
    },
  );

async function fingerprint(root: string, prefix = "", result = new Map<string, string>()) {
  for (const d of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    const name = relative(prefix + d.name);
    if (d.isDirectory()) await fingerprint(root, name + "/", result);
    else if (d.isFile()) result.set(name, await digest(path.join(root, name)));
    else throw Error("Unexpected file type in generated output: " + name);
  }
  return Object.fromEntries(result);
}
async function review(root: string, input: Request) {
  const history = await optional(await confined(root, historyName));
  const entries = z.array(receipt.passthrough()).parse(JSON.parse(history || "[]"));
  const last = entries.at(-1);
  const prepared = await prepareAdventure(root, last?.id);
  const { id, plan, inventory, assets, sources, refs, warnings, dependencies, links } = prepared;
  if (last && last.system !== plan.system)
    throw Error("Use a separate adventure folder for a different game system.");
  const output = await confined(root, directory);
  const present = await exists(output);
  if (present && (!last || !isDeepStrictEqual(await fingerprint(output), last.files)))
    throw Error(
      "Unmanaged or changed dist/foundry files. Reconcile them with the editable sources or move them aside before rebuilding.",
    );
  const readme = await optional(await confined(root, "README.md"));
  const log = await optional(await confined(root, changeName));
  const changed = Array.from(new Set([...Object.keys(last?.sources ?? {}), ...Object.keys(sources)])).filter(
    (k) => sources[k] !== last?.sources[k],
  );
  const previousRefs = new Set(last?.documentIds),
    currentRefs = new Set(refs);
  const added = refs.filter((r) => !previousRefs.has(r));
  const removed = last?.documentIds.filter((r) => !currentRefs.has(r)) ?? [];
  const [major, minor, patch] = (last?.version ?? "0.0.0").split(".").map(Number);
  const suggested = !last
    ? "1.0.0"
    : removed.length
      ? major + 1 + ".0.0"
      : added.length
        ? [major, minor + 1, 0].join(".")
        : [major, minor, patch + 1].join(".");
  const release = version.parse(input.version ?? suggested);
  if (input.rebuildCurrent) {
    if (!last || input.version !== last.version)
      throw Error("A rebuild must explicitly select the current personal version.");
    const sameMedia = assets.size === Object.keys(last.files).filter(k => k.startsWith("assets/")).length
      && [...assets.keys()].every(k => sources[k] === last.files["assets/" + k]);
    if (!sameMedia || sha(serialize(prepared.adventure)) !== last.files["documents/adventure.json"]
      || sha(serialize(moduleManifest(prepared, release))) !== last.files["module.json"])
      throw Error("Published content changed. Review a newer version instead.");
  } else if (last && release.localeCompare(last.version, "en", { numeric: true }) <= 0)
    throw Error("Choose a version newer than " + last.version);
  if (removed.length) warnings.push("Removed or renamed IDs can leave earlier documents in an existing world.");
  const zip = id + ".zip";
  const summary = {
    id,
    title: plan.title,
    system: plan.system,
    version: release,
    suggested,
    previous: last?.version,
    rebuildCurrent: !!input.rebuildCurrent,
    path: "adventures/" + input.adventure + "/" + directory + "/" + zip,
    inventory,
    assets: [...assets.keys()],
    dependencies,
    warnings,
    changed,
    added,
    removed,
    links,
    pages: prepared.docs.journal.map((j) => ({
      name: j.name,
      pages: j.pages.map((p: { name: string }) => p.name),
    })),
    placements: prepared.docs.scenes.map((s) => ({
      scene: s.name,
      tokens: (s.tokens ?? []).map((t: { name?: string; actorId: string; hidden?: boolean }) => ({
        name: t.name,
        actorId: t.actorId,
        hidden: !!t.hidden,
      })),
    })),
    changes: plan.changes,
    validation: "offline only",
    audience: "personal use",
    target: "Foundry 14.371",
  };
  const reviewDigest = sha(
    serialize([input.campaign, summary, sources, prepared.adventure, history, log, readme, present]),
  );
  return { prepared, entries, output, readme, log, present, zip, summary: { ...summary, reviewDigest } };
}
type Review = Awaited<ReturnType<typeof review>>;

// Read back the archive, including its actual LevelDB data, independently of the staging directory.
async function archive(stage: string, out: string, current: Review) {
  const file = path.join(out, current.zip);
  const files = await fingerprint(out);
  const zip = new ZipFile();
  const writing = pipeline(zip.outputStream, createWriteStream(file, { flags: "wx", mode: 0o600 }));
  for (const name of Object.keys(files).sort())
    if (!name.startsWith("documents/")) zip.addFile(path.join(out, name), name);
  zip.end();
  await writing;
  const copy = path.join(stage, "verify");
  const checked = await openPromise(file, {
    autoClose: false,
    lazyEntries: true,
    strictFileNames: true,
    validateEntrySizes: true,
  });
  try {
    const pending = new Set(Object.keys(files).filter((n) => !n.startsWith("documents/")));
    for await (const e of checked.eachEntry()) {
      const name = relative(e.fileName);
      if (!pending.delete(name)) throw Error("Unexpected ZIP entry " + name);
      const dest = path.join(copy, name);
      await mkdir(path.dirname(dest), { recursive: true });
      await pipeline(await checked.openReadStreamPromise(e), createWriteStream(dest, { flags: "wx" }));
      if ((await digest(dest)) !== files[name]) throw Error("Corrupt ZIP entry " + name);
    }
    if (pending.size) throw Error("Incomplete ZIP.");
  } finally {
    await checked.close();
  }
  const { extractPack } = await import("@foundryvtt/foundryvtt-cli");
  const extract = path.join(stage, "extracted");
  await extractPack(path.join(copy, pack), extract, {
    omitVolatile: false,
    transformName: () => "adventure.json",
  });
  const actual = JSON.parse(await readFile(path.join(extract, "adventure.json"), "utf8"));
  if (!isDeepStrictEqual(actual, current.prepared.adventure)) throw Error("Adventure changed during packing.");
  files[current.zip] = await digest(file);
  return files;
}

function moduleManifest(prepared: Awaited<ReturnType<typeof prepareAdventure>>, release: string) {
  const { plan, id, dependencies, adventure } = prepared;
  return {
    id,
    title: plan.title,
    version: release,
    description: adventure.description,
    authors: plan.author ? [{ name: plan.author }] : [],
    compatibility: { minimum: "14", maximum: "14" },
    relationships: {
      systems: [{ id: plan.system, type: "system" }],
      requires: dependencies.map((id) => ({ id, type: "module" })),
    },
    packs: [
      {
        name: "adventure",
        label: plan.title,
        path: pack,
        type: "Adventure",
        system: plan.system,
        ownership: { PLAYER: "NONE", TRUSTED: "NONE", ASSISTANT: "NONE", GAMEMASTER: "OWNER" },
      },
    ],
  };
}

async function assemble(stage: string, current: Review) {
  const {
    summary: s,
    prepared: { plan, assets, adventure },
  } = current;
  const out = path.join(stage, "edition");
  const docs = path.join(out, "documents");
  await mkdir(docs, { recursive: true });
  for (const [name, file] of assets) {
    const dest = path.join(out, "assets", name);
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(file, dest);
    if ((await digest(dest)) !== current.prepared.sources[name]) throw Error("Changed asset " + name);
  }
  const manifest = moduleManifest(current.prepared, s.version);
  await writeFile(path.join(out, "module.json"), serialize(manifest));
  await writeFile(path.join(docs, "adventure.json"), serialize(adventure));
  await writeFile(
    path.join(out, "INSTALL.txt"),
    [
      s.title + " · " + s.version,
      "Personal use · Foundry VTT 14 · " + s.system,
      "With Foundry stopped, extract the ZIP into Data/modules/" + s.id + "/ so module.json is directly inside.",
      ...s.dependencies.map((d) => "Requires module " + d + "."),
      "Enable the module in a fresh world. Open its Adventure compendium and import " + s.title + ".",
      "Keep this module installed for its media. Open the GM journal " + s.inventory.journal[0] + ".",
      "Reimporting can overwrite matching IDs. Back up an existing world and check for collisions first.",
      plan.author,
      plan.copyright,
      plan.credits,
    ]
      .filter(Boolean)
      .join("\n") + "\n",
  );
  const { compilePack } = await import("@foundryvtt/foundryvtt-cli");
  await compilePack(docs, path.join(out, pack));
  for (const name of ["LOG", "LOCK", "LOG.old"]) await rm(path.join(out, pack, name), { force: true });
  return archive(stage, out, current);
}

async function publish(root: string, input: Request, current: Review) {
  const { summary: s, output, present, log, readme, entries, prepared } = current;
  const stage = await mkdtemp(path.join(root, ".publication-"));
  let retain = false;
  try {
    const files = await assemble(stage, current);
    const date = new Date().toISOString();
    const record = {
      ...s,
      date,
      files,
      sha256: files[current.zip],
      sources: prepared.sources,
      documentIds: prepared.refs,
    };
    const destination = "](dist/foundry/" + current.zip + ")";
    const link = "[Foundry adventure module" + destination;
    const description =
      s.changes || (!entries.length ? "Initial personal edition." : "Rebuilt from the reviewed sources.");
    const nextLog =
      (log || "# Publication changelog\n").trimEnd() +
      "\n\n## " +
      s.version +
      (s.rebuildCurrent ? " · Rebuild" : "") +
      " · " +
      date.slice(0, 10) +
      "\n\n" +
      description +
      "\n\n- Offline checks passed. Native installation untested.\n" +
      "- ZIP SHA-256 \x60" +
      record.sha256 +
      "\x60\n" +
      "- Documents added " +
      s.added.length +
      ", removed " +
      s.removed.length +
      ".\n" +
      (entries.length && s.changed.length
        ? "- Changed inputs — " + s.changed.map((f) => "\x60" + f + "\x60").join(", ") + "\n"
        : "") +
      s.warnings.map((w) => "- Accepted warning — " + w + "\n").join("");
    const filesToUpdate: Record<string, string> = {
      [historyName]: serialize([...entries, record]),
      [changeName]: nextLog,
    };
    if (!readme.includes(destination))
      filesToUpdate["README.md"] = (readme || "# " + s.title + "\n").trimEnd() + "\n\n- " + link + "\n";
    const replacements = [{ dest: output, newFile: path.join(stage, "edition"), present }];
    for (const [name, content] of Object.entries(filesToUpdate)) {
      const dest = await confined(root, name);
      const newFile = path.join(stage, path.basename(name));
      await writeFile(newFile, content, { flag: "wx", mode: 0o600 });
      replacements.push({ dest, newFile, present: await exists(dest) });
    }
    await confined(root, directory, true);
    if ((await review(root, input)).summary.reviewDigest !== s.reviewDigest)
      throw Error("Publication changed during build. Review again.");
    const rollback: Array<() => Promise<void>> = [];
    try {
      for (const [i, r] of replacements.entries()) {
        if (r.present) {
          const old = path.join(stage, "previous-" + i);
          await rename(r.dest, old);
          rollback.push(() => rename(old, r.dest));
        }
        await rename(r.newFile, r.dest);
        rollback.push(() => rename(r.dest, r.newFile));
      }
    } catch (error) {
      try {
        for (const undo of rollback.reverse()) await undo();
      } catch {
        retain = true;
        throw Error(
          "Publication status unknown. Inspect the recovery files in " +
            path.basename(stage) +
            " before retrying.",
        );
      }
      throw error;
    }
    return { ...s, sha256: record.sha256, validation: "offline verified", changelog: changeName };
  } finally {
    if (!retain) await rm(stage, { recursive: true, force: true });
  }
}

export async function publishAdventure(ws: CampaignWorkspace, input: Request) {
  const root = await confined(ws.root, segment(input.campaign) + "/adventures/" + segment(input.adventure));
  const current = await review(root, input);
  if (input.operation === "review") return current.summary;
  if (!input.approved || current.summary.reviewDigest !== input.reviewDigest)
    throw Error(
      "Review the current inventory and obtain GM approval before building. The review digest must match.",
    );
  if (current.summary.warnings.length && !input.acceptWarnings)
    throw Error("Resolve the publication warnings or obtain GM acceptance.");
  if (lock.has(root)) throw Error("Another publication is in progress.");
  lock.add(root);
  try {
    return await publish(root, input, current);
  } finally {
    lock.delete(root);
  }
}
