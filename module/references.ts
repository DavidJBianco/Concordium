import type { AssetCommand, DependencyScan } from "../shared/assets.js";

type Scan = Extract<AssetCommand, { action: "asset_scan" }>;
type Collection = { contents: Doc[]; invalidDocumentIds?: Set<string> };
interface Doc {
  uuid: string;
  documentName: string;
  parent?: Doc;
  type?: string;
  toObject(source: true): Record<string, unknown>;
  constructor: { metadata?: { embedded?: Record<string, string> } };
  getFieldForProperty?(key: string): object | undefined;
  getEmbeddedCollection?(name: string): Collection;
  update(changes: Record<string, string>): Promise<unknown>;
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
const paths: Record<string, string[]> = {
  Actor: ["img", "prototypeToken.texture.src"],
  Item: ["img"],
  Token: ["texture.src"],
  Tile: ["texture.src"],
  Level: ["background.src", "foreground.src", "fog.src"],
  Scene: ["background.src", "foreground", "thumb"],
  AmbientSound: ["path"],
  PlaylistSound: ["path"],
  Note: ["texture.src"],
  JournalEntryPage: ["src", "video.src"],
  RollTable: ["img"],
  TableResult: ["img"],
  User: ["avatar"],
  ActiveEffect: ["img", "icon"],
  Cards: ["img"],
  Card: ["img", "back.img"],
};
type Edit = { uuid: string; field: string; format?: string; before: string; after: string; applied: boolean };
const reviews = new Map<string, { edits: Edit[]; world: string; expires: number; busy: boolean }>();
export function clearRepairs() {
  reviews.clear();
}
const canonical = (s: string) => {
  try {
    const decoded = decodeURI(s);
    return decoded.startsWith(location.origin + "/")
      ? decoded.slice(location.origin.length + 1)
      : decoded.replace(/^\//, "");
  } catch {
    return s;
  }
};
function candidate(s: string, src: string, wildcard: boolean) {
  if (s.includes(src) || s.includes(encodeURI(src))) return "literal";
  if (wildcard && (s.includes("*") || s.includes("{"))) {
    const base = canonical(s).split(/[*{]/)[0];
    if (src.startsWith(base)) return "pattern";
  }
}
function get(doc: Doc, field: string) {
  return field
    .split(".")
    .reduce<unknown>(
      (v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined),
      doc.toObject(true),
    );
}
declare const foundry: {
  data: {
    fields: { HTMLField: new (...args: never[]) => object; FilePathField: new (...args: never[]) => object };
  };
};
function declaredField(doc: Doc, field: string) {
  if (
    !field.startsWith("system.") ||
    !["Actor", "Item"].includes(doc.documentName) ||
    !/^system(\.[a-zA-Z_]\w*)+$/.test(field) ||
    typeof foundry === "undefined"
  )
    return;
  const definition = doc.getFieldForProperty?.(field);
  if (definition && definition instanceof foundry.data.fields.HTMLField) return "html";
  if (definition && definition instanceof foundry.data.fields.FilePathField) return "path";
}
function markup(doc: Doc, field: string, source: Record<string, unknown>) {
  const type = doc.documentName;
  if (declaredField(doc, field) === "html") return "html";
  if (type === "JournalEntryPage" && source.type === "text") {
    const format = (source.text as { format: number })?.format;
    if (field === "text.markdown" && format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.MARKDOWN) return "markdown";
    if (field === "text.content" && format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML) return "html";
  }
  if (
    ["Actor", "Item", "RollTable", "TableResult"].includes(type) &&
    /^(description|system\.(?:description|details\.biography)(?:\.value|\.chat|\.unidentified)?)$/.test(field)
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
  if (r.source) replacements.set(canonical(r.source), r.source);
  for (const [s, d] of Object.entries(r.replacements ?? {})) replacements.set(canonical(s), d);
  const confirmed: { uuid: string; field: string; source: string; locked: boolean }[] = [];
  const possible: { uuid: string; field: string; reason: string }[] = [];
  const errors: string[] = [],
    unchecked: string[] = [],
    edits: Edit[] = [];
  const discovered = new Set<string>(),
    seen = new Set<string>();
  let foundScene = false;
  const inventory: DependencyScan = { world: game.world.id, uses: [], errors, unchecked, truncated: false };
  let budget = 3_000_000; // Leave room for UTF-8 and framing within the bridge payload.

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
    function visit(v: unknown, field: string) {
      if (v && typeof v === "object") {
        for (const [k, child] of Object.entries(v)) visit(child, field + "." + k);
        return;
      }
      if (typeof v !== "string" || !v) return;
      const direct = paths[doc.documentName]?.includes(field) || declaredField(doc, field) === "path";
      const format = markup(doc, field, raw);
      const match = (value: string) => {
        if (r.inventory) {
          const reference = dependency(value, !!direct);
          if (reference) {
            const use = { uuid: doc.uuid, field, reference, locked };
            budget -= JSON.stringify(use).length + 1;
            if (budget >= 0) inventory.uses.push(use);
            else inventory.truncated = true;
          }
          return value;
        }
        const key = canonical(value);
        if (inScene && field !== "thumb" && !/[*{}]/.test(key)) discovered.add(key);
        const dest = replacements.get(key);
        if (dest === undefined) return value;
        confirmed.push({ uuid: doc.uuid, field, source: value, locked });
        return r.replacements ? dest : value;
      };
      const after = direct ? match(v) : format ? rewrite(v, format, match) : v;
      if (r.inventory) return;
      if (after !== v && !locked)
        edits.push({ uuid: doc.uuid, field, format, before: v, after, applied: false });
      const residual = direct
        ? replacements.has(canonical(v))
          ? ""
          : v
        : format
          ? rewrite(v, format, (u) => (replacements.has(canonical(u)) ? "" : u))
          : v;
      for (const src of replacements.keys()) {
        const reason = candidate(
          residual,
          src,
          field === "prototypeToken.texture.src" || field === "texture.src",
        );
        if (reason) {
          possible.push({ uuid: doc.uuid, field, reason });
          break;
        }
      }
    }
    for (const [key, value] of Object.entries(raw)) if (!embedded.has(key)) visit(value, key);
  }
  function collect(list: Doc[], locked = false) {
    for (const doc of list)
      try {
        inspect(doc, locked);
      } catch {
        errors.push(doc.uuid);
      }
  }
  for (const [name, c] of game.collections.entries()) {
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
  const results = [];
  try {
    for (const e of state.edits) {
      if (e.applied !== r.undo) continue;
      const { uuid, field } = e;
      const expected = r.undo ? e.after : e.before,
        next = r.undo ? e.before : e.after;
      const doc = await fromUuid(uuid);
      if (
        !doc ||
        get(doc, field) !== expected ||
        (e.format && markup(doc, field, doc.toObject(true)) !== e.format)
      ) {
        results.push({ uuid, field, status: "conflict" });
        continue;
      }
      try {
        if (!(await doc.update({ [field]: next })) || get(doc, field) !== next) throw new Error();
        e.applied = !r.undo;
        results.push({ uuid, field, status: r.undo ? "undone" : "updated" });
      } catch {
        results.push({ uuid, field, status: "unknown" });
        break;
      }
    }
    return { results };
  } finally {
    state.busy = false;
  }
}
