import { lstat, unlink } from "node:fs/promises";
import type { Socket } from "node:net";
import path from "node:path";
import { z } from "zod";
import { applicationDirectory, privateDirectory } from "./profile.js";

// One rendezvous per account, independent of profiles, checkout paths and ports.
// Use a short relative socket name to stay within the macOS AF_UNIX path limit.
export async function localEndpoint() {
  const directory = await privateDirectory(path.join(applicationDirectory(), "run"));
  process.chdir(directory);
  return "./concordium.sock";
}

export async function claimEndpoint(endpoint: string) {
  // SQLite holds the OS write lock until close or process death, including SIGKILL.
  // Only the lock owner may remove a socket left by a crashed process.
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync("server.lock");
  try {
    db.exec("BEGIN IMMEDIATE");
    const file = await lstat(endpoint).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (file) {
      if (!file.isSocket()) throw new Error("Unexpected file at the local endpoint.");
      await unlink(endpoint);
    }
    return db;
  } catch (error) {
    db.close();
    if ((error as { errcode?: number }).errcode === 5) return undefined; // SQLITE_BUSY
    throw error;
  }
}

export const uploadMatch = z.strictObject({
  device: z.uuid(), campaign: z.string().min(1).max(255), revision: z.string().length(64), publicUploads: z.boolean()
});
export const requestSchema = z.strictObject({
  version: z.literal(1),
  environment: z.string(),
  command: z.enum(["stdio", "keep-alive", "status", "stop", "pair", "forget", "match-uploads"]),
  match: uploadMatch.optional(),
  id: z.uuid().optional(),
  code: z.string().regex(/^\d{6}$/).optional(),
  build: z.string().optional(),
  target: z.string().min(1).optional(),
  origin: z.string().optional(),
  idleTimeoutMs: z.number().int().positive().optional(),
  http: z.boolean().optional(),
  port: z.number().optional(),
});
export type LocalRequest = z.infer<typeof requestSchema>;

// Exchange one bounded control line before either side sends MCP data.
export function readControl(socket: Socket, timeout = 5000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const line: Buffer[] = [];
    let length = 0;
    const timer = setTimeout(() => finish(new Error("Local server handshake timed out.")), timeout);
    function finish(error?: Error) {
      clearTimeout(timer);
      socket.off("data", data);
      socket.off("close", closed);
      socket.pause();
      if (error) return reject(error);
      try { resolve(JSON.parse(Buffer.concat(line).toString("utf8"))); }
      catch { reject(new Error("Invalid local server response.")); }
    }
    function closed() { finish(new Error("Local server closed during handshake.")); }
    function data(chunk: Buffer) {
      const end = chunk.indexOf(10);
      const part = end < 0 ? chunk : chunk.subarray(0, end);
      length += part.length;
      if (length > 262144) return finish(new Error("Local request too large."));
      line.push(part);
      if (end < 0) return;
      finish();
      if (end + 1 < chunk.length) socket.unshift(chunk.subarray(end + 1));
    }
    socket.once("close", closed);
    socket.on("data", data);
  });
}
