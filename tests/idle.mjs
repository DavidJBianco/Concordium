import { context } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer, request } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { idleMilliseconds } from "../dist/server/idle.js";
import { ServerActivity } from "../dist/server/activity.js";
import { validateConfig } from "../dist/server/campaign-paths.js";
import { connectGM, cli, origin, startNative } from "./helpers/native.mjs";

const run = promisify(execFile);
async function status({ profile, env }) {
  return JSON.parse((await run(process.execPath, [cli, "status", "--profile", profile], { env })).stdout);
}

test("legacy idle timeouts remain readable without adding one to new profiles", () => {
  assert.equal(validateConfig({ campaignRoot: "/campaigns" }).idleTimeout, undefined);
  assert.equal(idleMilliseconds("30s"), 30000);
  assert.equal(idleMilliseconds("15m"), 900000);
  assert.equal(idleMilliseconds("2h"), 7200000);
  for (const idleTimeout of ["", "5", "-1s", "0m", "1.5h", "600h", "forever", 30]) {
    assert.throws(() => validateConfig({ campaignRoot: "/campaigns", idleTimeout }));
  }
});

test("activity counts release once even if work fails after a disconnect", async () => {
  const activity = new ServerActivity();
  const leave = activity.hold("stdio");
  const operation = Promise.withResolvers();
  const work = activity.track(() => operation.promise);
  leave();
  leave();
  assert.equal(activity.status().stdio, 0);
  assert.equal(activity.status().operations, 1);
  const draining = activity.drain();
  await assert.rejects(activity.track(async () => assert.fail("new operation during stop")), /not started/);
  assert.equal(activity.status().operations, 1);
  operation.reject(new Error("cancelled"));
  await assert.rejects(work, /cancelled/);
  await draining;
  assert.equal(activity.status().operations, 0);
});

test("companion exit closes active GM, stdio and streaming HTTP connections", { timeout: 15000 }, async t => {
  const server = await startNative(t);
  const gm = await connectGM(server.address);
  t.after(() => gm.terminate());
  const client = await server.connect("still-open");
  const http = request("http://" + server.address + "/mcp", {
    method: "POST", headers: { ...server.headers, "Content-Type": "application/json", "Content-Length": "2" }
  });
  http.on("error", () => {});
  t.after(() => http.destroy());
  const httpClosed = new Promise(resolve => http.once("close", resolve));
  http.write("{");
  for (let i = 0; i < 20 && !(await status(server)).activity.http; i++) await wait(30);
  assert.deepEqual((await status(server)).activity, { gm: 1, companion: 1, stdio: 1, http: 1, operations: 0 });
  const gmClosed = once(gm, "close");
  const clientClosed = new Promise(resolve => { client.onclose = resolve; });
  server.release();
  await Promise.all([httpClosed, gmClosed, clientClosed]);
  assert.deepEqual(await server.closed, [0, null]);
  assert.equal((await status(server)).running, false);
  await assert.rejects(fetch("http://" + server.address + "/mcp"));
});

test("an in-flight S3 operation survives an MCP disconnect while the companion is open", { timeout: 15000 }, async t => {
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
  const worldContext = await context(client, gm);
  const listing = client.callTool({ name: "asset_library", arguments: { worldContext, operation: "list", campaign: "Test" } })
    .catch(error => error);
  const [, response] = await requestStarted;
  gm.close();
  await client.close();
  await wait(1200);
  const busy = await status(server);
  assert.equal(busy.activity.stdio, 0);
  assert.equal(busy.activity.operations, 1);
  assert.equal(busy.activity.companion, 1);
  response.writeHead(200, { "Content-Type": "application/xml" });
  response.end("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>");
  await listing;
  server.release();
  assert.deepEqual(await server.closed, [0, null]);
});
