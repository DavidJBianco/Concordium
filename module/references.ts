import { currentAdapter } from "./adapters.js";
import { assetKind, manualFields } from "./asset-fields.js";
import { foundryAssetPath, parseAssetReference } from "./asset-path.js";
import { inspectSettings, worldSetting } from "./asset-settings.js";
import type { AssetCommand, DependencyScan } from "../shared/assets.js";

type Scan = Extract<AssetCommand, { action: "asset_scan" }>;
type Collection = { contents: Doc[]; invalidDocumentIds?: Set<string> };
interface Doc {
  uuid: string;
  documentName: string;
  parent?: Doc;
  pack?: string;
  type?: string;
  toObject(source: true): Record<string, unknown>;
  constructor: Function & { metadata?: { embedded?: Record<string, string> } };
  getFieldForProperty?(key: string): object | undefined;
  getEmbeddedCollection?(name: string): Collection;
  update(changes: Record<string, unknown>): Promise<unknown>;
}
declare const game: {
  world: { id: string };
  collections: Map<string, Collection>;
  packs: {
    contents: { collection: string; locked: boolean; visible: boolean; getDocuments(): Promise<Doc[]> }[];
  };
};
declare const CONST: { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: number; HTML: number } };
declare function fromUuid(uuid: string): Promise<Doc | null>;
type Edit = {
  uuid: string; field: string; format: string; before: unknown; after: unknown;
  applied: boolean; members?: string[];
};
type Finding = { uuid: string; field: string; reason: string; reference?: string };
const packagePath = /^(modules|systems|icons|ui|scripts|fonts|worlds|config|logs|backups)\//i;
const dynamic = /[*{}]|\[\[|@(?:actor|token|item|attributes|system)\.|^=|^@/;
const mediaHint = /\.(?:avif|bmp|gif|jpeg|jpg|png|svg|webp|webm|mp4|m4v|ogg|opus|mp3|m4a|flac|wav|pdf|ttf|otf|woff2?)(?:$|[?#\s"'<>),])/i;

const reviews = new Map<string, { edits: Edit[]; world: string; expires: number; busy: boolean }>();
export function clearRepairs() {
  reviews.clear();
}
const canonical = (s: string) => {
  try {
    return decodeURI(s).replace(/^\//, "");
  } catch {
    return s;
  }
};
function link(url: string) {
  const { path, fragment, reason } = parseAssetReference(url, location.origin);
  const key = canonical(path);
  const blocked = dynamic.test(key) || /^(?:\/\/|data:|blob:|javascript:)/i.test(path) ||
    /^https?:\/\/[^/]*@/i.test(path) || packagePath.test(key);
  return { key, fragment, reason: reason ?? (blocked ? "pattern or dynamic path" : undefined) };
}
function candidate(s: string, src: string, wildcard: boolean) {
  if (s.includes(src) || s.includes(encodeURI(src))) return "literal";
  if (wildcard && (s.includes("*") || s.includes("{"))) {
    const base = canonical(foundryAssetPath(s, location.origin)).split(/[*{]/)[0];
    if (src.startsWith(base)) return "pattern";
  }
}
function get(raw: unknown, field: string) {
  return field.split(".").reduce<unknown>(
    (v, k) => v && typeof v === "object" && Object.hasOwn(v, k) ? (v as Record<string, unknown>)[k] : undefined, raw);
}
// Foundry replaces arrays as units. Keep the complete snapshot for both
// apply and undo so a reorder or a change in another member invalidates it.
function stage(edits: Edit[], raw: unknown, uuid: string, field: string, before: string, after: string, format: string) {
  const member = /^(faces|(?:system\.)?changes)\.(\d+)\.(img|text|value)$/.exec(field);
  if (!member) {
    edits.push({ uuid, field, before, after, format, applied: false });
    return;
  }
  const [, root, index, key] = member;
  const source = get(raw, root);
  if (!Array.isArray(source)) throw new Error("Expected an array.");
  let group = edits.find(e => e.uuid === uuid && e.field === root);
  if (!group) {
    group = { uuid, field: root, before: structuredClone(source), after: structuredClone(source),
      applied: false, format: "array", members: [] };
    edits.push(group);
  }
  (group.after as Record<string, unknown>[])[Number(index)][key] = after;
  group.members!.push(field);
}
declare const foundry: {
  data: {
    fields: { HTMLField: new (...args: never[]) => object; FilePathField: new (...args: never[]) => object };
  };
};
function declaredField(doc: Doc, field: string) {
  if (typeof foundry === "undefined" || !foundry.data?.fields || !doc.getFieldForProperty) return;
  const definition = doc.getFieldForProperty(field);
  const { HTMLField, FilePathField } = foundry.data.fields;
  if (HTMLField && definition instanceof HTMLField) return "html";
  if (FilePathField && definition instanceof FilePathField) return "path";
}
function kind(doc: Doc, field: string, source: Record<string, unknown>) {
  const type = doc.documentName;
  const known = assetKind(type, field, source);
  if (known) return known;
  if (["Actor", "Item"].includes(type) && /^system(\.[a-zA-Z_]\w*)+$/.test(field)) {
    const declared = declaredField(doc, field);
    if (declared) return declared;
  }
  if (type === "JournalEntryPage" && source.type === "text") {
    const format = (source.text as { format: number })?.format;
    if (field === "text.markdown" && format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.MARKDOWN) return "markdown";
    if (field === "text.content" && format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML) return "html";
  }
  if (
    ["Actor", "Item", "RollTable", "TableResult"].includes(type) &&
    (field === "description" || currentAdapter()?.html?.(field))
  )
    return "html";
}
function rewrite(text: string, format: string, replace: (url: string) => string) {
  // Preserve the exact text around URLs. Leave code, comments and unrecognized syntax alone.
  const parts = text.split(
    format === "markdown"
      ? /(```[\s\S]*?```|`[^`]*`|<!--[\s\S]*?-->)/g
      : /(<!--[\s\S]*?-->|<(?:code|pre|script|style)\b[^>]*>[\s\S]*?<\/(?:code|pre|script|style)>)/gi,
  );
  return parts
    .map((part, i) => {
      if (i % 2) return part;
      let s = part.replace(/<(?:img|audio|source|video|a)\s[^>]*>/gi, (tag) =>
        tag.replace(
          /(\s(?:src|href|poster)\s*=\s*)(["'])([^"']+)\2/gi,
          (_, prefix, q, url) => prefix + q + replace(url) + q,
        ),
      );
      if (format === "markdown")
        s = s.replace(/(!?\[[^\]\n]*\]\(\s*<?)([^\s)>]+)(?=[\s)>])/g, (_, a, url) => a + replace(url));
      return s;
    })
    .join("");
}
// A backup records file dependencies, never signed query strings or inline data.
function dependency(value: string, direct: boolean) {
  if (!value || value.startsWith("#") || /^(?:data|blob|javascript|mailto):/i.test(value)) return;
  let path = value.split(/[?#]/, 1)[0];
  if (!direct && !/\.[a-z0-9]{2,6}$/i.test(path)) return;
  if (/^(?:https?:)?\/\//i.test(path)) {
    try {
      const u = new URL(path, location.origin);
      path = (u.origin === location.origin ? "" : u.origin) + u.pathname;
    } catch {
      return;
    }
  } else if (/^[a-z]+:/i.test(path)) return;
  return canonical(path);
}
export async function referenceScan(r: Scan): Promise<Record<string, unknown>> {
  const replacements = new Map<string, string>();
  const sourceKey = (value: string) => canonical(foundryAssetPath(value, location.origin));
  if (r.source) replacements.set(sourceKey(r.source), r.source);
  for (const [s, d] of Object.entries(r.replacements ?? {})) replacements.set(sourceKey(s), d);
  const confirmed: { uuid: string; field: string; source: string; locked: boolean; destination?: string }[] = [];
  const possible: { uuid: string; field: string; reason: string }[] = [];
  const errors: string[] = [],
    unchecked: string[] = [],
    edits: Edit[] = [];
  const discovered = new Set<string>(),
    seen = new Set<string>();
  let foundScene = false;
  const inventory: DependencyScan = { world: game.world.id, uses: [], errors, unchecked, truncated: false };
  let budget = 3_000_000; // Leave room for UTF-8 and framing within the bridge payload.

  const supported: Finding[] = [], unresolved: Finding[] = [], excluded: Finding[] = [];
  function record<T>(list: T[], row: T) {
    budget -= JSON.stringify(row).length + 1;
    if (budget >= 0) list.push(row);
    else inventory.truncated = true;
  }

  function inspect(doc: Doc, locked = false, inScene = false) {
    if (!doc.uuid || seen.has(doc.uuid)) return;
    seen.add(doc.uuid);
    inScene ||= doc.documentName === "Scene" && r.scene === doc.uuid;
    if (inScene) foundScene = true;
    const raw = doc.toObject(true);
    const embedded = new Set<string>();
    for (const [type, key] of Object.entries(doc.constructor.metadata?.embedded ?? {})) {
      try {
        const children = doc.getEmbeddedCollection?.(type);
        if (!children) continue;
        if (children.invalidDocumentIds?.size) errors.push(doc.uuid + "." + key);
        for (const child of children.contents) inspect(child, locked, inScene);
        embedded.add(key);
      } catch {
        errors.push(doc.uuid + "." + key);
      }
    }
    function visit(v: unknown, field: string, simple = true) {
      if (v && typeof v === "object") {
        for (const [k, child] of Object.entries(v))
          visit(child, field + "." + k, simple && !k.includes("."));
        return;
      }
      if (typeof v !== "string" || !v) return;
      const type = doc.documentName;
      const label = type === "ModuleSetting" ? "value" : field;
      const row = { uuid: doc.uuid, field: label };
      const format = simple ? kind(doc, field, raw) : undefined;
      const direct = format === "path";
      const report = !!(r.inventory || r.readiness);
      const manual = manualFields[type]?.[field];
      const font = type === "WorldSetting" && raw.key === "fonts" && /\.fonts\.\d+\.urls\.\d+$/.test(field);
      const override = type === "ActiveEffect" && /^(system\.)?changes\.\d+\.value$/.test(field);
      function reportLink(value: string, path: boolean, reason?: string) {
        const reference = dependency(value, path);
        if (!reference) return value;
        if (r.inventory) record(inventory.uses, { ...row, reference, locked });
        if (r.readiness) {
          const hit = { ...row, reference };
          if (packagePath.test(reference)) record(excluded, { ...hit, reason: "package or reserved path" });
          else if (/^https?:\/\//i.test(reference)) record(excluded, { ...hit, reason: "remote URL" });
          else {
            const issue = reason ?? (locked ? "locked compendium" : link(value).reason);
            if (issue) record(unresolved, { ...hit, reason: issue });
            else record(supported, { ...hit, reason: "reviewable local reference" });
          }
        }
        return value;
      }
      if (report && !format) {
        // Never return arbitrary strings from scripts, settings, flags or private notes.
        if (type === "JournalEntryPage" && (field === "text.content" || field === "text.markdown")) return;
        const declared = simple && !manual && type !== "ModuleSetting" && !field.startsWith("flags.")
          ? declaredField(doc, field) : undefined;
        if (manual && type !== "World" && type !== "MeasuredTemplate") {
          if (r.readiness && mediaHint.test(v)) record(excluded, { ...row, reason: manual });
        } else if (font || declared === "path" || (manual && field !== "description")) {
          reportLink(v, true, manual ?? (font ? "Review custom font in Configure Fonts." : "unregistered file field"));
        } else if (declared === "html" || manual) {
          rewrite(v, "html", u => reportLink(u, false, manual ?? "unregistered HTML field"));
        } else if (r.readiness && mediaHint.test(v)) {
          record(unresolved, { ...row, reason: type === "ModuleSetting" ? "review module setting" :
            override ? "unsupported effect change" : "possible use in other text or data" });
        }
        return;
      }
      let blockedReason: string | undefined;
      const match = (value: string) => {
        if (report) return reportLink(value, direct);
        const { key, fragment, reason } = link(value);
        if (reason) {
          if (replacements.has(key)) blockedReason = reason;
          return value;
        }
        if (inScene && field !== "thumb" && !/^[a-z]+:/i.test(key) && dependency(value, direct)) discovered.add(key);
        const dest = replacements.get(key);
        if (dest === undefined) return value;
        const destination = r.replacements ? dest + fragment : undefined;
        confirmed.push({ ...row, source: value, locked, destination });
        return destination ?? value;
      };
      const after = direct ? match(v) : format ? rewrite(v, format, match) : v;
      if (report) return;
      if (after !== v && !locked && format) stage(edits, raw, doc.uuid, field, v, after, format);
      if (blockedReason) {
        possible.push({ ...row, reason: blockedReason });
        return;
      }
      // Exact references were checked above. A different complete URL may
      // end in the old path after migration. Search only the remaining text.
      const residualLink = (url: string) => link(url).reason ? url : "";
      const residual = direct ? residualLink(v) : format ? rewrite(v, format, residualLink) : v;
      for (const src of replacements.keys()) {
        const reason = candidate(residual, src, direct);
        if (reason) {
          possible.push({ ...row, reason: manual ?? reason });
          break;
        }
      }
    }
    for (const [key, value] of Object.entries(raw))
      if (!embedded.has(key)) visit(value, key, !key.includes("."));
  }
  function collect(list: Doc[], locked = false) {
    for (const doc of list)
      try {
        inspect(doc, locked);
      } catch {
        errors.push(doc.uuid);
      }
  }
  inspectSettings(doc => inspect(doc), errors);
  for (const [name, c] of game.collections.entries()) {
    if (name === "Setting") continue;
    if (c.invalidDocumentIds?.size) errors.push(name);
    collect(c.contents);
  }
  const requested = new Set(r.packs ?? []);
  for (const pack of game.packs.contents) {
    if (!requested.delete(pack.collection)) {
      unchecked.push(pack.collection);
      continue;
    }
    try {
      if (!pack.visible) throw new Error();
      collect(await pack.getDocuments(), pack.locked);
    } catch {
      errors.push(pack.collection);
    }
  }
  errors.push(...requested);
  if (r.readiness) return {
    world: game.world.id, scanned: seen.size, supported, unresolved, excluded,
    counts: { supported: supported.length, unresolved: unresolved.length, excluded: excluded.length },
    unscanned: { errors, unchecked, truncated: inventory.truncated },
    partial: !!(errors.length || unchecked.length || inventory.truncated),
    coverage: "Saved world data and requested packs. Counts are references, not unique files. Dynamic paths and unloaded history may be missed. File availability has not been checked.",
  };
  if (r.inventory) return inventory;
  if (r.scene && !foundScene) throw new Error("Scene unavailable.");
  let review: string | undefined;
  if (edits.length) {
    for (const [id, item] of reviews) if (item.expires < Date.now()) reviews.delete(id);
    if (reviews.size >= 50) throw new Error("Too many open reference reviews.");
    review = crypto.randomUUID();
    reviews.set(review, { edits, world: r.world, expires: Date.now() + 1800000, busy: false });
  }
  return {
    review,
    confirmed,
    possible,
    errors,
    unchecked,
    sceneAssets: [...discovered],
    scanned: seen.size,
    coverage:
      "Connected world, saved accessible fields only. Dynamic paths, other worlds and unloaded history may be missed.",
  };
}
export async function repair(r: Extract<AssetCommand, { action: "asset_repair" }>) {
  const state = reviews.get(r.review);
  if (!state || state.world !== game.world.id || state.expires < Date.now() || state.busy)
    throw new Error("Review expired or busy.");
  state.busy = true;
  const results: { uuid: string; field: string; status: string }[] = [];
  try {
    for (const e of state.edits) {
      if (e.applied !== r.undo) continue;
      const { uuid, field } = e;
      const expected = r.undo ? e.after : e.before,
        next = r.undo ? e.before : e.after;
      const result = (status: string) => {
        for (const member of e.members ?? [field]) results.push({ uuid, field: member, status });
      };
      const equals = (a: unknown, b: unknown) =>
        e.members ? JSON.stringify(a) === JSON.stringify(b) : a === b;
      let doc: Doc | null;
      try {
        doc = uuid.startsWith("Setting.core.") ? worldSetting(uuid.slice("Setting.core.".length)) : await fromUuid(uuid);
        if (!doc || doc.uuid !== uuid) throw new Error();
        const pack = doc.pack;
        if (pack && !game.packs.contents.some(p => p.collection === pack && p.visible && !p.locked))
          throw new Error();
        const raw = doc.toObject(true);
        if (!equals(get(raw, field), expected) || (!e.members && kind(doc, field, raw) !== e.format))
          throw new Error();
      } catch {
        result("conflict");
        continue;
      }
      try {
        if (!(await doc.update({ [field]: structuredClone(next) })) || !equals(get(doc.toObject(true), field), next))
          throw new Error();
        e.applied = !r.undo;
        result(r.undo ? "undone" : "updated");
      } catch {
        result("unknown");
        break;
      }
    }
    return { results };
  } finally {
    state.busy = false;
  }
}
