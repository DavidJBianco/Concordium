import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { adapterSources, sharedSkillFiles } from "../scripts/adapter-sources.mjs";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "adapter-skills-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "guide.md"), "# Primary guide");
  const folder = name => join(root, "skills", name);
  async function add(name, header, body = "Follow the guide.") {
    await mkdir(folder(name), { recursive: true });
    const text = ["---", header, "---", body].join("\r\n");
    await writeFile(join(folder(name), "SKILL.md"), text);
    return text;
  }
  return { add, folder, root, read: () => adapterSources("Test-System", root) };
}

test("optional skills have stable scoped IDs and contribute to the adapter fingerprint", async t => {
  const { read, add } = await fixture(t);
  const initial = await read();
  assert.deepEqual(initial.skills, []);
  const header = 'name: check-roll\ndescription: "Check a roll: verify the result."';
  const text = await add("check-roll", header);
  const first = await read();
  assert.deepEqual(first.skills, [{ id: "Test-System.check-roll", description: "Check a roll: verify the result.", text }]);
  assert.notEqual(first.fingerprint, initial.fingerprint);
  assert.deepEqual(await read(), first);
  await add("check-roll", header, "Inspect the same card.");
  assert.notEqual((await read()).fingerprint, first.fingerprint);
});

test("skill discovery rejects missing, ambiguous or malformed content", async t => {
  const { read, add, folder } = await fixture(t);
  await mkdir(folder("draw"), { recursive: true });
  await assert.rejects(read, /Missing .*draw\/SKILL.md/);
  for (const header of [
    "name: draw", "description: Missing name", "name: draw\ndescription: ' '",
    "name: draw\ndescription: [a, b]", "name: draw\ndescription: Draw\nsystem: another",
    "name: ../draw\ndescription: Bad path", "name: draw\nname: draw\ndescription: Repeated key",
  ]) {
    await add("draw", header);
    await assert.rejects(read, /draw\/SKILL.md/);
  }
  await add("draw", "name: offer\ndescription: Wrong folder");
  await assert.rejects(read, /must match its directory/);
  const valid = "name: draw\ndescription: Draw once";
  await add("draw", valid, "  ");
  await assert.rejects(read, /Markdown body/);
  await add("draw", valid);
  await add("second", valid);
  await assert.rejects(read, /Duplicate skill Test-System.draw/);
});

test("the builder rejects a symlink in place of a bundled skill", async t => {
  const { read, folder } = await fixture(t);
  await mkdir(folder("draw"), { recursive: true });
  await symlink("../../guide.md", join(folder("draw"), "SKILL.md"));
  await assert.rejects(read, /Unexpected symlink/);
});

test("shared procedures use folder IDs, valid metadata and regular local files", async t => {
  const { add, folder, root } = await fixture(t);
  const read = () => sharedSkillFiles(join(root, "skills"));
  await add("concordium-journey", "name: concordium-journey\ndescription: >\n  Prepare a\n  journey.");
  const [entry] = await read();
  assert.deepEqual(entry, { id: "journey", name: "concordium-journey/SKILL.md", description: "Prepare a journey." });
  await add("concordium-journey", "name: concordium-other\ndescription: Mismatch");
  await assert.rejects(read, /must match/);
  await rm(join(folder("concordium-journey"), "SKILL.md"));
  await symlink("../../guide.md", join(folder("concordium-journey"), "SKILL.md"));
  await assert.rejects(read, /regular file/);
  await symlink(folder("concordium-journey"), folder("concordium-alias"));
  await assert.rejects(read, /directory/);
});

test("primary guides point to bundled specialties without repeating their detailed steps", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const text = new Map(skills.map(s => [s.id, s.text]));
  // Each example identifies a step owned by the specialty. Actual choice
  // by a client requires the fresh-conversation checks in desktop-checks.
  const routes = [
    ["combat", "recovery", "nextBeforeUuid"],
    ["delivery", "recovery", "nextBeforeUuid"],
    ["delivery", "scene-preparation", "clone_scene"],
    ["content", "character-management", "prototypeToken.texture.src"],
    ["content", "journal-authoring", "What the party notices"],
    ["content", "adventure-authoring", "authoring.md"],
    ["adventure-authoring", "journal-authoring", "What the party notices"],
    ["storage", "storage-setup", "storage check Harbor"],
    ["storage", "storage-provisioning", "storage plan"],
    ["storage", "storage-migration", "migrate_assets"],
    ["storage", "storage-backups", "restore_assets"],
    ["dnd5e", "dnd5e.characters", "advance_character"],
    ["dnd5e", "dnd5e.area-templates", "preview_template"],
    ["dnd5e", "dnd5e.spell-follow-up", "result.expected"],
    ["CoC7", "CoC7.chases", "priorObstaclePageUuid"],
    ["CoC7", "CoC7.development", "mastery SAN"],
    ["CoC7", "CoC7.tomes-and-magic", "inspect_coc7_preflight"],
    ["dungeon-crawler-carl", "dungeon-crawler-carl.vehicles", "ramMessageUuid"],
    ["dungeon-crawler-carl", "dungeon-crawler-carl.advancement", "advance_carl_actor"]
  ];
  for (const [base, id, step] of routes) {
    assert.ok(text.get(base)?.includes("`" + id + "`"), base + " should route to " + id);
    assert.ok(text.get(id)?.includes(step), id + " should cover " + step);
    assert.ok(!text.get(base).includes(step), base + " duplicated " + step);
  }
});
