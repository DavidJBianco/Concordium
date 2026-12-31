import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { posix } from "node:path";
import { marked } from "marked";
import { z } from "zod";
import { confined, relative, segment } from "./campaign-paths.js";
import { digest } from "./asset-store.js";

export const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const packageId = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_-]*$/)
  .max(100);
const label = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\r\n<>]+$/);
export const version = z.string().regex(/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/);
const planSchema = z.strictObject({
  title: label,
  system: packageId,
  id: packageId.optional(),
  markdown: z.string(),
  synopsis: z.string().max(5000).optional(),
  author: label.optional(),
  copyright: label.optional(),
  party: label.optional(),
  duration: label.optional(),
  cover: z.string().optional(),
  credits: z.string().max(16000).optional(),
  changes: z.string().max(2000).optional(),
  requires: z.array(packageId).default([]),
  warnings: z.array(label).default([]),
  required: z.array(z.string().min(1)).default([]),
  documents: z.record(z.string(), z.array(z.union([z.record(z.string(), z.unknown()), z.string()]))).default({}),
});
const collections: Record<string, string> = {
  actors: "Actor",
  items: "Item",
  scenes: "Scene",
  journal: "JournalEntry",
  folders: "Folder",
  playlists: "Playlist",
  tables: "RollTable",
  cards: "Cards",
  macros: "Macro",
};
const children: Record<string, string> = {
  pages: "JournalEntryPage",
  items: "Item",
  effects: "ActiveEffect",
  levels: "Level",
  tokens: "Token",
  lights: "AmbientLight",
  walls: "Wall",
  tiles: "Tile",
  drawings: "Drawing",
  sounds: "AmbientSound",
  regions: "Region",
  behaviors: "RegionBehavior",
  notes: "Note",
  results: "TableResult",
  cards: "Card",
  templates: "MeasuredTemplate",
};
// Only these typed embedded arrays are documents. Never interpret arbitrary system data as a collection.
const embedded: Record<string, string[]> = {
  Actor: ["items", "effects"],
  Item: ["effects"],
  JournalEntry: ["pages"],
  Playlist: ["sounds"],
  Scene: ["levels", "tokens", "lights", "walls", "tiles", "drawings", "sounds", "regions", "notes", "templates"],
  Region: ["behaviors"],
  RollTable: ["results"],
  Cards: ["cards"],
};
type Doc = Record<string, any>;
const html = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const media = /\.(?:avif|webp|png|jpe?g|gif|webm|mp4|m4v|ogg|opus|wav|mp3|flac|m4a|pdf)$/i;
const forbiddenPath =
  /^(dist|notes|foundry|recordings|transcripts)\/|(?:^|\/)(?:drafts|recordings|transcripts)\//i;

export async function prepareAdventure(root: string, previousId?: string) {
  const sources = new Map<string, string>(),
    assets = new Map<string, string>();
  const text = async (name: string) => {
    const file = await confined(root, name);
    const info = await stat(file);
    if (!info.isFile() || info.size > 32 * 1024 * 1024)
      throw Error("Expected a text source up to 32 MiB at " + name);
    const content = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await readFile(file));
    if (!content.trim()) throw Error("Empty publication source " + name);
    sources.set(name, sha(content));
    return content;
  };
  const parse = async (file: string) => {
    if (
      !file.endsWith(".json") ||
      /^(dist|foundry)\/|(^|\/)(drafts|sessions|transcripts|recordings)\//i.test(file)
    )
      throw Error("Use an approved JSON input outside generated or private session directories.");
    return JSON.parse(await text(file), (k, v) => {
      if (["__proto__", "prototype", "constructor", "_key"].includes(k)) throw Error("Reserved key " + k);
      return v;
    });
  };
  const plan = planSchema.parse(await parse("notes/publication/foundry.json"));
  if (!/\.md$/i.test(segment(plan.markdown)) || /^readme\.md$/i.test(plan.markdown))
    throw Error("Choose the published Markdown edition at the adventure root.");
  await text(plan.markdown);
  const slug = plan.title
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 65)
    .replace(/^-|-$/g, "");
  const id = packageId.parse(
    plan.id ??
      previousId ??
      (/^[a-z]/.test(slug) ? slug : "adventure-" + sha(plan.title).slice(0, 10)) + "-" + plan.system.toLowerCase(),
  );
  if (["concordium", "core", "world", plan.system.toLowerCase()].includes(id.toLowerCase()))
    throw Error("Choose a distinct module ID.");
  if (previousId && previousId !== id) throw Error("Changing module identity requires a separate edition.");
  const stable = (key: string) => sha(id + "/" + key).slice(0, 16);
  const warnings = new Set(plan.warnings),
    dependencies = new Set(plan.requires.filter((d) => d !== plan.system));
  const assetBase = "modules/" + id + "/assets/";
  const addAsset = async (name: string) => {
    relative(name);
    if (!media.test(name) || forbiddenPath.test(name) || /[#{}"'`]/.test(name))
      throw Error("Invalid publication asset " + name);
    if (!assets.has(name)) {
      const file = await confined(root, name);
      const info = await stat(file);
      if (!info.isFile() || !info.size) throw Error("Missing or empty asset " + name);
      sources.set(name, await digest(file));
      assets.set(name, file);
    }
    return assetBase + name;
  };
  const docs: Record<string, Doc[]> = {};
  for (const k of Object.keys(plan.documents))
    if (!Object.hasOwn(collections, k)) throw Error("Unsupported Adventure collection " + k);
  for (const k of Object.keys(collections)) {
    docs[k] = [];
    for (const entry of plan.documents[k] ?? []) {
      const d = typeof entry === "string" ? await parse(entry) : entry;
      if (!d || typeof d !== "object" || Array.isArray(d)) throw Error("Expected a document object in " + k);
      docs[k].push(d);
    }
  }
  if (!docs.journal.length)
    docs.journal.push({
      _id: stable("guide"),
      name: plan.title,
      pages: [{ _id: stable("opening"), type: "text", name: plan.title, sourceFile: plan.markdown }],
    });
  const paths = new Map<string, string>(),
    refs = new Set<string>(),
    inventory: Record<string, string[]> = {};
  const expand = (s: string) => s.replace(/\{\{id:([a-zA-Z0-9._-]+)\}\}/g, (_, k) => stable("key/" + k));
  function identify(d: Doc, type: string, parent: string, index: number) {
    if (!d || typeof d !== "object" || Array.isArray(d)) throw Error("Invalid " + type);
    if (!parent) {
      label.parse(d.name);
      if (["Actor", "Item", "Folder", "Macro", "Cards"].includes(type)) label.parse(d.type);
      if (type === "Macro" && d.type !== "chat")
        throw Error("Script macros cannot be included in a content-only publication.");
      if (type === "Actor" && !d.prototypeToken?.texture?.src)
        warnings.add("Check missing prototype token art for " + d.name + ".");
      if (type !== "Folder") d.ownership = { default: 0 };
      d._stats = { coreVersion: "14.371" };
      d.sort ??= (index + 1) * 100000;
    } else {
      delete d._stats;
      delete d.ownership;
    }
    if (type === "RegionBehavior" && ["executeScript", "executeMacro"].includes(d.type))
      throw Error("Script and macro region behaviors cannot be included in a content-only publication.");
    if (type === "JournalEntryPage") {
      label.parse(d.name);
      d.type ??= "text";
      d.sort ??= (index + 1) * 100000;
    }
    const scope = (parent ? parent + "." : "") + type + ".";
    d._id = d._id === undefined ? stable(scope + (d.name || index)) : expand(z.string().parse(d._id));
    const uuid = scope + d._id;
    if (!/^[a-zA-Z0-9]{16}$/.test(d._id) || refs.has(uuid))
      throw Error("Duplicate or invalid ID for " + uuid + ". Set a distinct stable _id.");
    refs.add(uuid);
    if (type === "JournalEntryPage" && d.sourceFile !== undefined) {
      const name = relative(d.sourceFile);
      if (forbiddenPath.test(name) || !/\.(?:md|html)$/i.test(name) || d.type !== "text")
        throw Error("Invalid page source " + name);
      if (paths.has(name)) throw Error("Ambiguous journal link target " + name);
      paths.set(name, uuid);
    }
    if (type === "JournalEntry" && !d.pages?.length) throw Error("Empty journal " + d.name);
    for (const k of embedded[type] ?? []) {
      if (d[k] === undefined) continue;
      if (!Array.isArray(d[k])) throw Error("Expected " + k + " array in " + uuid);
      d[k].forEach((c: Doc, i: number) =>
        identify(c, k === "sounds" && type === "Playlist" ? "PlaylistSound" : children[k], uuid, i),
      );
    }
  }
  for (const [k, list] of Object.entries(docs)) {
    inventory[k] = list.map((d, i) => {
      identify(d, collections[k], "", i);
      return d.name;
    });
  }

  const requireRef = (ref: string) => {
    if (ref.startsWith("Compendium.")) {
      const [, pkg, pack, ...rest] = ref.split(".");
      if (!pack || !rest.length) throw Error("Incomplete compendium reference " + ref);
      if (pkg !== plan.system) dependencies.add(packageId.parse(pkg));
    } else if (!refs.has(ref)) throw Error("Unresolved reference " + ref);
  };
  for (const ref of plan.required) requireRef(expand(ref));
  const links = new Set<string>();
  async function rewrite(s: string, field: string) {
    let value = expand(s);
    if (
      /(?:file:\/\/|\/Users\/|\/private\/|\/home\/|(?:^|["' (])(?:worlds|campaign-assets-[^/]+)\/)|<script\b|javascript:/i.test(
        value,
      )
    )
      throw Error("Remove private paths or active content in " + field);
    for (const match of value.matchAll(/\{\{asset:([^{}]+)\}\}/g)) {
      const asset = await addAsset(match[1]);
      value = value.replaceAll(match[0], () => asset);
    }
    for (const [, ref] of value.matchAll(/@UUID\[([^\]]+)\]/g)) {
      requireRef(ref.split("#")[0]);
      links.add(ref);
    }
    // Enriched HTML may store the only copy of a compendium reference in an attribute.
    for (const [, ref] of value.matchAll(/\bdata-uuid=["']([^"']+)["']/gi)) requireRef(ref.split("#")[0]);
    if (/^Compendium\./.test(value)) requireRef(value);
    if (/^(Actor|Item|Scene|JournalEntry|Playlist|RollTable|Cards|Macro)\.\w{16}(?:\.|$)/.test(value))
      requireRef(value);
    for (const [, legacy] of value.matchAll(/@Compendium\[([^\]]+)\]/g)) requireRef("Compendium." + legacy);
    for (const [, pkg] of value.matchAll(/(?:^|[("'=\s])modules\/([a-zA-Z0-9_-]+)\//g))
      if (pkg !== id) dependencies.add(packageId.parse(pkg));
    for (const [, sys] of value.matchAll(/(?:^|[("'=\s])systems\/([^/"']+)\//g))
      if (sys !== plan.system) throw Error("Wrong game system asset " + sys);
    if (value.includes("{{id:") || value.includes("{{asset:"))
      throw Error("Malformed publication reference in " + field);
    if (value && (["img", "src", "thumb", "icon"].includes(field) || (field === "path" && media.test(value)))) {
      if (value.startsWith(assetBase)) return addAsset(value.slice(assetBase.length));
      if (value.startsWith("modules/" + id + "/")) throw Error("Unresolved module media " + value);
      if (!/^(?:icons|ui|systems|modules)\//.test(value)) return addAsset(value);
      relative(value);
    }
    return value;
  }
  async function visit(d: Doc) {
    for (const [k, v] of Object.entries(d)) {
      if (typeof v === "string") d[k] = await rewrite(v, k);
      else if (v && typeof v === "object") await visit(v);
    }
  }
  for (const b of docs.journal)
    for (const p of b.pages) {
      if (p.type !== "text") {
        if (!p.src) throw Error("Missing page asset for " + p.name);
        continue;
      }
      const file = p.sourceFile;
      delete p.sourceFile;
      const markdown = file
        ? /\.md$/i.test(file)
        : p.text?.format === 2 || (p.text?.format === undefined && typeof p.text?.markdown === "string");
      let body = file ? await text(file) : markdown ? p.text?.markdown : p.text?.content;
      if (typeof body !== "string" || !body.trim()) throw Error("Missing text in " + p.name);
      // Rebase journal media before Markdown rendering, including paths relative to an individual page.
      for (const match of body.matchAll(
        /!\[[^\]]*\]\(([^)]+)\)|<(?:img|audio|video|source)\b[^>]*?\bsrc=["']([^"']+)["']/gi,
      )) {
        const raw = match[1] ?? match[2];
        if (raw.startsWith("{{asset:") || /^(?:modules|systems|ui|icons)\//.test(raw)) continue;
        if (/^(?:\/|[a-z]+:)/i.test(raw)) throw Error("Use approved local media for " + p.name);
        const path = posix.join(file ? posix.dirname(file) : ".", decodeURIComponent(raw));
        const resolved = await addAsset(path);
        body = body.replace(match[0], () => match[0].replace(raw, () => resolved.replaceAll(" ", "%20")));
      }
      if (file) {
        const target = (t: string) => {
          const dest = paths.get(posix.join(posix.dirname(file), decodeURIComponent(t)));
          if (!dest) throw Error("Unresolved link in " + file + " to " + t);
          return dest;
        };
        body = body
          .replace(
            /(?<!!)\[([^\]]+)\]\((?!https?:|#)([^)]+)\)/gi,
            (_: string, l: string, t: string) => "@UUID[" + target(t) + "]{" + l + "}",
          )
          .replace(
            /<a\b[^>]*href=["'](?!https?:|#)([^"']+)["'][^>]*>([^<]+)<\/a>/gi,
            (_: string, t: string, l: string) => "@UUID[" + target(t) + "]{" + l + "}",
          );
      }
      body = await rewrite(body, "journal");
      p.text = markdown
        ? { format: 2, markdown: body, content: marked.parse(body, { async: false }) }
        : { format: 1, content: body };
      p.flags = {
        ...p.flags,
        core: {
          ...p.flags?.core,
          sheetClass: markdown ? "core.JournalEntryPageMarkdownSheet" : "core.JournalEntryPageHTMLSheet",
        },
      };
    }
  await visit(docs);
  for (const [k, list] of Object.entries(docs))
    for (const d of list)
      if (d.folder) {
        requireRef("Folder." + d.folder);
        const folder = docs.folders.find((f) => f._id === d.folder);
        if (folder?.type !== (k === "folders" ? d.type : collections[k]))
          throw Error("Wrong folder type for " + d.name);
        const seen = new Set();
        for (let f: Doc | undefined = d; f?.folder; f = docs.folders.find((x) => x._id === f?.folder)) {
          if (seen.has(f.folder)) throw Error("Circular folder hierarchy");
          seen.add(f.folder);
        }
      }
  for (const s of docs.scenes) {
    s.active = false;
    s.navigation = false;
    if (!s.levels?.length || !(s.width > 0 && s.height > 0))
      throw Error("Expected a v14 scene with dimensions and levels in " + s.name);
    const level = (l: string) => requireRef("Scene." + s._id + ".Level." + l);
    level(s.initialLevel);
    for (const k of embedded.Scene) for (const d of s[k] ?? []) for (const l of d.levels ?? []) level(l);
    for (const t of s.tokens ?? []) {
      requireRef("Actor." + t.actorId);
      level(t.level);
    }
    if (s.playlist) requireRef("Playlist." + s.playlist);
    if (s.journal)
      requireRef(
        "JournalEntry." + s.journal + (s.journalEntryPage ? ".JournalEntryPage." + s.journalEntryPage : ""),
      );
    for (const n of s.notes ?? [])
      if (n.entryId) requireRef("JournalEntry." + n.entryId + (n.pageId ? ".JournalEntryPage." + n.pageId : ""));
    for (const r of s.regions ?? [])
      for (const b of r.behaviors ?? []) {
        if (b.type === "teleportToken") {
          if (!b.system?.destinations?.length) throw Error("Empty teleport destination in " + s.name);
          for (const ref of b.system.destinations) {
            if (!/^Scene\.\w+\.Region\.\w+$/.test(ref))
              throw Error("Expected a local destination region in " + s.name);
            requireRef(ref);
          }
        }
      }
  }
  for (const p of docs.playlists)
    for (const sound of p.sounds ?? []) {
      if (!sound.path || !media.test(sound.path)) throw Error("Missing audio for " + sound.name);
      sound.playing = false;
    }
  for (const pkg of dependencies) {
    if ([id, "world"].includes(pkg)) throw Error("Remove self or world-specific dependency " + pkg);
    warnings.add(
      "Requires external module " + pkg + " (free or premium). Verify installation and access before play.",
    );
  }
  if (!plan.cover) warnings.add("No cover artwork selected.");
  if (!plan.synopsis) warnings.add("No adventure synopsis supplied.");
  const description = [plan.synopsis, plan.party, plan.duration, plan.author, plan.copyright, plan.credits]
    .filter(Boolean)
    .map((s) => "<p>" + html(s!) + "</p>")
    .join("");
  const _id = stable("adventure");
  const adventure = {
    _id,
    _key: "!adventures!" + _id,
    name: plan.title,
    description,
    ...(plan.cover ? { img: await addAsset(plan.cover) } : {}),
    _stats: { coreVersion: "14.371" },
    combats: [],
    ...docs,
  };
  return {
    id,
    plan,
    docs,
    inventory,
    adventure,
    assets,
    refs: [...refs],
    sources: Object.fromEntries(sources),
    warnings: [...warnings],
    dependencies: [...dependencies].sort(),
    links: links.size,
  };
}
