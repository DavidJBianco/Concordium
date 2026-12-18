import { WebSocket } from "ws";
import assert from "node:assert/strict";
import { treeId } from "../../dist/server/environment.js";

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

export const cli = fileURLToPath(new URL("../../dist/server/cli.js", import.meta.url));
export const origin = "https://foundry.example";

export async function startNative(t, { http = true, args = [], profile } = {}) {
  const home = await mkdtemp(path.join(tmpdir(), "concordium-test-"));
  profile ??= path.join(home, "Private profile");
  const env = { ...process.env, HOME: home };
  const child = spawn(process.execPath, [cli, "serve", "--profile", profile,
    "--origin", origin, "--port", "0", ...(http ? ["--http"] : []), ...args],
    { cwd: home, env, stdio: ["ignore", "ignore", "pipe"] });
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
  let tokenFile;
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
        tokenFile = log.match(/HTTP bearer credential file: (.+)/)?.[1];
        resolve(match[1]);
      }
    });
  });
  const token = http ? (await readFile(tokenFile, "utf8")).trim() : undefined;
  const headers = token ? { Authorization: "Bearer " + token } : {};
  async function connect(name, transport = "stdio") {
    const client = new Client({ name, version: "1" });
    clients.push(client);
    await client.connect(transport === "stdio"
      ? new StdioClientTransport({ command: process.execPath, args: [cli, "stdio", "--profile", profile], cwd: home, env: { HOME: home } })
      : new StreamableHTTPClientTransport(new URL("http://" + address + transport), { requestInit: { headers } }));
    return client;
  }
  return { address, profile, headers, connect, stop, env, tokenFile, closed };
}

// Frozen wire example, intentionally independent of the current public version.
export async function greeting(overrides = {}) {
  return { type: "hello", protocol: 1, version: "0.3.7", environment: await treeId(),
    world: "test-world", system: "dnd5e",
    features: ["asset_io", "asset_scan", "asset_repair", "asset_picker_access", "asset_inventory"], ...overrides };
}
export async function connectGM(address, options) {
  const socket = new WebSocket("ws://" + address + "/concordium/bridge", { origin, maxPayload: 24 * 1024 * 1024 });
  await once(socket, "open");
  socket.send(JSON.stringify(await greeting(options)));
  const welcome = JSON.parse((await once(socket, "message"))[0]);
  assert.equal(welcome.type, "welcome");
  socket.send(JSON.stringify({ type: "confirm", nonce: welcome.nonce }));
  assert.deepEqual(JSON.parse((await once(socket, "message"))[0]), { type: "ready", nonce: welcome.nonce });
  return socket;
}
