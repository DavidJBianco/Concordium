import { validateOrigin } from "./campaign-paths.js";
import { version } from "../shared/build-info.js";
import { bridgePath } from "../shared/bridge-protocol.js";
import { pairs } from "./pairs.js";
import { Negotiation } from "./negotiation.js";
import { cli, treeId } from "./environment.js";
import {registerAssetTools, allowsImage} from "./asset-tools.js";
import {z} from "zod";
import { registerCampaignTools, campaignInstructions } from "./campaign-tools.js";
import { imagePageInput, dungeonMapInput } from "../shared/prep.js";
import { searchInput, mapInput, previewInput, usePreviewInput, overviewInput, initiativeInput, conditionInput, damageInput, sceneCueInput, audioInput } from "../shared/campaign.js";
import { cloneInput, canvasInput, selectionInput, activityInput } from "../shared/play.js";
import { sheetInput, hpInput, giveItemInput, placeInput, stageInput, readinessInput, chatInput, diceInput, checkInput } from "../shared/session.js";
import { createServer } from "node:http";
import { createServer as createSocketServer } from "node:net";
import { once } from "node:events";
import { ServerActivity } from "./activity.js";
import { readControl, requestSchema } from "./local.js";
import type { Bundle } from "./environment.js";
import type { CampaignWorkspace } from "./campaign-files.js";
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { WebSocketServer } from "ws";
import { FoundryBridge, DeliveryError, targetContext } from "./foundry-bridge.js";
import { createJournalPage, createPageInput, readPageInput, updateJournalPage, updatePageInput, type BridgeCommand } from "../shared/journal.js";

import { typeInput, findInput, documentInput, actionInput, tableInput, fogInput, ownershipInput, editOwnershipInput, batchInput, recipientsInput, showHandoutInput } from "../shared/world.js";

import { browseAssetsInput, assetFolderInput, uploadAssetInput, listPacksInput, searchPackInput, importEntryInput } from "../shared/library.js";

interface Runtime {
  origin?: string;
  pinnedOrigin?: string;
  port: number;
  backups: string;
  socketPath: string;
  bundle: Bundle;
  environment: string;
  profile: string;
  tokenFile?: string;
  token?: string;
  log: (message: string) => void;
  companionPid: number;
  workspace: CampaignWorkspace;
}

async function dispatch(bridge: FoundryBridge, command: BridgeCommand, markdownResult = false) {
  try {
    const reply = await bridge.run(command);
    let result: Record<string, unknown> = "data" in reply ? reply.data : reply;
    if (command.action === "preview_scene_map") {
      const { image, ...metadata } = result;
      if (typeof image !== "string") throw new Error("The GM tab did not return a map image.");
      return { content: [{ type: "image" as const, mimeType: "image/png", data: image },
        { type: "text" as const, text: JSON.stringify(metadata) }], structuredContent: metadata };
    }
    if (markdownResult) {
      if (result.format !== "markdown") throw new Error("Expected a native Markdown text page.");
      result = { pageUuid: result.pageUuid, title: result.title, markdown: result.source };
    }
    return { content: [{ type: "text" as const, text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    return { isError: true, ...(error instanceof DeliveryError && { structuredContent: { status: error.outcome } }),
      content: [{ type: "text" as const, text: error instanceof Error ? error.message : "Foundry request failed." }] };
  }
}
// Allow one 16 MiB asset after base64 encoding plus its JSON envelope.
const bodyLimits = { maxRequestBodySize: 23 * 1024 * 1024 };
async function createServerForClient(bridge: FoundryBridge, { workspace, backups, bundle }: Runtime, activity: ServerActivity) {
  const runTool = (command: BridgeCommand, markdown = false) => activity.track(() => dispatch(bridge, command, markdown));
  const guideSummary = (s: Bundle["skills"][number]) => `skill="${s.id}" — ${s.description}`;
  const guidance = "Call get_skill for each relevant guide before answering or acting, even for advice-only requests. Follow the guidance and skip unrelated guides.";
  const instructions = [
    "Concordium helps game masters (GMs) operate Foundry VTT through an open GM tab. Local campaign materials are optional. Built-in help works offline without personal files.",
    guidance,
    ...bundle.skills.map(s => `- ${guideSummary(s)} ${s.uri}`),
    "For advice only, use built-in help and supplied details. Do not open the world, read campaign files or make changes. A campaign can already exist before a world does. For creating a world and importing material, read setup and content.",
    "For authorized live work, call describe_capabilities first and confirm the world, system and available operations. Preserve exact targets and the GM’s audience. If a write is unconfirmed, report unknown and inspect before retrying.",
    "If get_skill is unavailable, use resources/read with the corresponding URI instead.",
    "If a guide is unavailable, say so. Do not substitute a skill from a different installation.",
    campaignInstructions(targetContext.getStore()?.campaign)
  ].join("\n");
  const server = new McpServer({ name: "concordium", version }, { instructions });
  server.registerTool("get_skill", {
    description: [
      "Read Concordium’s built-in Foundry VTT help without accessing a game, personal files or the web.",
      guidance, ...bundle.skills.map(guideSummary)
    ].join("\n"),
    inputSchema: z.strictObject({ skill: z.enum(bundle.skills.map(s => s.id)) }),
    annotations: { readOnlyHint: true, openWorldHint: false }
  }, ({ skill }) => {
    const guide = bundle.skills.find(s => s.id === skill)!;
    return { content: [{ type: "text" as const, text: guide.text }] };
  });
  for (const { name, uri, description, text } of bundle.skills) {
    server.registerResource(name, uri, { mimeType: "text/markdown", description },
      uri => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text }] }));
  }
  registerCampaignTools(server, workspace, activity);
  registerAssetTools(server, bridge, { backups, workspace, activity });
  const imageSource=z.union([imagePageInput.shape.src,z.string().url().regex(/^https:\/\/.*\.(?:png|webp|jpe?g|gif)$/i)])
    .refine(ref=>(!ref.startsWith("https://") || bridge.storageState === "ready") && allowsImage(workspace.config.storage,ref,bridge.library),"Select a configured campaign image.");
  server.registerTool("read_journal_title", {
    description: "Read the first world journal's title and UUID from the connected GM tab, with the world ID and Foundry version. An empty journal collection returns null.",
    annotations: { readOnlyHint: true }
  }, () => runTool({ action: "read_journal_title" }));
  server.registerTool("create_markdown_page", {
    description: "Add a native Markdown text page to an existing world journal. Returns the new page UUID and saved source.",
    inputSchema: createPageInput,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
  }, ({ journalUuid, title, markdown }) => runTool({ journalUuid, title, format: "markdown", source: markdown, action: "create_journal_page" }, true));
  server.registerTool("read_markdown_page", {
    description: "Read the current saved Markdown source of a world journal page by its UUID.",
    inputSchema: readPageInput,
    annotations: { readOnlyHint: true }
  }, (input) => runTool({ ...input, action: "read_journal_page" }, true));
  server.registerTool("update_markdown_page", {
    description: "Update an existing Markdown page in place. Read the page first, then supply its exact prior source and the complete revised source.",
    inputSchema: updatePageInput,
    annotations: { readOnlyHint: false, destructiveHint: true }
  }, ({ pageUuid, expectedMarkdown, markdown }) => runTool({ pageUuid, format: "markdown", expectedSource: expectedMarkdown, source: markdown, action: "update_journal_page" }, true));
  server.registerTool("create_image_page", {
    description: "Append a native image handout with a caption. The page inherits the journal audience.",
    inputSchema: imagePageInput.extend({src:imageSource}), annotations: { readOnlyHint: false, idempotentHint: false }
  }, input => runTool({ action: "create_image_page", ...input }));
  server.registerTool("import_dungeon_alchemist_map", {
    description: "Import a legacy zero-padding Dungeon Alchemist Foundry JSON export and a staged image as one scene. Reuse the same key and arguments after inspecting an interrupted import.",
    inputSchema: dungeonMapInput.extend({background:imageSource}), annotations: { readOnlyHint: false, idempotentHint: true }
  }, input => runTool({ action: "import_dungeon_alchemist_map", ...input }));
  server.registerTool("create_journal_page", {
    description: "Append a text page to a world journal. Choose markdown, plain (literal text), or html.",
    inputSchema: createJournalPage,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
  }, (input) => runTool({ ...input, action: "create_journal_page" }));
  server.registerTool("read_journal_page", {
    description: "Read a world text page by UUID and return its saved format and authoring source.",
    inputSchema: readPageInput,
    annotations: { readOnlyHint: true }
  }, (input) => runTool({ ...input, action: "read_journal_page" }));
  server.registerTool("update_journal_page", {
    description: "Edit a text page in its current format. Supply the format and exact expectedSource from a fresh read plus the revised source.",
    inputSchema: updateJournalPage,
    annotations: { readOnlyHint: false, destructiveHint: true }
  }, (input) => runTool({ ...input, action: "update_journal_page" }));
  server.registerTool("describe_capabilities", {
    description: "Describe the connected world, game system, supported document types, and native actions.",
    annotations: { readOnlyHint: true }
  }, () => runTool({ action: "describe_capabilities" }));
  server.registerTool("describe_document_type", {
    description: "Describe supported field paths, their live Foundry types, and the required parent type.",
    inputSchema: typeInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "describe_document_type", ...input }));
  server.registerTool("find_documents", {
    description: "Find world or embedded documents by case-insensitive name. Supply parentUuid for embedded types. Returns UUIDs and optional selected fields.",
    inputSchema: findInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "find_documents", ...input }));
  server.registerTool("read_document", {
    description: "Read a world or embedded document by UUID. Use describe_document_type to select field paths.",
    inputSchema: documentInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "read_document", ...input }));
  server.registerTool("invoke_action", {
    description: "Perform a native combat action on the specified encounter. combat.end opens Foundry confirmation and leaves scene and tokens intact. Initiative defaults to all unrolled combatants; combatantIds selects specific rolls.",
    inputSchema: actionInput, annotations: { readOnlyHint: false, idempotentHint: false }
  }, input => runTool({ action: "invoke_action", ...input }));
  server.registerTool("use_roll_table", {
    description: "Normalize weights into ranges and a dice formula, draw privately, or reset drawn results on a world RollTable. Draws use Foundry replacement rules and return direct results, including linked UUIDs.",
    inputSchema: tableInput, annotations: { readOnlyHint: false, idempotentHint: false }
  }, input => runTool({ action: "use_roll_table", ...input }));
  server.registerTool("reset_scene_fog", {
    description: "Request that Foundry erase all players' explored fog for one scene. The GM must currently be viewing that exact scene. Returns dispatch status.",
    inputSchema: fogInput, annotations: { readOnlyHint: false, destructiveHint: true }
  }, input => runTool({ action: "reset_scene_fog", ...input }));
  server.registerTool("get_document_ownership", {
    description: "Read the default ownership, individual overrides and effective levels for world players, including offline players.",
    inputSchema: ownershipInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "get_document_ownership", ...input }));
  server.registerTool("set_document_ownership", {
    description: "Change one player’s persistent ownership or the document default. Use level default to remove a player override, or inherit to follow a journal page’s parent.",
    inputSchema: editOwnershipInput, annotations: { readOnlyHint: false, idempotentHint: true }
  }, input => runTool({ action: "set_document_ownership", ...input }));
  server.registerTool("list_handout_recipients", {
    description: "List connected players and their IDs. Supply a journal entry or page UUID to check who can already observe it.",
    inputSchema: recipientsInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "list_handout_recipients", ...input }));
  server.registerTool("show_handout", {
    description: "Show one world journal entry or page to the specified connected players. Set temporaryReveal explicitly to show it to players without Observer access. Returns Foundry's request acknowledgement.",
    inputSchema: showHandoutInput, annotations: { readOnlyHint: false, destructiveHint: false }
  }, input => runTool({ action: "show_handout", ...input }));
  server.registerTool("browse_assets", {
    description: "Browse files and subdirectories from the Foundry public or data source. Supply a Foundry-relative directory or leave empty for its root.",
    inputSchema: browseAssetsInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "browse_assets", ...input }));
  server.registerTool("create_asset_folder", {
    description: "Create a folder in the current world’s campaign asset directory. Create the root first with an empty directory, then each child relative to it.",
    inputSchema: assetFolderInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "create_asset_folder", ...input }));
  server.registerTool("upload_asset", {
    description: "Upload base64 media (up to 16 MiB) into an existing campaign asset folder. Keep session recordings and transcripts local. Returns a unique Foundry path suitable for a map, image, or sound. Supports PNG, JPEG, GIF, WebP, MP3, OGG, WAV, WebM and MP4.",
    inputSchema: uploadAssetInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "upload_asset", ...input }));
  server.registerTool("list_compendiums", {
    description: "List visible compendium packs and which support importing world copies. Filter by document type.",
    inputSchema: listPacksInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "list_compendiums", ...input }));
  server.registerTool("search_compendium", {
    description: "Search a pack index by case-insensitive name and return entry IDs and UUIDs.",
    inputSchema: searchPackInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "search_compendium", ...input }));
  server.registerTool("import_compendium_entry", {
    description: "Create a world copy of one compendium entry, optionally in a world folder of its document type. Each call creates a new copy.",
    inputSchema: importEntryInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "import_compendium_entry", ...input }));
  server.registerTool("clone_scene", {
    description: "Duplicate a world scene with embedded tokens and their existing links, levels, walls and lighting. Leaves the copy inactive and out of navigation. Does not isolate actors or change ownership.",
    inputSchema: cloneInput, annotations: { readOnlyHint: false, idempotentHint: false }
  }, input => runTool({ action: "clone_scene", ...input }));
  server.registerTool("inspect_token_selection", {
    description: "Read the GM canvas scene, level and separate selected (controlled) and targeted token UUIDs, including hidden state.",
    inputSchema: canvasInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "inspect_token_selection", ...input }));
  server.registerTool("set_token_selection", {
    description: "Replace GM selected or targeted tokens in the viewed scene. [] clears that set. Targets are broadcast to clients. Confirm before exposing hidden creatures.",
    inputSchema: selectionInput, annotations: { readOnlyHint: false, idempotentHint: true }
  }, input => runTool({ action: "set_token_selection", ...input }));
  server.registerTool("use_activity", {
    description: "Use a D&D5e weapon, spell or consumable with GM authority. May spend resources. Inspect first. Check range and situational advantage or disadvantage before attacking. Supply activityId or use the dialog. Temporary targeting broadcasts. Audience covers the usage card and supported attack. Check attackRolls for actual mode, d20, critical, fumble and targets. Verify damage recipients on the linked card. Never repeat an unconfirmed use.",
    inputSchema: activityInput, annotations: { readOnlyHint: false, idempotentHint: false }
  }, input => runTool({ action: "use_activity", ...input }));
  server.registerTool("inspect_actor", {
    description: "Read a world actor by UUID or unique name, or a token’s effective sheet. Includes D&D5e slots, uses, activities, defenses and effects. For saves use save.abilities for defender choices and save.dc for the target number. Never infer a defender ability from a DC label. Request system, effects or individual item detail for additional sheet data.",
    inputSchema: sheetInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "inspect_actor", ...input }));
  server.registerTool("set_actor_hp", {
    description: "Set current D&D5e HP on a world actor or the effective actor of a token. Supply the last observed HP.",
    inputSchema: hpInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "set_actor_hp", ...input }));
  server.registerTool("give_actor_item", {
    description: "Copy a world or compendium item into a world actor inventory. Optionally set D&D5e quantity and equipped state.",
    inputSchema: giveItemInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "give_actor_item", ...input }));
  server.registerTool("place_actor_token", {
    description: "Place one PC, familiar or NPC using its prototype on a scene without creating combat. Reuse the key and arguments to recover the same token.",
    inputSchema: placeInput, annotations: { readOnlyHint: false, idempotentHint: true }
  }, input => runTool({ action: "place_actor_token", ...input }));
  server.registerTool("stage_encounter", {
    description: "Place tokens from actor prototypes and register them in an unstarted encounter. Reuse the same key and arguments to resume. Coordinates are scene pixels.",
    inputSchema: stageInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "stage_encounter", ...input }));
  server.registerTool("check_scene_readiness", {
    description: "Inspect scene journal pins, selected readers’ access, teleport destinations, encounter links, and optional roster placement, control and sight on the starting level. Returns findings with document UUIDs.",
    inputSchema: readinessInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "check_scene_readiness", ...input }));
  server.registerTool("list_chat_recipients", {
    description: "List world users and their IDs, roles and connection status for chat.",
    annotations: { readOnlyHint: true }
  }, () => runTool({ action: "list_chat_recipients" }));
  server.registerTool("post_chat", {
    description: "Post plain text to an explicit public, GM or selected-user whisper audience. Whispers can be addressed to offline users.",
    inputSchema: chatInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "post_chat", ...input }));
  server.registerTool("roll_dice", {
    description: "Roll a Foundry dice formula immediately. Follow the combat guide for audience and hidden creatures. Supply an explicit audience for chat. Omission keeps the result in MCP.",
    inputSchema: diceInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "roll_dice", ...input }));
  server.registerTool("roll_actor_check", {
    description: "Roll a D&D5e check or save immediately for an actor or token. This does not prompt the player. Follow the combat guide for audience and player authorization. Omit audience to keep the result in MCP.",
    inputSchema: checkInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "roll_actor_check", ...input }));
  server.registerTool("search_campaign", {
    description: "Search world journal titles and body text for query words. Returns excerpts, linked scene pins, UUID references and optional player access.",
    inputSchema: searchInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "search_campaign", ...input }));
  server.registerTool("preview_scene_map", {
    description: "Return a GM map image for one level with grid, coordinate labels, pins and tokens. Optional proposed locations are scene pixel coordinates and leave the world unchanged.",
    inputSchema: mapInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "preview_scene_map", ...input }));
  server.registerTool("preview_document_updates", {
    description: "Preview field updates to existing documents. Returns a preview ID and before/after values. No world documents change.",
    inputSchema: previewInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "preview_document_updates", ...input }));
  server.registerTool("use_update_preview", {
    description: "Apply a preview or undo all or selected fields previously applied. Changed fields return conflicts. Inspect the field results.",
    inputSchema: usePreviewInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "use_update_preview", ...input }));
  server.registerTool("inspect_encounter", {
    description: "Read initiative order, current combatant, HP, status, concentration and changes observed this round by the GM tab.",
    inputSchema: overviewInput, annotations: { readOnlyHint: true }
  }, input => runTool({ action: "inspect_encounter", ...input }));
  server.registerTool("set_initiative", {
    description: "Correct a participant’s initiative using Foundry’s combat ordering.",
    inputSchema: initiativeInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "set_initiative", ...input }));
  server.registerTool("set_condition", {
    description: "Set a configured Foundry condition on a token’s effective actor or a world actor. Discover IDs in inspect_encounter.",
    inputSchema: conditionInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "set_condition", ...input }));
  server.registerTool("apply_actor_damage", {
    description: "Apply typed D&D5e damage or healing to a token or world actor using system rules. Returns before and after hit points.",
    inputSchema: damageInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "apply_actor_damage", ...input }));
  server.registerTool("switch_scene", {
    description: "View a scene or level in the GM tab, or explicitly activate it for the game and pull players there.",
    inputSchema: sceneCueInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "switch_scene", ...input }));
  server.registerTool("control_playlist", {
    description: "Start or stop a world playlist or an individual sound using Foundry playback modes.",
    inputSchema: audioInput, annotations: { readOnlyHint: false }
  }, input => runTool({ action: "control_playlist", ...input }));
  server.registerTool("apply_document_batch", {
    description: "Create, update or delete supported documents in order. Use exact field paths from describe_document_type. Stops on the first failure and reports confirmed results and unattempted operations.",
    inputSchema: batchInput, annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false }
  }, ({ operations }, ctx) => activity.track(async () => {
    const session = bridge.session;
    const results: Record<string, unknown>[] = [];
    let stopped = false;
    for (const [index, operation] of operations.entries()) {
      if (stopped || ctx.mcpReq.signal.aborted) {
        stopped = true;
        results.push({ index, status: "not_started" });
        continue;
      }
      try {
        const reply = await bridge.run({ action: "mutate_document", operation }, session);
        if (!("data" in reply)) throw new DeliveryError("Unexpected mutation response.", "unknown");
        results.push({ index, status: "completed", document: reply.data });
      } catch (error) {
        stopped = true;
        results.push({ index, status: error instanceof DeliveryError ? error.outcome : "failed",
          error: error instanceof Error ? error.message : "Document operation failed." });
      }
    }
    return { isError: stopped, content: [{ type: "text", text: JSON.stringify(results) }], structuredContent: { results } };
  }));
  return server;
}

export async function serve(runtime: Runtime) {
  const { origin, workspace, port, token, socketPath } = runtime;
  const settings = workspace.config;
  const activity = new ServerActivity();
  const allowedOrigins = runtime.pinnedOrigin === undefined ? undefined :
    new Set([validateOrigin(runtime.pinnedOrigin), ...Object.values(settings.targets).map(t => t.origin)]);
  const bridge = new FoundryBridge(runtime.pinnedOrigin);
  const negotiation = new Negotiation(bridge, await treeId(), activity, await pairs(runtime.profile, runtime.environment), workspace.config.storage, runtime.log);
  const client = () => activity.track(() => createServerForClient(bridge, runtime, activity));
  const mcpHandler = toNodeHandler(createMcpHandler(client, bodyLimits), bodyLimits);
  const validateHost = localhostHostValidation();
  const validateRequestOrigin = localhostOriginValidation();
  function scopeFor(name?: string) {
    if (!name)
      return { origin: bridge.defaultOrigin };
    const target = settings.targets[name];
    return target && { ...target, name };
  }
  const httpServer = createServer((request, response) => {
    if (!token)
      return response.writeHead(404).end();
    if (!validateHost(request, response) || !validateRequestOrigin(request, response))
      return;
    if (request.headers.authorization !== "Bearer " + token)
      return response.writeHead(401, { "WWW-Authenticate": "Bearer" }).end();
    const name = /^\/mcp\/([A-Za-z0-9_-]+)$/.exec(request.url ?? "")?.[1];
    const scope = scopeFor(name);
    if (!scope || (!name && request.url !== "/mcp"))
      return response.writeHead(404).end();
    // Stateless HTTP has no session lifetime between exchanges. Count the open
    // response (including streaming) and track tool work independently of aborts.
    const release = activity.hold("http");
    response.once("finish", release);
    response.once("close", release);
    targetContext.run(scope, () => void mcpHandler(request, response));
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 * 1024 });
  httpServer.on("upgrade", (request, socket, head) => {
    const address = httpServer.address();
    // This admits a handshake only. Bind its identity to the browser-supplied
    // origin, never to a site claimed in the hello message.
    let site: string | undefined;
    try { site = validateOrigin(request.headers.origin ?? ""); } catch { /* reject below */ }
    if (!site || site.length > 280 || (allowedOrigins && !allowedOrigins.has(site)) ||
      !address || typeof address === "string" || request.headers.host !== "127.0.0.1:" + address.port) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    if (request.url !== bridgePath) {
      if (request.url === "/bridge") negotiation.legacy();
      socket.end("HTTP/1.1 426 Upgrade Required\r\nConnection: close\r\n\r\n");
      return;
    }
    if (sockets.clients.size >= 12) return socket.destroy();
    sockets.handleUpgrade(request, socket, head, connection => negotiation.accept(connection, site));
  });
  const sessions = new Set<import("node:net").Socket>();
  const local = createSocketServer(socket => {
    sessions.add(socket);
    socket.once("close", () => sessions.delete(socket));
    socket.on("error", () => socket.destroy());
    const refuse = (error: string) => socket.end(JSON.stringify({ error }) + "\n");
    void readControl(socket).then(raw => {
      const parsed = requestSchema.safeParse(raw);
      if (!parsed.success)
        return refuse("Unsupported local request.");
      const request = parsed.data;
      if (request.environment !== runtime.environment)
        return refuse("Another checkout or profile is active. Stop it from its own CLI before switching.");
      if (request.command === "stop") {
        sessions.delete(socket);
        stop();
        return socket.end(JSON.stringify({ ok: true, status: { running: false } }) + "\n");
      }
      if (request.command === "pair" || request.command === "forget") {
        if (!request.id) return refuse("Choose a world.");
        if (request.command === "pair") {
          if (!request.code || !negotiation.approve(request.id, request.code)) return refuse("Request expired. Click the anvil to try again.");
        } else negotiation.forget(request.id);
        return socket.end(JSON.stringify({ ok: true, status: { accepted: true } }) + "\n");
      }
      if (request.command === "match-uploads") {
        const match = request.match;
        if (!match) return refuse("Invalid settings.");
        return void activity.track(() => negotiation.matchUploads(runtime.profile, match))
          .then(() => socket.end(JSON.stringify({ ok: true, status: { matched: true } }) + "\n"))
          .catch(error => refuse(error instanceof Error && error.message.startsWith("Settings changed")
            ? "Settings changed. Review the current campaign." : "Cannot list this bucket. Test the saved connection."));
      }
      if (request.command === "status") {
        const address = httpServer.address();
        // A named target can suggest a folder even before storage matches. It
        // must never grant access or override the bridge's actual campaign.
        const peer = negotiation.status();
        const site = peer.paired.find(device => device.id === peer.id)?.origin;
        const hints = new Set(Object.values(settings.targets)
          .filter(t => t.world === peer.world && t.origin === site).map(t => t.campaign));
        const status = { running: true, pid: process.pid, companionPid: runtime.companionPid, profile: runtime.profile, origin: site ?? origin, access: "workspace",
          bridge: { ...peer, campaignHint: hints.size === 1 ? [...hints][0] : undefined },
          cli, build: runtime.bundle.build, skills: runtime.bundle.skills.map(s => s.name),
          campaignRoot: workspace.root, activity: activity.status(),
          port: address && typeof address !== "string" ? address.port : undefined,
          http: !!token, tokenFile: runtime.tokenFile };
        return socket.end(JSON.stringify({ ok: true, status }) + "\n");
      }
      if (request.build !== runtime.bundle.build)
        return refuse("The CLI or skills have changed. Stop this server and reconnect.");
      if ((request.http && !token) ||
        (request.port !== undefined && request.port !== port) ||
        (request.origin !== undefined && request.origin !== origin))
        return refuse("Running server options differ. Stop this server before changing settings.");
      const scope = scopeFor(request.target);
      if (!scope)
        return refuse("Unknown target. Check targets in config.json.");
      socket.once("close", activity.hold("stdio"));
      const transport = new StdioServerTransport(socket, socket, { maxBufferSize: bodyLimits.maxRequestBodySize });
      serveStdio(client, { transport, onerror: error => runtime.log(error.message) });
      // Incoming socket events otherwise run in the listener's shared context.
      const receive = transport.onmessage!;
      // A long-lived AI client can precede pairing and span several worlds.
      // Snapshot the current authenticated site per request. Explicit client
      // and named target constraints must survive a change of active tab.
      transport.onmessage = message => targetContext.run(request.target ? scope :
        { origin: request.origin ?? bridge.defaultOrigin }, () => receive(message));
      const close = transport.onclose;
      transport.onclose = () => {
        close?.();
        socket.destroy();
      };
      socket.write(JSON.stringify({ ok: true }) + "\n");
      socket.resume();
    }).catch(() => socket.destroy());
  });
  // The owner may have exited during startup, before we could read EOF.
  if (process.ppid !== runtime.companionPid) return;
  await once(httpServer.listen(port, "127.0.0.1"), "listening");
  try {
    await once(local.listen(socketPath), "listening");
  }
  catch (error) {
    httpServer.close();
    throw error;
  }
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    process.stdin.destroy();
    local.close();
    httpServer.close();
    for (const socket of sessions)
      socket.destroy();
    for (const connection of sockets.clients)
      connection.terminate();
    httpServer.closeAllConnections();
    // Give pending file operations a short chance to finish, but a hung
    // provider or open request must never keep an orphaned server alive.
    setTimeout(() => process.exit(0), 1500).unref();
  }
  process.stdin.once("end", stop).once("close", stop).once("error", stop).resume();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const address = httpServer.address();
  if (address && typeof address !== "string") {
    const ready = "Concordium ready on 127.0.0.1:" + address.port;
    runtime.log(ready);
    console.error(ready);
  }
}
