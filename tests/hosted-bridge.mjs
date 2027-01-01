import { context } from "./helpers/adapter.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { connectGM, startNative } from "./helpers/native.mjs";
import { WebSocket } from "ws";

test("an MCP client can read a journal through the GM's compiled module", { timeout: 15000 }, async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("concordium-test", "/mcp");
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    "apply_document_batch", "asset_backup", "asset_library", "asset_references", "browse_assets", "campaign_context", "check_scene_readiness", "clone_scene",
    "control_playlist", "create_asset_folder", "create_image_page", "create_journal_page", "create_markdown_page",
    "describe_capabilities", "describe_document_type", "find_documents", "get_document_ownership", "get_skill",
    "give_actor_item", "import_compendium_entry", "import_dungeon_alchemist_map", "import_scene_json", "inspect_actor", "inspect_encounter", "inspect_token_selection",
    "invoke_action", "invoke_system", "list_campaign_files", "list_chat_recipients", "list_compendiums", "list_handout_recipients", "locate_campaign_file", "migrate_assets",
    "place_actor_token", "post_chat", "preview_document_updates", "preview_scene_map", "publish_foundry_adventure", "query_system", "read_campaign_document", "read_campaign_text", "read_chat_history", "read_document",
    "read_journal_page", "read_journal_title", "read_markdown_page", "reset_scene_fog", "restore_assets",
    "roll_dice", "search_campaign", "search_compendium",
    "set_condition", "set_document_ownership", "set_initiative", "set_token_selection",
    "show_handout", "stage_encounter", "switch_scene", "update_journal_page",
    "update_markdown_page", "upload_asset", "upload_campaign_asset", "use_roll_table", "use_update_preview", "validate_scene_json", "write_campaign_text"
  ]);
  let worldContext;
  const readTitle = () => client.callTool({ name: "read_journal_title", arguments: {worldContext} });
  assert.equal((await readTitle()).isError, true);

  const rejected = new WebSocket("ws://" + address + "/concordium/bridge", { origin: "https://unrelated.example" });
  const [error] = await once(rejected, "error");
  assert.match(error.message, /403/);

  const { entry, disconnect, loseGame, restoreGame } = await openGMTab(t, address);
  worldContext = await context(client);
  const active = (await client.listTools()).tools.map(t => t.name);
  for (const op of ["apply_actor_damage", "use_activity", "set_actor_hp", "roll_actor_check"]) assert.ok(active.includes(op));
  const expected = { world: "test-world", foundryVersion: "14.371", journal: { uuid: entry.uuid, title: entry.name } };
  const replies = await Promise.all([readTitle(), readTitle()]);
  for (const reply of replies) assert.deepEqual(reply.structuredContent, expected);
  await loseGame();
  const unavailable = await readTitle();
  assert.equal(unavailable.isError, true);
  assert.equal(unavailable.structuredContent.status, "not_started");
  assert.match(unavailable.content[0].text, /Foundry disconnected/);
  assert(!((await client.callTool({ name: "get_skill", arguments: { skill: "setup" } })).isError));
  await restoreGame();
  assert.match((await readTitle()).content[0].text, /stale worldContext/);
  worldContext = await context(client);
  assert.deepEqual((await readTitle()).structuredContent, expected);
  const page = {
    uuid: entry.uuid + ".JournalEntryPage.note", name: "Watch", type: "text",
    text: { format: 2, markdown: "**Blue**" },
    async update(changes) {
      assert.deepEqual(changes, { "text.markdown": "**Blue**\n\n- Stand watch." });
      this.text.markdown = changes["text.markdown"];
      return this;
    }
  };
  globalThis.CONST = { ...globalThis.CONST, JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: 2 } };
  entry.pages = new Map([["note", page]]);
  game.journal.get = (id) => id === "example" ? entry : undefined;
  const args = { worldContext, pageUuid: page.uuid, expectedMarkdown: "**Blue**", markdown: "**Blue**\n\n- Stand watch." };
  const update = () => client.callTool({ name: "update_markdown_page", arguments: args });
  assert.equal((await update()).structuredContent.markdown, args.markdown);
  assert.equal((await update()).isError, true);
  assert.equal(page.text.markdown, args.markdown);
  game.journal.contents = [];
  assert.deepEqual((await readTitle()).structuredContent, { ...expected, journal: null });
  await disconnect();
  assert.equal((await readTitle()).isError, true);
});

test("disconnect during a batch preserves the acknowledged prefix and stops dispatch", async (t) => {
  const { address, connect } = await startNative(t);
  const client = await connect("batch-disconnect-test", "/mcp");
  const socket = await connectGM(address);
  t.after(() => socket.terminate());
  const worldContext = await context(client, socket);
  let sent = 0;
  socket.on("message", raw => {
    const request = JSON.parse(raw.toString());
    if (++sent === 1) socket.send(JSON.stringify({ id: request.id, result: { data: { uuid: "Scene.example" } } }));
    else socket.terminate();
  });
  const operations = ["A", "B", "C"].map(name => ({ op: "create", type: "Scene", data: { name } }));
  const reply = await client.callTool({ name: "apply_document_batch", arguments: { worldContext, operations } });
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

for (const transport of ["/mcp", "stdio"]) test("large media traverses " + transport + " and the GM WebSocket intact", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("media-test", transport);
  const socket = await connectGM(address);
  t.after(() => socket.terminate());
  const worldContext = await context(client, socket);
  const base64 = Buffer.alloc(14 * 1024 * 1024, 0xab).toString("base64");
  socket.once("message", raw => {
    const cmd = JSON.parse(raw);
    socket.send(JSON.stringify({ id: cmd.id, result: { data: { path: cmd.filename, bytes: Buffer.from(cmd.base64, "base64").length, intact: cmd.base64 === base64, world: cmd.expectedWorld } } }));
  });
  const result = await client.callTool({ name: "upload_asset",
    arguments: { worldContext, expectedWorld: "test", directory: "music", filename: "ambient.mp3", base64 } });
  assert.deepEqual(result.structuredContent, { path: "ambient.mp3", bytes: 14 * 1024 * 1024, intact: true, world: "test" });
});

test("unregistered target endpoints cannot dispatch Foundry calls", async t => {
  const { address, headers } = await startNative(t);
  const res = await fetch("http://" + address + "/mcp/nonexistent-target", { method: "POST",
    headers: { ...headers, "content-type":"application/json" }, body:"{}" });
  assert.equal(res.status, 404);
});

test("an invalid receipt after a GM write reports uncertainty and never replays", async t => {
  const { address, connect } = await startNative(t);
  const client = await connect("invalid-receipt");
  await client.listTools();
  const gm = await connectGM(address);
  t.after(() => gm.terminate());
  const worldContext = await context(client, gm);
  const committed = [];
  gm.on("message", raw => {
    const { id, action, filename } = JSON.parse(raw);
    assert.equal(action, "upload_asset");
    committed.push(filename);
    gm.send(JSON.stringify({ id, result: { data: { path: filename, bytes: "invalid" } } }));
  });
  const result = await client.callTool({ name: "upload_asset", arguments: {
    worldContext, expectedWorld: "test", directory: "music", filename: "once.mp3", base64: "YWJj"
  } });
  assert.equal(result.isError, true);
  assert.deepEqual(result.structuredContent, { status: "unknown", retrySafe: false });
  assert.match(result.content[0].text, /Inspect/);
  await client.listTools();
  assert.deepEqual(committed, ["once.mp3"]);
});
