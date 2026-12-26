import assert from "node:assert/strict";
import { test } from "node:test";
import { searchCampaign } from "../dist/module/campaign-search.js";
import { expirePreviews, previewUpdates, usePreview } from "../dist/module/update-preview.js";

function sceneFixture() {
  const values = { width: 2000, height: 1000 };
  const scene = {
    uuid: "Scene.s", documentName: "Scene",
    toObject: () => structuredClone(values),
    update: async data => Object.assign(values, data)
  };
  globalThis.game = { user: { id: "gm" }, world: { id: "test" },
    collections: new Map([["Scene", new Map([["s", scene]])]]) };
  const { previewId } = previewUpdates({ updates: [{ uuid: scene.uuid, data: { width: 1600, height: 1200 } }] });
  const use = async (operation, paths) => {
    const fields = paths?.map(path => ({ uuid: scene.uuid, path }));
    const { results } = await usePreview({ previewId, operation, fields });
    return Object.fromEntries(results.map(r => [r.path, r.status]));
  };
  return { values, scene, use };
}

test("a fresh session cannot reuse a plan for identical documents", async () => {
  const { use, values } = sceneFixture();
  expirePreviews();
  await assert.rejects(use("apply"), /Preview unavailable/);
  assert.equal(values.width, 2000);
});

test("a stale preview skips that document and a selective undo preserves intervening edits", async () => {
  const { values, use } = sceneFixture();
  assert.deepEqual(values, { width: 2000, height: 1000 });
  values.height = 1100;
  assert.deepEqual(await use("apply"), { width: "skipped", height: "conflict" });
  assert.equal(values.width, 2000);
  values.height = 1000;
  assert.deepEqual(await use("apply"), { width: "applied", height: "applied" });
  values.height = 1300;
  assert.deepEqual(await use("undo", ["height"]), { height: "conflict" });
  assert.equal(values.width, 1600);
  assert.deepEqual(await use("undo"), { width: "undone", height: "conflict" });
  assert.deepEqual(values, { width: 2000, height: 1300 });
  assert.deepEqual(await use("undo", ["width"]), { width: "undone" });
});

test("an unconfirmed update is never replayed or undone automatically", async () => {
  const { values, scene, use } = sceneFixture();
  let writes = 0;
  scene.update = async data => { writes++; values.width = data.width + 1; };
  assert.deepEqual(await use("apply", ["width"]), { width: "unknown" });
  assert.deepEqual(await use("apply", ["width"]), { width: "unknown" });
  assert.deepEqual(await use("undo", ["width"]), { width: "unknown" });
  assert.equal(writes, 1);
  assert.equal(values.width, 1601);
});

test("body matches return page pins, journal pins, document links and per-reader access", () => {
  const reader = { id: "p", name: "Player" };
  const page = { id: "p1", uuid: "JournalEntry.j.JournalEntryPage.p1", name: "Signal", type: "text",
    text: { format: 2, markdown: "Three short flashes. @UUID[Actor.ferryman]" }, testUserPermission: () => false };
  const pin = { entryId: "j", x: 100, y: 200, levels: new Set(["loft"]) };
  globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2 } };
  globalThis.game = { users: new Map([["p", reader]]),
    journal: { contents: [{ id: "j", uuid: "JournalEntry.j", name: "Clues", pages: { contents: [page] }, testUserPermission: () => true }] },
    scenes: { contents: [{ uuid: "Scene.s", notes: { contents: [
      { ...pin, uuid: "Scene.s.Note.page", pageId: "p1" }, { ...pin, uuid: "Scene.s.Note.entry" }
    ] } }] } };
  const args = { query: "three lantern flashes", readerIds: ["p"], offset: 0, limit: 1 };
  assert.equal(searchCampaign({ ...args, match: "all" }).total, 0);
  const { results: [result] } = searchCampaign({ ...args, match: "any" });
  assert.deepEqual(result.matched, ["three", "flashes"]);
  assert.deepEqual(result.links, ["Actor.ferryman"]);
  assert.deepEqual(result.pins.map(p => [p.uuid, p.levels]), [["Scene.s.Note.page", ["loft"]]]);
  assert.deepEqual(result.journalPins.map(p => p.uuid), ["Scene.s.Note.entry"]);
  assert.deepEqual(result.access, [{ userId: "p", name: "Player", canOpen: false, canReadExcerpt: false }]);
  page.testUserPermission = (_user, permission) => permission === "OBSERVER";
  assert.equal(searchCampaign({ ...args, match: "any" }).results[0].access[0].canReadExcerpt, true);
});
