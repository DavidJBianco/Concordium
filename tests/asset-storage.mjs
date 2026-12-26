import { activateFixture } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { cli } from "./helpers/native.mjs";
import { once } from "node:events";
import { createServer } from "node:net";
import { CampaignWorkspace, validateConfig } from "../dist/server/campaign-files.js";
import { registerAssetTools } from "../dist/server/asset-tools.js";
import { referenceScan, repair } from "../dist/module/references.js";
import { Bucket } from "../dist/server/asset-store.js";
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { Readable } from "node:stream";
import { buffer } from "node:stream/consumers";

function document(type, id, raw, embedded = {}) {
  return {
    uuid: type + "." + id,
    documentName: type,
    raw,
    constructor: { metadata: { embedded } },
    toObject: () => structuredClone(raw),
    async update(changes) {
      for (const [field, value] of Object.entries(changes)) {
        const keys = field.split("."),
          k = keys.pop();
        keys.reduce((v, key) => v[key], raw)[k] = value;
      }
      return this;
    },
  };
}
test("references include actor inventories, editable journal source and possible uses without revealing private source", async () => {
  const original = "maps/Old%20Hall.png",
    target = "https://example.com/new.png";
  const html = '<p>private notes</p><img src="' + original + '">';
  const actor = document("Actor", 1, { items: [] }, { Item: "items" });
  const item = document("Item", 2, {
    system: { description: { value: html } },
    flags: { custom: { asset: original } },
    conditions: "{condition: poisoned}",
  });
  actor.getEmbeddedCollection = () => ({ contents: [item] });
  const page = document("JournalEntryPage", 3, {
    type: "text",
    text: { format: 2, markdown: "![map](" + original + ")" },
  });
  const macro = document("Macro", 4, { command: "show('" + original + "')" });
  const other = document("Actor", 5, {
    img: "elsewhere/Old%20Hall.png",
    prototypeToken: { texture: { src: "maps/*.png" } },
  });
  const docs = [actor, page, macro, other];
  globalThis.location = { origin: "https://test.invalid" };
  globalThis.game = {
    world: { id: "test" }, system: { id: "dnd5e", version: "6.1.2" },
    collections: new Map([["actors", { contents: docs }]]),
    packs: { contents: [{ collection: "skip" }] },
  };
  globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2, HTML: 1 } };
  activateFixture();
  globalThis.fromUuid = async (uuid) => [item, ...docs].find((d) => d.uuid === uuid);
  const r = await referenceScan({
    action: "asset_scan",
    world: "test",
    replacements: { [original]: target },
  });
  assert.equal(r.confirmed.length, 2);
  assert.equal(r.possible.length, 3);
  assert.deepEqual(r.unchecked, ["skip"]);
  assert(!JSON.stringify(r).includes("private notes"));
  const apply = { review: r.review, undo: false };
  page.raw.text.markdown += " changed";
  assert.deepEqual(
    (await repair(apply)).results.map((x) => x.status),
    ["updated", "conflict"],
  );
  assert.equal(item.raw.system.description.value, html.replace(original, target));
  assert.equal(item.raw.flags.custom.asset, original);
  assert.equal(other.raw.img, "elsewhere/Old%20Hall.png");
  item.raw.system.description.value += " later";
  assert.equal((await repair({ ...apply, undo: true })).results[0].status, "conflict");
  assert.match(item.raw.system.description.value, /later$/);
});
test(
  "a local S3 bucket supports the campaign lifecycle without a GM or a cloud account",
  { timeout: 60000 },
  async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), "assets-"));
    const bucketRoot = path.join(root, "s3"),
      local = path.join(root, "workspace");
    await mkdir(bucketRoot);
    await mkdir(path.join(local, "Harbor"), { recursive: true });
    const listener = createServer().listen(0, "127.0.0.1");
    await once(listener, "listening");
    const port = listener.address().port;
    await new Promise((resolve) => listener.close(resolve));
    const endpoint = "http://127.0.0.1:" + port;
    const child = spawn("rclone", [
      "serve",
      "s3",
      bucketRoot,
      "--addr",
      "127.0.0.1:" + port,
      "--config",
      path.join(root, "rclone.conf"),
      "--auth-key",
      "testkey,testsecret",
    ]);
    const done = once(child, "close");
    t.after(async () => {
      child.kill();
      await done;
      await rm(root, { recursive: true, force: true });
    });
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.stderr.on("data", (buf) => {
        if (String(buf).includes("127.0.0.1:")) resolve();
      });
      child.once("exit", () => reject(new Error("S3 failed to start")));
    });
    const config = {
      provider: "s3",
      endpoint,
      forcePathStyle: true,
      region: "us-east-1",
      bucket: "campaigns",
      prefix: "harbor",
      accessKeyId: "testkey",
      secretAccessKey: "testsecret",
    };
    const workspace = new CampaignWorkspace({ campaignRoot: local, storage: { Harbor: config } }, local);
    assert.throws(() =>
      validateConfig({
        campaignRoot: local,
        storage: { Harbor: config, B: { ...config, prefix: "harbor/sub" } },
      }),
    );
    const bucket = new Bucket(workspace.config.storage.Harbor);
    await bucket.client.send(new CreateBucketCommand({ Bucket: config.bucket }));
    const profile = path.join(root, "profile");
    await mkdir(profile, { mode: 0o700 });
    await writeFile(path.join(profile, "config.json"), JSON.stringify(workspace.config), { mode: 0o600 });
    const audit = await promisify(execFile)(process.execPath, [
      cli, "storage", "check", "Harbor", "--profile", profile,
    ]);
    assert.doesNotMatch(audit.stdout + audit.stderr, /testsecret/);
    assert.equal(JSON.parse(audit.stdout).authenticatedList, true);
    assert.equal(JSON.parse(audit.stdout).prefix, "harbor");
    const tools = {};
    const bridge = { session: 1 };
    registerAssetTools(
      {
        registerTool(name, schema, callback) {
          tools[name] = callback;
        },
      },
      bridge,
      { workspace, backups: path.join(profile, "backups") },
    );
    const call = async (name, params, err = false) => {
      const r = await tools[name]({ campaign: "Harbor", ...params });
      assert.equal(!!r.isError, err, JSON.stringify(r.structuredContent));
      assert(!JSON.stringify(r).includes("testsecret"));
      return r.structuredContent;
    };
    // Run exact limits on both sides and ensure no oversized object lands in either directory.
    const limits = workspace.config.storage.Harbor;
    limits.warnBytes = 4;
    limits.maxBytes = 6;
    for (const size of [3, 4, 5, 6, 7]) {
      const key = "threshold-" + size + ".mp4";
      const bytes = Buffer.alloc(size, 0x3a);
      await writeFile(path.join(local, "Harbor", key), bytes);
      const args = { localPath: key };
      const put = await call("upload_campaign_asset", args, size > 6);
      if (size > 6) {
        assert.match(put.message, /limit/i);
        assert.equal(await bucket.info(key), null);
        continue;
      }
      if (size > 4) {
        assert.equal(put.status, "review");
        assert.equal(await bucket.info(key), null);
        assert.equal(
          (await call("upload_campaign_asset", { ...args, review: put.review })).status,
          "uploaded",
        );
      } else assert.equal(put.status, "uploaded");
      const dl = { operation: "download", path: key, destination: "dl-" + key };
      const response = await call("asset_library", dl);
      if (size > 4) {
        assert.equal(response.status, "review");
        await call("asset_library", { ...dl, review: response.review });
      }
      assert.deepEqual(await readFile(path.join(local, "Harbor", dl.destination)), bytes);
      limits.maxBytes = 2;
      await call("asset_library", { ...dl, destination: "blocked-" + key }, true);
      await assert.rejects(stat(path.join(local, "Harbor", "blocked-" + key)));
      limits.maxBytes = 6;
      await bucket.remove(await bucket.info(key));
    }
    delete limits.warnBytes;
    delete limits.maxBytes;
    for (const file of (await workspace.list({ campaign: "Harbor", query: "threshold-" })).files)
      await rm(path.join(local, "Harbor", file));
    const source = path.join(local, "Harbor", "map.png");
    await writeFile(source, "original");
    const upload = (destination) => call("upload_campaign_asset", { localPath: "map.png", destination });
    for (const name of ["s01/map.png", "s010/map.png", "unused.png"])
      assert.equal((await upload(name)).status, "uploaded");
    assert.equal((await upload("s01/map.png")).status, "reused");
    await call("upload_campaign_asset", { localPath: "transcripts/map.png" }, true);
    await call("asset_library", { operation: "stat", path: "../outside" }, true);
    const paths = await call("asset_library", { operation: "list", path: "s01" });
    assert.deepEqual(paths.files, ["s01/map.png"]);
    const siblingPath = path.join(bucketRoot, "campaigns", "harbor-other", "s01");
    await mkdir(siblingPath, { recursive: true });
    await writeFile(path.join(siblingPath, "map.png"), "sibling");
    const b = await call("asset_backup", { operation: "create", includeWorkspace: true });
    assert.equal(b.complete, true);
    assert.equal(b.files, 4);
    await writeFile(source, "changed");
    const conflict = await upload("s01/map.png");
    assert.equal(conflict.status, "review");
    assert.match(conflict.warning, /No verified native rollback/);
    await call("upload_campaign_asset", {
      localPath: "map.png",
      destination: "s01/map.png",
      review: conflict.review,
    });
    const verify = await call("asset_backup", { operation: "verify", archive: b.archive });
    assert.equal(verify.sha256, b.sha256);
    const selection = { archive: b.archive, directory: "s01" };
    const preview = await call("restore_assets", selection);
    assert.equal(preview.steps.length, 1);
    assert.equal(preview.steps[0].status, "rename");
    const restored = await call("restore_assets", { ...selection, review: preview.review });
    assert.equal(restored.status, "restored");
    const get = async (key) => readFile(path.join(bucketRoot, "campaigns", "harbor", key), "utf8");
    assert.equal(await get(restored.results[0].dest), "original");
    assert.equal(await get("s01/map.png"), "changed");
    const all = await call("restore_assets", { archive: b.archive });
    assert.equal(all.steps.length, 3);
    const single = await call("restore_assets", {
      archive: b.archive,
      file: "unused.png",
      destination: "new",
    });
    assert.equal(single.steps.length, 1);
    assert.equal(single.steps[0].dest, "new/unused.png");
    await call("asset_library", { operation: "download", path: "s01/map.png", destination: "copy.png" });
    assert.equal(await readFile(path.join(local, "Harbor", "copy.png"), "utf8"), "changed");
    await call("asset_library", { operation: "download", path: "s01/map.png", destination: "map.png" }, true);
    await call("asset_library", { operation: "delete", path: "s01/map.png" }, true);
    assert.equal(await get("s01/map.png"), "changed");
    const gmSource = "maps/tavern.png";
    const fromPicker = Buffer.from("native-map");
    const level = document("Level", "abc", { background: { src: gmSource } });
    const token = document("Token", "rooker", { ring: { subject: { texture: gmSource + "?cb=77", scale: 1.5 } } });
    const actor = document("Actor", "rooker", { prototypeToken: { ring: { subject: { texture: gmSource + "?v=123" } } } });
    const scene = document("Scene", "demo", { levels: [], tokens: [] }, { Level: "levels", Token: "tokens" });
    scene.getEmbeddedCollection = type => ({ contents: [type === "Level" ? level : token] });
    globalThis.game = {
      world: { id: "test" },
      collections: new Map([["Scene", { contents: [scene] }], ["Actor", { contents: [actor] }]]),
      packs: { contents: [] },
    };
    globalThis.location = { origin: "https://test.invalid" };
    globalThis.fromUuid = async uuid => [level, token, actor].find(doc => doc.uuid === uuid);
    bridge.run = async (r) => {
      switch (r.action) {
        case "describe_capabilities":
          return { data: { world: "test", isGM: true, assetProtocol: 1 } };
        case "asset_scan":
          return { data: await referenceScan(r) };
        case "asset_repair":
          return { data: await repair(r) };
        case "asset_io":
          if (r.op === "startRead") return { data: { transfer: "123", size: fromPicker.length } };
          if (r.op === "chunk") return { data: { bytes: fromPicker.toString("base64") } };
          return { data: {} };
        default:
          throw Error("unexpected request");
      }
    };
    const signed = gmSource + "?v=1&X-Amz-Signature=testsecret";
    const blocked = await call("migrate_assets", { paths: [signed, gmSource + "?width=60"] });
    assert.equal(blocked.status, "skipped");
    assert.equal(blocked.skipped.length, 2);
    const manual = await call("asset_references", { operation: "preview", source: signed, destination: "s01/map.png" }, true);
    assert.match(manual.message, /Manual link review/);
    const request = { scene: scene.uuid, paths: [gmSource + "?t=1", "/" + gmSource + "?version=two"] };
    const migration = await call("migrate_assets", request);
    assert.equal(migration.preview.length, 1);
    assert.deepEqual(migration.skipped, []);
    const transfer = await call("migrate_assets", { ...request, review: migration.review });
    assert.equal(await get(gmSource), "native-map");
    assert.equal(level.raw.background.src, gmSource);
    assert.deepEqual(transfer.fileSummary, { copied: 1, reused: 0, skipped: 0, unverified: 0 });
    assert.equal(transfer.referenceSummary.status, "pending_review");
    assert.equal(transfer.referenceSummary.confirmed, 3);
    assert.equal(transfer.referenceSummary.updated, 0);
    const applied = await call("asset_references", {
      operation: "apply",
      review: transfer.references.review,
    });
    assert.equal(applied.changes.results[0].status, "updated");
    assert.equal(applied.referenceSummary.updated, 3);
    assert.equal(applied.referenceSummary.status, "clear_in_scanned_scope");
    assert.equal(token.raw.ring.subject.texture, level.raw.background.src);
    assert.equal(actor.raw.prototypeToken.ring.subject.texture, level.raw.background.src);
    assert.equal(token.raw.ring.subject.scale, 1.5);
    assert.equal(level.raw.background.src, endpoint + "/campaigns/harbor/" + gmSource);
    const remove = { operation: "delete", path: gmSource };
    assert.equal((await call("asset_library", remove)).status, "in_use");
    const move = { operation: "rename", path: gmSource, destination: "maps/renamed.png" };
    const movePlan = await call("asset_library", move);
    const moved = await call("asset_library", { ...move, review: movePlan.review });
    assert.equal(await get(gmSource), "native-map");
    await call("asset_references", { operation: "apply", review: moved.references.review });
    assert.equal(await get(move.destination), "native-map");
    const clean = await call("asset_library", remove);
    assert.equal(clean.status, "review");
    const removed = await call("asset_library", { ...remove, review: clean.review });
    assert.equal(removed.status, "deleted");
    await assert.rejects(get(gmSource));
    // Drop the acknowledgement after S3 accepted the second file.
    const pathsToMove = ["maps/a.png", "maps/b.png", "maps/c.png"];
    const plan = await call("migrate_assets", { paths: pathsToMove });
    const put = Bucket.prototype.put;
    const writes = [];
    const intercepted = t.mock.method(Bucket.prototype, "put", async function (key, ...args) {
      writes.push(key);
      const result = await put.call(this, key, ...args);
      if (key === pathsToMove[1]) throw Error("lost response");
      return result;
    });
    const interrupted = await call("migrate_assets", { paths: pathsToMove, review: plan.review });
    assert.equal(interrupted.status, "incomplete");
    assert.equal(interrupted.error.status, "unknown");
    assert.equal(interrupted.results.length, 1);
    assert.equal(interrupted.failed, pathsToMove[1]);
    assert.deepEqual(interrupted.notStarted, [pathsToMove[2]]);
    const retry = await call("migrate_assets", { paths: pathsToMove, review: plan.review });
    assert.equal(retry.status, "review");
    const progress = [];
    const resumed = await tools.migrate_assets(
      { campaign: "Harbor", paths: pathsToMove, review: retry.review },
      { mcpReq: { _meta: { progressToken: 0 }, notify: async (r) => progress.push(r.params) } },
    );
    assert.deepEqual(
      resumed.structuredContent.results.map((s) => s.status),
      ["reused", "reused", "copied"],
    );
    assert.deepEqual(writes, pathsToMove);
    assert.equal(progress.at(-1).progress, progress.at(-1).total);
    assert.equal(progress.at(-1).progressToken, 0);
    intercepted.mock.restore();
    const failedInspection = await call("migrate_assets", { paths: ["maps/not-media.exe"] });
    assert.equal(failedInspection.phase, "inspect");
    assert.equal(failedInspection.failed, "maps/not-media.exe");
    assert.equal((await call("migrate_assets", { paths: ["worlds/demo/world.json"] })).status, "skipped");
    // The last file can change between readback and the reference review.
    const changing = ["maps/unsteady.png"];
    const changePlan = await call("migrate_assets", { paths: changing });
    const changed = await tools.migrate_assets(
      { campaign: "Harbor", paths: changing, review: changePlan.review },
      {
        mcpReq: {
          _meta: { progressToken: "test" },
          notify: async (r) => {
            if (r.params.message.startsWith("Verified "))
              await writeFile(path.join(bucketRoot, "campaigns/harbor", changing[0]), "concurrent edit");
          },
        },
      },
    );
    assert.equal(changed.structuredContent.status, "incomplete");
    assert.equal(changed.structuredContent.phase, "references");
    assert.equal(changed.structuredContent.references, undefined);
    assert.equal((await call("migrate_assets", { paths: changing })).status, "choose_another_directory");
    assert.equal(await get(changing[0]), "concurrent edit");
    const large = Buffer.alloc(33 * 1024 * 1024, 0x42);
    await writeFile(source, large);
    const multi = await upload("large.png");
    assert.equal(multi.status, "uploaded");
    assert.equal(multi.size, large.length);
    assert.deepEqual(await readFile(path.join(bucketRoot, "campaigns/harbor/large.png")), large);
    assert.equal(await readFile(path.join(siblingPath, "map.png"), "utf8"), "sibling");
    await writeFile(path.join(profile, "backups", "Harbor", b.archive), "damaged");
    await call("restore_assets", selection, true);
  },
);

test("versioned S3 overwrites require fresh review and return both native versions", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "concordium-version-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "Harbor"));
  await writeFile(path.join(root, "Harbor/map.png"), "new");
  const config = {
    provider: "s3",
    bucket: "maps-test",
    region: "us-east-1",
    accessKeyId: "unused",
    secretAccessKey: "unused",
  };
  const ws = new CampaignWorkspace({ campaignRoot: root, storage: { Harbor: config } }, root);
  let version = 1,
    bytes = Buffer.from("old");
  t.mock.method(S3Client.prototype, "send", async (cmd) => {
    const meta = { VersionId: String(version), ETag: '"etag' + version + '"', ContentLength: bytes.length };
    switch (cmd.constructor.name) {
      case "GetBucketVersioningCommand":
        return { Status: "Enabled" };
      case "HeadObjectCommand":
        return meta;
      case "GetObjectCommand":
        return { ...meta, Body: Readable.from([bytes]) };
      case "PutObjectCommand":
        assert.equal(cmd.input.IfMatch, meta.ETag);
        assert.equal(cmd.input.ContentType, "image/png");
        bytes = await buffer(cmd.input.Body);
        return { VersionId: String(++version) };
      default:
        throw Error("Unexpected S3 request");
    }
  });
  const tools = {};
  registerAssetTools(
    {
      registerTool(name, schema, cb) {
        tools[name] = cb;
      },
    },
    {},
    { workspace: ws, backups: path.join(ws.root, "..", "private") },
  );
  const upload = async (review) =>
    (await tools.upload_campaign_asset({ campaign: "Harbor", localPath: "map.png", review }))
      .structuredContent;
  const first = await upload();
  assert.equal(first.versioning, "Enabled");
  assert.doesNotMatch(first.warning, /No verified native rollback/);
  version++;
  const next = await upload(first.review);
  assert.equal(next.status, "review");
  assert.equal(bytes.toString(), "old");
  const result = await upload(next.review);
  assert.equal(result.previousVersion, "2");
  assert.equal(result.version, "3");
  assert.equal(bytes.toString(), "new");
});

test("GM chooser, chunked FilePicker transfers, cancellation and world changes", async (t) => {
  const { assetIO, clearTransfers } = await import("../dist/module/asset-io.js");
  const world = "assets-test",
    root = "campaign-assets-" + world;
  const oldFetch = globalThis.fetch;
  const dir = await mkdtemp(path.join(tmpdir(), "chooser-"));
  t.after(async () => {
    clearTransfers();
    globalThis.fetch = oldFetch;
    await rm(dir, { recursive: true, force: true });
  });
  let input;
  const folders = new Set(),
    files = new Map();
  globalThis.location = { origin: "https://foundry.example" };
  globalThis.game = { world: { id: world } };
  globalThis.document = {
    baseURI: location.origin + "/game",
    body: { append() {} },
    createElement(tag) {
      if (tag === "input") return (input = {});
      return { append() {}, showModal() {}, remove() {} };
    },
  };
  globalThis.CONFIG = {
    ux: {
      FilePicker: {
        async browse(source, dir) {
          const here = (name) => name.split("/").slice(0, -1).join("/") === dir;
          return { dirs: [...folders].filter(here), files: [...files.keys()].filter(here) };
        },
        async createDirectory(source, dir) {
          folders.add(dir);
          return { dir };
        },
        async upload(source, dir, file) {
          const path = dir + "/" + file.name;
          files.set(path, file);
          return { path };
        },
      },
    },
  };
  globalThis.fetch = async (url) => new Response(files.get(decodeURIComponent(url.pathname.slice(1))));
  const bridge = {
    session: 7,
    async run(r) {
      if (r.action === "describe_capabilities")
        return { data: { isGM: true, world: game.world.id, assetProtocol: 1 } };
      return { data: await assetIO(r) };
    },
  };
  const tools = {};
  registerAssetTools(
    {
      registerTool(name, schema, cb) {
        tools[name] = cb;
      },
    },
    bridge,
    { backups: tmpdir(), workspace: new CampaignWorkspace({ campaignRoot: dir }, dir) },
  );
  const choose = async (args) => (await tools.upload_campaign_asset(args)).structuredContent;
  const destination = "s01/map.png";
  const request = await choose({ destination });
  assert.equal(request.status, "pending");
  const bytes = Buffer.alloc(17 * 1024 * 1024, 0xac);
  input.files = [new File([bytes], "test.png")];
  input.onchange();
  assert.equal((await choose({ requestId: request.requestId })).status, "uploaded");
  assert.deepEqual(Buffer.from(await files.get(root + "/" + destination).arrayBuffer()), bytes);
  assert.equal(
    (await tools.asset_library({ operation: "stat", path: destination })).structuredContent.size,
    bytes.length,
  );
  const cancel = await choose({ destination: "music.ogg" });
  input.oncancel();
  assert.equal((await choose({ requestId: cancel.requestId })).status, "cancelled");
  const other = await choose({ destination: "handout.pdf" });
  bridge.session++;
  assert.equal((await choose({ requestId: other.requestId })).status, "error");
  assert.equal(files.size, 1);
  const limited = {};
  registerAssetTools(
    {
      registerTool(n, s, f) {
        limited[n] = f;
      },
    },
    bridge,
    { backups: tmpdir(), workspace: new CampaignWorkspace({
      campaignRoot: dir, storage: { Harbor: { provider: "filepicker", warnBytes: 3, maxBytes: 5 } }
    }, dir) },
  );
  for (const [ext, size] of [
    ["pdf", 3],
    ["mp4", 4],
    ["ogg", 5],
    ["jpg", 6],
  ]) {
    const destination = "s01/new." + ext;
    const choose = async (i) => (await limited.upload_campaign_asset(i)).structuredContent;
    const { requestId } = await choose({ destination });
    input.files = [new File([Buffer.alloc(size, 0x11)], "test." + ext)];
    input.onchange();
    const outcome = await choose({ requestId });
    if (size > 5) {
      assert.match(outcome.status, /limit/i);
      assert(!files.has(root + "/" + destination));
      continue;
    }
    if (size > 3) {
      assert.equal(outcome.status, "review");
      assert(!files.has(root + "/" + destination));
      assert.equal((await choose({ requestId, review: outcome.review })).status, "uploaded");
    } else assert.equal(outcome.status, "uploaded");
    assert.equal(files.get(root + "/" + destination).size, size);
  }
  assert.equal((await choose({ destination: "s01/file.exe" })).status, "error");
});
test("credentials and prefix policies stay scoped", async (t) => {
  const { policies } = await import("../dist/server/storage-admin.js");
  const { allowsImage } = await import("../dist/server/asset-tools.js");
  const { targetContext } = await import("../dist/server/foundry-bridge.js");
  const root = await mkdtemp(path.join(tmpdir(), "admin-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const c = {
    provider: "s3",
    region: "us-east-1",
    bucket: "maps-test",
    prefix: "one",
    accessKeyId: "dummy",
    secretAccessKey: "dummy",
  };
  const config = validateConfig({
    campaignRoot: root,
    storage: { Harbor: c },
    targets: { test: { origin: "https://example.net", world: "test", campaign: "Harbor" } },
  });
  const policy = policies(config.storage.Harbor);
  assert.equal(policy.read.Statement[0].Action, "s3:GetObject");
  assert.equal(policy.read.Statement[0].Resource, "arn:aws:s3:::maps-test/one/*");
  const url = "https://maps-test.s3.us-east-1.amazonaws.com/one/maps/test.png";
  assert(allowsImage(config.storage, url));
  assert(!allowsImage(config.storage, url.replace("/one/", "/two/")));
  assert(!allowsImage(config.storage, url.replace("/maps/", "/%2e%2e/")));
  targetContext.run({ origin: "https://example.net", campaign: "Other" }, () =>
    assert(!allowsImage(config.storage, url)),
  );
});

test("backup reports missing, external and changed files without forwarding signed links", async (t) => {
  const { backup, unpack } = await import("../dist/server/asset-archives.js");
  const temp = await mkdtemp(path.join(tmpdir(), "captures-"));
  t.after(async () => {
    await rm(temp, { recursive: true, force: true });
  });
  const base = "campaign-assets-test/";
  const page = document("JournalEntryPage", 1, {
    type: "text",
    text: {
      format: 2,
      markdown:
        "![inside](" +
        base +
        "a.png) ![missing](" +
        base +
        "missing.png) ![hidden](https://account:password@example.net/a.png?token=secret#private)",
    },
  });
  const actor = document("Actor", 2, {
    img: base + "changed.png",
    prototypeToken: { texture: { src: "tokens/*.png" } },
  });
  const item = document("Item", 3, { img: "modules/example/map.jpg" });
  globalThis.location = { origin: "https://game.invalid" };
  globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2, HTML: 1 } };
  globalThis.game = {
    world: { id: "test" },
    collections: new Map([["test", { contents: [page, actor] }]]),
    packs: {
      contents: [
        { collection: "locked", visible: true, locked: true, getDocuments: async () => [item] },
        { collection: "ignored" },
      ],
    },
  };
  const scan = await referenceScan({
    action: "asset_scan",
    world: "test",
    inventory: true,
    packs: ["locked"],
  });
  assert.doesNotMatch(JSON.stringify(scan), /secret|password|private/);
  const calls = {};
  const store = {
    root: base,
    list: async () => ["a.png", "changed.png", "unreadable.png"],
    async get(key, to) {
      if (key === "unreadable.png") throw Error("private details");
      calls[key] = (calls[key] ?? 0) + 1;
      await writeFile(to, key === "changed.png" && calls[key] === 2 ? "BBBB" : "AAAA");
      return { path: key, reference: base + key };
    },
  };
  const b = await backup(temp, store, "Harbor", temp, undefined, scan);
  assert.equal(b.verified, true);
  assert.equal(b.complete, false);
  assert.equal(b.files, 1);
  assert.deepEqual(b.consistency.changed, ["assets/changed.png"]);
  assert.deepEqual(b.consistency.unreadable, ["assets/unreadable.png"]);
  assert.equal(b.dependencies.status, "partial");
  assert.deepEqual(b.dependencies.unchecked, ["ignored"]);
  assert.deepEqual(
    b.dependencies.findings.map((f) => f.reason),
    ["not_archived", "external", "not_archived", "pattern", "external"],
  );
  assert.equal(b.dependencies.findings.at(-1).locked, true);
  const zip = await unpack(path.join(temp, "Harbor", b.archive), "Harbor", temp);
  assert.deepEqual(zip.manifest.dependencies, b.dependencies);
  assert.deepEqual(
    zip.files.map((f) => f.path),
    ["a.png"],
  );
  const s3 = {
    root: "https://test.example/",
    list: async () => ["moved.png"],
    get: async (key, to) => {
      await writeFile(to, "first");
      return { etag: "before", version: "1", reference: "https://test.example/" + key };
    },
    info: async () => ({ etag: "after", version: "2" }),
  };
  const changed = await backup(temp, s3, "Harbor", temp);
  assert.equal(changed.complete, false);
  assert.deepEqual(changed.consistency.changed, ["assets/moved.png"]);
  assert.equal(changed.dependencies.status, "unavailable");
});

test("native bucket check sends only bucket and prefix and never disables direct S3", async (t) => {
  const { pickerAccess } = await import("../dist/module/asset-io.js");
  const config = {
    provider: "s3",
    bucket: "harbor-test",
    prefix: "harbor",
    region: "nyc3",
    accessKeyId: "id",
    secretAccessKey: "sensitive",
  };
  const ws = new CampaignWorkspace({ campaignRoot: "/fixtures", storage: { Harbor: config } }, "/fixtures");
  globalThis.game = { world: { id: "test" } };
  let readable = true;
  globalThis.CONFIG = {
    ux: {
      FilePicker: {
        browse: async (...args) => {
          assert.deepEqual(args, ["s3", "harbor", { bucket: config.bucket }]);
          if (!readable) throw Error("testsecret");
          return { files: [], dirs: [] };
        },
      },
    },
  };
  const bridge = {
    session: 1,
    run: async (r) => {
      if (r.action === "describe_capabilities")
        return { data: { world: "test", isGM: true, assetProtocol: 1, assetInventory: true } };
      assert.doesNotMatch(JSON.stringify(r), /sensitive|accessKey/i);
      return { data: await pickerAccess(r) };
    },
  };
  t.mock.method(Bucket.prototype, "versioning", async () => "Disabled");
  const tools = {};
  registerAssetTools(
    {
      registerTool(name, s, fn) {
        tools[name] = fn;
      },
    },
    bridge,
    { workspace: ws, backups: path.join(ws.root, "..", "private") },
  );
  const cap = async () => (await tools.asset_library({ operation: "capabilities" })).structuredContent;
  assert.equal((await cap()).pickerAccess, "readable");
  readable = false;
  assert.equal((await cap()).pickerAccess, "unavailable");
  bridge.run = async () => {
    throw Error("No session");
  };
  assert.equal((await cap()).pickerAccess, "unverified");
  assert.equal((await cap()).provider, "s3");
});
