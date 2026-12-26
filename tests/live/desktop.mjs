import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer, request } from "node:http";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { loopbackPort, runWorld } from "./harness.mjs";
import { startNative, control } from "../helpers/native.mjs";
import { dnd5e } from "./dnd5e.mjs";

const bucket = "test-harbor",
  prefix = "shared",
  region = "us-east-1";
const status = async (server) => (await control(server.address, "status")).bridge;
async function until(check, message) {
  for (let n = 0; n < 65; ++n) {
    const result = await check();
    if (result) return result;
    await delay(125);
  }
  assert.fail(message);
}

// Use rclone for signed requests, and expose just the test image to the player.
async function storage(t, root) {
  const store = join(root, "objects");
  await mkdir(join(store, bucket, prefix), { recursive: true });
  await mkdir(join(store, "test-other"));
  const keys = ["picker", "first", "second"].map((accessKeyId) => ({
    accessKeyId,
    secretAccessKey: randomBytes(24).toString("hex"),
  }));
  const port = await loopbackPort(),
    address = "127.0.0.1:" + port;
  const child = spawn("rclone", [
    "serve",
    "s3",
    store,
    "--addr",
    address,
    "--config",
    join(root, "rclone.conf"),
    ...keys.flatMap((k) => ["--auth-key", k.accessKeyId + "," + k.secretAccessKey]),
  ]);
  const done = once(child, "close");
  t.after(async () => {
    child.kill();
    await done;
  });
  let ready = false;
  child.stderr.on("data", (chunk) => {
    if (String(chunk).includes(address)) ready = true;
  });
  await until(() => ready, "Local S3 did not start");
  const used = new Set();
  const server = createServer(async (req, res) => {
    if (
      !req.headers.authorization &&
      req.method === "GET" &&
      req.url === "/" + bucket + "/" + prefix + "/marker.png"
    ) {
      try {
        const data = await readFile(join(store, bucket, prefix, "marker.png"));
        res.writeHead(200, { "content-type": "image/png", "access-control-allow-origin": "*" });
        return res.end(data);
      } catch {
        res.writeHead(404);
        return res.end();
      }
    }
    // Limit each companion to the shared test folder. Only the native picker can list buckets.
    const key = req.headers.authorization?.match(/Credential=([^/]+)/)?.[1];
    const { pathname, searchParams } = new URL(req.url, "http://127.0.0.1");
    if (key !== "picker") {
      const object = "/" + bucket + "/" + prefix + "/";
      const bucketRequest =
        ["/" + bucket, "/" + bucket + "/"].includes(pathname) &&
        (searchParams.has("versioning") || searchParams.get("prefix")?.startsWith(prefix + "/"));
      if (!["first", "second"].includes(key) || !(pathname.startsWith(object) || bucketRequest)) {
        res.writeHead(403);
        return res.end();
      }
    }
    used.add(key);
    const upstream = request(
      { hostname: "127.0.0.1", port, path: req.url, method: req.method, headers: req.headers },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => res.destroy());
    req.pipe(upstream);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const endpoint = "http://127.0.0.1:" + server.address().port;
  const s3 = { endpoint, forcePathStyle: true, region, buckets: [bucket, "test-other"], credentials: keys[0] };
  const library = {
    endpoint,
    forcePathStyle: true,
    region,
    bucket,
    provider: "s3",
    prefix,
    objectPublicRead: false,
  };
  return { s3, library, keys, used };
}

async function pair(page, server) {
  const code = await page.locator("#concordium-code strong").textContent({ timeout: 25000 });
  const pending = await until(async () => (await status(server)).pending, "No pairing request");
  await control(server.address, "pair", { id: pending.id, code });
  await until(async () => (await status(server)).connected, "GM did not connect");
}

async function panel(page, key) {
  await page.evaluate((key) => new (game.settings.menus.get("concordium." + key).type)().render(), key);
  const dialog = page
    .locator("dialog[open]")
    .filter({ hasText: key === "storage" ? "Campaign Storage" : "Access & Permissions" });
  await dialog.waitFor({ timeout: 3000 });
  return dialog;
}

test("paired GMs, player privacy and local shared storage", { timeout: 240000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "concordium-table-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { s3, library, keys, used } = await storage(t, root);
  const port = await loopbackPort();
  async function instance(i) {
    const profile = join(root, "profile-" + i),
      campaignRoot = join(root, "campaigns-" + i);
    const folder = join(campaignRoot, "Harbor");
    await mkdir(profile, { mode: 0o700 });
    await mkdir(folder, { recursive: true });
    const storage = i ? { Harbor: { ...library, ...keys[i] } } : {};
    await writeFile(join(profile, "config.json"), JSON.stringify({ campaignRoot, storage }), { mode: 0o600 });
    const server = await startNative(t, {
      profile,
      http: false,
      origin: "http://127.0.0.1:" + port,
      app: process.env.CONCORDIUM_TEST_APP,
    });
    return { ...server, folder };
  }
  const server = await instance(1);
  await runWorld(t, { ...dnd5e, server, port, s3 }, async ({ gm, player, caps, client, join: login }) => {
    assert.ok(await gm.evaluate(() => game.data.files.storages.includes("s3")));
    assert.equal(await player.locator("#concordium-control button,#concordium-code").count(), 0);
    await gm.evaluate(async () => {
      await User.create({ name: "Second GM", role: CONST.USER_ROLES.GAMEMASTER });
      await User.create({ name: "Assistant", role: CONST.USER_ROLES.ASSISTANT });
      await JournalEntry.create({ name: "Checkpoint" });
    });
    // Drop only the disposable browser's Foundry connection. Keep its MCP transport open.
    await gm.evaluate(() => game.socket.io.engine.close());
    await until(
      async () => (await client.callTool({ name: "describe_capabilities", arguments: {} })).isError,
      "Outage not reported",
    );
    const recovered = await until(
      async () =>
        (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent?.worldContext,
      "No recovery after socket loss",
    );
    assert.notEqual(recovered, caps.worldContext);
    const check = await client.callTool({ name: "read_journal_title", arguments: { worldContext: recovered } });
    assert.equal(check.structuredContent?.journal.title, "Checkpoint");
    console.log("Recovered the original GM and MCP client after socket loss");
    const second = await instance(2);
    const extra = await instance(0);
    const [other, assistant] = await Promise.all([
      login("Second GM", { bridgeAddress: second.address }),
      login("Assistant", { bridgeAddress: extra.address }),
    ]);
    await pair(other, second);
    const secondClient = await second.connect("second");
    const read = async (c) => {
      const result = await c.callTool({ name: "describe_capabilities", arguments: {} });
      assert.equal(result.structuredContent?.world, caps.world);
      const title = await c.callTool({
        name: "read_journal_title",
        arguments: { worldContext: result.structuredContent.worldContext },
      });
      assert.equal(title.structuredContent?.journal.title, "Checkpoint");
    };
    await Promise.all([read(client), read(secondClient)]);
    console.log("Two independent paired GMs read one world");

    assert.equal(await assistant.locator("#concordium-control button,#concordium-code").count(), 0);
    const access = await panel(gm, "permissions");
    await access.getByLabel("Allow Assistant").check();
    await access.getByText("Save", { exact: true }).click();
    await assistant.locator("#concordium-control button").click({ timeout: 4000 });
    await pair(assistant, extra);
    const assistantClient = await extra.connect("assistant");
    await read(assistantClient);
    console.log("Assistant granted");
    await configureStorage(gm, library, server, second, extra);
    const tool = async (c, name, args = {}, failure) => {
      const { structuredContent: state } = await c.callTool({ name: "describe_capabilities", arguments: {} });
      assert.equal(state.world, caps.world);
      const r = await c.callTool({ name, arguments: { worldContext: state.worldContext, ...args } });
      if (failure) {
        assert.ok(r.isError);
        assert.match(r.content[0].text, failure);
        return;
      }
      if (r.isError) throw Error(name + " " + r.content[0].text);
      return r.structuredContent;
    };
    await read(assistantClient);
    await tool(assistantClient, "asset_library", { operation: "capabilities" }, /shared bucket/);
    await tool(assistantClient, "upload_asset", { filename: "probe.png", base64: "AAAA" }, /shared bucket/);
    const a = (...args) => tool(client, ...args),
      b = (...args) => tool(secondClient, ...args);
    for (const call of [a, b]) {
      const result = await call("asset_library", { operation: "capabilities" });
      assert.equal(result.pickerAccess, "readable");
      assert.equal(result.root, library.endpoint + "/" + bucket + "/" + prefix + "/");
    }
    console.log("Two S3 libraries verified, unconfigured GM limited to world reads");
    await checkImages({ gm, player, server, second, library, a, b });
    assert.deepEqual(used, new Set(["first", "second", "picker"]));
    console.log("Replacement, private archive and restored image verified");
    const revoke = await panel(gm, "permissions");
    const label = "Revoke browser " + (await status(extra)).id.slice(0, 8);
    await revoke.getByLabel(label).check();
    await revoke.getByText("Save", { exact: true }).click();
    await until(async () => !(await status(extra)).connected, "Revocation did not take effect");
    await assistant.locator("#concordium-control button").waitFor({ state: "detached", timeout: 4500 });
    await Promise.all([read(client), read(secondClient)]);
    console.log("Only the selected browser lost access");
  });
});

async function configureStorage(gm, library, server, second, extra) {
  // A missing saved bucket must remain unselected, even when alternatives exist.
  await gm.evaluate(
    (library) => game.settings.set("concordium", "library", { ...library, bucket: "missing-bucket" }),
    library,
  );
  const missing = await panel(gm, "storage");
  await missing.locator("[name=bucket]").waitFor({ timeout: 6000 });
  assert.equal(await missing.locator("[name=bucket]").inputValue(), "");
  assert.match(await missing.locator("[role=status]").innerText(), /missing-bucket/);
  await missing.getByText("Cancel", { exact: true }).click();
  await until(
    async () => (await status(server)).library?.bucket === "missing-bucket",
    "Missing bucket was replaced",
  );
  const form = await panel(gm, "storage");

  await form.locator("[name=bucket]").selectOption(bucket, { timeout: 4000 });
  assert.equal(await form.locator("[name=endpoint]").inputValue(), library.endpoint);
  await form.getByText("Save", { exact: true }).click();
  assert.match(await form.locator("[role=alert]").innerText(), /signing region/);
  await form.locator("[name=region]").fill(region);
  await form.locator("[name=prefix]").fill(prefix);
  await form.locator("summary").click();
  await form.locator("[name=acl]").uncheck();
  await form.locator("[name=path]").check();
  await form.getByText("Save", { exact: true }).click();
  await until(
    async () => !(await form.count()) || (await form.locator("[role=alert]").innerText()),
    "Storage did not save",
  );
  if (await form.count()) throw Error(await form.locator("[role=alert]").innerText());
  const reopened = await panel(gm, "storage");
  await reopened.locator("[name=bucket]").waitFor({ timeout: 4000 });
  for (const [name, expected] of Object.entries({ bucket, region, prefix }))
    assert.equal(await reopened.locator("[name=" + name + "]").inputValue(), expected);
  await reopened.getByText("Cancel", { exact: true }).click();
  console.log("Native S3 settings persisted");
  for (const s of [server, second, extra])
    await until(
      async () => (await status(s)).storageState === (s === extra ? "missing" : "ready"),
      "S3 negotiation",
    );
}

async function checkImages({ gm, player, server, second, library, a, b }) {
  const source = join(server.folder, "marker.png");
  const image = async (color) =>
    Buffer.from(
      await gm.evaluate((color) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 128, 128);
        return canvas.toDataURL().split(",")[1];
      }, color),
      "base64",
    );
  const original = await image("blue"),
    revised = await image("green");
  const upload = { localPath: "marker.png" };
  await writeFile(source, original);
  const uploaded = await a("upload_campaign_asset", upload);
  assert.equal(uploaded.status, "uploaded");
  const url = library.endpoint + "/" + bucket + "/" + prefix + "/marker.png";
  const files = await gm.evaluate(
    async ({ bucket, prefix }) => (await CONFIG.ux.FilePicker.browse("s3", prefix, { bucket })).files,
    { bucket, prefix },
  );
  assert.ok(files.some((f) => f.endsWith("/marker.png")));
  const sceneId = await gm.evaluate(async (src) => {
    const scene = await Scene.create({
      name: "Shared map",
      width: 1200,
      height: 1000,
      tokenVision: false,
      tiles: [{ x: 500, y: 400, width: 128, height: 128, texture: { src } }],
    });
    await scene.activate();
    return scene.id;
  }, url);
  await player.waitForFunction(
    ([id, src]) => {
      const tile = canvas.tiles?.placeables?.[0];
      return (
        canvas.ready &&
        canvas.scene?.id === id &&
        tile?.document.texture.src === src &&
        tile.visible &&
        tile.mesh?.texture?.width === 128
      );
    },
    [sceneId, url],
    { timeout: 18000 },
  );
  console.log("Picker listing and player tile rendered");
  assert.deepEqual((await b("asset_library", { operation: "list" })).files, ["marker.png"]);
  const backup = await a("asset_backup", { operation: "create" });
  assert.ok((await a("asset_backup", { operation: "verify", archive: backup.archive })).verified);
  assert.deepEqual((await b("asset_backup", { operation: "list" })).archives, []);
  await writeFile(source, revised);
  const preview = await a("upload_campaign_asset", upload);
  assert.equal(preview.status, "review");
  await a("upload_campaign_asset", { ...upload, review: preview.review });
  const restore = { archive: backup.archive, file: "marker.png" };
  const plan = await a("restore_assets", restore);
  assert.equal(plan.steps[0].status, "rename");
  const restored = await a("restore_assets", { ...restore, review: plan.review });
  for (const [path, expected, destination] of [
    ["marker.png", revised, "new.png"],
    [restored.results[0].dest, original, "old.png"],
  ]) {
    await b("asset_library", { operation: "download", path, destination });
    assert.ok((await readFile(join(second.folder, destination))).equals(expected));
  }
}
