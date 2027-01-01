import { WebSocket } from "ws";
import assert from "node:assert/strict";
import { treeId } from "../../dist/server/environment.js";

import { spawn } from "node:child_process";
import { answer, binding } from "../../dist/shared/pairing-wire.js";
import { EventEmitter, once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

export const cli = fileURLToPath(new URL("../../dist/server/cli.js", import.meta.url));
export const origin = "https://foundry.example";

export async function startNative(t, { http = true, args = [], profile, pinned = true, origin: allowedOrigin = origin, app } = {}) {
  const home = await mkdtemp(path.join(tmpdir(), "concordium-test-"));
  profile ??= path.join(home, "Private profile");
  const env = { ...process.env, HOME: home };
  const node = app ? path.join(app, "Contents/MacOS/node") : process.execPath;
  const entry = app ? path.join(app, "Contents/Resources/dist/server/cli.mjs") : cli;
  const child = spawn(node, [entry, "companion-server", "--owner-pid", String(process.pid), "--profile", profile,
    ...(pinned ? ["--origin", allowedOrigin] : []), "--port", "0", ...(http ? ["--http"] : []), ...args],
    { cwd: home, env, stdio: ["pipe", "ignore", "pipe"] });
  const closed = once(child, "close");
  const clients = [];
  async function stop() {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
    await closed;
  }
  t.after(async () => {
    await Promise.allSettled(clients.map(client => client.close()));
    await stop();
    await rm(home, { recursive: true, force: true });
  });
  const address = await new Promise((resolve, reject) => {
    let log = "";
    const timeout = setTimeout(() => reject(new Error("Startup timed out: " + log)), 15000);
    closed.then(() => {
      clearTimeout(timeout);
      reject(new Error("Server exited: " + log));
    }, reject);
    child.stderr.on("data", chunk => {
      log += chunk;
      const match = log.match(/Concordium ready on (127\.0\.0\.1:\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
  });
  registerCLI(address, entry, profile, env, node);
  const tokenFile = http ? (await control(address, "status")).tokenFile : undefined;
  const token = http ? (await readFile(tokenFile, "utf8")).trim() : undefined;
  const headers = token ? { Authorization: "Bearer " + token } : {};
  async function connect(name, transport = "stdio", mode) {
    const client = new Client({ name, version: "1" }, mode && { versionNegotiation: { mode } });
    clients.push(client);
    await client.connect(transport === "stdio"
      ? new StdioClientTransport({ command: node, args: [entry, "stdio", "--profile", profile], cwd: home, env: { HOME: home } })
      : new StreamableHTTPClientTransport(new URL("http://" + address + transport), { requestInit: { headers } }));
    return client;
  }
  return { address, profile, headers, connect, stop, env, tokenFile, closed, release: () => child.stdin.end() };
}

// Frozen wire example, intentionally independent of the current public version.
export async function greeting(overrides = {}) {
  return { type: "hello", protocol: 5, user: "gm", name: "Gamemaster", mode: "pair", id: crypto.randomUUID(), version: "0.3.7", environment: await treeId(),
    world: "test-world", system: "dnd5e",
    features: ["asset_io", "asset_scan", "asset_repair", "asset_picker_access", "asset_inventory"], ...overrides };
}
const servers = new Map();
export function registerCLI(address, cli, profile, env, node = process.execPath) { servers.set(address, { cli, profile, env, node }); }
export async function control(address, command, input) {
  const {cli, profile, env, node} = servers.get(address);
  const p = spawn(node, [cli, command, "--profile", profile], {env});
  let output = "", errors = "";
  p.stdout.on("data", d => output += d);
  p.stderr.on("data", d => errors += d);
  p.stdin.end(JSON.stringify(input));
  assert.equal((await once(p, "close"))[0], 0, errors);
  return JSON.parse(output);
}
export async function connectGM(address, options, library = {provider:"filepicker"}, password = "001234") {
  const socket = new WebSocket("ws://" + address + "/concordium/bridge", { origin, maxPayload: 40 * 1024 * 1024 });
  await once(socket, "open");
  const hello = await greeting(options);
  const read = async () => JSON.parse((await once(socket, "message"))[0]);
  socket.send(JSON.stringify(hello));
  if (hello.mode === "pair") {
    assert.equal((await read()).type, "pending");
    const incoming = read();
    const { pending } = (await control(address, "status")).bridge;
    assert.equal(pending.browser, hello.id);
    await control(address, "pair", { id: pending.id, code: "001234" });
    var challenge = await incoming;
  } else challenge = await read();
  assert.equal(challenge.type, "challenge");
  const proof = await answer(binding(origin, hello), password, challenge);
  socket.send(JSON.stringify(proof.message));
  const response = await read();
  assert.equal(response.type, "proof");
  const channel = await proof.verify(response);
  await channel.send(t => socket.send(t), {type:"confirm",library});
  assert.equal((await channel.read((await once(socket, "message"))[0].toString())).type,"ready");
  const peer = new EventEmitter();
  socket.on("message", async raw => peer.emit("message", JSON.stringify(await channel.read(raw.toString()))));
  socket.on("close", () => peer.emit("close"));
  peer.send = data => channel.send(t => socket.send(t), JSON.parse(data));
  peer.close = () => socket.close();
  peer.terminate = () => socket.terminate();
  peer.hello = hello;
  peer.secret = channel.secret;
  return peer;
}
