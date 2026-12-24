import assert from "node:assert/strict";
import { test } from "node:test";
import { startNative, origin } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import { checkWrite } from "../dist/module/documents.js";
import { editableAssets } from "../dist/module/asset-fields.js";
import { referenceScan, repair } from "../dist/module/references.js";

const source = "art/rooker.webp", target = "https://assets.example/rooker.webp";
const html = '<p>GM-only</p><img src="' + source + '">';
const preview = () => referenceScan({ action: "asset_scan", world: game.world.id, replacements: { [source]: target } });
function doc(type, raw, id = "one") {
  return {
    uuid: type + "." + id, documentName: type, raw, writes: [],
    toObject: () => structuredClone(raw),
    async update(changes) {
      this.writes.push(changes);
      for (const [field, value] of Object.entries(changes)) {
        const parts = field.split("."), leaf = parts.pop();
        parts.reduce((obj, key) => obj[key], raw)[leaf] = value;
      }
      return this;
    },
  };
}
function world(docs) {
  globalThis.game = {
    world: { id: "test" }, collections: new Map([["fixtures", { contents: docs }]]),
    packs: { contents: [] }, system: { id: "dnd5e" },
  };
  globalThis.location = { origin };
  globalThis.fromUuid = async uuid => docs.find(d => d.uuid === uuid);
}
test("editable fields and reference scans agree on each scalar, including both token origins", async () => {
  const docs = [];
  world(docs);
  for (const [type, fields] of Object.entries(editableAssets)) {
    for (const field of fields) {
      checkWrite(type, { [field]: source });
      const raw = field.split(".").reduceRight((child, key) => ({ [key]: child }), source);
      docs.push(doc(type, raw, field));
    }
  }
  docs.push(doc("ActorDelta", { img: source }), doc("Adventure", { img: source }));
  assert.throws(() => checkWrite("Macro", { command: source }));
  assert.throws(() => checkWrite("Card", { "faces.0.img": source }));
  const plan = await preview();
  assert.equal(plan.confirmed.length, docs.length);
  for (const path of ["ring.subject.texture", "prototypeToken.ring.subject.texture", "turnMarker.src",
    "prototypeToken.turnMarker.src", "animation.texture", "texture"])
    assert(plan.confirmed.some(u => u.field === path), path);
  assert.equal((await repair({ review: plan.review, undo: false })).results.length, docs.length);
  assert(docs.every(d => JSON.stringify(d.raw).includes(target)));
  await repair({ review: plan.review, undo: true });
  assert(docs.every(d => JSON.stringify(d.raw).includes(source)));
});
test("cache variants identify the same file, preserve viewer fragments and undo exact saved strings", async () => {
  const original = "portraits/Rooker%20Deepdelver.webp";
  const version = original + "?v=1738471044";
  const actor = doc("Actor", { prototypeToken: { ring: { subject: { texture: version, scale: 1.4 } },
    turnMarker: { src: "/" + original + "?timeStamp=1720808000" } } });
  const token = doc("Token", { ring: { subject: { texture: origin + "/" + original + "?cb=abc123&rev=4" } } });
  const item = doc("Item", { img: original + "?1738471044" });
  const folder = doc("Folder", { description: '<img src="' + original + '?cache-bust=42&amp;hash=abcd#portrait">' });
  const effect = doc("ActiveEffect", { system: { changes: [
    { key: "token.ring.subject.texture", type: "override", value: original + "?version=1.2.3" },
  ] } });
  const scene = doc("Scene", {}, "test");
  scene.constructor = { metadata: { embedded: { Token: "tokens" } } };
  scene.getEmbeddedCollection = () => ({ contents: [token] });
  const docs = [actor, scene, token, item, folder, effect];
  world(docs);
  const before = structuredClone(docs.map(d => d.raw));
  const readiness = await referenceScan({ readiness: true });
  assert.deepEqual(readiness.counts, { supported: 6, unresolved: 0, excluded: 0 });
  assert(readiness.supported.every(row => row.reference === decodeURI(original)));
  assert.equal((await referenceScan({ source: version })).confirmed.length, 6);
  const plan = await referenceScan({ world: "test", scene: scene.uuid, replacements: { [original]: target } });
  assert.deepEqual(plan.sceneAssets, [decodeURI(original)]);
  assert.equal(plan.confirmed.length, 6);
  assert.deepEqual(plan.possible, []);
  assert.equal(plan.confirmed.find(r => r.uuid === folder.uuid).destination, target + "#portrait");
  assert((await repair({ review: plan.review, undo: false })).results.every(r => r.status === "updated"));
  assert.deepEqual(actor.raw.prototypeToken.ring.subject, { texture: target, scale: 1.4 });
  assert.equal(token.raw.ring.subject.texture, target);
  assert.equal(folder.raw.description, '<img src="' + target + '#portrait">');
  assert.equal((await referenceScan({ source: original })).confirmed.length, 0);
  assert.equal((await referenceScan({ source: target })).confirmed.length, 6);
  await repair({ review: plan.review, undo: true });
  assert.deepEqual(docs.map(d => d.raw), before);

  const stale = await referenceScan({ world: "test", replacements: { [version]: target } });
  actor.raw.prototypeToken.ring.subject.texture = original + "?v=changed";
  const applied = await repair({ review: stale.review, undo: false });
  assert.equal(applied.results.filter(r => r.status === "conflict").length, 1);
  assert.equal(actor.raw.prototypeToken.ring.subject.texture, original + "?v=changed");
});

test("safe journal anchors survive migration while mixed, signed, dynamic and content queries stay manual", async () => {
  globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2, HTML: 1 } };
  const markdown = "[map](art/book.pdf?_=123#page=3) ![clip](art/a.webm?ts=123#t=15,22)";
  const page = doc("JournalEntryPage", { type: "text", text: { format: 2, markdown } });
  const unsafe = ["?v=123&X-Amz-Signature=PRIVATE", "?cb=4&amp;token=PRIVATE", "?width=200",
    "?v=42?token=PRIVATE", "?v=42#access_token=PRIVATE", "?v=@actor.id", "?v=", "?redirect=PRIVATE"];
  const docs = unsafe.map((query, i) => doc("Token", { texture: { src: source + query } }, String(i)));
  docs.push(doc("Item", { img: target + "?v=12" }));
  world([page, ...docs]);
  const report = await referenceScan({ readiness: true });
  assert.deepEqual(report.counts, { supported: 2, unresolved: unsafe.length, excluded: 1 });
  const pdf = "https://new.example/book.pdf", video = "https://new.example/a.webm";
  const plan = await referenceScan({ world: "test", replacements: {
    [source]: target, [target]: "art/new.webp", "art/book.pdf": pdf, "art/a.webm": video,
  } });
  assert.equal(plan.confirmed.length, 2);
  assert.equal(plan.possible.length, docs.length);
  assert(plan.possible.every(use => /query|fragment/.test(use.reason)));
  assert.doesNotMatch(JSON.stringify([plan, report]), /PRIVATE|X-Amz-Signature/);
  await repair({ review: plan.review, undo: false });
  assert.equal(page.raw.text.markdown, "[map](" + pdf + "#page=3) ![clip](" + video + "#t=15,22)");
  assert(docs.every(d => !d.writes.length));
  await repair({ review: plan.review, undo: true });
  assert.equal(page.raw.text.markdown, markdown);
});

test("card and effect arrays use one guarded write each and keep unrelated changes on undo", async () => {
  const card = doc("Card", { faces: [{ img: source, text: html }, { img: source, text: "unchanged" }],
    back: { text: html }, description: html });
  const effect = doc("ActiveEffect", { description: html, system: { changes: [
    { key: "token.ring.subject.texture", type: "override", value: source },
    { key: "token.turnMarker.src", type: "override", value: source },
    { key: "token.texture.src", type: "add", value: source },
    { key: "token.texture.src", type: "override", value: "@actor." + source },
    { key: "system.other", type: "override", value: source },
  ] } });
  const legacy = doc("ActiveEffect", { changes: [{ key: "token.texture.src", mode: 5, value: source }] }, "legacy");
  const docs = [card, effect, legacy, doc("Cards", { description: html }), doc("Folder", { description: html }),
    doc("Adventure", { caption: html, description: html })];
  world(docs);
  const stale = await preview();
  assert.equal(stale.confirmed.length, 13);
  assert.equal(stale.possible.length, 3);
  assert(!JSON.stringify(stale).includes("GM-only"));
  card.raw.faces.reverse();
  effect.raw.system.changes[0].key = "token.texture.src";
  const attempt = await repair({ review: stale.review, undo: false });
  assert.equal(attempt.results.filter(r => r.status === "conflict").length, 5);
  assert.equal(card.raw.faces[0].img, source);
  assert.equal(legacy.raw.changes[0].value, target);
  assert(docs.slice(3).every(d => JSON.stringify(d.raw).includes(target)));
  const { review } = await preview();
  await repair({ review, undo: false });
  assert.equal(card.writes.filter(w => w.faces).length, 1);
  assert.equal(card.raw.faces[1].text, html.replace(source, target));
  assert.equal(effect.writes.filter(w => w["system.changes"]).length, 1);
  assert.deepEqual(effect.raw.system.changes.map(c => c.value), [target, target, source, "@actor." + source, source]);
  card.raw.faces[0].text = "later";
  const undo = await repair({ review, undo: true });
  assert.equal(undo.results.filter(r => r.status === "conflict").length, 3);
  assert.equal(card.raw.faces[0].text, "later");
  assert.equal(effect.raw.system.changes[0].value, source);
});
test("world settings only change reviewed marker paths and preserve later sibling edits", async () => {
  world([]);
  const settings = {
    combatTrackerConfig: { turnMarker: { src: source, enabled: true } },
    prototypeTokenOverrides: { npc: { turnMarker: { src: source } } },
    fonts: { test: { fonts: [{ urls: ["art/custom.woff2"] }] } },
  };
  game.world.background = source;
  game.settings = { get: (scope, key) => settings[key], set: async (scope, key, value) => settings[key] = value,
    storage: new Map([["world", { contents: [{ key: "addon.example", value: { artwork: source } }] }]]) };
  const report = await referenceScan({ readiness: true });
  assert.equal(report.counts.supported, 2);
  assert.equal(report.counts.unresolved, 3);
  assert(report.unresolved.some(u => u.reason.includes("Edit World")));
  const plan = await preview();
  assert.equal(plan.confirmed.length, 2);
  assert.equal(plan.possible.length, 2);
  settings.combatTrackerConfig.turnMarker.enabled = false;
  await repair({ review: plan.review, undo: false });
  assert.deepEqual(settings.combatTrackerConfig.turnMarker, { src: target, enabled: false });
  settings.prototypeTokenOverrides.npc.turnMarker.src = "art/other.webp";
  await repair({ review: plan.review, undo: true });
  assert.equal(settings.prototypeTokenOverrides.npc.turnMarker.src, "art/other.webp");
  assert.equal(settings.combatTrackerConfig.turnMarker.src, source);
  assert.equal(game.world.background, source);
});
test("readiness through stdio MCP surfaces schema gaps, skipped scopes and patterns without returning private text", async t => {
  const server = await startNative(t);
  const client = await server.connect("asset-readiness");
  await openGMTab(t, server.address);
  let worldContext;
  const call = async (name, args) => {
    const reply = await client.callTool({ name, arguments: {worldContext, ...args} });
    assert(!reply.isError, JSON.stringify(reply.content));
    if (name === "describe_capabilities") worldContext = reply.structuredContent.worldContext;
    return reply.structuredContent;
  };
  assert.equal((await call("describe_capabilities", {})).world, "test-world");
  globalThis.location = { origin };
  class FilePathField {}
  class HTMLField {}
  foundry.data = { fields: { FilePathField, HTMLField } };
  const future = doc("Future", { banner: source, body: html });
  future.getFieldForProperty = key => key === "body" ? new HTMLField() : new FilePathField();
  const docs = [future, doc("Macro", { command: "private('" + source + "')", img: source }),
    doc("ChatMessage", { content: html }), doc("Token", { texture: { src: "art/*.webp" }, ring: { subject: { texture: null } } }),
    doc("Actor", { flags: { addon: { art: source } }, img: "modules/test/a.png" }),
    doc("Item", { img: "https://user:secret@example.com/a.png?token=private" })];
  game.collections = new Map([["fixtures", { contents: docs }]]);
  game.packs = { contents: [{ collection: "skip" }, { collection: "locked", locked: true, visible: true,
    getDocuments: async () => [doc("Item", { img: source }, "locked")] }] };
  const get = game.settings.get;
  game.settings.get = (scope, key) => scope === "core" ? {} : get(scope, key);
  game.settings.storage = new Map([["world", { contents: [{ key: "addon.map", value: "private " + source }] }]]);
  const report = await call("asset_references", { operation: "readiness", packs: ["locked", "missing"] });
  assert.deepEqual(report.counts, { supported: 1, unresolved: 6, excluded: 4 });
  assert.equal(report.partial, true);
  assert.deepEqual(report.unscanned.unchecked, ["skip"]);
  assert.deepEqual(report.unscanned.errors, ["missing"]);
  assert.doesNotMatch(JSON.stringify(report), /GM-only|secret|private|user:/);
  assert.equal(report.review, undefined);
  assert.equal((await preview()).confirmed.length, 1);
  assert(docs.every(d => !d.writes.length));

  const root = "campaign-assets-test-world";
  const versioned = source + "?v=1701234567";
  const token = doc("Token", { ring: { subject: { texture: versioned, scale: 1.5 } } }, "rooker");
  docs.push(token);
  globalThis.fromUuid = async uuid => docs.find(d => d.uuid === uuid);
  CONFIG.ux = { FilePicker: { browse: async (_, dir) => dir ?
    { dirs: [], files: [root + "/new.webp"] } : { dirs: [root], files: [] } } };
  document.baseURI = origin + "/";
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url.href, origin + "/" + root + "/new.webp");
    return new Response("asset", { headers: { "Content-Type": "image/webp" } });
  });
  const plan = await call("asset_references", { operation: "preview", source: versioned, destination: "new.webp" });
  const result = await call("asset_references", { operation: "apply", review: plan.review });
  assert.equal(result.referenceSummary.updated, 2);
  assert.equal(result.referenceSummary.status, "unresolved");
  assert.equal(token.raw.ring.subject.texture, root + "/new.webp");
  assert.equal(future.raw.banner, source);
  assert.equal(docs[1].raw.command, "private('" + source + "')");
  const undone = await call("asset_references", { operation: "undo", review: plan.review });
  assert.equal(undone.referenceSummary.undone, 2);
  assert.equal(token.raw.ring.subject.texture, versioned);
});
