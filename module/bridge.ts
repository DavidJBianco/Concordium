import { coreOffer, coreCapabilities } from "./core.js";
import { blockedAction } from "./installed.js";
import { NotStarted, activate, deactivate, invokeSystem, probe, validSession } from "./adapters.js";
import { expirePreviews } from "./update-preview.js";
import { renderControl, updateControl, type ConnectionState } from "./control.js";
import { binding, answer, type Channel, type Identity } from "./pairing-wire.js";
import { canConnect, permitted, library, registerWorld, recordDevice, showCode, saved, pairKey } from "./world.js";
import { connectionHelp, setupPairing } from "./setup.js";
import { bridgePath, environment, features, handshakeTimeout, mismatch, problems, protocol, version, moduleVersion } from "./build-info.js";
import { assetIO, clearTransfers, pickerAccess } from "./asset-io.js";
import { referenceScan, repair, clearRepairs } from "./references.js";
import { importScene } from "./scene-json.js";
import { handlePrep } from "./prep.js";
import { clearHistory, handleCampaign } from "./campaign.js";
import { handlePlay } from "./play.js";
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
  user: { isGM: boolean; id: string; name: string };
  socket?: {
    connected: boolean;
    session?: { userId?: string };
    on(event: "disconnect", callback: () => void): void;
    on(event: "session", callback: (session: { sessionId?: string; userId?: string }) => void): void;
  };
  settings: {
    register(module: string, key: string, config: object): void;
    get(module: "concordium", key: "rememberConnection"): boolean;
    get(module: "concordium", key: "retryMinutes"): string;
  };
  version: string;
  world: { id: string };
  system: { id: string; version: string };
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
let pageAway = false;
let awaitingSession = false;
let suspendedPair: string | undefined;
let busyAttempts = 0;
let reportGameState: ((connected: boolean) => void) | undefined;

Hooks.once("init", () => {
  setupPairing(newPair, canConnect);
  registerWorld(checkAccess, () => {
    if (state !== "off") restart(false);
  });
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
  if (enabled) {
    try { sessionStorage.removeItem(pairKey()); } catch { /* Optional tab storage. */ }
  }
  try {
    if (enabled) localStorage.removeItem(preferenceKey());
    else localStorage.setItem(preferenceKey(), "off");
  } catch { /* Private browsing can limit this choice to the current tab. */ }
}

function dismissPairing() {
  try { sessionStorage.setItem(pairKey(), "dismissed"); } catch { /* This page still stops. */ }
  stop();
}

function stopWaiting() {
  stop();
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
  if (next !== "waiting") busyAttempts = 0;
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

function expireWorld() {
  deactivate();
  clearHistory();
  expirePreviews();
}
function closeConnection(issue?: keyof typeof problems) {
  expireWorld();
  clearTimeout(handshake);
  reportGameState = undefined;
  dismiss?.();
  dismiss = undefined;
  currentId = undefined;
  const previous = connection;
  connection = undefined;
  if (issue) previous?.close(4001, issue);
  else previous?.close();
  clearTransfers();
  clearRepairs();
}

let currentId: string | undefined;
let dismiss: (() => void) | undefined;
function stop() {
  suspendedPair = undefined;
  setState("off");
  closeConnection();
}

// Foundry's game socket and the local bridge have independent lifetimes.
// Keep a negotiated local connection while the game is offline. Navigation
// and older companions release it without remembering an explicit opt-out.
function gameOnline() {
  return !pageAway && !awaitingSession && game.socket?.connected !== false &&
    (!game.socket?.session || game.socket.session.userId === game.user.id);
}
function suspend() {
  if (state === "off") return;
  if (!pageAway && reportGameState) {
    if (state !== "offline") {
      setState("offline");
      clearTransfers();
      clearRepairs();
      expireWorld();
      reportGameState(false);
    }
    return;
  }
  if (dismiss || game.settings.get("concordium", "retryMinutes") === "0") return stop();
  suspendedPair = pairKey();
  clearTimeout(retry);
  retry = undefined;
  closeConnection();
  setState("waiting");
}
function resume() {
  if (!gameOnline()) return;
  if (state === "offline" && reportGameState) {
    if (!permitted(undefined, currentId) || saved()?.id !== currentId) return stop();
    reportGameState(true);
    setState("connected");
    return;
  }
  if (!suspendedPair) return;
  const key = suspendedPair;
  suspendedPair = undefined;
  if (state !== "waiting" || key !== pairKey()) return stop();
  connect(!saved());
}
function checkAccess() {
  if (!permitted(undefined, currentId)) stop();
  if (controlsRoot && !!button !== canConnect()) showControl(controlsRoot);
}

// Let the previous socket release the single local session before connecting
// again. A click during the transition cancels the pending restart.
function restart(pair: boolean) {
  const old = connection;
  let fallback: ReturnType<typeof setTimeout>;
  if (!old) {
    stop();
    return connect(pair);
  }
  old.onclose = () => {
    if (state === "waiting" && !connection && retry === fallback) {
      clearTimeout(fallback);
      connect(pair);
    }
  };
  stop();
  setState("waiting");
  fallback = retry = setTimeout(() => connect(pair), 1500);
}
function newPair() {
  if (!permitted()) return;
  rememberChoice(true);
  restart(true);
}
function toggleConnection() {
  if (!permitted()) return;
  const enable = state === "off";
  rememberChoice(enable);
  if (enable) connect(!saved());
  else stop();
}

function connect(pair = false) {
  if (!canConnect()) return stop();
  if (connection) return;
  const previous = pair ? undefined : saved();
  if (!previous && !pair) return stop();
  if (!gameOnline()) {
    setState("waiting");
    return suspend();
  }
  if (!globalThis.crypto?.subtle) {
    stop();
    return connectionHelp("Use a secure Foundry address (HTTPS) or open Foundry on this computer.");
  }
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
  const id = currentId = previous?.id ?? crypto.randomUUID();
  const hello: Identity & { type: string } = { type: "hello", environment, protocol, version, features,
    world: game.world.id, system: game.system.id, user: game.user.id, name: game.user.name, id,
    mode: previous ? "resume" : "pair" };
  const key = pairKey();
  const context = binding(location.origin, hello);
  const valid = () => socket === connection && key === pairKey() && permitted(undefined, id);
  let proof: Awaited<ReturnType<typeof answer>> | undefined;
  let password = previous?.secret;
  let channel: Channel | undefined;
  let ready = false;
  let gameEpoch = 0;
  let offer: ReturnType<typeof probe>;
  let offeredCore: string;
  const coreIdentity = () => JSON.stringify([game.version, game.system.id, coreCapabilities()]);
  const reject = (issue: keyof typeof problems, reason?: string) => {
    if (socket !== connection) return;
    if (issue === "busy") {
      // A page reload can overlap the previous socket's close event.
      // Keep the pairing, give it a brief grace period and avoid a pairing dialog.
      closeConnection();
      if (previous && game.settings.get("concordium", "retryMinutes") !== "0" && ++busyAttempts <= 3) {
        retry = setTimeout(() => connect(), 1000);
        return;
      }
      stop();
      return ui.notifications.warn(problems.busy);
    }
    if (issue === "pairing") {
      if (reason === "declined" || reason === "expired") return dismissPairing();
      // Only an explicit missing record permits recovery. Preserve the old
      // secret until the new pairing succeeds, including across outages.
      if (reason === "missing" && previous && !proof && saved()?.id === previous.id)
        return restart(true);
    }
    setState("off");
    closeConnection(issue);
    connectionHelp(problems[issue]);
  };
  handshake = setTimeout(() => socket.close(), handshakeTimeout + 500);
  socket.onopen = () => {
    if (!valid() || !gameOnline()) return socket.close();
    socket.send(JSON.stringify(hello));
  };
  socket.onclose = event => {
    if (socket !== connection) return;
    if (event?.code === 4003 && ready) {
      rememberChoice(false);
      return stop();
    }
    if (dismiss && !ready) return dismissPairing();
    closeConnection();
    if (!permitted(undefined, id)) return setState("off");
    if (game.settings.get("concordium", "retryMinutes") === "0") return stopWaiting();
    setState("waiting");
    retry = setTimeout(() => connect(pair && !ready), reminder ? 3000 : 15000);
  };
  const write = (text: string) => {
    if (!valid()) throw Error();
    socket.send(text);
  };
  async function receive(raw: string) {
    if (!valid()) return socket.close();
    // A competing login may finish between proof and confirmation.
    if (!ready && raw.startsWith("{")) {
      const rejection = JSON.parse(raw);
      if (rejection.type === "reject") return reject(Object.hasOwn(problems, rejection.issue) ? rejection.issue : "unknown", rejection.reason);
    }
    if (!channel) {
      const message = JSON.parse(raw);
      if (!password) {
        const issue = mismatch(message, environment, "module");
        if (issue) return reject(issue);
        if (message.type !== "pending") return reject("unknown");
        clearTimeout(handshake);
        clearTimeout(reminder);
        clearTimeout(deadline);
        handshake = setTimeout(dismissPairing, 300000);
        let n: number;
        do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4294000000);
        password = String(n % 1000000).padStart(6, "0");
        dismiss = showCode(password, dismissPairing);
        return;
      }
      if (!proof && message.type === "challenge") {
        proof = await answer(context, password, message);
        return write(JSON.stringify(proof.message));
      }
      if (!proof || message.type !== "proof") return reject("unknown");
      channel = await proof.verify(message);
      offer = probe();
      offeredCore = coreIdentity();
      return channel.send(write, { type: "confirm", library: library(), moduleVersion, foundryVersion: game.version, core: coreOffer(), systemVersion: game.system.version, adapter: offer });
    }
    const message = await channel.read(raw);
    if (!valid()) return socket.close();
    if (!ready) {
      if (message.type !== "ready") return reject("unknown");
      clearTimeout(handshake);
      dismiss?.();
      dismiss = undefined;
      if (!previous) localStorage.setItem(key, JSON.stringify({ id, secret: channel.secret }));
      if (offeredCore !== coreIdentity()) return socket.close();
      if (message.adapter !== true) offer = undefined;
      activate(offer);
      ready = true;
      if (message.gameStatus === true) {
        const secure = channel;
        reportGameState = connected => {
          if (!connected) gameEpoch++;
          else {
            if (offeredCore !== coreIdentity()) return socket.close();
            try { activate(offer); } catch { socket.close(); return; }
          }
          void secure.send(write, { type: "game_status", connected }).catch(() => socket.close());
        };
      }
      setState("connected");
      if (!gameOnline()) return suspend();
      void recordDevice(id).catch(() => ui.notifications.warn("Couldn’t update the browser list."));
      return ui.notifications.info("Concordium connected.");
    }
    if (!message || typeof message.id !== "string") return reject("unknown");
    // Never execute an old queued command or deliver an old result in a
    // resumed game session, even if the same browser socket stayed open.
    if (!gameOnline() || (reportGameState && message.gameEpoch !== gameEpoch)) return;
    if (!validSession()) return socket.close();
    const secure = channel;
    const epoch = gameEpoch;
    void handle(message).then(reply => {
      if (valid() && gameOnline() && epoch === gameEpoch && socket.readyState === WebSocket.OPEN)
        return secure.send(write, reply);
    }).catch(() => reject("pairing"));
  }
  let queue = Promise.resolve();
  socket.onmessage = event => queue = queue.then(() => receive(event.data)).catch(() => reject("pairing"));
}

async function handle(request: BridgeRequest): Promise<BridgeReply> {
    let reply: BridgeReply;
    try {
      let result;
      const blocked = blockedAction(coreCapabilities(), request);
      if (blocked) throw new NotStarted(blocked);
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
        case "import_scene_json": result = await importScene(request); break;
        case "create_image_page": case "import_dungeon_alchemist_map":
          result = await handlePrep(request);
          break;
        case "browse_assets": case "create_asset_folder": case "upload_asset":
        case "list_compendiums": case "search_compendium": case "import_compendium_entry":
          result = await handleLibrary(request);
          break;
        case "system_operation": result = await invokeSystem(request); break;
        case "clone_scene": case "inspect_token_selection": case "set_token_selection":
          result = await handlePlay(request);
          break;
        case "inspect_actor": case "give_actor_item": case "place_actor_token": case "stage_encounter":
        case "check_scene_readiness": case "list_chat_recipients": case "read_chat_history": case "post_chat": case "roll_dice":
          result = await handleSession(request);
          break;
        case "search_campaign": case "preview_scene_map": case "preview_document_updates": case "use_update_preview":
        case "inspect_encounter": case "set_initiative": case "set_condition":
        case "switch_scene": case "control_playlist":
          result = await handleCampaign(request);
          break;
        default:
          result = await handleWorldCommand(request);
      }
      reply = { id: request.id, result };
    } catch (error) {
      reply = { id: request.id, ...(error instanceof NotStarted && { notStarted: true }), error: error instanceof Error ? error.message : "Journal operation failed." };
    }
    return reply;
}

let controlsRoot: HTMLElement | undefined;
function showControl(root: HTMLElement) {
  button = renderControl(root, canConnect(), toggleConnection);
  if (button) updateControl(button, state);
}
Hooks.on("renderSceneControls", (_, root) => {
  controlsRoot = root;
  showControl(root);
});

Hooks.once("ready", () => {
  game.socket?.on("disconnect", () => {
    awaitingSession = true;
    suspend();
  });
  game.socket?.on("session", session => {
    if (!session?.sessionId || !session.userId || session.userId !== game.user.id) return stop();
    awaitingSession = false;
    resume();
  });
  globalThis.addEventListener?.("pagehide", () => { pageAway = true; suspend(); });
  globalThis.addEventListener?.("pageshow", () => { pageAway = false; resume(); });
  if (!canConnect() || state !== "off") return;
  if (!game.settings.get("concordium", "rememberConnection")) return;
  try { if (localStorage.getItem(preferenceKey()) === "off") return; } catch { return; }
  try { if (sessionStorage.getItem(pairKey()) === "dismissed") return; } catch { /* Optional tab storage. */ }
  connect(!saved());
});
