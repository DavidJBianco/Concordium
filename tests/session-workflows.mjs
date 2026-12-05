import assert from "node:assert/strict";
import { test } from "node:test";
import { handleSession } from "../dist/module/session.js";

function list(contents = []) {
  return { contents, get: id => contents.find(doc => doc.id === id) };
}

test("retry after interrupted staging reuses existing tokens and their prototype defaults", async () => {
  const actor = { id: "a", uuid: "Actor.a", documentName: "Actor",
    async getTokenDocument(overrides, { parent }) {
      return { toObject: () => ({ name: "Scout " + (parent.tokens.contents.length + 1), actorLink: true, ...overrides }) };
    } };
  let interrupt = true;
  const scene = { id: "s", uuid: "Scene.s", documentName: "Scene", tokens: list(), levels: list(),
    async createEmbeddedDocuments(type, [data]) {
      if (interrupt && scene.tokens.contents.length === 1) { interrupt = false; throw new Error("interrupted"); }
      const id = String(scene.tokens.contents.length);
      const doc = { ...data, id, actorId: actor.id, uuid: scene.uuid + ".Token." + id, getFlag: (ns, key) => data.flags[ns][key] };
      scene.tokens.contents.push(doc);
      return [doc];
    } };
  const combats = list();
  globalThis.game = { combats, collections: new Map([["Actor", list([actor])], ["Scene", list([scene])]]) };
  globalThis.CONFIG = { Combat: { documentClass: { async create(data) {
    const combat = { uuid: "Combat.c", scene, started: false, combatants: list(), getFlag: (ns, key) => data.flags[ns][key],
      async createEmbeddedDocuments(type, members) {
        this.combatants.contents.push(...members.map(m => ({ ...m, uuid: this.uuid + ".Combatant.c" + m.tokenId })));
      } };
    combats.contents.push(combat);
    return combat;
  } } } };
  const command = { action: "stage_encounter", sceneUuid: scene.uuid, key: "scouts", name: "Ambush",
    placements: [{ actorUuid: actor.uuid, x: 0, y: 0 }, { actorUuid: actor.uuid, x: 100, y: 0, actorLink: false }] };
  await assert.rejects(handleSession(command), /interrupted/);
  const result = await handleSession(command);
  assert.deepEqual(await handleSession(command), result);
  assert.deepEqual(scene.tokens.contents.map(t => [t.name, t.actorLink]), [["Scout 1", true], ["Scout 2", false]]);
  assert.equal(combats.contents.length, 1);
  assert.equal(combats.contents[0].combatants.contents.length, 2);
  await assert.rejects(handleSession({ ...command, name: "Changed" }), /different encounter plan/);
});

test("readiness reports broken links, disabled readers and denied access independently", async () => {
  const entry = { uuid: "JournalEntry.j", testUserPermission: () => false };
  const makeNote = (id, props) => ({ id, uuid: "Scene.s.Note." + id, ...props });
  const notes = list([makeNote("free", {}), makeNote("bad", { entryId: "missing" }),
    makeNote("page", { entry, pageId: "missing" }), makeNote("clue", { entry })]);
  const behavior = { uuid: "Scene.s.Region.r.RegionBehavior.b", type: "teleportToken", system: { destinations: new Set(["stale"]) } };
  const scene = { id: "s", uuid: "Scene.s", documentName: "Scene", notes, regions: list([{ behaviors: list([behavior]) }]), tokens: list() };
  const users = list([{ id: "off", name: "Disabled", isBanned: true }, { id: "reader", name: "Reader" }]);
  const combat = { scene, combatants: list([{ uuid: "Combat.c.Combatant.p", tokenId: "missing" }]) };
  globalThis.game = { users, collections: new Map([["Scene", list([scene])]]), combats: list([combat]) };
  globalThis.foundry = { utils: { fromUuidSync: () => { throw new Error("bad UUID"); } } };
  const result = await handleSession({ action: "check_scene_readiness", sceneUuid: scene.uuid,
    readers: [{ noteUuid: notes.get("clue").uuid, userIds: ["off", "reader"] }] });
  assert.deepEqual(result.data.findings.map(f => f.code).sort(), [
    "missing_combat_token", "missing_destination", "missing_journal", "missing_page", "reader_access", "reader_disabled"
  ]);
  assert(result.data.findings.every(f => f.uuid && f.evidence));
});

test("whispers validate every recipient before dispatch and rolls stay private by default", async () => {
  globalThis.game = { users: list([{ id: "p", name: "Reader" }]) };
  globalThis.foundry = { utils: { escapeHTML: text => text.replaceAll("<", "&lt;") }, dice: { Roll: {
    create: () => ({ evaluate: async () => ({ formula: "1d6", total: 4 }) })
  } } };
  const sent = [];
  globalThis.CONFIG = { ChatMessage: { documentClass: { async create(data) {
    sent.push(data); return { uuid: "ChatMessage.c", whisper: data.whisper };
  } } } };
  const post = userIds => handleSession({ action: "post_chat", audience: { kind: "whisper", userIds }, text: "<clue" });
  for (const ids of [[], ["p", "missing"]]) await assert.rejects(post(ids));
  await handleSession({ action: "roll_dice", formula: "1d6" });
  assert.equal(sent.length, 0);
  const whisper = await post(["p", "p"]);
  assert.deepEqual(whisper.data.recipientIds, ["p"]);
  assert.equal(sent[0].content, "&lt;clue");
});
