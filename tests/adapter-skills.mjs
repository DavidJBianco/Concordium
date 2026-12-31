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

test("D&D design lookup keeps all levels and the two encounter scales distinct", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const { text } = skills.find(s => s.id === "dnd5e.mechanics-design");
  const rows = text.split("\n").filter(line => /^\| \d/.test(line)).map(line => {
    const [level, revised, legacy] = line.split("|").slice(1, 4);
    return { level: Number(level), revised: revised.split("/").map(Number), legacy: legacy.split("/").map(Number) };
  });
  assert.deepEqual(rows.map(r => r.level), Array.from({ length: 20 }, (_, i) => i + 1));
  for (const [edition, count] of [["revised", 3], ["legacy", 4]]) {
    for (const [i, row] of rows.entries()) {
      const values = row[edition];
      assert.equal(values.length, count);
      for (const [j, value] of values.entries()) {
        assert.ok(Number.isInteger(value) && value > 0);
        if (j) assert.ok(value > values[j - 1]);
        if (i) assert.ok(value >= rows[i - 1][edition][j]);
      }
    }
  }
  const fifth = rows[4];
  assert.deepEqual(fifth.revised.map(x => x * 4), [2000, 3000, 4400]);
  assert.deepEqual(fifth.legacy.map(x => x * 4), [1000, 2000, 3000, 4400]);
});

test("GM journals distinguish linked titles from printed destinations", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guides = new Map(skills.map(s => [s.id, s.text]));
  const journal = guides.get("journal-authoring");
  assert.match(journal, /Dramatis personae.*first section.*names and roles/);
  assert.match(journal, /HTML and Foundry.*Omit page numbers/);
  assert.match(journal, /full journal.*every playable scene.*internal PDF links.*The Return \(p16\)/);
  assert.match(journal, /verify that links land on the named pages/);
  for (const id of ["journal-diagrams", "adventure-authoring", "adventure-proposal"]) {
    assert.match(guides.get(id), /`journal-authoring`[^.]*\b(?:journal (?:PDF|exports)|print references)/);
  }
});

test("journal and diagram guides keep partial evidence playable when stronger proof exists", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = id => skills.find(s => s.id === id).text;
  const clues = guide("journal-authoring").split("## Secrets and clues")[1];
  assert.match(clues, /partial evidence.*clue map.*AND.*prerequisites.*OR.*alternative routes/);
  const map = guide("journal-diagrams").split("## Clue map")[1];
  assert.match(map, /each viable case its own row.*evidence and source → what it establishes → outcome/);
  assert.match(map, /difficulty.*automatic success.*Never invent thresholds.*strongest clue is missed/);
});

test("asset preparation separates selection, version approval and distribution", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { text } = (await loadBundle()).skills.find(s => s.id === "asset-preparation");
  assert.match(text, /current adventure → current campaign → shared Assets.*first promising set/);
  assert.match(text, /exact filename match.*Wait for GM confirmation/);
  assert.match(text, /unchanged, confirmed selection for the same subject and purpose/);
  assert.match(text, /Archive the previous approved file.*affected uses for review/);
  assert.match(text, /Default to private GM use.*public noncommercial and commercial/);
  assert.match(text, /general disclosure of actual AI involvement/);
  const example = JSON.parse(text.split("```json\n")[1].split("```")[0]);
  const [token] = example.assets;
  assert.equal(token.approval, "pending");
  assert.equal(token.rights.redistribution, "unknown");
  assert.ok(token.sources.every(source => source.id.startsWith("campaign:") && source.version > 0));
});

test("battlemap design separates creation, import, edition checks and GM reviews", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const { text } = skills.find(s => s.id === "battlemap-design");
  assert.match(text, /Skip for asset searches.*checklist reminders/);
  assert.match(text, /notes\/authoring.md.*notes\/assets.json/);
  assert.match(text, /Wait for approval or revisions.*waived reviews/);
  assert.match(text, /## Create[\s\S]+1\. Floor plan review[\s\S]+2\. Artwork review[\s\S]+3\. Playable map review/);
  assert.match(text, /optional secrets closed.*when secrets open/);
  assert.match(text, /undiscovered entrances.*out of player art/);
  assert.match(text, /## Import[\s\S]*Image only.*Do not infer or trace/);
  assert.match(text, /Image plus data.*unsupported fields.*image-only version/);
  assert.match(text, /aligned stairs.*changeLevel.*shared footprint.*teleportToken.*teleport traps/);
  assert.match(text, /native Foundry v14 Scene JSON.*source version.*external paths/);
  assert.match(text, /Standalone.*No Foundry checks are required/);
  assert.match(text, /Foundry.*inactive.*pending/);
  assert.match(text, /Approval alone does not authorize installation, publication or player reveal/);
  assert.match(text, /original key and identical inputs.*placements.*show differences/);
  assert.match(text, /Correct the editable source first[\s\S]*shared .*changeLevel.*exclusive landings.*cross-scene/);
  assert.match(text, /Rebuild from the saved inputs without using the previous output.*verify after reload/);
  assert.match(skills.find(s => s.id === "foundry-adventure-publication").text, /documents.scenes.*directly.*maps\/.*clean rebuild/);
  for (const id of ["combat", "journal-diagrams", "mechanics-design"]) {
    assert.ok(!skills.find(s => s.id === id).text.includes("`battlemap-design`"));
  }
});

test("scene preparation confirms voluntary travel, protects secret routes and keeps traps automatic", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { text } = (await loadBundle()).skills.find(s => s.id === "scene-preparation");
  assert.match(text, /validate_scene_json[\s\S]*move: 10[\s\S]*movement10[\s\S]*import_scene_json.*digest.*stable key/);
  const markers = text.split("## Mark level transitions")[1].split("\n## ")[0];
  assert.match(markers, /battlemap-design.*editable plan.*inbound routes.*after reload/);
  assert.match(markers, /Ordinary stairs.*Visible.*Yes, in each direction/);
  assert.match(markers, /Secret passage before discovery.*Hidden.*No prompt.*disabled/);
  assert.match(markers, /Revealed walkable passage.*Walk normally, no teleport prompt/);
  assert.match(markers, /Discovered secret transition.*Visible once public.*Yes/);
  assert.match(markers, /aligned stairs.*changeLevel.*shared Region.*movementActions.*destination floor name/);
  assert.match(markers, /teleportToken.*forced travel.*offset landings.*private/);
  assert.match(markers, /Default to a walkable secret passage.*closed secret doors.*separate maps, offset landings or otherwise disconnected areas/);
  assert.match(markers, /private discovery.*closed and secret.*shortcut disabled.*whisper/);
  assert.match(markers, /non-global Note.*dedicated player-safe JournalEntry.*default None.*Limited only.*Never use an unlinked pin/);
  assert.match(markers, /reveal tile.*centered anchor.*top-left offset/);
  assert.match(markers, /automatic trap.*dragging across.*neither client gets a prompt/);
  assert.match(markers, /Teleport trap.*forced movement.*Hidden.*No, apply automatically/);
  assert.match(markers, /arrival-only landings unmarked/);
  assert.match(markers, /visibility: 2.*highlightMode: "coverage".*gridless/);
  assert.match(markers, /Preserve geometry, destinations, automatic travel or confirmation settings/);
  assert.match(markers, /system\.choice: true.*user moving the token.*system\.revealed/);
  assert.match(markers, /cloned scene.*original scene.*relative references/);
  assert.match(markers, /player client.*both approaches.*normal token view/);
});

test("Foundry adventures organize journals and prepare social NPCs as well as combatants", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = id => skills.find(s => s.id === id).text;
  const sidebar = guide("journal-authoring").split("## Organize the Foundry journal sidebar")[1].split("\n## ")[0];
  assert.match(sidebar, /main adventure journal at the top level/);
  assert.match(sidebar, /Player Handouts.*discovery order/);
  assert.match(sidebar, /GM Reference.*private/);
  assert.match(sidebar, /move existing entries in place.*`sorting` to `m`.*page access/);
  assert.match(guide("adventure-authoring"), /sheet.*prototype token for every key NPC.*without a planned combat/);
  assert.match(guide("character-management"), /every key NPC, including noncombatants.*let the GM choose/);
});

test("adventure publication examples always start with Markdown and add only requested targets", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = id => skills.find(s => s.id === id).text;
  const publication = guide("adventure-authoring").split("## Preview, reconcile and publish")[1];
  const examples = Object.fromEntries(publication.split("\n")
    .filter(line => /^\| (Keep|Publish) /.test(line))
    .map(line => line.split("|").slice(1, 3).map(s => s.trim())));
  assert.deepEqual(examples, {
    "Keep drafting": "No publication",
    "Publish Markdown": "Markdown",
    "Publish just the PDF": "Markdown → PDF",
    "Publish HTML": "Markdown → HTML",
    "Publish to Foundry": "Markdown → Foundry adventure",
    "Publish to Foundry and PDF": "Markdown → PDF + Foundry adventure",
    "Publish Foundry Journals and PDF": "Markdown → PDF + Foundry Journals",
    "Publish a Foundry module": "Markdown → private Foundry module ZIP",
    "Publish all formats": "Markdown → PDF + HTML + Foundry adventure + private Foundry module ZIP",
  });
  assert.match(publication, /cannot be published or verified.*pause dependent outputs/);
  assert.match(publication, /Foundry offline.*Markdown then PDF.*journal publication pending/);
  const journal = guide("journal-authoring");
  assert.match(journal, /Markdown is always the first publication target.*Reopen and compare/);
  assert.match(journal, /HTML\.\*\*.*Open the delivered copy offline/);
});

test("adventure guides separate playable editions, source material and recoverable drafts", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = id => skills.find(s => s.id === id).text;
  const adventure = guide("adventure-authoring");
  assert.match(adventure, /root for `README.md`.*<title>\.md.*<title>\.pdf.*<title>\.html.*verified ZIP.*alone produces no ZIP/);
  assert.match(adventure, /one-paragraph maximum overview.*bulleted roadmap.*key character folders/);
  assert.match(adventure, /separate copy.*inventory paths.*intervening edits.*recoverable original/);
  assert.match(adventure, /retain, archive or delete.*explicit GM approval.*unfinished targets/);
  assert.match(guide("journal-authoring"), /journals\/.*complete approved reading edition.*page text.*notes\/drafts\/.*Reconcile changes/);
  assert.match(guide("asset-preparation"), /stable names.*notes\/sources\/.*notes\/drafts\/.*verify hashes.*Foundry references unchanged/);
  assert.match(guide("battlemap-design"), /maps\/observatory\/dome\/.*notes\/drafts\/.*notes\/publication\/.*installed paths/);
});

test("title, independent optional credits and separately printable assets survive publication", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const adventure = skills.find(s => s.id === "adventure-authoring").text;
  const journal = skills.find(s => s.id === "journal-authoring").text;
  assert.match(adventure, /required adventure title.*independently optional.*author byline.*copyright notice.*Never infer/);
  assert.match(adventure, /full adventure PDF.*separate print companion.*opts out/);
  assert.match(journal, /title.*Foundry.*Collapse missing lines.*retain required attributions/);
  assert.match(journal, /Print Companion\.pdf.*handouts, portraits, scene art and printable maps/);
  assert.match(journal, /linked print index.*independently printable.*outside the artwork.*GM pages.*calibration ruler.*seams/);
});

test("publication layouts are overridable and print companions group table materials", async () => {
  const { skills } = await (await import("../dist/server/environment.js")).loadBundle();
  const text = skills.find(s => s.id === "journal-authoring").text;
  const layouts = text.split("**Default credit layouts.**")[1].split("Use descriptive titles")[0];
  assert.match(layouts, /override any format independently.*quiet footer.*Fall back to the first-page heading/);
  for (const [format, style] of Object.entries({
    "PDF guide": "illustrated title page", HTML: "illustrated opening",
    Markdown: "first-page heading", Foundry: "first-page heading",
    "Print companion": "abbreviated first-page heading"
  })) assert.ok(layouts.includes(`**${format}** — ${style}`));
  const print = text.split("**Print companion.**")[1];
  assert.match(print, /noncombatants, monsters.*portrait immediately before its sheet.*identical creatures.*distinct variants/);
  assert.match(print, /Omit token cutouts unless requested.*tracker only when it helps/);
  assert.match(print, /single-sheet maps together, immediately followed by their tiled sets.*printable margins.*agreed scale.*without repetitive assembly instructions/);
});

test("preparation suggests optional game references without requiring another connection", async () => {
  const { skills } = await (await import("../dist/server/environment.js")).loadBundle();
  for (const id of ["adventure-authoring", "mechanics-design", "character-management", "journal-authoring"]) {
    const line = skills.find(s => s.id === id).text.split("\n").find(line => line.includes("another MCP server"));
    assert.match(line, /consider .*Foundry.*compendiums/i);
    assert.match(line, /no fixed order|No particular source|No exhaustive search|No additional connection/);
    assert.match(line, /private|generic/i);
  }
});

test("Foundry adventure publication reconciles playable documents and files before completion", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const publication = skills.find(s => s.id === "adventure-authoring").text
    .split("### Publish a Foundry adventure")[1];
  assert.match(publication, /Skip this setup for local exports, previews and journal-only requests/);
  assert.match(publication, /prior UUIDs.*compendiums.*Reuse verified matches/);
  assert.match(publication, /Actors and Items.*prototype token.*independent tokens/);
  assert.match(publication, /Scene.*maps.*lighting.*inactive/);
  assert.match(publication, /music and other audio.*playlists and tracks.*playback stopped/);
  assert.match(publication, /journals.*handouts.*private/);
  assert.match(publication, /incomplete while required components.*without duplicating/);
});

test("standalone preparation skips unrelated world checks even with a connected tab", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = id => skills.find(s => s.id === id).text;
  assert.match(guide("adventure-authoring"), /Standalone.*Not applicable.*connected GM tab/);
  assert.match(guide("adventure-authoring"), /For Both,.*Ready.*scene is Pending verification/);
  for (const id of ["mechanics-design", "simulated-playthrough"]) {
    assert.match(guide(id), /Standalone.*without.*Foundry/);
  }
});

test("the proposal works in chat without the optional printable copy", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const guide = skills.find(s => s.id === "adventure-proposal").text;
  const chat = guide.split("## Example in chat")[1].split("## Optional printable companion")[0];
  const html = guide.split("```html\n")[1].split("\n```")[0];
  assert.doesNotMatch(chat, /<\/?\w+|!\[|\]\(/);
  for (const version of [chat, html]) {
    assert.match(version, /Adventure flow[\s\S]+Clue map[\s\S]+Journal and decisions/i);
    assert.match(version, /ferryman[\s\S]+OR[\s\S]+register[\s\S]+AND[\s\S]+stamp/);
    assert.match(version, /Approve this structure and journal plan together\?/);
    const intervals = [...version.matchAll(/(\d+)–(\d+) min/g)].map(m => m.slice(1).map(Number));
    assert.deepEqual(intervals, [[0,10], [10,60], [60,85], [85,90]]);
  }
  assert.doesNotMatch(html, /<script|https?:|\bsrc=|@import|url\(/i);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  const links = [...html.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(new Set(links), new Set(ids));
  assert.equal((html.match(/<section /g) ?? []).length, 3);
});

test("primary guides point to bundled specialties without repeating their detailed steps", async () => {
  const { loadBundle } = await import("../dist/server/environment.js");
  const { skills } = await loadBundle();
  const text = new Map(skills.map(s => [s.id, s.text]));
  // Each example identifies a step owned by the specialty. Actual choice
  // by a client requires the fresh-conversation checks in desktop-checks.
  const routes = [
    ...["adventure-authoring", "asset-preparation", "content", "delivery", "scene-preparation"]
      .map(id => [id, "battlemap-design", "Floor plan review"]),
    ["battlemap-design", "asset-preparation", "transparent exterior"],
    ["battlemap-design", "scene-preparation", "clone_scene"],
    ["battlemap-design", "delivery", "PlaylistSound"],
    ...["adventure-authoring", "character-management", "journal-authoring", "delivery", "storage"]
      .map(id => [id, "asset-preparation", "transparent exterior"]),
    ["combat", "mechanics-design", "Meaningful only"],
    ["adventure-authoring", "simulated-playthrough", "three fresh runs"],
    ["adventure-authoring", "character-management", "prototypeToken.texture.src"],
    ["adventure-authoring", "scene-preparation", "clone_scene"],
    ["adventure-authoring", "delivery", "PlaylistSound"],
    ["mechanics-design", "local-references", "nextPage"],
    ["dnd5e", "dnd5e.simulated-playthrough", "round ledger"],
    ["adventure-authoring", "mechanics-design", "Meaningful only"],
    ["adventure-authoring", "adventure-proposal", "inline display in chat"],
    ["dnd5e", "dnd5e.mechanics-design", "2014 Easy / Medium / Hard / Deadly"],
    ["CoC7", "CoC7.mechanics-design", "shared units digit"],
    ["dungeon-crawler-carl", "dungeon-crawler-carl.mechanics-design", "Table 49"],
    ["combat", "recovery", "nextBeforeUuid"],
    ["delivery", "recovery", "nextBeforeUuid"],
    ["delivery", "scene-preparation", "clone_scene"],
    ["content", "character-management", "prototypeToken.texture.src"],
    ["content", "journal-authoring", "What the party notices"],
    ["content", "adventure-authoring", "authoring.md"],
    ["adventure-authoring", "journal-authoring", "What the party notices"],
    ["content", "journal-diagrams", "@UUID[ROOM]"],
    ["adventure-authoring", "journal-diagrams", "@UUID[ROOM]"],
    ["journal-authoring", "journal-diagrams", "@UUID[ROOM]"],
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
