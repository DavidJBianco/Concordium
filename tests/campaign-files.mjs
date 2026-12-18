import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CampaignWorkspace, validateConfig } from "../dist/server/campaign-files.js";
import { profileDirectory, setup, privateDirectory } from "../dist/server/profile.js";

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "concordium-files-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, "Campaigns");
  await mkdir(root);
  const targets = { live: { origin: "https://example.test", world: "live", campaign: "Harbor" },
    rehearsal: { origin: "https://example.test", world: "test", campaign: "Harbor" } };
  const config = { campaignRoot: root, targets };
  return { dir, root, config, ws: new CampaignWorkspace(config, root) };
}
test("checkout profiles and repeated setup keep campaign roots and targets independent", async t => {
  const { dir, root } = await fixture(t);
  const profile = await privateDirectory(profileDirectory("checkout-a", dir, "darwin"));
  assert.notEqual(profile, profileDirectory("checkout-b", dir, "darwin"));
  const file = path.join(profile, "config.json");
  await setup(profile, root);
  const config = JSON.parse(await readFile(file));
  assert.equal(config.campaignRoot, root);
  config.targets.remember = { campaign: "A", origin: "https://example.test", world: "a" };
  await writeFile(file, JSON.stringify(config));
  await setup(profile);
  assert.deepEqual(JSON.parse(await readFile(file)), config);
  await assert.rejects(setup(profile, dir), /already exists/);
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
test("optional session sources resolve only in local session folders", async t => {
  const { ws } = await fixture(t);
  for (const [kind, adventure, folder] of [["recording", "one", "recordings"], ["transcript", undefined, "transcripts"]]) {
    const scope = adventure ? "adventures/one" : "campaign";
    const placement = { campaign: "Harbor", kind, adventure, subject: "2026-12-01", filename: "part-1.txt" };
    const local = await ws.write({ ...placement, text: "private" });
    assert.equal(local.path, scope + "/notes/sessions/2026-12-01/" + folder + "/part-1.txt");
    assert.equal((await ws.read(local)).text, "private");
    await assert.rejects(ws.locate({ ...placement, subject: undefined }));
    await assert.rejects(ws.locate({ ...placement, path: "handouts/private.txt" }), /local.only/i);
  }
});

test("campaign operations reject traversal, unsafe roots and symlinks before creating files", async t => {
  const { ws, root, dir, config } = await fixture(t);
  await mkdir(path.join(root, "Harbor"));
  await symlink(dir, path.join(root, "Harbor", "shortcut"));
  for (const p of ["../outside.md", "/outside.md", "x/../outside.md", "shortcut/outside.md", ".git/config", "a\\b.md"]) {
    await assert.rejects(ws.write({ campaign: "Harbor", path: p, text: "no" }));
  }
  await assert.rejects(ws.context("../Harbor"));
  for (const origin of ["http://outside.example", "https://example.com/path", "https://example.com/"]) {
    assert.throws(() => validateConfig({ ...config, targets: { live: { ...config.targets.live, origin } } }));
  }
  assert.deepEqual((await ws.context("Harbor")).targets, ["live", "rehearsal"]);
  assert.deepEqual((await ws.list({ campaign: "Harbor" })).files, []);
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
