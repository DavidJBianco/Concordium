import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { WebSocket } from "ws";

// Run against the disposable Compose instance described in the README.
test("an MCP client can read a journal through the GM's compiled module", { timeout: 15000 }, async (t) => {
  const client = new Client({ name: "concordium-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL("http://127.0.0.1:8765/mcp")));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    "apply_actor_damage", "apply_document_batch", "asset_backup", "asset_library", "asset_references", "browse_assets", "campaign_context", "campaign_transfer", "check_scene_readiness",
    "control_playlist", "create_asset_folder", "create_image_page", "create_journal_page", "create_markdown_page",
    "describe_capabilities", "describe_document_type", "find_documents", "get_document_ownership",
    "give_actor_item", "import_compendium_entry", "import_dungeon_alchemist_map", "inspect_actor", "inspect_encounter",
    "invoke_action", "list_campaign_files", "list_chat_recipients", "list_compendiums", "list_handout_recipients", "list_target_files", "locate_campaign_file", "migrate_assets",
    "place_actor_token", "post_chat", "preview_document_updates", "preview_scene_map", "read_campaign_text", "read_document",
    "read_journal_page", "read_journal_title", "read_markdown_page", "reset_scene_fog", "restore_assets",
    "roll_actor_check", "roll_dice", "search_campaign", "search_compendium",
    "set_actor_hp", "set_condition", "set_document_ownership", "set_initiative",
    "show_handout", "stage_encounter", "switch_scene", "update_journal_page",
    "update_markdown_page", "upload_asset", "upload_campaign_asset", "use_roll_table", "use_update_preview", "write_campaign_text"
  ]);
  const readTitle = () => client.callTool({ name: "read_journal_title", arguments: {} });
  assert.equal((await readTitle()).isError, true);

  const rejected = new WebSocket("ws://127.0.0.1:8765/bridge", { origin: "https://unrelated.example" });
  const [error] = await once(rejected, "error");
  assert.match(error.message, /403/);

  let moduleSocket;
  globalThis.WebSocket = class extends WebSocket {
    constructor(url) {
      super(url, { origin: process.env.FOUNDRY_ORIGIN ?? "https://foundry.example" });
      moduleSocket = this;
    }
  };
  const entry = { name: "The old watchtower", uuid: "JournalEntry.example" };
  globalThis.game = { user: { isGM: false }, world: { id: "test-world" }, version: "14.test", journal: { contents: [entry] } };
  globalThis.ui = { notifications: { info() {}, warn() {} } };
  let registerControls;
  globalThis.Hooks = { on(name, callback) {
    assert.equal(name, "getSceneControlButtons");
    registerControls = callback;
  } };
  await import("../dist/module/bridge.js");
  const controls = { tokens: { tools: {} } };
  registerControls(controls);
  assert.equal(controls.tokens.tools.concordium, undefined);
  game.user.isGM = true;
  registerControls(controls);
  const toggle = controls.tokens.tools.concordium.onChange;
  toggle();
  t.after(() => moduleSocket.terminate());
  await once(moduleSocket, "open");
  const expected = { world: "test-world", foundryVersion: "14.test", journal: { uuid: entry.uuid, title: entry.name } };
  const replies = await Promise.all([readTitle(), readTitle()]);
  for (const reply of replies) assert.deepEqual(reply.structuredContent, expected);
  const page = {
    uuid: entry.uuid + ".JournalEntryPage.note", name: "Watch", type: "text",
    text: { format: 2, markdown: "**Blue**" },
    async update(changes) {
      assert.deepEqual(changes, { "text.markdown": "**Blue**\n\n- Stand watch." });
      this.text.markdown = changes["text.markdown"];
      return this;
    }
  };
  globalThis.CONST = { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2 } };
  entry.pages = new Map([["note", page]]);
  game.journal.get = (id) => id === "example" ? entry : undefined;
  const args = { pageUuid: page.uuid, expectedMarkdown: "**Blue**", markdown: "**Blue**\n\n- Stand watch." };
  const update = () => client.callTool({ name: "update_markdown_page", arguments: args });
  assert.equal((await update()).structuredContent.markdown, args.markdown);
  assert.equal((await update()).isError, true);
  assert.equal(page.text.markdown, args.markdown);
  game.journal.contents = [];
  assert.deepEqual((await readTitle()).structuredContent, { ...expected, journal: null });
  toggle();
  await once(moduleSocket, "close");
  assert.equal((await readTitle()).isError, true);
});

test("disconnect during a batch preserves the acknowledged prefix and stops dispatch", async (t) => {
  const client = new Client({ name: "batch-disconnect-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL("http://127.0.0.1:8765/mcp")));
  const socket = new WebSocket("ws://127.0.0.1:8765/bridge", { origin: process.env.FOUNDRY_ORIGIN ?? "https://foundry.example" });
  t.after(() => socket.terminate());
  let sent = 0;
  socket.on("message", raw => {
    const request = JSON.parse(raw.toString());
    if (++sent === 1) socket.send(JSON.stringify({ id: request.id, result: { data: { uuid: "Scene.example" } } }));
    else socket.terminate();
  });
  await once(socket, "open");
  const operations = ["A", "B", "C"].map(name => ({ op: "create", type: "Scene", data: { name } }));
  const reply = await client.callTool({ name: "apply_document_batch", arguments: { operations } });
  assert.equal(reply.isError, true);
  assert.equal(sent, 2);
  assert.deepEqual(reply.structuredContent.results.map(r => r.status), ["completed", "unknown", "not_started"]);
  assert.equal(reply.structuredContent.results[0].document.uuid, "Scene.example");
});

test("document updates retain their field selection when Foundry normalizes the input", async () => {
  const { handleWorldCommand } = await import("../dist/module/documents.js");
  const token = {
    id: "t", uuid: "Scene.s.Token.t", name: "Scout", documentName: "Token",
    toObject: () => ({ sight: { range: 60 } }),
    async update(data) {
      data._id = this.id;
      delete data["sight.range"];
      return undefined;
    }
  };
  const scene = { documentName: "Scene", uuid: "Scene.s", getEmbeddedCollection: () => new Map([["t", token]]) };
  globalThis.game = { collections: new Map([["Scene", new Map([["s", scene]])]]) };
  const result = await handleWorldCommand({ action: "mutate_document", operation: { op: "update", uuid: token.uuid, data: { "sight.range": 60 } } });
  assert.deepEqual(result.data.fields, { "sight.range": 60 });
  await assert.rejects(handleWorldCommand({ action: "mutate_document", operation: { op: "update", uuid: token.uuid, data: { "sight.range": 90 } } }), /did not confirm/);
});

test("handouts validate the entire audience and send only selected player IDs", async () => {
  const { handleWorldCommand } = await import("../dist/module/documents.js");
  const players = [
    { id: "reader", name: "Reader", active: true, isGM: false },
    { id: "guest", name: "Guest", active: true, isGM: false },
    { id: "away", name: "Away", active: false, isGM: false },
    { id: "gm", name: "GM", active: true, isGM: true }
  ];
  const entry = { documentName: "JournalEntry", uuid: "JournalEntry.notes", testUserPermission: u => u.id === "reader" };
  const page = { documentName: "JournalEntryPage", uuid: entry.uuid + ".JournalEntryPage.clue", parent: entry, testUserPermission: () => true };
  entry.getEmbeddedCollection = () => new Map([["clue", page]]);
  globalThis.game = { collections: new Map([["JournalEntry", new Map([["notes", entry]])]]),
    users: { contents: players, get: id => players.find(p => p.id === id) } };
  const calls = [];
  globalThis.foundry = { documents: { collections: { Journal: { show: async (doc, options) => {
    calls.push({ uuid: doc.uuid, ...options });
    return doc;
  } } } } };
  const list = await handleWorldCommand({ action: "list_handout_recipients", handoutUuid: page.uuid });
  assert.deepEqual(list.data.recipients.map(u => [u.id, u.canObserve]), [["reader", true], ["guest", false]]);
  const show = (userIds, temporaryReveal = false, handoutUuid = page.uuid) =>
    handleWorldCommand({ action: "show_handout", handoutUuid, userIds, temporaryReveal });
  for (const ids of [[], ["reader", "guest"], ["reader", "away"], ["missing"], ["gm"]]) await assert.rejects(show(ids));
  assert.equal(calls.length, 0);
  await show(["reader", "reader"], false, entry.uuid);
  await show(["guest"], true);
  assert.deepEqual(calls, [
    { uuid: entry.uuid, force: false, users: ["reader"] },
    { uuid: page.uuid, force: true, users: ["guest"] }
  ]);
});

test("overlapping weight-only result creation uses the persisted range", async () => {
  const { handleWorldCommand } = await import("../dist/module/documents.js");
  const prior = { toObject: () => ({ range: [4, 7] }) };
  const table = { documentName: "RollTable", uuid: "RollTable.t", results: { contents: [prior] } };
  globalThis.game = { collections: new Map([["RollTable", new Map([["t", table]])]]) };
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  globalThis.CONFIG = { TableResult: { documentClass: { async create(data) {
    assert.deepEqual(data.range, [8, 10]);
    await pending;
    return { uuid: "RollTable.t.TableResult.r", id: "r", name: "Rain", documentName: "TableResult" };
  } } } };
  const command = { action: "mutate_document", operation: { op: "create", type: "TableResult", parentUuid: table.uuid,
    data: { name: "Rain", weight: 3 } } };
  const create = handleWorldCommand(command);
  await assert.rejects(handleWorldCommand(command), /Another action/);
  release();
  assert.equal((await create).data.name, "Rain");
});

test("compendium import requests a new ID and preserves the selected destination folder", async () => {
  const { handleLibrary } = await import("../dist/module/library.js");
  const folder = { uuid: "Folder.f", id: "f", type: "Actor" };
  const pack = { visible: true, documentName: "Actor", getUuid: id => "Compendium.test.actors.Actor." + id };
  globalThis.game = { folders: new Map([["f", folder]]), packs: new Map([["test.actors", pack]]),
    collections: new Map([["Actor", { async importFromCompendium(source, id, changes, options) {
      assert.equal(source, pack);
      assert.equal(options.keepId, false);
      assert.equal(options.clearFolder, false);
      assert.equal(changes.folder, folder.id);
      return { uuid: "Actor.new", name: "Frog" };
    } }]]) };
  const result = await handleLibrary({ action: "import_compendium_entry", pack: "test.actors", entryId: "frog", folderUuid: folder.uuid });
  assert.equal(result.data.uuid, "Actor.new");
  assert.equal(result.data.sourceUuid, pack.getUuid("frog"));
});

test("large media traverses MCP HTTP and the GM WebSocket intact", async t => {
  const client = new Client({ name: "media-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL("http://127.0.0.1:8765/mcp")));
  const socket = new WebSocket("ws://127.0.0.1:8765/bridge", { origin: process.env.FOUNDRY_ORIGIN ?? "https://foundry.example",
    maxPayload: 24 * 1024 * 1024 });
  t.after(() => socket.terminate());
  const base64 = Buffer.alloc(14 * 1024 * 1024, 0xab).toString("base64");
  socket.once("message", raw => {
    const cmd = JSON.parse(raw);
    socket.send(JSON.stringify({ id: cmd.id, result: { data: { intact: cmd.base64 === base64, world: cmd.expectedWorld } } }));
  });
  await once(socket, "open");
  const result = await client.callTool({ name: "upload_asset",
    arguments: { expectedWorld: "test", directory: "music", filename: "ambient.mp3", base64 } });
  assert.deepEqual(result.structuredContent, { intact: true, world: "test" });
});

test("unregistered target endpoints cannot dispatch Foundry calls", async () => {
  const res = await fetch("http://127.0.0.1:8765/mcp/nonexistent-target", { method: "POST",
    headers: { "content-type":"application/json" }, body:"{}" });
  assert.equal(res.status, 404);
});
