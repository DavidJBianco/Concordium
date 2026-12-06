import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CampaignWorkspace, validateConfig } from "../dist/server/campaign-files.js";
import { hostPaths, setup } from "../scripts/campaign-workspace.mjs";

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "concordium-files-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, "Campaigns");
  await mkdir(root);
  const dest = path.join(dir, "remote");
  await mkdir(dest);
  const conf = path.join(dir, "rclone.conf");
  await writeFile(conf, '[test]\ntype = alias\nremote = ' + dest + '\n');
  const targets = { live: { remote: "test", origin: "https://example.test", world: "live", campaign: "Harbor", dataRoot: "" },
    rehearsal: { remote: "test", origin: "https://example.test", world: "test", campaign: "Harbor", dataRoot: "", directory: "test/Harbor" } };
  const config = { campaignRoot: root, targets, rcloneConfig: conf };
  return { dir, root, dest, config, ws: new CampaignWorkspace(config, root, conf) };
}
test("platform defaults, custom campaign root and repeat setup preserve the GM's targets", async t => {
  const { dir, root } = await fixture(t);
  const darwin = hostPaths({ home: dir, platform: "darwin", env: {} });
  assert.equal(darwin.configFile, path.join(dir, "Library/Application Support/Concordium/config.json"));
  assert.equal(darwin.campaignRoot, path.join(dir, "Documents/Campaigns"));
  const xdg = path.join(dir, "prefs"); await mkdir(xdg);
  await writeFile(path.join(xdg, "user-dirs.dirs"), 'XDG_DOCUMENTS_DIR="$HOME/My Papers"\n');
  const paths = hostPaths({ home: dir, platform: "linux", env: { XDG_CONFIG_HOME: xdg } });
  assert.equal(paths.configFile, path.join(xdg, "concordium/config.json"));
  assert.equal(paths.campaignRoot, path.join(dir, "My Papers/Campaigns"));
  await setup(paths, root);
  const config = JSON.parse(await readFile(paths.configFile));
  assert.equal(config.campaignRoot, root);
  config.targets.remember = { campaign: "A", origin: "https://example.test", world: "a", remote: "files", dataRoot: "" };
  await writeFile(paths.configFile, JSON.stringify(config));
  await setup(paths);
  assert.deepEqual(JSON.parse(await readFile(paths.configFile)), config);
});
test("default and explicit placements, instructions and reviewed edits survive a new server instance", async t => {
  const { ws, config, root } = await fixture(t);
  const pc = { campaign: "Harbor", adventure: "first-job", kind: "character", subject: "bricks", filename: "notes.md" };
  assert.equal((await ws.locate(pc)).path, "adventures/first-job/characters/bricks/notes.md");
  assert.equal((await ws.locate({ ...pc, source: true })).path, "adventures/first-job/characters/bricks/source/notes.md");
  assert.deepEqual(await readdir(root), []);
  await ws.write({ ...pc, text: "First sighting" });
  await ws.write({ campaign: "Harbor", path: "AGENTS.md", text: "Put maps under harborside/." });
  const restarted = new CampaignWorkspace(config, root);
  assert.match((await restarted.context("Harbor")).instructions, /harborside/);
  const named = { campaign: "Harbor", path: "harborside/overview.md" };
  await restarted.write({ ...named, text: "A" });
  await assert.rejects(restarted.write({ ...named, text: "B" }));
  await restarted.write({ ...named, expectedText: "A", text: "B" });
  await assert.rejects(restarted.write({ ...named, expectedText: "A", text: "C" }));
  assert.equal((await restarted.read(named)).text, "B");
  assert.deepEqual((await restarted.list({ campaign: "Harbor", query: "bricks" })).files, [(await ws.locate(pc)).path]);
});
test("optional session sources resolve locally and never enter a Foundry upload", async t => {
  const { ws, config, root, dest } = await fixture(t);
  for (const [kind, adventure, folder] of [["recording", "one", "recordings"], ["transcript", undefined, "transcripts"]]) {
    const scope = adventure ? "adventures/one" : "campaign";
    const placement = { campaign: "Harbor", kind, adventure, subject: "2026-12-01", filename: "part-1.txt" };
    const local = await ws.write({ ...placement, text: "private" });
    assert.equal(local.path, scope + "/notes/sessions/2026-12-01/" + folder + "/part-1.txt");
    assert.equal((await ws.read(local)).text, "private");
    await assert.rejects(ws.locate({ ...placement, subject: undefined }));
    await assert.rejects(ws.locate({ ...placement, path: "handouts/private.txt" }), /local.only/i);
  }
  const offline = new CampaignWorkspace(config, root);
  for (const apply of [false, true]) {
    for (const privatePath of ["adventures/one/notes/sessions/2026-12-01/recordings/take.mp3", "custom/TRANSCRIPTS/captions/part.vtt"]) {
      await assert.rejects(offline.transfer({ target: "live", direction: "upload", paths: ["shared.txt", privatePath], apply }), /local.only/i);
    }
  }
  assert.deepEqual(await readdir(dest), []);
  const music = "campaign/audio/night.mp3";
  await ws.write({ campaign: "Harbor", path: music, text: "music" });
  assert.equal((await ws.transfer({ target: "live", direction: "upload", paths: [music] })).results[0].status, "would_copy");
});

test("campaign operations reject traversal, unsafe roots and symlinks before creating files", async t => {
  const { ws, root, dir, config } = await fixture(t);
  await mkdir(path.join(root, "Harbor"));
  await symlink(dir, path.join(root, "Harbor", "shortcut"));
  for (const p of ["../outside.md", "/outside.md", "x/../outside.md", "shortcut/outside.md", ".git/config", "a\\b.md"]) {
    await assert.rejects(ws.write({ campaign: "Harbor", path: p, text: "no" }));
  }
  await assert.rejects(ws.context("../Harbor"));
  for (const directory of ["", "worlds/live", "../elsewhere", "Harbor/subfolder"]) {
    assert.throws(() => validateConfig({ ...config, targets: { ...config.targets, rehearsal: { ...config.targets.rehearsal, directory } } }));
  }
  assert.deepEqual((await ws.list({ campaign: "Harbor" })).files, []);
});
test("real rclone compares bytes, preserves independent targets, downloads explicitly and treats a missing remote as an error", async t => {
  const { ws, dest, root, config } = await fixture(t);
  const file = "adventures/one/handouts/seal.png", other = "remote-only.txt";
  await mkdir(path.dirname(path.join(root,"Harbor",file)), { recursive: true });
  await writeFile(path.join(root,"Harbor",file), "abc");
  const args = { target: "live", direction: "upload", paths: [file] };
  assert.equal((await ws.transfer(args)).results[0].status, "would_copy");
  assert.deepEqual(await readdir(dest), []);
  assert.equal((await ws.transfer({ ...args, apply: true })).results[0].status, "copied");
  assert.equal((await ws.transfer(args)).results[0].status, "identical");
  await writeFile(path.join(dest, "Harbor", file), "xyz");
  await writeFile(path.join(dest, "Harbor", other), "GM addition");
  assert.equal((await ws.transfer({ ...args, apply: true })).results[0].status, "conflict");
  assert.equal((await ws.transfer({ ...args, apply: true, target: "rehearsal" })).results[0].status, "copied");
  assert.equal(await readFile(path.join(dest, "Harbor",file), "utf8"), "xyz");
  assert.equal((await ws.transfer({ ...args, direction: "download", apply: true, paths: [other], downloadDirectory: "retrieved" })).results[0].status, "copied");
  assert.equal(await readFile(path.join(root,"Harbor/retrieved",other), "utf8"), "GM addition");
  assert.ok((await ws.remoteFiles({ target: "live" })).files.includes(other));
  await assert.rejects(ws.transfer({ ...args, target: "unknown" }));
  const broken = new CampaignWorkspace(config, root, path.join(root,"missing.conf"));
  await assert.rejects(broken.transfer(args));
});

test("WebDAV staging verifies remote bytes, distinguishes a missing Data root, and reports a disconnected backend", async t => {
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const { dir, root, dest, config } = await fixture(t);
  const httpd = spawn("rclone", ["serve", "webdav", dest, "--addr", "127.0.0.1:0", "--config", path.join(dir, "rclone.conf")]);
  const closed = once(httpd, "close");
  t.after(async () => { httpd.kill(); await closed; });
  const url = await new Promise((resolve, reject) => {
    let log = "";
    httpd.stderr.on("data", data => {
      log += data;
      const url = /http:\/\/127\.0\.0\.1:\d+\//.exec(log)?.[0];
      if (url) resolve(url);
    });
    httpd.once("error", reject);
    httpd.once("exit", () => reject(new Error(log)));
  });
  await writeFile(config.rcloneConfig, "[test]\ntype = webdav\nvendor = other\nurl = " + url + "\n");
  await mkdir(path.join(dest, "Data"));
  config.targets.live.dataRoot = "Data";
  const ws = new CampaignWorkspace(config, root, config.rcloneConfig);
  const args = { target: "live", direction: "upload", paths: ["notes/handout.txt"], apply: true };
  await ws.write({ campaign: "Harbor", path: args.paths[0], text: "hello" });
  const staged = (await ws.transfer(args)).results[0];
  assert.equal(staged.status, "copied", JSON.stringify(staged));
  assert.equal(staged.foundryPath, "Harbor/notes/handout.txt");
  assert.equal(await readFile(path.join(dest, "Data", staged.foundryPath), "utf8"), "hello");
  assert.deepEqual((await ws.remoteFiles({ target: "live" })).files, args.paths);
  config.targets.live.dataRoot = "nonexistent";
  const wrong = new CampaignWorkspace(config, root, config.rcloneConfig);
  await assert.rejects(wrong.transfer(args));
  httpd.kill(); await closed;
  await assert.rejects(ws.remoteFiles({ target: "live" }));
});

test("hosted collection listings address the Data root and nested directories as directories", async t => {
  const { ws } = await fixture(t);
  ws.target("live").dataRoot = "Data";
  const commands = [];
  // Model a WebDAV host that rejects file-style metadata requests for collections.
  ws.run = async args => {
    const remote = args.at(-1);
    if (!remote.endsWith("/")) throw new Error("Expected a WebDAV collection URL");
    commands.push(remote);
    return args.includes("--stat") ? '{"IsDir":true}' : '[{"Path":"seal.webp"}]';
  };
  const listed = await ws.remoteFiles({target: "live", directory: "maps"});
  assert.deepEqual(listed.files, ["maps/seal.webp"]);
  assert.ok(commands.includes("test:Data/"));
  assert.ok(commands.includes("test:Data/Harbor/maps/"));
});

test("campaign selection loads current table guidance before any file or Foundry task and isolates switches", async t => {
  const { ws, root } = await fixture(t);
  const { campaignInstructions } = await import("../dist/server/campaign-tools.js");
  for (const [campaign, guidance] of [["Harbor", "Keep the captain’s identity private."], ["Mountain", "Begin recaps in character."]]) {
    await mkdir(path.join(root, campaign));
    await writeFile(path.join(root, campaign, "AGENTS.md"), guidance);
  }
  assert.match(await campaignInstructions(ws, "Harbor"), /captain’s identity/);
  const second = await campaignInstructions(ws, "Mountain");
  assert.match(second, /Begin recaps/);
  assert.doesNotMatch(second, /captain/);
  assert.doesNotMatch(await campaignInstructions(ws), /captain|Begin recaps/);
  await writeFile(path.join(root, "Harbor/AGENTS.md"), "Use the new spoiler boundary.");
  assert.equal((await ws.context("Harbor")).instructions, "Use the new spoiler boundary.");
  assert.match(await campaignInstructions(ws, "Harbor"), /new spoiler boundary/);
  assert.equal((await ws.context("Empty")).instructions, null);
  assert.deepEqual((await readdir(root)).sort(), ["Harbor", "Mountain"]);
});

test("a later unsafe destination leaves a record of completed copies and unattempted files", async t => {
  const { ws, root, dest, dir } = await fixture(t);
  const campaign = "Harbor";
  await ws.write({campaign, path: "first.txt", text: "copied first"});
  await ws.write({campaign, path: "last.txt", text: "left alone"});
  await symlink(dir, path.join(root, campaign, "link"));
  const { results } = await ws.transfer({target: "live", direction: "upload", apply: true,
    paths: ["first.txt", "link/outside.txt", "last.txt"]});
  assert.deepEqual(results.map(file => file.status), ["copied", "failed", "not_started"]);
  assert.deepEqual(await readdir(path.join(dest, campaign)), ["first.txt"]);
});

test("up remounts edited configuration and launches Compose with the configured host paths", async t => {
  const { dir, root, config } = await fixture(t);
  const { up } = await import("../scripts/campaign-workspace.mjs");
  const paths = hostPaths({ home: dir, platform: "linux", env: {} });
  await setup(paths, root);
  await writeFile(paths.configFile, JSON.stringify(config));
  let launched;
  await up(paths, (cmd, args, options) => {
    launched = {cmd, args, env: options.env};
    return {status: 0};
  });
  assert.equal(launched.cmd, "docker");
  assert.ok(launched.args.includes("--force-recreate"));
  assert.equal(launched.env.CONCORDIUM_HOST_ROOT, root);
  assert.equal(launched.env.CONCORDIUM_HOST_RCLONE, config.rcloneConfig);
  assert.equal(launched.env.CONCORDIUM_HOST_CONFIG, paths.configFile);
});
