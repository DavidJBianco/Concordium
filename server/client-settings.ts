import { randomUUID } from "node:crypto";
import { link, lstat, mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { isDeepStrictEqual, TextDecoder } from "node:util";
import { parse as parseToml, patch } from "@decimalturn/toml-patch";
import { applyEdits, modify, visit } from "jsonc-parser";
import { missing } from "./campaign-paths.js";
import { privateDirectory } from "./profile.js";

type Client = "chatgpt" | "claude";
type Action = "status" | "configure" | "remove";
type Registration = { command: string, args: string[] };
type Table = Record<string, unknown>;

export function clientFile(client: Client, env = process.env, home = homedir(), platform = process.platform) {
  const paths = platform === "win32" ? path.win32 : path.posix;
  if (client === "chatgpt") {
    const directory = env.CODEX_HOME || paths.join(home, ".codex");
    if (!paths.isAbsolute(directory)) throw new Error("Set CODEX_HOME to a full folder path before continuing.");
    return paths.join(directory, "config.toml");
  }
  const base = platform === "darwin" ? paths.join(home, "Library", "Application Support")
    : platform === "win32" ? env.APPDATA || paths.join(home, "AppData", "Roaming")
    : env.XDG_CONFIG_HOME || paths.join(home, ".config");
  if (!paths.isAbsolute(base)) throw new Error("Choose a full path for the app settings folder.");
  return paths.join(base, "Claude", "claude_desktop_config.json");
}

function table(value: unknown): value is Table {
  return !!value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}

function parse(client: Client, text: string): Table {
  if (!text.trim()) return {};
  if (client === "chatgpt") return parseToml(text);
  const root: unknown = JSON.parse(text);
  if (!table(root)) throw new Error();
  // JSON.parse alone silently takes the last of two identical property names.
  const stack: Set<string>[] = [];
  visit(text, {
    onObjectBegin() { stack.push(new Set()); },
    onObjectProperty(key) {
      const keys = stack.at(-1)!;
      if (keys.has(key)) throw new Error();
      keys.add(key);
    },
    onObjectEnd() { stack.pop(); }
  });
  return root;
}

// Update the parsed document, then use syntax-aware editors to keep comments,
// number literals and unrelated formatting. Never include parser diagnostics
// in CLI output: they can quote another server's credentials.
function edit(client: Client, action: Action, text: string, registration: Registration) {
  const toml = client === "chatgpt";
  const key = toml ? "mcp_servers" : "mcpServers";
  const root = parse(client, text);
  const servers = Object.hasOwn(root, key) ? root[key] : {};
  if (!table(servers)) throw new Error();
  const current = Object.hasOwn(servers, "concordium");
  const state = !current ? "missing" : isDeepStrictEqual(servers.concordium, registration, { skipPrototype: true })
    ? "configured" : "different";
  if (action === "status" || (action === "remove" ? !current : state === "configured"))
    return { state, output: text };

  const value = action === "configure" ? registration : undefined;
  root[key] = servers;
  if (value) servers.concordium = value;
  else delete servers.concordium;
  const output = toml ? patch(text, root, { inlineTableStart: 2 })
    : !text.trim() ? JSON.stringify(root, null, 2) + "\n"
    : applyEdits(text, modify(text, [key, "concordium"], value, {}));

  if (!isDeepStrictEqual(parse(client, output), root, { skipPrototype: true })) throw new Error();
  return { state: value ? "configured" : "missing", output };
}

async function snapshot(file: string) {
  const stat = await lstat(file).catch(error => { if (!missing(error)) throw error; });
  if (!stat) return undefined;
  if (!stat.isFile() || stat.nlink !== 1 || (process.getuid && stat.uid !== process.getuid()))
    throw new Error("Use a regular settings file you own. Linked files can be edited manually.");
  return { bytes: await readFile(file), ino: stat.ino, mode: stat.mode };
}

async function save(file: string, original: Awaited<ReturnType<typeof snapshot>>, updated: Buffer,
                    profile: string, client: Client) {
  if (original && !(original.mode & 0o200)) throw new Error("The settings file is read-only.");
  const folder = path.dirname(file);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const temp = path.join(folder, ".concordium-" + randomUUID() + ".tmp");
  const handle = await open(temp, "wx", 0o600);
  try {
    try {
      await handle.writeFile(updated);
      await handle.sync();
    } finally { await handle.close(); }
    if (original) {
      const backups = await privateDirectory(path.join(profile, "client-backups"));
      const name = client + "-" + Date.now() + "-" + randomUUID() + path.extname(file);
      await writeFile(path.join(backups, name), original.bytes, { flag: "wx", mode: 0o600, flush: true });
      if (!isDeepStrictEqual(await snapshot(file), original))
        throw new Error("The app settings changed. Try again with the app closed.");
      await rename(temp, file);
    } else {
      // Publish a new file only if another process hasn't created it first.
      await link(temp, file);
    }
  } finally { await unlink(temp).catch(error => { if (!missing(error)) throw error; }); }
  if (!(await readFile(file)).equals(updated))
    throw new Error("The saved settings changed. Check them before trying again.");
}

export async function clientSettings(client: Client, action: Action, registration: Registration, profile: string) {
  const file = clientFile(client);
  try {
    const original = await snapshot(file);
    let result, text;
    const bom = original?.bytes.subarray(0, 3).equals(Buffer.from("\uFEFF"));
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(original?.bytes);
      result = edit(client, action, text, registration);
    } catch {
      throw new Error("Concordium couldn’t safely read or update the settings. Check the file or set up manually. Nothing was changed.");
    }
    const changed = result.output !== text;
    if (changed) await save(file, original, Buffer.from((bom ? "\uFEFF" : "") + result.output), profile, client);
    return { file, state: result.state, changed };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code)
      throw new Error("Couldn’t access the app settings. Check file permissions and try again.");
    throw error;
  }
}
