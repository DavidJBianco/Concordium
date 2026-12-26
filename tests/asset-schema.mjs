import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { releaseInfo } from "../scripts/release.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { assetFields, htmlFields, manualFields } from "../dist/module/asset-fields.js";
import { referenceScan, repair } from "../dist/module/references.js";

const root = process.env.FOUNDRY_APP_PATH ?? "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app";
const entry = join(root, "common/server.mjs");
const skip = !process.env.FOUNDRY_APP_PATH && !existsSync(entry) && "Set FOUNDRY_APP_PATH to the Foundry app directory";
async function nativeModels() {
  // Use Foundry's public data models in memory. No database, world files or licensed content.
  const F = await import(pathToFileURL(entry));
  const classes = Object.values(F.documents).filter(c => c?.documentName);
  globalThis.CONFIG = Object.fromEntries(classes.map(c => [c.documentName, { documentClass: c }]));
  globalThis.location = { origin: "https://foundry.example" };
  globalThis.game = {
    system: { id: "test", grid: { type: 1, distance: 5, units: "ft" } },
    model: { Actor: { npc: {} }, Card: { base: {} }, ActiveEffect: { base: {} } },
    release: { version: "14.test", generation: 14 }, world: { id: "test" },
    packs: { contents: [] }, collections: new Map(),
  };
  return { F, classes };
}
test("installed Foundry document file and HTML fields have a migration or manual policy", { skip }, async t => {
  const { F, classes } = await nativeModels();
  const { FilePathField, HTMLField, SchemaField, EmbeddedDataField, ArrayField } = F.data.fields;
  const missing = [], seen = new Set();
  for (const cls of classes) {
    const type = cls.documentName;
    function inspect(field, path) {
      if (field instanceof FilePathField || field instanceof HTMLField) {
        const label = type + "." + path;
        seen.add(label);
        const policy = field instanceof HTMLField ? htmlFields : assetFields;
        if (!policy[type]?.includes(path) && !manualFields[type]?.[path] && label !== "JournalEntryPage.text.content")
          missing.push(label);
      } else if (field instanceof EmbeddedDataField && field.model.documentName) {
        // Embedded documents have their own policy. Adventure snapshots stay manual.
        assert(classes.includes(field.model), path);
      } else if (field instanceof SchemaField || field instanceof EmbeddedDataField) {
        for (const [key, sub] of Object.entries(field.fields)) inspect(sub, path ? path + "." + key : key);
      } else if (field instanceof ArrayField && field.element) inspect(field.element, path + ".*");
    }
    inspect(cls.schema, "");
  }
  t.diagnostic("Checked " + seen.size + " native file and HTML fields");
  assert.deepEqual(missing, []);
  for (const label of ["Card.faces.*.img", "Card.faces.*.text", "Token.texture.src", "Token.ring.subject.texture",
    "Token.turnMarker.src", "Actor.prototypeToken.ring.subject.texture", "Actor.prototypeToken.turnMarker.src",
    "Wall.animation.texture", "ActorDelta.img", "Level.fog.src", "ChatMessage.content"])
    assert(seen.has(label), "Check schema discovery for " + label);
});

test("Foundry native models accept prepared repairs and their inverses", { skip }, async () => {
  const { F } = await nativeModels();
  const src = "art/rooker.webp", dest = "https://assets.example/art/rooker.webp";
  const ring = { enabled: true, subject: { texture: src + "?v=123456", scale: 1.5 } };
  const make = (type, data) => {
    const doc = new F.documents["Base" + type]({ _id: "1111222233334444", name: "Rooker", ...structuredClone(data) });
    // Embedded test documents are detached. Supply identity and keep writes in memory.
    if (!doc.uuid) Object.defineProperty(doc, "uuid", { value: type + "." + doc.id });
    doc.update = async patch => { doc.updateSource(patch); return doc; };
    return doc;
  };
  const docs = [
    make("Actor", { type: "npc", prototypeToken: { ring, turnMarker: { src } } }),
    make("Token", { ring, turnMarker: { src } }),
    make("Card", { faces: [{ img: src, text: '<img src="' + src + '">' }] }),
    make("Wall", { c: [0, 0, 50, 50], animation: { texture: src } }),
    make("ActiveEffect", { system: { changes: [{ key: "token.ring.subject.texture", type: "override", value: src }] } }),
  ];
  const originals = docs.map(d => d.toObject(true));
  game.collections.set("fixtures", { contents: docs });
  globalThis.fromUuid = async uuid => docs.find(d => d.uuid === uuid);
  const plan = await referenceScan({ world: "test", replacements: { [src]: dest } });
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.confirmed.length, 8);
  for (const undo of [false, true]) {
    const result = await repair({ review: plan.review, undo });
    assert.deepEqual(result.results.map(r => r.status), Array(8).fill(undo ? "undone" : "updated"));
    if (!undo) {
      for (const d of docs) assert(JSON.stringify(d.toObject(true)).includes(dest));
      assert.equal(docs[1].toObject(true).ring.subject.scale, 1.5);
    }
  }
  assert.deepEqual(docs.map(d => d.toObject(true)), originals);
});

test("installed Foundry accepts the compiled manifest and orders development, alpha, beta, RC, stable and patch updates", { skip }, async () => {
  const F = await import(pathToFileURL(entry));
  const manifest = JSON.parse(await readFile(new URL("../dist/module/module.json", import.meta.url), "utf8"));
  globalThis.game = { release: { version: "14.371", generation: 14 }, version: "14.371",
    modules: new Map(), systems: new Map(), worlds: new Map() };
  globalThis.CONFIG = {};
  assert.equal(new F.packages.BaseModule(manifest, { strict: true }).version, manifest.version);
  let previous = "0.7.6";
  for (const version of ["0.8.0-dev.4", "0.8.0-dev.99", "0.8.0-alpha.1", "0.8.0-alpha.2",
    "0.8.0-alpha.99", "0.8.0-beta.1", "0.8.0-beta.99", "0.8.0-rc.1", "0.8.0-rc.99",
    "0.8.0", "0.8.1-dev.1", "0.8.1-alpha.1", "0.8.1"]) {
    const { moduleVersion } = releaseInfo({ version });
    assert.equal(F.utils.isNewerVersion(moduleVersion, previous), true);
    assert.equal(F.utils.isNewerVersion(previous, moduleVersion), false);
    previous = moduleVersion;
  }
});
