import assert from "node:assert/strict";
import { test } from "node:test";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/client/validators/ajv";
import { checkedReply, toolOutput } from "../dist/server/tool-outputs.js";
import { installed } from "../dist/shared/installed.js";
import { startNative } from "./helpers/native.mjs";

// Independent wire examples. Include fields a future GM module might add,
// especially inside arrays, extension maps and operation-specific results.
const file = { campaign: "Port", path: "note.md", hostPath: "Port/note.md" };
const page = { pageUuid: "JournalEntry.j.JournalEntryPage.p", title: "Port" };
const markdown = { ...page, markdown: "# Port" };
const source = { ...page, format: "markdown", source: "# Port" };
const actor = { uuid: "Actor.a", type: "Actor", id: "a", fields: { custom: { rank: 1 } }, future: true };
const ownership = { uuid: actor.uuid, default: null, players: [{ id: "p", name: "Scout", active: true, future: 1 }] };
const entries = { entries: [{ name: "Map", tags: ["port"] }], total: 1, nextOffset: null };
const selection = { sceneUuid: "Scene.s", selected: [{ uuid: "Scene.s.Token.t", future: true }] };
const item = { uuid: "Item.i", name: "Rope", type: "gear", extensions: { custom: { traits: ["light"] } } };
const preview = { previewId: "review", rows: [{ uuid: actor.uuid, fields: [{ path: "name" }], future: true }] };
const system = { delivery: "confirmed", execution: {
  status: "complete", completedSteps: ["roll"], remainingSteps: [], pendingSteps: [], retrySafe: false, future: 1
}, result: { custom: { dice: [1, 3] } } };
const examples = {
  describe_capabilities: { worldContext: "port", compatibilityReport: "OK", adapter: {
    support: "full", skills: [{ id: "harbor", description: "", future: true }],
    operations: [{ id: "sail", revision: 1, description: "Sail", readOnly: false, audience: "gm",
      input: { properties: { crew: { type: "array" } } }, output: {}, future: true }] } },
  query_system: system, invoke_system: system,
  campaign_context: { campaign: "Port", instructions: null, folders: { notes: "Notes" }, targets: ["port"] },
  locate_campaign_file: file, list_campaign_files: { campaign: "Port", files: ["note.md"] },
  read_campaign_text: { ...file, text: "Harbor" }, write_campaign_text: file,
  read_campaign_document: { source: "rules", available: false },
  publish_foundry_adventure: { reviewDigest: "draft", validation: "ready" },
  read_journal_title: { world: "port", foundryVersion: "14", journal: null },
  read_markdown_page: markdown, update_markdown_page: markdown, create_markdown_page: markdown,
  create_image_page: { ...page, src: "port.webp" },
  read_journal_page: source, update_journal_page: source, create_journal_page: source,
  validate_scene_json: { ready: false, name: "Port", warnings: ["walls"], movement: {} },
  import_scene_json: { sceneUuid: "Scene.s", reused: true },
  import_dungeon_alchemist_map: { sceneUuid: "Scene.s", levelId: "deck", walls: 2 },
  describe_document_type: { type: "Actor", fields: [{ path: "name", writable: true }] },
  find_documents: { documents: [actor], total: 1, nextOffset: null }, read_document: actor,
  invoke_action: { uuid: "Combat.c", started: true }, use_roll_table: { tableUuid: "RollTable.r", total: null },
  reset_scene_fog: { status: "requested", sceneUuid: "Scene.s" },
  get_document_ownership: ownership, set_document_ownership: ownership,
  list_handout_recipients: { recipients: [{ id: "p" }] },
  show_handout: { status: "requested", handoutUuid: "JournalEntry.j", userIds: ["p"], temporaryReveal: true },
  browse_assets: { ...entries, directory: "maps", source: "data" },
  create_asset_folder: { directory: "maps", source: "data" }, upload_asset: { path: "map.webp", bytes: 23 },
  list_compendiums: entries, search_compendium: entries,
  import_compendium_entry: { uuid: actor.uuid, name: "Scout", sourceUuid: "Compendium.port.a" },
  clone_scene: { uuid: "Scene.copy" }, inspect_token_selection: selection,
  set_token_selection: { ...selection, status: "unknown" },
  inspect_actor: { subjectUuid: actor.uuid, actorUuid: actor.uuid, inventory: [item] }, give_actor_item: item,
  place_actor_token: { tokenUuid: "Scene.s.Token.t", actorUuid: actor.uuid, sceneUuid: "Scene.s", reused: false },
  stage_encounter: { combatUuid: "Combat.c", started: false, placements: [{ tokenUuid: "Scene.s.Token.t" }] },
  check_scene_readiness: { sceneUuid: "Scene.s", findings: [], roster: [actor] },
  list_chat_recipients: { users: [{ id: "p", name: "Scout", isGM: false, active: true }] },
  read_chat_history: { messages: [{ messageUuid: "ChatMessage.m", future: true }], nextBeforeUuid: null },
  post_chat: { messageUuid: "ChatMessage.m", recipientIds: ["p"] },
  roll_dice: { rolls: [{ formula: "1d6", total: 3, future: true }] },
  search_campaign: { total: 1, results: [{ pageUuid: page.pageUuid, journalUuid: "JournalEntry.j" }], nextOffset: null },
  preview_scene_map: { sceneUuid: "Scene.s", bounds: {}, markers: [] },
  preview_document_updates: preview, use_update_preview: { ...preview, results: [{ status: "partial" }] },
  inspect_encounter: { combatUuid: "Combat.c", roster: [actor], conditions: [] },
  set_initiative: { uuid: "Combat.c.Combatant.a", initiative: null, order: ["a"] },
  set_condition: { subjectUuid: actor.uuid, statuses: ["prone"] },
  switch_scene: { sceneUuid: "Scene.s", operation: "view", active: false },
  control_playlist: { playlistUuid: "Playlist.p", playing: true, sounds: [] },
  apply_document_batch: { results: ["completed", "failed", "partial", "unknown", "not_started"]
    .map((status, index) => ({ index, status, future: true })) },
  asset_library: { files: ["map.webp"], nextOffset: null },
  upload_campaign_asset: { status: "review" }, asset_references: { partial: true, replacements: { old: "new" } },
  migrate_assets: { status: "partial", skipped: [{ path: "map.webp" }] },
  asset_backup: { complete: false, manifest: { entries: [file] } },
  restore_assets: { status: "incomplete", results: [{ status: "unknown" }] }
};

test("advertised core outputs agree with the application on known types and extensions", async t => {
  const { connect } = await startNative(t);
  const client = await connect("schemas");
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), [...Object.keys(examples), "get_skill"].sort());
  const validator = new AjvJsonSchemaValidator();
  for (const { name, annotations, outputSchema } of tools) {
    if (name === "get_skill") {
      assert.equal(outputSchema, undefined, "Guides are Markdown text only");
      continue;
    }
    const validate = validator.getValidator(outputSchema);
    const example = examples[name];
    const valid = { ...example, futureField: { value: 7 } };
    const field = Object.keys(example)[0];
    const invalid = { ...example, [field]: null };
    assert.equal(validate(valid).valid, true, name);
    assert.equal(validate(invalid).valid, false, name + "." + field);
    const schema = toolOutput(name);
    const readOnly = annotations?.readOnlyHint === true;
    const reply = { content: [], structuredContent: valid };
    assert.equal(checkedReply(schema, reply, readOnly), reply, name);
    const rejected = checkedReply(schema, { content: [], structuredContent: invalid }, readOnly);
    assert.equal(rejected.isError, true, name);
    assert.deepEqual(rejected.structuredContent, readOnly ? undefined : { status: "unknown", retrySafe: false }, name);
    const partial = { isError: true, content: [], structuredContent: { status: "partial", completed: [1] } };
    assert.equal(checkedReply(schema, partial, readOnly), partial, name);
  }
});

test("structured results retain intermediate execution states and reject malformed nested fields", () => {
  for (const name of ["query_system", "invoke_system"]) {
    for (const status of ["pending", "partial", "unknown", "not_started"]) {
      const execution = { ...system.execution, status, remainingSteps: ["save"], pendingSteps: [
        { id: "save", decisionMaker: "gm", sourceUuid: "Actor.a", instruction: "Resolve", future: true }
      ] };
      const reply = { content: [], structuredContent: { ...system, execution } };
      assert.equal(checkedReply(toolOutput(name), reply, name === "query_system"), reply);
    }
  }
  for (const [name, invalid] of Object.entries({
    invoke_system: { ...system, execution: { ...system.execution, retrySafe: "yes" } },
    apply_document_batch: { results: [{ index: 0, status: "maybe" }] },
    inspect_actor: { ...examples.inspect_actor, inventory: [{ ...item, extensions: { custom: 1 } }] },
    roll_dice: { rolls: [{ formula: "1d6", total: "3" }] }
  })) assert.equal(toolOutput(name).safeParse(invalid).success, false, name);
});

test("named adapter tools validate their specific results inside the shared execution envelope", () => {
  const results = {
    set_actor_hp: { subjectUuid: "Actor.a", actorUuid: "Actor.a", hp: { value: 4, max: 6, temp: 0 } },
    apply_coc7_first_aid: { messageUuid: "ChatMessage.m", patientUuid: "Actor.a", healerUuid: "Actor.b", before: 3, after: 4 },
    inspect_carl_card: { subjectUuid: "Actor.a", cards: [{ messageUuid: "ChatMessage.m", future: true }] }
  };
  for (const [name, result] of Object.entries(results)) {
    const schema = toolOutput(name);
    assert.ok(schema.safeParse({ ...system, result }).success, name);
    assert.equal(schema.safeParse({ ...system, result: system.result }).success, false, name);
  }
  for (const adapter of installed) for (const op of adapter.operations) {
    if (!op.tool) continue;
    const schema = toolOutput(op.tool);
    const invalid = { content: [], structuredContent: { ...system, result: null } };
    const rejected = checkedReply(schema, invalid, op.readOnly);
    assert.equal(rejected.isError, true, op.tool);
    if (!op.readOnly) assert.deepEqual(rejected.structuredContent, { status: "unknown", retrySafe: false }, op.tool);
  }
});
