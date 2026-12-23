import { spawn } from "node:child_process";
import { once } from "node:events";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { createConnection } from "node:net";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { cli } from "./environment.js";
import { readControl, type LocalRequest } from "./local.js";

async function launch(profile: string, args: string[]) {
  const log = await open(path.join(profile, "server.log"),
    constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | constants.O_NOFOLLOW, 0o600);
  try {
    const info = await log.stat();
    if (!info.isFile() || info.uid !== process.getuid?.() || (info.mode & 0o077))
      throw new Error("Expected a private server.log in this profile.");
    // No inherited MCP streams. A server outlives the first session that started it.
    const child = spawn(process.execPath, [cli, "serve", ...args], {
      detached: true, stdio: ["ignore", "ignore", log.fd, "ipc"]
    });
    let timer: NodeJS.Timeout;
    await new Promise<void>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("Server startup timed out. Check the profile's server.log.")), 12000);
      child.once("error", reject);
      child.once("exit", () => reject(new Error("Server exited during startup. Check the profile's server.log.")));
      child.once("message", (message: { error?: string }) => {
        if (message.error) reject(new Error(message.error));
        else resolve();
      });
    }).finally(() => {
      clearTimeout(timer);
      if (child.connected) child.disconnect();
      child.unref();
    });
  } finally { await log.close(); }
}

async function connect(endpoint: string) {
  const socket = createConnection(endpoint);
  try {
    await once(socket, "connect");
    return socket;
  } catch (error) {
    socket.destroy();
    if (!["ENOENT", "ECONNREFUSED"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
  }
}

export async function requestServer(endpoint: string, profile: string, request: LocalRequest, args: string[]) {
  let socket = await connect(endpoint);
  const persistent = request.command === "stdio" || request.command === "keep-alive";
  if (!socket && persistent) {
    await launch(profile, args);
    // Simultaneous clients may have lost the lock to another starting server.
    for (let count = 0; !socket && count < 100; count++) {
      if (count) await wait(50);
      socket = await connect(endpoint);
    }
    if (!socket) throw new Error("Server did not become ready. Check the profile's server.log.");
  }
  if (!socket && ["pair", "forget", "match-uploads"].includes(request.command)) throw new Error("Start Concordium first.");
  if (!socket) return console.log(JSON.stringify({ running: false, profile }));
  socket.on("error", () => { process.exitCode = 1; });
  try {
    socket.write(JSON.stringify(request) + "\n");
    const reply = await readControl(socket, request.command === "match-uploads" ? 40000 : undefined) as { error?: string; ok?: boolean; status?: unknown };
    if (reply.error) throw new Error(reply.error);
    if (reply.ok !== true) throw new Error("Unrecognized local server.");
    if (!persistent) {
      console.log(JSON.stringify(reply.status));
      socket.destroy();
      return;
    }
    socket.once("close", () => process.stdin.destroy());
    process.stdin.pipe(socket).pipe(process.stdout);
  } catch (error) {
    socket.destroy();
    throw error;
  }
}
