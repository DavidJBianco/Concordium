import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectPreflight, supportsPreflight } from "../dist/systems/CoC7/preflight.js";
import { preflightOperation } from "../dist/systems/CoC7/preflight-contract.js";

const subjectUuid = "Actor.Reader";
const bookUuid = subjectUuid + ".Item.Ledger";
const spellId = "abcdefghijklmnop";
const reading = { procedure: "initial_reading", audience: "private", subjectUuid, bookUuid };
const learning = { ...reading, procedure: "learn_spell", spellId, audience: "public" };
const opposed = { procedure: "opposed_pow", audience: "private", subjectUuid, opponentUuid: "Actor.Other" };
const flags = (id) => ({ CoC7: { cocidFlag: { id } } });

function setup(t) {
  const prior = globalThis.game;
  t.after(() => {
    if (prior === undefined) delete globalThis.game;
    else globalThis.game = prior;
  });
  const spell = { _id: spellId, type: "spell", name: "Fold Paper", flags: flags("i.spell.fold-paper") };
  const book = {
    uuid: bookUuid,
    id: "Ledger",
    type: "book",
    flags: flags("i.book.ledger"),
    system: { study: { necessary: 3 }, itemDocuments: [spell], content: "Private text" },
  };
  const record = {
    id: book.id,
    cocid: "i.book.ledger",
    initialReading: true,
    progress: 1,
    necessary: 3,
    fullStudies: 0,
    spellsLearned: [],
  };
  const actor = (id) => ({
    uuid: "Actor." + id,
    type: "character",
    documentName: "Actor",
    system: { characteristics: { pow: { value: 60 } }, books: [] },
    items: { contents: [] },
  });
  const reader = actor("Reader"),
    other = actor("Other");
  reader.items.contents.push(book);
  const token = { uuid: "Scene.Bay.Token.R", documentName: "Token", actor: reader };
  const scene = { uuid: "Scene.Bay", documentName: "Scene", getEmbeddedCollection: () => new Map([["R", token]]) };
  globalThis.game = {
    user: { isGM: true },
    system: { id: "CoC7", version: "9.2" },
    version: "14.371",
    settings: {
      get(scope, key) {
        assert.deepEqual([scope, key], ["core", "messageMode"]);
        return "gm";
      },
    },
    collections: new Map([
      [
        "Actor",
        new Map([
          ["Reader", reader],
          ["Other", other],
        ]),
      ],
      ["Scene", new Map([["Bay", scene]])],
    ]),
  };
  return { reader, other, book, record, token, spell };
}

test("Private gain and POW procedures stop even in GM mode, preserving the exact participant", (t) => {
  const { reader, token } = setup(t);
  assert.ok(preflightOperation.readOnly && supportsPreflight());
  const before = JSON.stringify(reader);
  for (const request of [reading, opposed]) {
    const result = inspectPreflight({ ...request, subjectUuid: token.uuid });
    assert.equal(result.actorUuid, subjectUuid);
    assert.equal(result.subjectUuid, token.uuid);
    assert.equal(result.chatMode, "gm");
    assert.equal(result.nativeAudience, "public");
    assert.equal(result.disposition, "hold");
    assert.deepEqual(result.reasons, ["public_announcement"]);
    assert.equal(result.opponentActorUuid, request.opponentUuid ?? null);
    assert.doesNotMatch(JSON.stringify(result), /Private text|Fold Paper|i\.spell/);
    assert.equal(inspectPreflight({ ...request, audience: "public" }).disposition, "keeper_review");
  }
  assert.equal(JSON.stringify(reader), before);
});

test("Already read, completed and shared CoCID history are scoped to the reader", (t) => {
  const { reader, record } = setup(t);
  const full = { ...reading, procedure: "full_study", audience: "public" };
  assert.deepEqual(inspectPreflight(full).reasons, ["initial_reading_required"]);
  reader.system.books.push({ ...record, id: "EarlierCopy", progress: 3, fullStudies: 1 });
  assert.deepEqual(inspectPreflight(full).reasons, ["study_complete"]);
  assert.deepEqual(inspectPreflight(reading).reasons, ["public_announcement", "already_read"]);
  reader.system.books.push(record);
  assert.throws(() => inspectPreflight(full), /Ambiguous/);
});

test("Unrecorded spell copies, including renamed CoCIDs and ambiguous names, hold repeat grants", (t) => {
  const { reader, record, other } = setup(t);
  assert.deepEqual(inspectPreflight(learning).reasons, ["initial_reading_required"]);
  reader.system.books.push(record);
  const candidate = (id, name, cocid) => ({
    id,
    uuid: subjectUuid + ".Item." + id,
    type: "spell",
    name,
    flags: flags(cocid),
  });
  other.items.contents.push(candidate("Other", "Fold Paper", ""));
  assert.equal(inspectPreflight(learning).disposition, "keeper_review");
  assert.deepEqual(inspectPreflight({ ...learning, audience: "private" }).reasons, ["unverified_audience"]);
  const owned = [
    candidate("Changed", "New name", "i.spell.fold-paper"),
    candidate("Copy", " fold Paper ", ""),
    candidate(spellId, "Renamed", ""),
  ];
  reader.items.contents.push(...owned);
  const before = JSON.stringify(reader);
  const result = inspectPreflight(learning);
  assert.deepEqual(result.reasons, ["possible_duplicate"]);
  assert.equal(result.spell.recorded, false);
  assert.deepEqual(
    result.spell.candidates,
    owned.map((item, i) => ({ itemUuid: item.uuid, match: ["cocid", "name", "id"][i] })),
  );
  assert.equal(JSON.stringify(reader), before);
  reader.items.contents = reader.items.contents.slice(0, 1);
  record.spellsLearned.push(spellId);
  assert.deepEqual(inspectPreflight(learning).reasons, ["spell_recorded"]);
});

test("Mismatched readers, missing evidence, malformed operations and unsupported sessions fail closed", (t) => {
  const { book, token, other, spell } = setup(t);
  for (const input of [
    { ...reading, subjectUuid: "Actor.Other" },
    { ...reading, bookUuid: "Item.Ledger" },
    { ...reading, extra: true },
    { ...reading, spellId },
    { ...opposed, bookUuid },
    { ...opposed, opponentUuid: token.uuid },
    { ...learning, spellId: undefined },
    { ...learning, spellId: "abcdefghijklmnox" },
    { ...learning, audience: "everyone" },
  ])
    assert.throws(() => inspectPreflight(input));
  delete other.system.characteristics.pow;
  assert.throws(() => inspectPreflight(opposed), /POW/);
  book.system.itemDocuments.push({ ...spell });
  assert.throws(() => inspectPreflight(learning), /unique embedded spell/);
  for (const [object, key, value] of [
    [game.user, "isGM", false],
    [game.system, "id", "other"],
    [game.system, "version", "8.18"],
    [game, "version", "14.372"],
  ]) {
    const original = object[key];
    object[key] = value;
    assert.equal(supportsPreflight(), false);
    assert.throws(() => inspectPreflight(reading), /Keeper/);
    object[key] = original;
  }
});
