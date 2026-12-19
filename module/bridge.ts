import { renderControl, updateControl, type ConnectionState } from "./control.js";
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
  user: { isGM: boolean; id: string };
  settings: {
    register(module: string, key: string, config: object): void;
    get(module: "concordium", key: "rememberConnection"): boolean;
    get(module: "concordium", key: "retryMinutes"): string;
  };
  version: string;
  world: { id: string };
  system: { id: string };
  journal: { contents: Journal[]; get(id: string): Journal | undefined };
};
declare const ui: { notifications: { info(message: string): void; warn(message: string): void } };
declare const Hooks: {
  on(event: "renderSceneControls", callback: (controls: unknown, root: HTMLElement) => void): void;
  once(event: "init" | "ready", callback: () => void): void;
};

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

let connection: WebSocket | undefined;
let button: HTMLButtonElement | undefined;
let state: ConnectionState = "off";
let retry: ReturnType<typeof setTimeout> | undefined;
let reminder: ReturnType<typeof setTimeout> | undefined;
let handshake: ReturnType<typeof setTimeout> | undefined;
let deadline: ReturnType<typeof setTimeout> | undefined;
let waitingSince = 0;

Hooks.once("init", () => {
  game.settings.register("concordium", "rememberConnection", {
    name: "Connect when I open this world",
    hint: "Try automatically unless I turned off the anvil in this browser.",
    scope: "user", get config() { return game.user?.isGM ?? false; },
    type: Boolean, default: true,
    onChange: () => rememberChoice(true)
  });
  game.settings.register("concordium", "retryMinutes", {
    name: "Keep trying to connect",
    hint: "After this long without a connection, turn the anvil off. Click it to try again.",
    scope: "user", get config() { return game.user?.isGM ?? false; },
    type: String, default: "5",
    choices: { "0": "Don’t retry", "1": "1 minute", "5": "5 minutes", "15": "15 minutes",
      "30": "30 minutes", forever: "Until I turn it off" },
    onChange: (value: string) => { if (state === "waiting") scheduleDeadline(value); }
  });
});

function preferenceKey() {
  return JSON.stringify(["concordium", game.world.id, game.user.id]);
}

function rememberChoice(enabled: boolean) {
  if (!game.user.isGM) return;
  try {
    if (enabled) localStorage.removeItem(preferenceKey());
    else localStorage.setItem(preferenceKey(), "off");
  } catch { /* Private browsing can limit this choice to the current tab. */ }
}

function stopWaiting() {
  setState("off");
  closeConnection();
  if (game.user.isGM) ui.notifications.warn("Concordium couldn’t connect. Open the app and click the anvil to try again.");
}

function scheduleDeadline(value: string) {
  clearTimeout(deadline);
  if (value === "forever") return;
  if (value === "0") {
    // A manual attempt may finish, but don't start another one.
    if (!connection && retry) stopWaiting();
    return;
  }
  const minutes = ["1", "5", "15", "30"].includes(value) ? Number(value) : 5;
  deadline = setTimeout(stopWaiting, Math.max(0, waitingSince + minutes * 60000 - Date.now()));
}

function setState(next: ConnectionState) {
  if (state === next) return;
  state = next;
  clearTimeout(reminder);
  clearTimeout(retry);
  retry = undefined;
  clearTimeout(deadline);
  if (button) updateControl(button, state);
  if (next === "waiting") {
    waitingSince = Date.now();
    scheduleDeadline(game.settings.get("concordium", "retryMinutes"));
    reminder = setTimeout(() => {
      reminder = undefined;
      if (game.user.isGM) ui.notifications.warn("Still waiting for Concordium. Open the app and check Help & Troubleshooting.");
    }, 30000);
  }
}

function closeConnection(issue?: keyof typeof problems) {
  clearTimeout(handshake);
  const previous = connection;
  connection = undefined;
  if (issue) previous?.close(4001, issue);
  else previous?.close();
  clearTransfers();
  clearRepairs();
}

function toggleConnection() {
  if (!game.user.isGM) return;
  const enable = state === "off";
  rememberChoice(enable);
  if (enable) connect();
  else {
    setState("off");
    closeConnection();
  }
}

function connect() {
  if (!game.user.isGM) return setState("off");
  if (connection) return;
  setState("waiting");
  let socket: WebSocket;
  try {
    socket = new WebSocket("ws://127.0.0.1:8765" + bridgePath);
  } catch {
    setState("off");
    connectionHelp("Your browser blocked Concordium. Allow local network access for Foundry and try again.");
    return;
  }
  connection = socket;
  let nonce: string | undefined;
  let ready = false;
  const reject = (issue: keyof typeof problems) => {
    setState("off");
    closeConnection(issue);
    connectionHelp(problems[issue]);
  };
  handshake = setTimeout(() => socket.close(), handshakeTimeout + 500);
  socket.onopen = () => {
    if (socket !== connection || !game.user.isGM) return socket.close();
    socket.send(JSON.stringify({ type: "hello", environment, protocol, version, features,
      world: game.world.id, system: game.system.id }));
  };
  socket.onclose = () => {
    if (socket !== connection) return;
    closeConnection();
    if (!game.user.isGM) return setState("off");
    if (game.settings.get("concordium", "retryMinutes") === "0") return stopWaiting();
    setState("waiting");
    retry = setTimeout(connect, reminder ? 3000 : 15000);
  };
  socket.onmessage = async (event) => {
    if (socket !== connection) return;
    if (!game.user.isGM) return socket.close();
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
        clearTimeout(handshake);
        setState("connected");
        ready = true;
        return ui.notifications.info("Concordium connected.");
      }
      request = message;
    } catch {
      return reject("unknown");
    }
    if (!request || typeof request.id !== "string") return reject("unknown");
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
    if (socket === connection && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(reply));
  };
}

Hooks.on("renderSceneControls", (_, root) => {
  button = renderControl(root, game.user.isGM, toggleConnection);
  if (button) updateControl(button, state);
});

Hooks.once("ready", () => {
  if (!game.user.isGM || state !== "off") return;
  if (!game.settings.get("concordium", "rememberConnection")) return;
  try { if (localStorage.getItem(preferenceKey()) === "off") return; } catch { return; }
  connect();
});
