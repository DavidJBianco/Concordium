import { execFile } from "node:child_process";
import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { isLocalSessionSource } from "../shared/session-sources.mjs";
import { checkout, installed } from "./profile.js";
import { confined, missing, segment } from "./campaign-paths.js";
import type { CampaignWorkspace } from "./campaign-files.js";

export const documentRequest = z.strictObject({
  source: z.enum(["campaign", "rules"]),
  campaign: z.string().optional(),
  action: z.enum(["list", "metadata", "search", "pages", "text"]),
  path: z.string().optional().describe("Relative file path from list. Omit for list."),
  query: z.string().trim().min(1).max(160).optional(),
  startPage: z.number().int().positive().optional().describe("PDF search only. Resume at nextPage."),
  pages: z.array(z.number().int().positive()).min(1).max(5).optional().describe("One-based PDF page numbers.")
}).refine(i => (i.source === "campaign") === (i.campaign !== undefined), "Supply campaign only for campaign documents.")
  .refine(i => (i.action === "list") === (i.path === undefined), "Supply a path except when listing.")
  .refine(i => (i.action === "pages") === !!i.pages, "Supply pages only for the pages action.")
  .refine(i => (i.action === "search") === !!i.query && (!i.startPage || i.action === "search"),
    "Supply a query and optional startPage only for search.");
type Request = z.infer<typeof documentRequest>;

async function pdf(file: string, request: Request): Promise<Record<string, unknown>> {
  if (process.platform !== "darwin") throw new Error("The companion PDF reader requires macOS.");
  const helper = path.resolve(checkout, installed ? "../MacOS/document-reader" : "dist/helpers/document-reader");
  if (!(await lstat(helper)).isFile()) throw new Error("Rebuild the companion PDF reader.");
  return new Promise((resolve, reject) => {
    const child = execFile(helper, [], { timeout: 20000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(new Error("Local PDF extraction failed. Try a smaller selection or the client’s reader."));
      try {
        const result = JSON.parse(stdout);
        if (result.error) reject(new Error(result.error));
        else resolve(result);
      } catch { reject(new Error("Local PDF extraction returned no usable result.")); }
    });
    child.stdin!.on("error", reject);
    child.stdin!.end(JSON.stringify({ ...request, path: file }));
  });
}

const supported = /\.(pdf|md|txt)$/i;

// Read-only references can have punctuation excluded by the campaign writer.
// Check each path component without interpreting filenames as URLs or globs.
async function referenceFile(root: string, name: string) {
  const parts = name.split("/");
  if (!name || name.length > 4096 || parts.some(p => !p || p.startsWith(".") || /[\\\0]/.test(p)))
    throw new Error("Choose a relative document path from the list.");
  let file = root;
  for (const part of parts) {
    file = path.join(file, part);
    if ((await lstat(file)).isSymbolicLink()) throw new Error("Linked documents are outside the reader’s scope.");
  }
  return file;
}

export async function readDocument(workspace: CampaignWorkspace, request: Request): Promise<Record<string, unknown>> {
  const { source, action } = request;
  const parent = source === "rules" ? workspace.config.workspaceRoot : workspace.root;
  if (!parent) {
    if (action === "list") return { source, available: false, files: [] };
    throw new Error("Select a workspace to use shared System Rules.");
  }
  const root = await confined(parent, source === "rules" ? "System Rules" : segment(request.campaign!));
  if (action === "list") {
    const files: string[] = [];
    async function visit(dir: string) {
      for (const item of await readdir(dir, { withFileTypes: true })) {
        if (item.name.startsWith(".") || item.isSymbolicLink()) continue;
        const file = path.join(dir, item.name);
        if (item.isDirectory()) await visit(file);
        else if (item.isFile() && supported.test(file)) {
          const name = path.relative(root, file);
          if (!isLocalSessionSource(name)) files.push(name);
        }
      }
    }
    try { await visit(root); }
    catch (err) {
      if (!missing(err)) throw err;
      return { source, available: false, files: [] };
    }
    return { source, available: true, root, files: files.sort() };
  }
  const name = request.path!;
  if (!supported.test(name) || isLocalSessionSource(name)) throw new Error("Choose a PDF, Markdown or text reference outside session sources.");
  const file = await referenceFile(root, name);
  const info = await lstat(file);
  if (!info.isFile()) throw new Error("Choose a regular document.");
  const details = { source, path: name, bytes: info.size };
  if (action === "text") {
    if (/\.pdf$/i.test(name) || info.size > 1024 * 1024) throw new Error("Use text for UTF-8 notes up to 1 MiB. For PDFs use metadata, search or pages.");
    return { ...details, text: new TextDecoder("utf-8", { fatal: true }).decode(await readFile(file)) };
  }
  if (!/\.pdf$/i.test(name)) throw new Error("Use text for Markdown or plain text.");
  return { ...details, ...await pdf(file, request) };
}
