// Run on the GM's computer. Only files named on the command line are inspected.
import { readFile, realpath, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import { isLocalSessionSource } from "../shared/session-sources.mjs";

const limit = 16 * 1024 * 1024;
export async function stageMedia({ files, world, directory, upload, call, report }) {
  const resolved = [];
  for (const filename of files) {
    const source = await realpath(filename);
    if ([filename, path.resolve(filename), source, directory + "/"].some(isLocalSessionSource))
      throw new Error("Session recordings and transcripts are local-only.");
    resolved.push({ filename, source });
  }
  const connected = await call("describe_capabilities", {});
  if (connected.world !== world) throw new Error("Expected " + world + ", connected to " + connected.world);
  const target = ["campaign-assets-" + world, directory].filter(Boolean).join("/");
  const stored = [];
  let offset = 0;
  do {
    const page = await call("browse_assets", { source: "data", directory: target, offset, limit: 100 });
    stored.push(...page.entries.filter(entry => entry.type === "file").map(entry => entry.path));
    offset = page.nextOffset;
  } while (offset !== null);

  for (const { filename, source } of resolved) {
    const ext = path.extname(filename).slice(1).toLowerCase();
    const info = await stat(source);
    if (!info.isFile() || !/^(png|webp|jpg|jpeg|gif|mp3|ogg|wav|webm|mp4)$/.test(ext) || !info.size || info.size > limit) {
      report({ filename, bytes: info.size, status: "needs_manual_staging" });
      continue;
    }
    const bytes = await readFile(source);
    if (!bytes.length || bytes.length > limit) throw new Error("File size changed. Check " + filename);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const stem = "media-" + digest;
    const existing = stored.find(p => path.posix.basename(p).startsWith(stem + "-") && p.toLowerCase().endsWith("." + ext));
    if (existing || !upload) {
      report({ filename, status: existing ? "reuse" : "would_upload", path: existing, target, bytes: bytes.length });
      continue;
    }
    // Bind the write to the intended world even if the GM reconnects after the inventory.
    const result = await call("upload_asset", { expectedWorld: world, directory, filename: stem + "." + ext, base64: bytes.toString("base64") });
    stored.push(result.path);
    report({ filename, status: "uploaded", path: result.path, bytes: result.bytes });
  }
}
async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    profile: { type: "string" }, target: { type: "string" },
    world: { type: "string" }, directory: { type: "string", default: "" }, upload: { type: "boolean", default: false }
  } });
  if (!values.world || !positionals.length) throw new Error("Usage: node scripts/stage-media.mjs --world WORLD [--profile PATH] [--target NAME] [--directory SUBFOLDER] [--upload] FILE...");
  const client = new Client({ name: "concordium-media", version: "1" });
  try {
    const cli = fileURLToPath(new URL("../dist/server/cli.js", import.meta.url));
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [cli, "stdio", ...(values.profile ? ["--profile", path.resolve(values.profile)] : []),
        ...(values.target ? ["--target", values.target] : [])]
    }));
    let worldContext;
    await stageMedia({ ...values, files: positionals, report: row => console.log(JSON.stringify(row)), call: async (name, args) => {
      const result = await client.callTool({ name, arguments: {worldContext, ...args} });
      if (name === "describe_capabilities") worldContext = result.structuredContent?.worldContext;
      if (result.isError) throw new Error(result.content[0].text);
      return result.structuredContent;
    } });
  } finally { await client.close(); }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
