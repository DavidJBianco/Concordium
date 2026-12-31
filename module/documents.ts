import { itemAdapter, activeTools, activeFeatures, selection } from "./adapters.js";
import { editableAssets } from "./asset-fields.js";
import { protocol, version, buildNumber, moduleVersion, features } from "./build-info.js";
import type { DocumentType, WorldCommand } from "../shared/world.js";

type Data = Record<string, unknown>;
export interface Doc {
  id: string;
  uuid: string;
  documentName: DocumentType;
  name?: string;
  toObject(): Data;
  getEmbeddedCollection(type: string): Collection;
  update(data: Data): Promise<Doc | undefined>;
  delete(): Promise<Doc | undefined>;
}
interface Collection { contents: Doc[]; get(id: string): Doc | undefined }
interface Player { id: string; name: string; active: boolean; isGM: boolean }
interface Handout extends Doc {
  parent?: Handout;
  testUserPermission(user: Player, level: "OBSERVER"): boolean;
}
declare function _replace(value: Data): unknown; // Foundry v14 whole-field replacement operator.
declare const canvas: { grid?: { measurePath(points: Data[]): {distance: number} }; ready: boolean; scene?: Doc; fog: { reset(): Promise<void> } };
declare const CONST: { FOG_EXPLORATION_MODES: Record<string, number> };
interface ShapeClass { schema: { getField(path: string, options?: { source: Data }): Field | undefined } }
declare const foundry: { data: { BaseShapeData: { TYPES: Record<string, ShapeClass> } }; documents: { collections: { Journal: {
  show(doc: Handout, options: { force: boolean; users: string[] }): Promise<Handout | void>;
} } } };
interface Encounter extends Doc {
  round: number; turn: number | null; started: boolean; active: boolean;
  scene: Doc | null;
  activate(): Promise<Doc>;
  turns: (Doc & { initiative: number | null })[];
  combatant?: Doc;
  rollInitiative(ids: string[]): Promise<Doc>;
  startCombat(): Promise<Doc>;
  nextTurn(): Promise<Doc>;
  endCombat(): Promise<Doc>;
  previousTurn(): Promise<Doc>;
}
interface Table extends Doc {
  formula: string;
  results: Collection;
  normalize(): Promise<unknown>;
  resetResults(): Promise<unknown>;
  draw(options: { recursive: false; displayChat: false }): Promise<TableDraw>;
  drawMany(count: number, options: { recursive: false; displayChat: false }): Promise<TableDraw>;
}
interface TableDraw { results: Doc[]; roll: { total: number | null } | null }
const busyDocuments = new Set<string>();
interface Field { constructor: { name: string }; required: boolean; nullable: boolean }
declare const CONFIG: Record<DocumentType, { documentClass: {
  schema: { getField(path: string, options?: { source: Data }): Field | undefined };
  create(data: Data, options: { parent?: Doc; renderSheet: false }): Promise<Doc | undefined>;
} }> & { Canvas: { detectionModes: Data; visionModes: Data } };
declare const game: {
  world: { id: string }; system: { id: string; version: string }; version: string; user: { isGM: boolean };
  collections: Map<string, Collection>;
  users: { contents: Player[]; get(id: string): Player | undefined };
};

// Only these data fields cross the bridge. Dotted updates leave sibling settings intact.
interface Scope { optionalParent?: DocumentType; parent?: DocumentType; write: string[]; read?: string[]; readOnly?: boolean; updateOnly?: boolean }
const lightFields = ["dim", "bright", "color", "alpha", "angle", "attenuation", "luminosity", "saturation", "contrast",
  "shadows", "animation.type", "animation.speed", "animation.intensity", "animation.reverse", "darkness.min", "darkness.max"];
const behaviorFields: Record<string, string[]> = {
  teleportToken: ["system.destinations", "system.snap", "system.placement", "system.choice", "system.revealed"],
  changeLevel: ["system.movementActions"],
};
const scopes: Record<DocumentType, Scope> = {
  Scene: { write: ["name", "width", "height", "padding", "navigation", "grid.size", "grid.distance", "grid.units", "tokenVision", "fog.mode",
    "folder", "sort", "fog.colors.explored", "fog.colors.unexplored", "weather", "environment.darknessLevel", "environment.darknessLock",
    "environment.cycle", "environment.globalLight.enabled", "environment.globalLight.bright", "environment.globalLight.color",
    "environment.globalLight.darkness.min", "environment.globalLight.darkness.max", "initialLevel"], read: ["active", "fog.reset"] },
  Playlist: { write: ["name", "mode", "fade", "folder", "sort"], read: ["playing"] },
  PlaylistSound: { parent: "Playlist", write: ["name", ...editableAssets.PlaylistSound, "repeat", "volume", "fade", "sort"], read: ["playing"] },
  Note: { parent: "Scene", write: ["entryId", "pageId", "x", "y", "levels", "elevation", "text", "iconSize",
    ...editableAssets.Note, "global", "locked", "textColor", "fontSize"] },
  Level: { parent: "Scene", write: ["name", "sort", "elevation.bottom", "elevation.top", ...editableAssets.Level,
    "background.color", "visibility.levels"] },
  Token: { parent: "Scene", write: ["name", "actorId", "actorLink", ...editableAssets.Token, "x", "y", "width", "height", "level", "elevation", "hidden", "disposition", "sight.enabled", "sight.range", "sight.angle", "sight.visionMode", "sight.color", "sight.brightness", "sight.saturation", "sight.contrast", "sight.attenuation", ...lightFields.map(f => "light." + f)] },
  Wall: { parent: "Scene", write: ["c", "levels", "door", "ds", "move", "sight", "light", "sound", ...editableAssets.Wall] },
  AmbientLight: { parent: "Scene", write: ["name", "x", "y", "levels", "hidden", "rotation", "walls", "vision", "elevation", ...lightFields.map(f => "config." + f)] },
  Region: { parent: "Scene", write: ["name", "color", "levels", "shapes", "elevation.bottom", "elevation.top",
    "elevation.topInclusive", "visibility", "highlightMode", "displayMeasurements", "hidden", "locked"] },
  RegionBehavior: { parent: "Region", write: ["name", "type", "disabled", ...Object.values(behaviorFields).flat()] },
  RollTable: { write: ["name", ...editableAssets.RollTable, "description", "formula", "replacement", "displayRoll", "folder", "sort"] },
  TableResult: { parent: "RollTable", write: ["name", "type", "description", ...editableAssets.TableResult, "documentUuid", "weight", "range", "drawn"] },
  Actor: { write: ["name", "type", "folder", "sort", ...editableAssets.Actor] },
  Item: { optionalParent: "Actor", write: ["name", "type", "folder", "sort", ...editableAssets.Item] },
  Combat: { write: ["name", "scene"], read: ["active", "round", "turn"] },
  Combatant: { parent: "Combat", write: ["name", "sceneId", "tokenId", "actorId", "hidden", "defeated", ...editableAssets.Combatant], read: ["initiative"] },
  JournalEntry: { write: ["name", "folder", "sort"], read: ["ownership"] },
  JournalEntryPage: { parent: "JournalEntry", write: [], read: ["name", "type", "sort", "ownership", "src", "image.caption"], readOnly: true },
  CombatantGroup: { parent: "Combat", updateOnly: true, write: editableAssets.CombatantGroup },
  Drawing: { parent: "Scene", updateOnly: true, write: editableAssets.Drawing },
  Tile: { parent: "Scene", write: [...editableAssets.Tile, "x", "y", "width", "height", "levels", "locked", "hidden"] },
  AmbientSound: { parent: "Scene", updateOnly: true, write: editableAssets.AmbientSound },
  Macro: { updateOnly: true, write: editableAssets.Macro },
  Cards: { updateOnly: true, write: editableAssets.Cards },
  Card: { parent: "Cards", updateOnly: true, write: editableAssets.Card },
  Folder: { write: ["name", "type", "folder", "sort", "sorting", "color"] }
};
export function resolve(uuid: string): Doc {
  const [root, id, ...children] = uuid.split(".");
  if (!Object.hasOwn(scopes, root) || scopes[root as DocumentType].parent || !id || children.length % 2) throw new Error("Expected a supported world document UUID.");
  let doc = game.collections.get(root)?.get(id);
  for (let i = 0; doc && i < children.length; i += 2) {
    const type = children[i] as DocumentType;
    if (!Object.hasOwn(scopes, type) || (scopes[type].parent ?? scopes[type].optionalParent) !== doc.documentName) throw new Error("Invalid embedded document path.");
    doc = doc.getEmbeddedCollection(type).get(children[i + 1]);
  }
  if (!doc || doc.uuid !== uuid) throw new Error("World document not found: " + uuid);
  return doc;
}
function parentFor(type: DocumentType, uuid?: string) {
  const required = scopes[type].parent ?? (uuid ? scopes[type].optionalParent : undefined);
  if (!uuid && !required) return undefined;
  if (!uuid || !required) throw new Error(required ? type + " requires a " + required + " parent." : type + " is world-level.");
  const parent = resolve(uuid);
  if (parent.documentName !== required) throw new Error(type + " requires a " + required + " parent.");
  return parent;
}
const ownershipLevels = { none: 0, limited: 1, observer: 2, owner: 3, inherit: -1 };
interface OwnedDocument extends Doc {
  ownership: Record<string, number>;
  getUserLevel(user: Player): number;
}
function ownedDocument(uuid: string) {
  const doc = resolve(uuid);
  if (!["Actor", "Item", "RollTable", "JournalEntry", "JournalEntryPage", "Scene"].includes(doc.documentName)) {
    throw new Error("Select a scene, actor, item, roll table, journal or journal page.");
  }
  if (doc.documentName === "Item" && !uuid.startsWith("Item.")) throw new Error("Manage inventory access on its owning actor.");
  return doc as OwnedDocument;
}
function ownershipSummary(doc: OwnedDocument) {
  return { uuid: doc.uuid, levels: ownershipLevels, default: doc.ownership.default ?? null,
    players: game.users.contents.filter(u => !u.isGM).map(u => ({
      id: u.id, name: u.name, active: u.active, override: doc.ownership[u.id] ?? null, effective: doc.getUserLevel(u)
    })) };
}
function resolveHandout(uuid: string): Handout {
  const doc = resolve(uuid);
  if (doc.documentName !== "JournalEntry" && doc.documentName !== "JournalEntryPage") {
    throw new Error("Select a world journal entry or page.");
  }
  return doc as Handout;
}
function canObserve(handout: Handout, user: Player) {
  return handout.testUserPermission(user, "OBSERVER") && (!handout.parent || handout.parent.testUserPermission(user, "OBSERVER"));
}
function isWritable(type: DocumentType, path: string) {
  if (scopes[type].write.includes(path)) return true;
  if (type === "Item" && Object.hasOwn(itemAdapter()?.itemFields ?? {}, path)) return true;
  if (type !== "Token" || !path.startsWith("detectionModes.")) return false;
  const [, mode, field, ...rest] = path.split(".");
  return !rest.length && Object.hasOwn(CONFIG.Canvas.detectionModes, mode) && ["enabled", "range"].includes(field);
}
function describe(type: DocumentType) {
  const scope = scopes[type];
  const schema = CONFIG[type].documentClass.schema;
  const modePaths = type === "Token" ? Object.keys(CONFIG.Canvas.detectionModes).flatMap(mode =>
    ["enabled", "range"].map(key => "detectionModes." + mode + "." + key)) : [];
  const itemPaths = type === "Item" ? Object.keys(itemAdapter()?.itemFields ?? {}) : [];
  const fields = [...scope.write, ...modePaths, ...itemPaths, ...scope.read ?? []].map(path => {
    const behavior = type === "RegionBehavior" && Object.keys(behaviorFields).find(key => behaviorFields[key].includes(path));
    const field = schema.getField(path, { source: behavior ? { type: behavior } : {} });
    return { path, writable: isWritable(type, path), fieldType: field?.constructor.name, required: field?.required };
  });
  return { type, parent: scope.parent ?? null, optionalParent: scope.optionalParent, readOnly: !!scope.readOnly, updateOnly: !!scope.updateOnly, fields };
}
function documentLabel(doc: Doc) {
  return doc.documentName === "Note" ? (doc as Doc & { label: string }).label : doc.name ?? null;
}
function summary(doc: Doc, fields: string[] = []) {
  const result: Data = { uuid: doc.uuid, id: doc.id, type: doc.documentName, name: documentLabel(doc) };
  if (!fields.length) return result;
  const scope = scopes[doc.documentName];
  const data = doc.toObject();
  const selected: Data = {};
  for (const path of fields) {
    if (!isWritable(doc.documentName, path) && !scope.read?.includes(path)) throw new Error("Unsupported read field: " + path);
    selected[path] = path.split(".").reduce<unknown>((v, key) => (v as Data | null)?.[key], data) ?? null;
  }
  result.fields = selected;
  return result;
}
const regionShapeTypes = ["rectangle", "circle", "ellipse", "emanation", "cone", "ring", "line", "polygon"];
function checkBehavior(value: unknown) {
  if (typeof value !== "string" || !Object.hasOwn(behaviorFields, value)) throw new Error("Unsupported region behavior.");
  return value;
}
function checkShapes(value: unknown) {
  if (!Array.isArray(value)) throw new Error("Region shapes must be an array.");
  for (const shape of value) {
    if (!shape || typeof shape !== "object" || typeof shape.type !== "string" || !regionShapeTypes.includes(shape.type)) {
      throw new Error("Unknown region shape type.");
    }
    const schema = foundry.data.BaseShapeData.TYPES[shape.type].schema;
    for (const [key, v] of Object.entries(shape)) {
      if (key === "origin" && shape.type === "polygon" && v && typeof v === "object" &&
          Object.keys(v).length === 2 && Number.isFinite((v as Data).x) && Number.isFinite((v as Data).y)) continue;
      if (!/^[a-zA-Z]+$/.test(key) || !schema.getField(key) ||
          (v !== null && typeof v === "object" && !(Array.isArray(v) && v.every(Number.isFinite)))) {
        throw new Error("Unsupported region shape field: " + key);
      }
    }
  }
}
export function checkWrite(type: DocumentType, data: Data, existing?: Doc) {
  if (type === "RegionBehavior") {
    const behavior = checkBehavior(existing ? existing.toObject().type : data.type);
    if ("type" in data && data.type !== behavior) throw new Error("Cannot change a region behavior's type in place.");
    for (const key of Object.keys(data)) {
      if (key.startsWith("system.") && !behaviorFields[behavior].includes(key)) {
        throw new Error("Unsupported field for " + behavior + ": " + key);
      }
    }
    const actions = data["system.movementActions"];
    if ("system.movementActions" in data && (!Array.isArray(actions) || !actions.every(a => typeof a === "string" && a.trim()))) {
      throw new Error("Provide movement actions as an array of action IDs.");
    }
  }

  if (type === "Note" && ("entryId" in data || "pageId" in data)) {
    const fields = { ...existing?.toObject(), ...data };
    const entry = typeof fields.entryId === "string" && game.collections.get("JournalEntry")?.get(fields.entryId);
    if ((fields.entryId && !entry) || (fields.pageId && (!entry || !entry.getEmbeddedCollection("JournalEntryPage").get(String(fields.pageId))))) {
      throw new Error("Select an existing journal and a page belonging to it.");
    }
  }
  if (!Object.keys(data).length) throw new Error("Provide one or more document fields.");
  for (const [key, value] of Object.entries(data)) {
    if (!isWritable(type, key)) throw new Error("Unsupported write field on " + type + ": " + key);
    if (type === "Item" && key.startsWith("system.")) {
      const itemType = data.type ?? existing?.toObject().type;
      if (!CONFIG.Item.documentClass.schema.getField(key, { source: { type: itemType } })) throw new Error("Field unavailable on this item type: " + key);
      itemAdapter()!.itemFields![key](value);
    }
    if (type === "Region" && key === "shapes") {
      checkShapes(value);
      continue;
    }
    if (value !== null && typeof value === "object" && !(Array.isArray(value) && value.every(v => typeof v === "string" || typeof v === "number"))) {
      throw new Error("Use scalar values, scalar arrays, and the documented dotted paths.");
    }
  }
}
// Foundry can commit movement waypoints before an update rejects. Never replay the write here.
async function updatePosition(doc: Doc, data: Data): Promise<Data> {
  const prior = doc.toObject();
  const before = { x: prior.x, y: prior.y };
  const requested = { x: data.x ?? before.x, y: data.y ?? before.y };
  let error: string | undefined;
  try {
    const updated = await doc.update(structuredClone(data));
    if (!updated) {
      const fields = summary(resolve(doc.uuid), Object.keys(data)).fields as Data;
      if (!Object.entries(data).every(([key, value]) => JSON.stringify(fields[key]) === JSON.stringify(value)))
        error = "Foundry did not confirm the requested update.";
    }
  }
  catch (e) { error = e instanceof Error ? e.message : "Movement interrupted"; }
  let saved: Doc, actual: Data;
  try {
    saved = resolve(doc.uuid);
    actual = saved.toObject();
  } catch {
    return { movement: { uuid: doc.uuid, before, requested, status: "unknown", retrySafe: false,
      error: "Token unavailable after movement. Inspect the scene before continuing." } };
  }
  const position = { x: actual.x, y: actual.y };
  if (!error && requested.x === position.x && requested.y === position.y)
    return summary(saved, Object.keys(data));
  let distanceToGoal: number | undefined;
  if (typeof canvas !== "undefined" && canvas.scene?.id === doc.uuid.split(".")[1] && canvas.grid) {
    try {
      const distance = canvas.grid.measurePath([position, requested]).distance;
      if (Number.isFinite(distance)) distanceToGoal = distance;
    } catch { /* Never infer remaining speed from a grid measurement. */ }
  }
  const changed = before.x !== position.x || before.y !== position.y;
  const reached = requested.x === position.x && requested.y === position.y;
  return { movement: { uuid: doc.uuid, before, requested, position, distanceToGoal,
    status: changed && !reached ? "partial" : "unknown", retrySafe: false,
    error: error || "Movement did not reach the requested square.",
    guidance: "Recheck position, movement history, other fields and available movement before continuing. Distance to goal is not remaining speed." } };
}

export async function handleWorldCommand(command: WorldCommand): Promise<{ data: Data }> {
  // Weight-only creation, normalization and draws all derive writes from the current results.
  let uuid: string | undefined;
  if (command.action === "use_roll_table") uuid = command.tableUuid;
  if (command.action === "mutate_document") {
    const op = command.operation;
    uuid = op.op === "create" ? op.parentUuid : op.uuid;
  }
  const lockedUuid = command.action === "invoke_action" ? command.combatUuid :
    command.action === "set_document_ownership" ? command.uuid :
    uuid?.includes(".Token.") ? uuid :
    uuid?.startsWith("RollTable.") ? uuid.split(".").slice(0, 2).join(".") : undefined;
  if (!lockedUuid) return dispatchWorld(command);
  if (busyDocuments.has(lockedUuid)) throw new Error("Another action is running on this document.");
  busyDocuments.add(lockedUuid);
  try {
    return await dispatchWorld(command);
  } finally {
    busyDocuments.delete(lockedUuid);
  }
}
async function dispatchWorld(command: WorldCommand): Promise<{ data: Data }> {
  switch (command.action) {
    case "describe_capabilities":
      return { data: { world: game.world.id, bridgeProtocol: protocol, moduleVersion, productVersion: version, buildNumber, bridgeFeatures: [...features, ...activeFeatures()], adapter: selection(), foundryVersion: game.version, system: game.system.id, systemVersion: game.system.version, isGM: game.user.isGM, documentTypes: Object.keys(scopes), fogModes: CONST.FOG_EXPLORATION_MODES, visionModes: Object.keys(CONFIG.Canvas.visionModes),
        regionShapeTypes, regionBehaviorTypes: Object.keys(behaviorFields),
        assetProtocol: 1, assetInventory: true, actions: ["clone_scene", "inspect_token_selection", "set_token_selection", "combat.end", "create_image_page", "import_dungeon_alchemist_map", "import_scene_json", "place_actor_token", "inspect_actor", "give_actor_item", "stage_encounter", "check_scene_readiness", "list_chat_recipients",
          "read_chat_history", "post_chat", "roll_dice", ...activeTools(), "use_roll_table", "reset_scene_fog", "combat.roll_initiative", "combat.start", "combat.next_turn", "combat.previous_turn", "search_campaign", "preview_scene_map", "preview_document_updates", "use_update_preview", "inspect_encounter", "set_initiative", "set_condition", "switch_scene", "control_playlist"] } };
    case "describe_document_type":
      return { data: describe(command.type) };
    case "get_document_ownership":
      return { data: ownershipSummary(ownedDocument(command.uuid)) };
    case "set_document_ownership": {
      const doc = ownedDocument(command.uuid);
      const { userId, level } = command;
      const player = game.users.get(userId);
      if (userId !== "default" && (!player || player.isGM)) throw new Error("Select a player ID or the document default.");
      if (level === "default" && userId === "default") throw new Error("Choose an explicit document default level.");
      if (level === "inherit" && doc.documentName !== "JournalEntryPage") throw new Error("Only journal pages support inheriting from their parent.");
      if (level === "default") {
        if (Object.hasOwn(doc.ownership, userId)) {
          // Use the same whole-field operation as Foundry’s document ownership sheet.
          const next = { ...doc.ownership };
          delete next[userId];
          await doc.update({ ownership: _replace(next) });
        }
      } else {
        await doc.update({ ["ownership." + userId]: ownershipLevels[level] });
      }
      const saved = ownedDocument(doc.uuid);
      if (saved.ownership[userId] !== (level === "default" ? undefined : ownershipLevels[level])) {
        throw new Error("Foundry did not confirm the requested ownership change.");
      }
      return { data: ownershipSummary(saved) };
    }
    case "reset_scene_fog": {
      const scene = resolve(command.sceneUuid);
      if (!canvas.ready || scene.documentName !== "Scene" || canvas.scene?.uuid !== scene.uuid) {
        throw new Error("View the specified scene on the GM canvas before resetting its fog.");
      }
      await canvas.fog.reset();
      return { data: { status: "requested", sceneUuid: scene.uuid } };
    }
    case "use_roll_table": {
      const doc = resolve(command.tableUuid);
      if (doc.documentName !== "RollTable") throw new Error("Select a world RollTable UUID.");
      if (command.operation !== "draw" && command.count !== undefined) throw new Error("count applies only to draw.");
      const table = doc as Table;
      if (!table.results.contents.length) throw new Error("Add table results first.");
      if (command.operation === "draw") {
        const count = command.count ?? 1;
        const options = { displayChat: false, recursive: false } as const;
        const { results, roll } = count === 1 ? await table.draw(options) : await table.drawMany(count, options);
        return { data: { tableUuid: table.uuid, total: roll?.total ?? null,
          results: results.map(result => summary(result, ["type", "description", "documentUuid"])) } };
      }
      if (command.operation === "normalize") await table.normalize();
      else await table.resetResults();
      return { data: { tableUuid: table.uuid, formula: table.formula, resultCount: table.results.contents.length } };
    }
    case "list_handout_recipients": {
      const handout = command.handoutUuid ? resolveHandout(command.handoutUuid) : undefined;
      const recipients = game.users.contents.filter(u => u.active && !u.isGM).map(u => ({
        id: u.id, name: u.name, ...(handout && { canObserve: canObserve(handout, u) })
      }));
      return { data: { recipients } };
    }
    case "show_handout": {
      const handout = resolveHandout(command.handoutUuid);
      // Foundry treats an empty users array as a broadcast.
      if (!Array.isArray(command.userIds) || !command.userIds.length) throw new Error("Select at least one connected player.");
      const userIds = [...new Set(command.userIds)];
      const force = command.temporaryReveal === true;
      for (const id of userIds) {
        const user = game.users.get(id);
        if (!user?.active || user.isGM) throw new Error("Selected user is not a connected player: " + id);
        if (!force && !canObserve(handout, user)) throw new Error(user.name + " needs Observer access. Set temporaryReveal to reveal the handout without changing ownership.");
      }
      if (!await foundry.documents.collections.Journal.show(handout, { force, users: userIds })) throw new Error("Foundry did not accept the handout.");
      return { data: { status: "requested", handoutUuid: handout.uuid, userIds, temporaryReveal: force } };
    }
    case "read_document":
      return { data: summary(resolve(command.uuid), command.fields) };
    case "find_documents": {
      const parent = parentFor(command.type, command.parentUuid);
      const collection = parent ? parent.getEmbeddedCollection(command.type) : game.collections.get(command.type);
      if (!collection) throw new Error("Document collection unavailable.");
      const query = command.query.toLowerCase();
      const matches = collection.contents.filter(d => !query || documentLabel(d)?.toLowerCase().includes(query));
      const end = command.offset + command.limit;
      return { data: { total: matches.length, nextOffset: end < matches.length ? end : null, documents: matches.slice(command.offset, end).map(d => summary(d, command.fields)) } };
    }
    case "mutate_document": {
      const op = command.operation;
      if (op.op === "create") {
        if (scopes[op.type].updateOnly) throw new Error("Only asset updates are supported on this document type.");
        const parent = parentFor(op.type, op.parentUuid);
        checkWrite(op.type, op.data);
        let data = op.data;
        if (op.type === "TableResult" && data.range === undefined && parent) {
          const weight = data.weight ?? 1;
          if (typeof weight !== "number" || !Number.isSafeInteger(weight) || weight <= 0) throw new Error("Expected a positive integer weight.");
          const last = (parent as Table).results.contents.reduce((max, result) => {
            const range = result.toObject().range as number[];
            return Math.max(max, range[1]);
          }, 0);
          data = { ...data, range: [last + 1, last + weight] };
        }
        const doc = await CONFIG[op.type].documentClass.create(data, { parent, renderSheet: false });
        if (!doc) throw new Error("Foundry cancelled creation.");
        return { data: summary(doc) };
      }
      const doc = resolve(op.uuid);
      if (scopes[doc.documentName].readOnly) throw new Error("Document type is read-only in this tool.");
      if (op.op === "delete") {
        if (scopes[doc.documentName].updateOnly) throw new Error("Only asset updates are supported on this document type.");
        if (doc.documentName === "RegionBehavior") checkBehavior(doc.toObject().type);
        const deleted = summary(doc);
        if (!await doc.delete()) throw new Error("Foundry cancelled deletion.");
        return { data: deleted };
      }
      checkWrite(doc.documentName, op.data, doc);
      // Foundry adds _id and may expand dotted paths on the input object.
      if (doc.documentName === "Token" && ("x" in op.data || "y" in op.data))
        return { data: await updatePosition(doc, op.data) };
      const updated = await doc.update(structuredClone(op.data));
      const saved = summary(resolve(doc.uuid), Object.keys(op.data));
      if (!updated) {
        // Foundry can omit the document for a no-op. Check the live fields.
        const fields = saved.fields as Data;
        if (!Object.entries(op.data).every(([key, value]) => JSON.stringify(fields[key]) === JSON.stringify(value))) {
          throw new Error("Foundry did not confirm the requested update.");
        }
      }
      return { data: saved };
    }
    case "invoke_action": {
      const doc = resolve(command.combatUuid);
      if (doc.documentName !== "Combat") throw new Error("Select a Combat UUID.");
      const combat = doc as Encounter;
      if (command.name === "combat.end") {
        if (command.combatantIds) throw new Error("End combat takes only an encounter UUID.");
        try {
          await combat.endCombat();
          const saved = game.collections.get("Combat")?.get(combat.id);
          return { data: { uuid: combat.uuid, status: saved ? "still_present" : "ended" } };
        } catch {
          return { data: { uuid: combat.uuid, status: "unknown", message: "Inspect the tracker before retrying." } };
        }
      }
      if (!combat.turns.length) throw new Error("Add combatants first.");
      if (command.name === "combat.roll_initiative") {
        const ids = command.combatantIds ?? combat.turns.filter(t => t.initiative === null).map(t => t.id);
        if (ids.some(id => !combat.turns.some(t => t.id === id))) throw new Error("Unknown combatant ID.");
        if (ids.length) await combat.rollInitiative(ids);
      } else {
        // Foundry 14 starts round one and activates an encounter in separate updates.
        const onScene = () => !combat.scene || combat.scene.uuid === canvas.scene?.uuid;
        if (!onScene()) throw new Error("View the encounter’s scene before starting or advancing combat.");
        if (command.name === "combat.start") {
          if (combat.started) throw new Error("Combat already started. Inspect the encounter before advancing.");
          if (!combat.active) await combat.activate();
          if (!combat.active || !onScene() || combat.started) throw new Error("Encounter changed during activation. Inspect the tracker before starting.");
          await combat.startCombat();
          if (!combat.active || !combat.started) throw new Error("Combat start unconfirmed. Inspect the tracker before retrying.");
        } else {
          if (!combat.active || !combat.started) throw new Error("Select an active, started encounter before advancing turns.");
          if (command.name === "combat.next_turn") await combat.nextTurn();
          else await combat.previousTurn();
        }
      }
      return { data: { uuid: combat.uuid, active: combat.active, started: combat.started, round: combat.round, turn: combat.turn, current: combat.combatant?.uuid ?? null, turns: combat.turns.map(t => ({ uuid: t.uuid, name: t.name, initiative: t.initiative })) } };
    }
  }
}
