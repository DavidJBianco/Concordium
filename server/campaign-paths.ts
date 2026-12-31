import { isLocalSessionSource } from "../shared/session-sources.mjs";
import { storageConfig, checkLibraries } from "./storage-config.js";
import path from "node:path";
import { lstat, mkdir } from "node:fs/promises";
import { z } from "zod";
import { idleMilliseconds } from "./idle.js";

export function relative(value: string): string {
  if (!value || value.length > 2048 || value.split("/").some(s =>
    !s.trim() || s !== s.trim() || s.startsWith(".") || s.startsWith("-") || s.length > 255 ||
    /[\\:%*?"<>|\x00-\x1f\x7f]/u.test(s))) throw new Error("Expected an ordinary campaign-relative path.");
  return value;
}
export function segment(value: string) {
  if (value.includes("/")) throw new Error("Expected one directory or file name.");
  return relative(value);
}
export function missing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}
// Inspect every existing component, even for read-only operations. The configured root
// is trusted; paths supplied by an MCP client are always relative to that root.
export async function confined(root: string, name: string, createParents = false) {
  const parts = relative(name).split("/");
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const parent = index < parts.length - 1;
    if (createParents && parent) {
      try { await mkdir(current); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; }
    }
    const stat = await lstat(current).catch(e => { if (!missing(e)) throw e; return undefined; });
    if (stat?.isSymbolicLink() || (stat && parent && !stat.isDirectory())) throw new Error("Unsafe campaign path: " + part);
  }
  return current;
}

// Read-only references can have punctuation excluded by the campaign writer.
// Check each path component without interpreting filenames as URLs or globs.
export async function referenceFile(root: string, name: string) {
  const parts = name.split("/");
  if (!name || name.length > 4096 || parts.some(p => !p || p.startsWith(".") || /[\\\0]/.test(p)))
    throw new Error("Choose a relative file path from the list.");
  let file = root;
  for (const part of parts) {
    file = path.join(file, part);
    if ((await lstat(file)).isSymbolicLink()) throw new Error("Linked files are outside the reader’s scope.");
  }
  return file;
}

export const folders = {
  note: "notes", session: "notes/sessions", character: "characters", item: "items", map: "maps",
  recording: "notes/sessions/<subject>/recordings", transcript: "notes/sessions/<subject>/transcripts",
  handout: "handouts", deck: "decks", audio: "audio", backdrop: "backdrops", table: "tables", macro: "macros",
  export: "exports", extra: "extras", source: "source"
} as const;
export const placement = z.object({
  campaign: z.string(), path: z.string().optional().describe("Explicit campaign-relative destination overrides layout."),
  adventure: z.string().optional(), kind: z.enum(Object.keys(folders) as [keyof typeof folders, ...(keyof typeof folders)[]]).optional(),
  subject: z.string().optional(), filename: z.string().optional(), source: z.boolean().optional()
});
export type Placement = z.infer<typeof placement>;
export function filePath(input: Placement) {
  const sessionSource = input.kind === "recording" || input.kind === "transcript";
  if (input.path !== undefined) {
    const name = relative(input.path);
    if (sessionSource && !isLocalSessionSource(name)) throw new Error("Choose a local-only recordings or transcripts directory.");
    return name;
  }
  if (!input.kind || !input.filename) throw new Error("Choose a path, or a content kind and filename.");
  if ((sessionSource || ["session","character","item","map","handout","deck"].includes(input.kind)) && !input.subject)
    throw new Error("Choose the subject (or session date) for this kind.");
  const scope = input.adventure === undefined ? "campaign" : "adventures/" + segment(input.adventure);
  const subject = input.subject === undefined ? "" : segment(input.subject);
  const directory = sessionSource ? folders[input.kind].replace("<subject>", () => subject) : folders[input.kind];
  return [scope, directory, sessionSource ? null : subject,
    input.source && input.kind !== "source" ? "source" : null, segment(input.filename)].filter(Boolean).join("/");
}

export function validateOrigin(origin: string) {
  const url = new URL(origin);
  if (url.origin !== origin || !(url.protocol === "https:" ||
    (url.protocol === "http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))))
    throw new Error("Use an HTTPS or local loopback HTTP origin without a path or trailing slash.");
  return origin;
}

const targetSchema = z.strictObject({
  campaign: z.string(), origin: z.url(), world: z.string().min(1)
});
const configSchema = z.strictObject({
  campaignRoot: z.string().min(1).optional(),
  workspaceRoot: z.string().min(1).optional(),
  origin: z.string().optional(),
  http: z.boolean().optional(),
  idleTimeout: z.string().optional(),
  targets: z.record(z.string(), targetSchema).default({}),
  storage: z.record(z.string(), storageConfig).default({})
});
type Target = z.infer<typeof targetSchema>;
export function validateConfig(input: unknown) {
  const c = configSchema.parse(input);
  if (c.workspaceRoot && !path.isAbsolute(c.workspaceRoot)) throw new Error("Use an absolute workspace path.");
  const campaignRoot = c.workspaceRoot ? path.join(c.workspaceRoot, "Campaigns") : c.campaignRoot;
  if (!campaignRoot || (c.campaignRoot && c.campaignRoot !== campaignRoot))
    throw new Error("Choose a workspace or an existing campaign collection.");
  if (c.idleTimeout !== undefined) idleMilliseconds(c.idleTimeout);
  if (c.origin !== undefined) validateOrigin(c.origin);
  for (const campaign of Object.keys(c.storage)) segment(campaign);
  checkLibraries(c.storage);
  const targets: Record<string, Target> = Object.create(null);
  for (const [name, t] of Object.entries(c.targets)) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) throw new Error("Invalid target name.");
    validateOrigin(t.origin);
    segment(t.campaign);
    targets[name] = t;
  }
  return { ...c, campaignRoot, targets };
}
