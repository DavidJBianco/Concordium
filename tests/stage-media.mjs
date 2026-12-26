import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, truncate, rm, mkdir, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stageMedia } from "../scripts/stage-media.mjs";
import { uploadAssetInput } from "../dist/shared/library.js";
import { handleLibrary } from "../dist/module/library.js";

test("inventory previews, stages same content once, and refuses the wrong world", async t => {
  const dir = await mkdtemp(join(tmpdir(), "concordium-media-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = join(dir, "seal.png"), second = join(dir, "copy.png"), big = join(dir, "ambience.mp3");
  await Promise.all([writeFile(first, "identical"), writeFile(second, "identical"), writeFile(big, "")]);
  await truncate(big, 16 * 1024 * 1024 + 1);
  const stored = []; let writes = 0;
  const run = async (upload, world = "test") => {
    const rows = [];
    await stageMedia({ files: [first, second, big], world, directory: "props", upload, report: row => rows.push(row),
      call: async (name, args) => {
        if (name === "describe_capabilities") return { world: "test" };
        if (name === "browse_assets") return { entries: stored, nextOffset: null };
        assert.equal(name, "upload_asset"); assert.equal(args.expectedWorld, world);
        writes++;
        const path = "campaign-assets-test/props/" + args.filename.replace(".png", "-unique.png");
        stored.push({ type: "file", path });
        return { path, bytes: 9 };
      } });
    return rows.map(r => r.status);
  };
  assert.deepEqual(await run(false), ["would_upload", "would_upload", "needs_manual_staging"]);
  assert.equal(writes, 0);
  await assert.rejects(run(true, "other"), /connected to test/);
  assert.deepEqual(await run(true), ["uploaded", "reuse", "needs_manual_staging"]);
  assert.deepEqual(await run(true), ["reuse", "reuse", "needs_manual_staging"]);
  assert.equal(writes, 1);
});

test("media staging rejects local session sources and aliases before contacting Foundry", async t => {
  const dir = await mkdtemp(join(tmpdir(), "concordium-private-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const privateDir = join(dir, "Recordings");
  await mkdir(privateDir);
  const recording = join(privateDir, "session.mp3"), alias = join(dir, "music.mp3");
  const music = join(dir, "ambience.mp3");
  await writeFile(recording, "table audio");
  await symlink(recording, alias);
  await writeFile(music, "score");
  for (const upload of [false, true]) {
    for (const selected of [recording, alias]) {
      await assert.rejects(stageMedia({ files: [music, selected], world: "test", directory: "props", upload,
        call: () => assert.fail("contacted Foundry for a private source") }), /local.only/i);
    }
  }
  assert.equal(uploadAssetInput.safeParse({ directory: "private/transcripts", filename: "clip.mp3", base64: "YQ==" }).success, false);
});

test("a full-sized ambience track survives decode and a world switch prevents upload", async () => {
  const bytes = Buffer.alloc(16 * 1024 * 1024, 0xfb);
  const args = { directory: "music", filename: "night.mp3", expectedWorld: "test", base64: bytes.toString("base64") };
  assert.equal(uploadAssetInput.safeParse(args).success, true);
  globalThis.game = { world: { id: "other" } };
  const upload = () => handleLibrary({ action: "upload_asset", ...args });
  await assert.rejects(upload(), /world changed/);
  game.world.id = "test";
  let writes = 0;
  globalThis.CONFIG = { ux: { FilePicker: { upload: async (source, directory, file) => {
    writes++; assert.equal(directory, "campaign-assets-test/music"); assert.equal(file.type, "audio/mpeg");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes);
    return { path: directory + "/" + file.name };
  } } } };
  assert.equal((await upload()).data.bytes, bytes.length);
  args.base64 = Buffer.alloc(bytes.length + 1).toString("base64");
  await assert.rejects(upload(), /16 MiB/);
  assert.equal(writes, 1);
});
