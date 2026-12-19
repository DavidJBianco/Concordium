import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, request } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { IdleShutdown, idleMilliseconds } from "../dist/server/idle.js";
import { validateConfig } from "../dist/server/campaign-paths.js";
import { connectGM, cli, origin, startNative } from "./helpers/native.mjs";

const run = promisify(execFile);
async function status({ profile, env }) {
  return JSON.parse((await run(process.execPath, [cli, "status", "--profile", profile], { env })).stdout);
}

test("idle timeouts use positive whole seconds, minutes or hours and reject timer overflow", () => {
  assert.equal(validateConfig({ campaignRoot: "/campaigns" }).idleTimeout, "5m");
  assert.equal(idleMilliseconds("30s"), 30000);
  assert.equal(idleMilliseconds("15m"), 900000);
  assert.equal(idleMilliseconds("2h"), 7200000);
  for (const idleTimeout of ["", "5", "-1s", "0m", "1.5h", "600h", "forever", 30]) {
    assert.throws(() => validateConfig({ campaignRoot: "/campaigns", idleTimeout }));
  }
});

test("the last operation starts a full countdown even if it fails after the caller disconnects", async t => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  let stopped = 0;
  const idle = new IdleShutdown(300000, () => stopped++);
  idle.start();
  t.mock.timers.tick(299999);
  const leave = idle.hold("stdio");
  const operation = Promise.withResolvers();
  const work = idle.track(() => operation.promise);
  leave();
  t.mock.timers.tick(600000);
  assert.equal(stopped, 0);
  operation.reject(new Error("cancelled"));
  await assert.rejects(work, /cancelled/);
  t.mock.timers.tick(299999);
  assert.equal(stopped, 0);
  const reconnect = idle.hold("gm");
  reconnect();
  t.mock.timers.tick(300000);
  assert.equal(stopped, 1);
  reconnect();
  t.mock.timers.tick(300000);
  assert.equal(stopped, 1);
});

test("only accepted GM, companion and HTTP connections postpone idle shutdown", { timeout: 15000 }, async t => {
  const server = await startNative(t, { args: ["--idle-timeout", "2s"] });
  const gm = await connectGM(server.address);
  t.after(() => gm.terminate());
  assert.equal((await status(server)).activity.gm, 1);
  const companion = spawn(process.execPath, [cli, "keep-alive", "--profile", server.profile], { env: server.env });
  t.after(() => companion.stdin.end());
  const closed = once(companion, "close");
  for (let i = 0; i < 20 && !(await status(server)).activity.companion; i++) await wait(30);
  assert.equal((await status(server)).activity.companion, 1);
  gm.close();
  await once(gm, "close");
  assert.equal((await status(server)).idleShutdownAt, null);
  const http = request("http://" + server.address + "/mcp", {
    method: "POST", headers: { ...server.headers, "Content-Type": "application/json", "Content-Length": "2" }
  });
  http.on("error", () => {});
  t.after(() => http.destroy());
  http.write("{");
  companion.stdin.end();
  assert.equal((await closed)[0], 0);
  const held = await status(server);
  assert.deepEqual(held.activity, { gm: 0, companion: 0, stdio: 0, http: 1, operations: 0 });
  assert.equal(held.idleShutdownAt, null);
  http.destroy();
  await once(http, "close").catch(() => {});
  const idle = await status(server);
  assert.ok(idle.idleShutdownAt);
  assert.equal((await fetch("http://" + server.address + "/mcp")).status, 401);
  assert.equal((await status(server)).idleShutdownAt, idle.idleShutdownAt);
  assert.deepEqual(await server.closed, [0, null]);
});

test("an in-flight S3 operation survives an MCP disconnect and postpones the countdown", { timeout: 15000 }, async t => {
  const home = await mkdtemp(path.join(tmpdir(), "concordium-inflight-"));
  const profile = path.join(home, "profile");
  const campaignRoot = path.join(home, "campaigns");
  await mkdir(profile, { mode: 0o700 });
  await mkdir(campaignRoot);
  const bucket = createServer();
  t.after(async () => {
    bucket.close();
    bucket.closeAllConnections();
    await rm(home, { recursive: true, force: true });
  });
  await once(bucket.listen(0, "127.0.0.1"), "listening");
  const storage = { Test: {
    provider: "s3", endpoint: "http://127.0.0.1:" + bucket.address().port, forcePathStyle: true,
    bucket: "test", region: "us-east-1", accessKeyId: "test", secretAccessKey: "test"
  } };
  await writeFile(path.join(profile, "config.json"), JSON.stringify({ campaignRoot, storage, idleTimeout: "1s" }),
    { mode: 0o600 });
  const server = await startNative(t, { profile, http: false });
  const client = await server.connect("assets");
  const {accessKeyId,secretAccessKey,...library} = storage.Test;
  bucket.once("request", (req,res) => {
    res.end("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>");
    bucket.once("request", (_,anon) => { anon.writeHead(403); anon.end(); });
  });
  const gm = await connectGM(server.address, {}, library);
  t.after(() => gm.terminate());
  while ((await status(server)).bridge.storageState === "checking") await wait(30);
  assert.equal((await status(server)).bridge.storageState,"ready");
  const requestStarted = once(bucket, "request");
  const listing = client.callTool({ name: "asset_library", arguments: { operation: "list", campaign: "Test" } })
    .catch(error => error);
  const [, response] = await requestStarted;
  gm.close();
  await client.close();
  await wait(1200);
  const busy = await status(server);
  assert.equal(busy.activity.stdio, 0);
  assert.equal(busy.activity.operations, 1);
  assert.equal(busy.idleShutdownAt, null);
  response.writeHead(200, { "Content-Type": "application/xml" });
  response.end("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>");
  await listing;
  assert.deepEqual(await server.closed, [0, null]);
});
