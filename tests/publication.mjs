import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, mkdir, symlink, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openPromise } from "yauzl";
import { startNative } from "./helpers/native.mjs";
import { CampaignWorkspace } from "../dist/server/campaign-files.js";
import { publishAdventure } from "../dist/server/publication.js";
import { loadBundle } from "../dist/server/environment.js";

const location = { campaign: "Test", adventure: "quay" };
const options = {
  title: "Silent Quay",
  system: "dnd5e",
  markdown: "Guide.md",
  synopsis: "A missing wharf.",
  cover: "art/quay.png",
};
const planPath = "notes/publication/foundry.json";
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), "adventure-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, location.campaign, "adventures", location.adventure);
  const ws = new CampaignWorkspace({ campaignRoot: root }, root);
  const put = async (p, data) => {
    const f = join(dir, p);
    await mkdir(join(f, ".."), { recursive: true });
    await writeFile(f, data);
  };
  const get = (p) => readFile(join(dir, p), "utf8");
  const plan = (opts) => put(planPath, JSON.stringify({ ...options, ...opts }));
  await plan({});
  await put("art/quay.png", pixel);
  await put("Guide.md", "# Silent Quay\n\nLook at the **tide**.");
  await put("README.md", "# GM notes\n");
  const review = (opts) => publishAdventure(ws, { ...location, operation: "review", ...opts });
  const build = (r, opts) =>
    publishAdventure(ws, {
      ...location,
      operation: "build",
      approved: true,
      reviewDigest: r.reviewDigest,
      ...opts,
    });
  return { root, ws, dir, plan, put, get, review, build };
}

test("offline MCP review and build across transports, packaged runtime optional", async (t) => {
  const { connect } = await startNative(t, { app: process.env.CONCORDIUM_TEST_APP });
  const a = await connect("review"),
    b = await connect("publish", "/mcp");
  for (const [p, text] of [
    ["Guide.md", "The tide rises."],
    [planPath, JSON.stringify({ ...options, cover: undefined })],
  ]) {
    const w = await a.callTool({
      name: "write_campaign_text",
      arguments: { ...location, path: "adventures/quay/" + p, text },
    });
    assert.ok(!w.isError, w.content[0].text);
  }
  const call = async (client, operation, input = {}) =>
    client.callTool({ name: "publish_foundry_adventure", arguments: { ...location, operation, ...input } });
  const r = await call(a, "review");
  assert.ok(!r.isError, r.content[0].text);
  assert.equal(r.structuredContent.id, "silent-quay-dnd5e");
  const approved = { approved: true, reviewDigest: r.structuredContent.reviewDigest, acceptWarnings: true };
  const reply = await call(b, "build", approved);
  assert.ok(!reply.isError, reply.content[0].text);
  assert.equal(reply.structuredContent.validation, "offline verified");
  assert((await call(a, "build", approved)).isError);
});

test("only approved sources enter the ZIP, stable IDs, safe republish and history", async (t) => {
  const { dir, plan, put, get, review, build } = await setup(t);
  await put("notes/drafts/unused.md", "private");
  const r = await review();
  assert.equal(r.version, "1.0.0");
  await assert.rejects(get("dist/foundry/module.json"), /ENOENT/);
  await assert.rejects(build(r, { approved: false }), /approval/);
  await put("Guide.md", "Changed");
  await assert.rejects(build(r), /digest/);
  const first = await build(await review());
  const out = "dist/foundry/";
  const docs = async () => JSON.parse(await get(out + "documents/adventure.json"));
  const doc = await docs(),
    p = doc.journal[0].pages[0];
  assert.equal(p.text.markdown, "Changed");
  assert.match(p.text.content, /<p>Changed/);
  assert.equal(p.flags.core.sheetClass, "core.JournalEntryPageMarkdownSheet");
  assert.equal(doc.img, "modules/silent-quay-dnd5e/assets/art/quay.png");
  const zip = await openPromise(join(dir, out + first.id + ".zip"), { lazyEntries: true });
  const names = [];
  for await (const e of zip.eachEntry()) names.push(e.fileName);
  assert(
    names.includes("module.json") &&
      names.includes("assets/art/quay.png") &&
      names.some((n) => n.startsWith("packs/adventure/")),
  );
  assert(!names.some((n) => /documents|notes|draft|LOG|LOCK/.test(n)));
  assert.match(await get("README.md"), /^# GM notes[\s\S]*silent-quay-dnd5e\.zip/);
  await plan({ title: "Changed title", changes: "Corrected tide." });
  const second = await review();
  assert.equal(second.version, "1.0.1");
  assert.equal(second.id, r.id);
  assert.equal(second.added.length, 0);
  const override = await review({ version: "2.0.0" });
  await build(override, { version: "2.0.0" });
  assert.equal((await docs()).journal[0]._id, doc.journal[0]._id);
  assert.match(await get("notes/publication/CHANGELOG.md"), /1.0.0[\s\S]*2.0.0[\s\S]*Corrected tide/);
  assert.equal(JSON.parse(await get("notes/publication/foundry-history.json")).length, 2);
  await assert.rejects(review({ version: "1.0.0" }), /newer/);
  await put(out + "manual.txt", "preserve");
  await assert.rejects(review(), /Reconcile/);
  assert.equal(await get(out + "manual.txt"), "preserve");
});

test("a personal rebuild can move the map source without changing the published stairs", async (t) => {
  const { plan, review, build, get, put } = await setup(t);
  const levels = ["{{id:base}}", "{{id:loft}}"];
  const scene = {
    name: "Mill", width: 800, height: 800, initialLevel: levels[0],
    levels: levels.map((_id, i) => ({ _id, name: i ? "Loft" : "Ground" })),
    regions: [{ name: "Stair", levels, behaviors: [{ type: "changeLevel", system: { movementActions: ["walk"] } }] }],
  };
  const same = { version: "1.0.0", rebuildCurrent: true };
  await assert.rejects(review(same), /current personal version/);
  await plan({ documents: { scenes: [scene] } });
  await build(await review());
  const source = "maps/mill/scene.json";
  await put(source, JSON.stringify(scene));
  await plan({ documents: { scenes: [source] } });
  const index = (await get("README.md")).replace("[Foundry adventure module]", "[Personal module v1.0.0]");
  await put("README.md", index);
  await assert.rejects(review({ version: same.version }), /newer/);
  await assert.rejects(review({ rebuildCurrent: true }), /explicitly/);
  const r = await review(same);
  assert(r.changed.includes(source));
  await build(r, same);
  assert.equal(await get("README.md"), index);
  const doc = JSON.parse(await get("dist/foundry/documents/adventure.json"));
  assert.equal(doc.scenes[0].regions[0].behaviors[0].type, "changeLevel");
  assert.match(await get("notes/publication/CHANGELOG.md"), /1.0.0 · Rebuild/);
  assert.equal(JSON.parse(await get("notes/publication/foundry-history.json")).length, 2);
  await put("art/quay.png", "different map");
  await assert.rejects(review(same), /content changed/);
  await put("art/quay.png", pixel);
  await put(source, JSON.stringify({ ...scene, regions: [] }));
  await assert.rejects(review(same), /content changed/);
  assert.equal((await review()).suggested, "2.0.0");
});

test("warn and require acceptance for free and premium references, exclude core and system", async (t) => {
  const { review, build, put, get, plan } = await setup(t);
  await plan({ requires: ["private-module"] });
  await put(
    "Guide.md",
    "@UUID[Compendium.free-tools.books.JournalEntry.0123456789abcdef] @UUID[Compendium.dnd5e.actors.Actor.0123456789abcdef] ![Book](modules/paid-art/a.png)" +
      '<a data-uuid="Compendium.premium.books.JournalEntry.0123456789abcdef">Book</a>',
  );
  const r = await review();
  assert.deepEqual(r.dependencies, ["free-tools", "paid-art", "premium", "private-module"]);
  assert.equal(r.warnings.length, 4);
  await assert.rejects(build(r), /warnings/);
  await build(r, { acceptWarnings: true });
  const m = JSON.parse(await get("dist/foundry/module.json"));
  assert.equal(m.packs[0].ownership.PLAYER, "NONE");
  assert.deepEqual(
    m.relationships.requires.map((d) => d.id),
    r.dependencies,
  );
});

test("cross-page links, stable keys, scene levels, references, private actors and audio", async (t) => {
  const { review, build, put, get, plan } = await setup(t);
  await put("journals/a.md", "[Next](b.md)");
  await put("journals/b.md", "@UUID[Actor.{{id:keeper}}]");
  await put("audio/rain.ogg", "fixture");
  const documents = {
    actors: [
      {
        _id: "{{id:keeper}}",
        name: "Keeper",
        type: "npc",
        prototypeToken: { texture: { src: "art/quay.png" } },
        ownership: { default: 3 },
        img: "art/quay.png",
      },
    ],
    journal: [
      {
        name: "Guide",
        pages: [
          { name: "A", sourceFile: "journals/a.md" },
          { name: "B", sourceFile: "journals/b.md" },
        ],
      },
    ],
    playlists: [{ name: "Weather", sounds: [{ name: "Rain", path: "audio/rain.ogg", playing: true }] }],
    scenes: [
      {
        name: "Quay",
        active: true,
        width: 800,
        height: 800,
        initialLevel: "{{id:ground}}",
        levels: [{ _id: "{{id:ground}}", name: "Ground" }],
        tokens: [{ actorId: "{{id:keeper}}", level: "{{id:ground}}", hidden: true }],
      },
    ],
  };
  await plan({ documents });
  await build(await review());
  const a = JSON.parse(await get("dist/foundry/documents/adventure.json"));
  assert(a.journal[0].pages[0].text.markdown.includes(a.journal[0].pages[1]._id));
  assert.equal(a.playlists[0].sounds[0].playing, false);
  assert.equal(a.actors[0].ownership.default, 0);
  assert.equal(a.scenes[0].active, false);
  assert.equal(a.scenes[0].tokens[0].actorId, a.actors[0]._id);
  documents.actors = [];
  await plan({ documents });
  await assert.rejects(review(), /Unresolved/);
});

test("fail closed on invalid input, private materials, stale art and path escapes", async (t) => {
  const { dir, plan, put, review, build, get } = await setup(t);
  const r = await review();
  await put("art/quay.png", "replacement");
  await assert.rejects(build(r), /digest/);
  for (const cover of [
    "../else.png",
    "notes/drafts/quay.png",
    "dist/quay.png",
    "missing.png",
    "notes/sessions/recordings/mic.mp3",
  ]) {
    await plan({ cover });
    await assert.rejects(review());
  }
  await symlink(join(dir, "art"), join(dir, "alias"));
  await plan({ cover: "alias/quay.png" });
  await assert.rejects(review(), /Unsafe campaign path/);
  await plan({ documents: { actors: ["../private.json"] } });
  await assert.rejects(review());
  await plan({ documents: { actors: [{ name: "Missing type" }] } });
  await assert.rejects(review());
  await plan({ documents: { macros: [{ name: "Run", type: "script" }] } });
  await assert.rejects(review(), /Script/);
  await plan({ documents: { scenes: [{ name: "Dock", regions: [{ behaviors: [{ type: "executeScript" }] }] }] } });
  await assert.rejects(review(), /Script/);
  await plan({});
  await put("Guide.md", "@UUID[Actor.unknown]");
  await assert.rejects(review(), /Unresolved/);
  await assert.rejects(get("dist/foundry/module.json"), /ENOENT/);
});

test("selective guide routes offline module builds separately from world setup", async () => {
  const { skills } = await loadBundle();
  const guide = (id) => skills.find((s) => s.id === id).text;
  for (const id of ["adventure-authoring", "journal-authoring", "content"])
    assert.match(guide(id), /\x60foundry-adventure-publication\x60/);
  const guideText = guide("foundry-adventure-publication");
  for (const id of ["CoC7", "dnd5e", "dungeon-crawler-carl"]) {
    assert(guideText.includes(id + ".adventure-publication"));
    assert(guide(id + ".adventure-publication").includes("foundry-adventure-publication"));
  }
  assert.match(guideText, /free or premium/);
  assert.match(guideText, /overwrite matching IDs/);
  assert(!guide("combat").includes("publish_foundry_adventure"));
});

test("embedded images are rebased, fingerprinted and checked before replacement", async (t) => {
  const { put, get, build, review, plan, dir } = await setup(t);
  await plan({
    documents: { journal: [{ name: "Ticket", pages: [{ name: "Board", sourceFile: "journals/note.md" }] }] },
  });
  await put("journals/note.md", "![Board](../art/quay.png)");
  await build(await review());
  const doc = JSON.parse(await get("dist/foundry/documents/adventure.json"));
  assert.match(doc.journal[0].pages[0].text.content, /src="modules\/silent-quay-dnd5e\/assets\/art\/quay.png"/);
  const approval = await review();
  await rename(join(dir, "art/quay.png"), join(dir, "art/old.png"));
  await assert.rejects(build(approval), /ENOENT/);
  assert.equal(JSON.parse(await get("dist/foundry/module.json")).version, "1.0.0");
});

test("required but unreferenced actors block publication and existing folders are protected", async (t) => {
  const { plan, put, review } = await setup(t);
  await plan({ required: ["Actor.{{id:pilot}}"] });
  await assert.rejects(review(), /Unresolved reference Actor/);
  await plan({});
  await put("dist/foundry/manual.md", "old notes");
  await assert.rejects(review(), /Unmanaged/);
});
