import { connectionHelp } from "./setup.js";
import { bridgePath, environment, features, handshakeTimeout, mismatch, problems, protocol, version } from "./build-info.js";
import { assetIO, clearTransfers, pickerAccess } from "./asset-io.js";
import { referenceScan, repair, clearRepairs } from "./references.js";
import { handlePrep } from "./prep.js";
import { handleCampaign } from "./campaign.js";
import { handleSession } from "./session.js";
import { handleLibrary } from "./library.js";
import { handleWorldCommand } from "./documents.js";
import type { BridgeReply, BridgeRequest, JournalCommand, JournalResult, PageFormat } from "../shared/journal.js";

// Only the v14 client API used by this module.
interface TextFields {
  format: number;
  markdown?: string | null;
  content?: string | null;
}
interface Page {
  uuid: string;
  name: string;
  type: string;
  text: TextFields;
  flags?: { "concordium"?: { plainText?: boolean } };
  update(changes: { "text.markdown": string } | { "text.content": string }): Promise<Page | undefined>;
}
interface Journal {
  uuid: string;
  name: string;
  pages: { get(id: string): Page | undefined };
  createEmbeddedDocuments(type: "JournalEntryPage", data: {
    name: string; type: "text"; text: TextFields; flags: { core?: { sheetClass: string }; "concordium"?: { plainText: boolean } }
  }[]): Promise<Page[]>;
}
declare const CONST: { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: number; HTML: number } };
declare const game: {
  user: { isGM: boolean };
  version: string;
  world: { id: string };
  system: { id: string };
  journal: { contents: Journal[]; get(id: string): Journal | undefined };
};
declare const ui: { notifications: { info(message: string): void; warn(message: string): void } };
type SceneTool = { name: string; title: string; icon: string; order: number; button: boolean; onChange(): void };
declare const Hooks: {
  on(event: "getSceneControlButtons", callback: (controls: { tokens?: { tools: Record<string, SceneTool> } }) => void): void;
};

let connection: WebSocket | undefined;
const updatingPages = new Set<string>();

function encodePlain(source: string) {
  const code = document.createElement("code");
  code.textContent = source;
  return "<pre>" + code.outerHTML + "</pre>";
}

function pageSource(page: Page): { format: PageFormat; source: string } {
  if (page.type !== "text") throw new Error("Expected a text journal page.");
  if (page.text.format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.MARKDOWN) {
    return { format: "markdown", source: page.text.markdown ?? "" };
  }
  if (page.text.format !== CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML) throw new Error("Unsupported journal page format.");
  const html = page.text.content ?? "";
  if (page.flags?.["concordium"]?.plainText) {
    // If a GM introduces rich content, expose the complete HTML for subsequent edits.
    const template = document.createElement("template");
    template.innerHTML = html;
    const code = template.content.querySelector("pre > code");
    if (code && encodePlain(code.textContent ?? "") === html) return { format: "plain", source: code.textContent ?? "" };
  }
  return { format: "html", source: html };
}

async function handleRequest(request: JournalCommand): Promise<JournalResult> {
  if (request.action === "read_journal_title") {
    const entry = game.journal.contents[0];
    return { world: game.world.id, foundryVersion: game.version, journal: entry ? { uuid: entry.uuid, title: entry.name } : null };
  }
  const formats = CONST.JOURNAL_ENTRY_PAGE_FORMATS;
  let page: Page | undefined;
  if (request.action === "create_journal_page") {
    const journal = game.journal.get(request.journalUuid.split(".")[1]);
    if (!journal || journal.uuid !== request.journalUuid) throw new Error("Journal not found in this world.");
    const { title, format, source } = request;
    if (typeof source !== "string" || !title?.trim()) throw new Error("Provide a page title and source.");
    const text = format === "markdown"
      ? { format: formats.MARKDOWN, markdown: source }
      : { format: formats.HTML, content: format === "plain" ? encodePlain(source) : source };
    const flags = format === "plain"
      ? { "concordium": { plainText: true } }
      : { core: { sheetClass: format === "markdown" ? "core.JournalEntryPageMarkdownSheet" : "core.JournalEntryPageHTMLSheet" } };
    [page] = await journal.createEmbeddedDocuments("JournalEntryPage", [{ type: "text", name: title, text, flags }]);
  } else if (request.action === "read_journal_page" || request.action === "update_journal_page") {
    const [, journalId, , pageId] = request.pageUuid.split(".");
    page = game.journal.get(journalId)?.pages.get(pageId);
    if (!page || page.uuid !== request.pageUuid) throw new Error("Page not found in this world.");
  } else throw new Error("Unknown journal operation.");
  if (!page) throw new Error("Foundry did not create the page.");
  if (request.action === "update_journal_page") {
    const current = pageSource(page);
    if (typeof request.source !== "string") throw new Error("Provide the revised source.");
    if (updatingPages.has(page.uuid) || request.format !== current.format || request.expectedSource !== current.source) {
      throw new Error("The page has changed or is being updated. Read it again before editing.");
    }
    if (request.source !== current.source) {
      const changes = current.format === "markdown" ? { "text.markdown": request.source }
        : { "text.content": current.format === "plain" ? encodePlain(request.source) : request.source };
      updatingPages.add(page.uuid);
      try {
        if (!await page.update(changes)) throw new Error("Foundry did not save the update.");
      } finally {
        updatingPages.delete(page.uuid);
      }
    }
  }
  return { pageUuid: page.uuid, title: page.name, ...pageSource(page) };
}

function toggleConnection() {
  if (!game.user.isGM) return;
  if (connection) {
    connection.close();
    return;
  }

  let socket: WebSocket;
  try {
    socket = new WebSocket("ws://127.0.0.1:8765" + bridgePath);
  } catch {
    connectionHelp("The browser blocked the local WebSocket connection. Check local network permissions.");
    return;
  }
  connection = socket;
  let nonce: string | undefined;
  let ready = false;
  let warning: string | undefined;
  const reject = (issue: keyof typeof problems) => {
    warning = problems[issue];
    socket.close(4001, issue);
  };
  const timer = setTimeout(() => reject("unknown"), handshakeTimeout + 500);
  socket.onopen = () => {
    if (!game.user.isGM) return socket.close(1008);
    socket.send(JSON.stringify({ type: "hello", environment, protocol, version, features,
      world: game.world.id, system: game.system.id }));
  };
  socket.onclose = (event) => {
    clearTimeout(timer);
    clearTransfers(); clearRepairs();
    connection = undefined;
    if (!game.user.isGM) return;
    if (warning) connectionHelp(warning);
    else if (event.wasClean && ready) ui.notifications.info("Concordium disconnected.");
    else connectionHelp("Check your Foundry address in Concordium and allow local network access in your browser. If your AI app is closed, choose Help & Troubleshooting → Start Server in Concordium.");
  };
  socket.onmessage = async (event) => {
    if (socket !== connection || warning) return;
    if (!game.user.isGM) return socket.close(1008);
    let request: BridgeRequest | null;
    try {
      const message = JSON.parse(event.data);
      if (!ready) {
        if (message?.type === "reject") return reject(Object.hasOwn(problems, message.issue) ? message.issue : "unknown");
        if (!nonce) {
          const issue = mismatch(message, environment, "module");
          if (issue) return reject(issue);
          if (message.type !== "welcome" || typeof message.nonce !== "string" || !message.nonce) return reject("unknown");
          nonce = message.nonce;
          return socket.send(JSON.stringify({ type: "confirm", nonce }));
        }
        if (message?.type !== "ready" || message.nonce !== nonce) return reject("unknown");
        clearTimeout(timer);
        ready = true;
        return ui.notifications.info("Concordium connected. Click the plug again to disconnect.");
      }
      request = message;
    } catch {
      return socket.close(1002);
    }
    if (!request || typeof request.id !== "string") return socket.close(1002);
    let reply: BridgeReply;
    try {
      let result;
      if ("world" in request && request.action.startsWith("asset_") && request.world !== game.world.id)
        throw new Error("World changed. Start the operation again.");
      switch (request.action) {
        case "asset_io": result = {data: await assetIO(request)}; break;
        case "asset_picker_access": result = {data: await pickerAccess(request)}; break;
        case "asset_scan": result = {data: await referenceScan(request)}; break;
        case "asset_repair": result = {data: await repair(request)}; break;
        case "read_journal_title": case "create_journal_page": case "read_journal_page": case "update_journal_page":
          result = await handleRequest(request);
          break;
        case "create_image_page": case "import_dungeon_alchemist_map":
          result = await handlePrep(request);
          break;
        case "browse_assets": case "create_asset_folder": case "upload_asset":
        case "list_compendiums": case "search_compendium": case "import_compendium_entry":
          result = await handleLibrary(request);
          break;
        case "inspect_actor": case "set_actor_hp": case "give_actor_item": case "place_actor_token": case "stage_encounter":
        case "check_scene_readiness": case "list_chat_recipients": case "post_chat": case "roll_dice": case "roll_actor_check":
          result = await handleSession(request);
          break;
        case "search_campaign": case "preview_scene_map": case "preview_document_updates": case "use_update_preview":
        case "inspect_encounter": case "set_initiative": case "set_condition": case "apply_actor_damage":
        case "switch_scene": case "control_playlist":
          result = await handleCampaign(request);
          break;
        default:
          result = await handleWorldCommand(request);
      }
      reply = { id: request.id, result };
    } catch (error) {
      reply = { id: request.id, error: error instanceof Error ? error.message : "Journal operation failed." };
    }
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(reply));
  };
}

Hooks.on("getSceneControlButtons", ({ tokens }) => {
  if (!tokens || !game.user.isGM) return;
  tokens.tools.concordium = {
    name: "concordium",
    title: "Connect or disconnect Concordium",
    icon: "fa-solid fa-plug",
    order: Object.keys(tokens.tools).length,
    button: true,
    onChange: toggleConnection
  };
});
