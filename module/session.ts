import { reservePost, verifyPost } from "./chat-operations.js";
import { checkPaths, type PathToken } from "./scene-paths.js";
import { readChatHistory } from "./chat-history.js";
import { extensions, itemAdapter, lease, validateItemGrant } from "./adapters.js";
import { sheetDetail, type SheetItem, type SheetActor } from "./sheet.js";
import { resolve, type Doc } from "./documents.js";
import type { Audience, SessionCommand } from "../shared/session.js";

type Data = Record<string, unknown>;
interface List<T> { contents: T[]; get(id: string): T | undefined }
interface User { id: string; name: string; active: boolean; isGM: boolean; isBanned: boolean }
type Item = SheetItem;
interface Rolled { formula: string; total: number }
interface Actor extends SheetActor {
  type: string; items: List<Item>;
  testUserPermission(user: User, permission: "OWNER" | "OBSERVER"): boolean;
  getTokenDocument(data: Data, options: { parent: Scene }): Promise<Doc>;
  createEmbeddedDocuments(type: "Item", data: Data[], options: Data): Promise<Item[]>;
}
interface Token extends Doc, PathToken { actor: Actor | null; actorId: string | null; actorLink: boolean; getFlag(scope: string, key: string): unknown }
interface Note extends Doc {
  entryId: string | null; pageId: string | null; entry?: Journal; page?: Journal; label: string;
}
interface Journal extends Doc { type?: string; testUserPermission(user: User, permission: string): boolean }
interface Behavior extends Doc { type: string; disabled: boolean; system: { destinations: Set<string> } }
interface Region extends Doc { behaviors: List<Behavior> }
interface Scene extends Doc { tokenVision: boolean; initialLevel?: Doc; tokens: List<Token>; levels: List<Doc>; notes: List<Note>; regions: List<Region>;
  createEmbeddedDocuments(type: "Token", data: Data[]): Promise<Token[]> }
interface Combatant extends Doc { tokenId: string | null; actorId: string | null; sceneId: string | null }
interface Combat extends Doc { scene: Scene | null; started: boolean; combatants: List<Combatant>;
  getFlag(scope: string, key: string): unknown; createEmbeddedDocuments(type: "Combatant", data: Data[]): Promise<Combatant[]> }
declare const CONST: { CHAT_MESSAGE_STYLES: { IC: number } };
interface Message extends Doc { whisper: string[] }
declare const game: { system: { id: string }; users: List<User>; combats: List<Combat>; scenes: List<Scene>; actors: List<Actor> };
declare const CONFIG: {
  Combat: { documentClass: { create(data: Data, options: Data): Promise<Combat | undefined> } };
  ChatMessage: { documentClass: { create(data: Data): Promise<Message | undefined> } };
};
declare const foundry: {
  utils: { fromUuid(uuid: string): Promise<Doc | null>; fromUuidSync(uuid: string, options: { relative: Doc }): Doc | null;
    escapeHTML(text: string): string };
  dice: { Roll: { create(formula: string): { evaluate(options: { allowInteractive: false }): Promise<Rolled> } } };
};
const moduleId = "concordium";
const busy = new Set<string>();
export async function exclusive<T>(key: string, action: () => Promise<T>) {
  if (busy.has(key)) throw new Error("Another operation is in progress on this target.");
  busy.add(key);
  try { return await action(); } finally { busy.delete(key); }
}
function sceneFor(uuid: string) {
  const doc = resolve(uuid);
  if (doc.documentName !== "Scene") throw new Error("Select a world scene.");
  return doc as Scene;
}
export function actorFor(uuid: string) {
  const doc = resolve(uuid);
  if (doc.documentName === "Actor") return doc as Actor;
  if (doc.documentName === "Token") {
    const actor = (doc as Token).actor;
    if (actor) return actor;
  }
  throw new Error("Select a world actor or a token with an actor.");
}
function basicItem(item: Item) {
  return { uuid: item.uuid, name: item.name, type: item.type, ...extensions("inventory", item.uuid, (a, report) => a.inventory?.(item, report)) };
}
function sheet(subjectUuid: string) {
  const actor = actorFor(subjectUuid);
  return { ...extensions("actor", subjectUuid, (a, report) => a.actor?.(subjectUuid, actor, report)), subjectUuid, actorUuid: actor.uuid, name: actor.name,
    type: actor.type, inventory: actor.items.contents.map(basicItem) };
}
type Stage = Extract<SessionCommand, { action: "stage_encounter" }>;
async function prototypeData(scene: Scene, actor: Actor, p: Stage["placements"][number]) {
  const overrides: Data = { x: p.x, y: p.y };
  if (p.levelId) overrides.level = p.levelId;
  if (p.name) overrides.name = p.name;
  if (p.hidden !== undefined) overrides.hidden = p.hidden;
  if (p.actorLink !== undefined) overrides.actorLink = p.actorLink;
  const valid = lease();
  const token = await actor.getTokenDocument(overrides, { parent: scene });
  if (!valid()) throw new Error("Session changed. Inspect the scene.");
  return token.toObject();
}
async function placeToken(command: Extract<SessionCommand, { action: "place_actor_token" }>) {
  const scene = sceneFor(command.sceneUuid);
  const actor = resolve(command.actorUuid) as Actor;
  if (actor.documentName !== "Actor") throw new Error("Select a world actor.");
  if (command.levelId && !scene.levels.get(command.levelId)) throw new Error("Unknown scene level.");
  const signature = JSON.stringify([actor.uuid, command.x, command.y, command.levelId, command.name, command.hidden, command.actorLink]);
  return exclusive(scene.uuid + "/token/" + command.key, async () => {
    const matches = scene.tokens.contents.filter(t => t.getFlag(moduleId, "placementKey") === command.key);
    let token = matches[0];
    if (matches.length > 1 || (token && (token.actorId !== actor.id || token.getFlag(moduleId, "placementPlan") !== signature)))
      throw new Error("Placement key conflicts with an existing token. Inspect the scene.");
    const reused = !!token;
    if (!token) {
      const data = await prototypeData(scene, actor, command);
      const flags = data.flags as Data | undefined;
      data.flags = { ...flags, [moduleId]: { ...(flags?.[moduleId] as Data), placementKey: command.key, placementPlan: signature } };
      [token] = await scene.createEmbeddedDocuments("Token", [data]);
      if (!token) throw new Error("Placement unconfirmed. Inspect the scene before retrying.");
    }
    return { tokenUuid: token.uuid, actorUuid: actor.uuid, sceneUuid: scene.uuid, reused };
  });
}
async function stage(command: Stage) {
  const scene = sceneFor(command.sceneUuid);
  const { key, name, placements } = command;
  const actors = placements.map(p => {
    const doc = resolve(p.actorUuid);
    if (doc.documentName !== "Actor") throw new Error("Each placement requires a world actor.");
    if (p.levelId && !scene.levels.get(p.levelId)) throw new Error("Unknown scene level: " + p.levelId);
    return doc as Actor;
  });
  const signature = JSON.stringify([name, placements.map(p => [p.actorUuid, p.x, p.y, p.levelId, p.name, p.hidden, p.actorLink])]);
  return exclusive(scene.uuid + "/" + key, async () => {
    const valid = lease();
    const matches = game.combats.contents.filter(c => c.scene?.id === scene.id && c.getFlag(moduleId, "stageKey") === key);
    if (matches.length > 1) throw new Error("Ambiguous encounter key. Inspect the scene.");
    let combat: Combat | undefined = matches[0];
    if (combat && combat.getFlag(moduleId, "stagePlan") !== signature) throw new Error("This key already identifies a different encounter plan.");
    if (!combat) combat = await CONFIG.Combat.documentClass.create({
      name, scene: scene.id, active: false, flags: { [moduleId]: { stageKey: key, stagePlan: signature } }
    }, { renderSheet: false });
    if (!combat) throw new Error("Foundry cancelled encounter creation.");
    const combatUuid = combat.uuid;
    const slots = () => {
      const result = new Map<number, Token>();
      for (const token of scene.tokens.contents) {
        if (token.getFlag(moduleId, "stageCombat") !== combatUuid) continue;
        const slot = token.getFlag(moduleId, "stageSlot");
        if (typeof slot !== "number" || result.has(slot)) throw new Error("Ambiguous staged tokens. Inspect " + scene.uuid);
        result.set(slot, token);
      }
      return result;
    };
    const existing = slots();
    for (const [i, p] of placements.entries()) {
      if (!valid()) throw new Error("Session changed. Inspect the encounter.");
      if (existing.has(i)) continue;
      if (combat.started) throw new Error("The encounter has started and its staged tokens have changed.");
      const data = await prototypeData(scene, actors[i], p);
      const flags = data.flags as Data | undefined;
      data.flags = { ...flags, [moduleId]: { ...(flags?.[moduleId] as Data), stageCombat: combatUuid, stageSlot: i } };
      // Foundry numbers prototype tokens using the tokens already present on the scene.
      const [created] = await scene.createEmbeddedDocuments("Token", [data]);
      if (!created) throw new Error("Foundry cancelled token creation. Retry with the same encounter key.");
    }
    const saved = slots();
    const tokens = placements.map((_, i) => {
      const token = saved.get(i);
      if (!token || token.actorId !== actors[i].id) throw new Error("Missing or changed staged token at placement " + i + ". Inspect " + combatUuid);
      return token;
    });
    const member = (t: Token) => combat.combatants.contents.filter(c => c.tokenId === t.id && c.sceneId === scene.id);
    const missing = tokens.filter(t => !member(t).length);
    if (!valid()) throw new Error("Session changed. Inspect the encounter.");
    if (missing.length) {
      if (combat.started) throw new Error("The encounter has started and its roster has changed.");
      await combat.createEmbeddedDocuments("Combatant", missing.map(t => ({
        tokenId: t.id, actorId: t.actorId, sceneId: scene.id, hidden: t.hidden
      })));
    }
    return { combatUuid, started: combat.started, placements: tokens.map(t => {
      const combatant = member(t);
      if (!combatant.length) throw new Error("Foundry did not confirm the roster. Retry with the same encounter key.");
      return { tokenUuid: t.uuid, combatantUuids: combatant.map(c => c.uuid), ...(combatant.length === 1 && { combatantUuid: combatant[0].uuid }), actorId: t.actorId, actorLink: t.actorLink, hidden: t.hidden };
    }) };
  });
}
type Readiness = Extract<SessionCommand, { action: "check_scene_readiness" }>;
function inspectRoster(scene: Scene, command: Readiness) {
  const levelId = command.levelId ?? scene.initialLevel?.id;
  if (command.levelId && !scene.levels.get(command.levelId)) throw new Error("Unknown starting level.");
  return (command.roster ?? []).map(({ userId, subjectUuid, needsControl, needsVision }) => {
    const user = game.users.get(userId);
    if (!user || user.isGM) throw new Error("Choose a player account: " + userId);
    const subject = resolve(subjectUuid);
    if (subject.documentName !== "Actor" && subject.documentName !== "Token") throw new Error("Select an actor or token.");
    const tokens = scene.tokens.contents.filter(t => subject.documentName === "Actor" ? t.actorId === subject.id : t.uuid === subject.uuid);
    const candidates = tokens.map(t => {
      const issues: string[] = [];
      const owner = t.actor?.testUserPermission(user, "OWNER") ?? false;
      if (!t.actor) issues.push("missing_actor");
      if (levelId && t.level !== levelId) issues.push("wrong_level");
      if (t.hidden) issues.push("hidden_token");
      if (needsControl && !owner) issues.push("needs_owner");
      if (needsVision && scene.tokenVision && !needsControl && !owner && !t.actor?.testUserPermission(user, "OBSERVER"))
        issues.push("needs_observer");
      if (needsVision && scene.tokenVision && !t.sight.enabled) issues.push("vision_disabled");
      return { tokenUuid: t.uuid, levelId: t.level, hidden: t.hidden, owner, sightEnabled: t.sight.enabled, issues };
    });
    return { userId, subjectUuid, levelId, connected: user.active, disabled: user.isBanned, candidates,
      ready: !user.isBanned && candidates.some(c => !c.issues.length) };
  });
}
function checkScene(command: Readiness) {
  const scene = sceneFor(command.sceneUuid);
  const findings: { code: string; uuid: string; evidence: string }[] = [];
  const report = (code: string, uuid: string, evidence: string) => findings.push({ code, uuid, evidence });
  const roster = inspectRoster(scene, command);
  for (const member of roster.filter(m => !m.ready)) {
    const problems = member.candidates.map(c => c.tokenUuid + ": " + c.issues.join(", "));
    if (!problems.length) problems.push("missing_token");
    if (member.disabled) problems.push("disabled_account");
    report("roster_not_ready", member.subjectUuid, member.userId + ": " + problems.join("; "));
  }
  const audiences = new Map<string, Set<User>>();
  for (const { noteUuid, userIds } of command.readers) {
    if (!scene.notes.contents.some(n => n.uuid === noteUuid)) throw new Error("Expected a pin in the selected scene: " + noteUuid);
    const users = audiences.get(noteUuid) ?? new Set<User>();
    for (const id of userIds) {
      const user = game.users.get(id);
      if (!user || user.isGM) throw new Error("Unknown player ID: " + id);
      users.add(user);
    }
    audiences.set(noteUuid, users);
  }
  for (const note of scene.notes.contents) {
    if (!note.entry) {
      if (note.entryId || note.pageId || audiences.has(note.uuid)) report("missing_journal", note.uuid, "Journal ID: " + (note.entryId ?? "(none)"));
      continue;
    }
    if (note.pageId && !note.page) { report("missing_page", note.uuid, note.entry.uuid + " has no page " + note.pageId); continue; }
    const target = note.page ?? note.entry;
    const permission = note.page?.type === "image" ? "LIMITED" : "OBSERVER";
    for (const player of audiences.get(note.uuid) ?? []) {
      if (player.isBanned) report("reader_disabled", note.uuid, player.name + " (" + player.id + ") has a disabled Foundry account.");
      else if (!target.testUserPermission(player, permission)) report("reader_access", note.uuid,
        player.name + " (" + player.id + ") needs " + permission + " on " + target.uuid);
    }
  }
  for (const region of scene.regions.contents) for (const behavior of region.behaviors.contents) {
    if (behavior.type !== "teleportToken" || behavior.disabled) continue;
    if (!behavior.system.destinations.size) report("missing_destination", behavior.uuid, "No destinations configured.");
    for (const uuid of behavior.system.destinations) {
      let destination: Doc | null;
      try { destination = foundry.utils.fromUuidSync(uuid, { relative: behavior }); }
      catch { destination = null; } // A stale or malformed UUID must not hide the remaining findings.
      if (destination?.documentName !== "Region") report("missing_destination", behavior.uuid, uuid);
    }
  }
  let combatantsChecked = 0;
  for (const combat of game.combats.contents) for (const c of combat.combatants.contents) {
    if ((c.sceneId ?? combat.scene?.id) !== scene.id) continue;
    combatantsChecked++;
    const token = c.tokenId ? scene.tokens.get(c.tokenId) : undefined;
    if (c.tokenId && !token) report("missing_combat_token", c.uuid, "Token ID: " + c.tokenId);
    else if (token && (!token.actorId || !game.actors.get(token.actorId))) report("missing_token_actor", token.uuid, "Combatant: " + c.uuid);
    else if (token && c.actorId && c.actorId !== token.actorId) report("combat_actor_mismatch", c.uuid,
      "Combatant actor " + c.actorId + " differs from " + token.uuid + " actor " + token.actorId);
    else if (!token && (!c.actorId || !game.actors.get(c.actorId))) report("missing_combat_actor", c.uuid, "Actor ID: " + (c.actorId ?? "(none)"));
  }
  const predictions = checkPaths(scene, command);
  for (const [i, p] of predictions.entries()) {
    if (p.status === "match") continue;
    const detail = p.status === "unknown" ? p.reason : "predicted " + p.predicted + " (" + p.reason + ")";
    report("expectation_" + p.status, p.fromTokenUuid, "expectations[" + i + "] " + p.kind + " expected " + p.expected + ", " + detail);
  }
  return { ...(predictions.length && { predictions, predictionLimits:
    "GM estimates only. Direct segments omit pathfinding, lighting, vision range, detection modes and shared player vision." }),
    sceneUuid: scene.uuid, notesChecked: scene.notes.contents.length, regionsChecked: scene.regions.contents.length,
    combatantsChecked, findings, roster, playerViewVerified: false };
}
export function recipients(audience: Audience) {
  if (audience.kind === "public") return [];
  const ids = audience.kind === "gm" ? game.users.contents.filter(u => u.isGM).map(u => u.id) : [...new Set(audience.userIds)];
  if (!ids.length || ids.some(id => !game.users.get(id))) throw new Error("Select an existing nonempty chat audience.");
  return ids;
}
export async function chat(whisper: string[], text: string, options: {
  rolls?: Rolled[]; speaker?: Data; card?: Data; operationId?: string;
} = {}) {
  const { rolls, speaker, card, operationId } = options;
  const content = foundry.utils.escapeHTML(text).replaceAll("\n", "<br>");
  const message = await CONFIG.ChatMessage.documentClass.create({ ...card, content, whisper,
    ...(operationId && { flags: { concordium: { operationId } } }), ...(rolls && { rolls }), ...(speaker && { speaker }) });
  if (!message) throw new Error("Foundry cancelled chat creation.");
  if (operationId) verifyPost(message, operationId);
  return { messageUuid: message.uuid, recipientIds: message.whisper };
}
export async function handleSession(command: SessionCommand): Promise<{ data: Data }> {
  switch (command.action) {
    case "inspect_actor": {
      let uuid = command.subjectUuid;
      if (command.name) {
        const matches = game.actors.contents.filter(a => a.name?.toLowerCase() === command.name!.toLowerCase());
        if (matches.length !== 1) throw new Error("Expected one world actor with this name. Use find_documents and supply a UUID.");
        uuid = matches[0].uuid;
      }
      if (!uuid) throw new Error("Select an actor or token.");
      return { data: command.detail ? sheetDetail(actorFor(uuid), uuid, command) : sheet(uuid) };
    }
    case "give_actor_item": {
      const doc = resolve(command.actorUuid);
      if (doc.documentName !== "Actor") throw new Error("Select a world actor.");
      const actor = doc as Actor;
      const valid = lease();
      const source = command.itemUuid.startsWith("Compendium.") ? await foundry.utils.fromUuid(command.itemUuid) : resolve(command.itemUuid);
      if (!valid()) throw new Error("Session changed. Inspect the actor.");
      if (source?.documentName !== "Item" || source.uuid !== command.itemUuid) throw new Error("Select an existing item UUID.");
      const data = source.toObject();
      delete data._id;
      delete data.folder;
      delete data.ownership;
      // Foundry cannot infer the pack from a plain object copied into an actor.
      if (source.uuid.startsWith("Compendium.")) data._stats = { ...(data._stats as Data), compendiumSource: source.uuid };
      const system = data.system as Data;
      validateItemGrant(data.type, command.overrides);
      if (command.overrides !== undefined) {
        const adapter = itemAdapter();
        if (!adapter?.contract.itemOptions || (!adapter.prepareItem && !adapter.validateGrant)) throw new Error("This system does not support item overrides.");
        const overrides = adapter.contract.itemOptions.parse(command.overrides);
        adapter.prepareItem?.(system, overrides);
      }
      const [item] = await actor.createEmbeddedDocuments("Item", [data], { renderSheet: false });
      if (!item) throw new Error("Foundry cancelled item creation.");
      return { data: basicItem(item) };
    }
    case "place_actor_token": return { data: await placeToken(command) };
    case "stage_encounter": return { data: await stage(command) };
    case "check_scene_readiness": return { data: checkScene(command) };
    case "list_chat_recipients": return { data: { users: game.users.contents.map(u => ({ id: u.id, name: u.name, isGM: u.isGM, active: u.active, disabled: u.isBanned })) } };
    case "read_chat_history": return { data: readChatHistory(command) };
    case "post_chat": {
      const whisper = recipients(command.audience);
      reservePost(command.operationId);
      if (!command.speakerUuid) return { data: await chat(whisper, command.text, { operationId: command.operationId }) };
      const doc = resolve(command.speakerUuid), actor = actorFor(doc.uuid);
      const token = doc.documentName === "Token";
      const speaker = { actor: actor.id, alias: doc.name || actor.name,
        ...(token && { scene: doc.uuid.split(".")[1], token: doc.id }) };
      const posted = await chat(whisper, command.text, { speaker, card: { style: CONST.CHAT_MESSAGE_STYLES.IC }, operationId: command.operationId });
      return { data: { ...posted, speakerUuid: doc.uuid } };
    }
    case "roll_dice": {
      const whisper = command.audience ? recipients(command.audience) : undefined;
      reservePost(command.operationId);
      const rolls = [await foundry.dice.Roll.create(command.formula).evaluate({ allowInteractive: false })];
      const label = command.formula;
      return { data: { rolls: rolls.map(r => ({ formula: r.formula, total: r.total })),
        ...(whisper && await chat(whisper, label, { rolls, operationId: command.operationId })) } };
    }
  }
}
