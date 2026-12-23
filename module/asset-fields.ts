import { foundryAssetPath } from "./asset-path.js";

// Only explicit scalar fields can be edited through the general document tools.
// Arrays, markup, world settings and other special cases require reviewed repair.
const tokenArt = ["texture.src", "ring.subject.texture", "turnMarker.src"];
export const editableAssets = {
  Actor: ["img", ...tokenArt.map(key => "prototypeToken." + key)],
  Item: ["img"], Token: tokenArt, Tile: ["texture.src"], Note: ["texture.src"],
  Level: ["background.src", "foreground.src", "fog.src"],
  Wall: ["animation.texture"], Drawing: ["texture"], Macro: ["img"],
  AmbientSound: ["path"], PlaylistSound: ["path"], Combatant: ["img"], CombatantGroup: ["img"],
  RollTable: ["img"], TableResult: ["img"], Cards: ["img"], Card: ["back.img"],
};

export const assetFields: Record<string, string[]> = {
  ...editableAssets,
  ActorDelta: ["img"], Adventure: ["img"], Scene: ["background.src", "foreground", "thumb"],
  JournalEntryPage: ["src", "video.src"], User: ["avatar"], ActiveEffect: ["img", "icon"],
  Card: [...editableAssets.Card, "img", "faces.*.img"],
};
export const htmlFields: Record<string, string[]> = {
  Actor: ["description"], Item: ["description"], RollTable: ["description"], TableResult: ["description"],
  ActiveEffect: ["description"], Folder: ["description"], Adventure: ["caption", "description"],
  Card: ["description", "back.text", "faces.*.text"], Cards: ["description"],
};

export const manualFields: Record<string, Record<string, string>> = {
  ChatMessage: { content: "chat history", flavor: "chat history", sound: "chat history" },
  Macro: { command: "macro code" },
  FogExploration: { explored: "generated fog history" },
  MeasuredTemplate: { texture: "legacy template" },
  World: { background: "Change Background Image in Foundry Setup → Edit World.",
    description: "Review the world description in Foundry Setup → Edit World." },
};

export function assetKind(type: string, field: string, raw: Record<string, unknown>) {
  const path = field.replace(/\.\d+\./g, ".*.");
  if (Object.hasOwn(assetFields, type) && assetFields[type].includes(path)) return "path";
  if (Object.hasOwn(htmlFields, type) && htmlFields[type].includes(path)) return "html";
  if (type === "ActiveEffect") {
    // V14 stores changes in system.changes. Older source data used changes and mode 5.
    const match = /^(system\.)?changes\.(\d+)\.value$/.exec(field);
    if (match) {
      const source = match[1] ? raw.system as Record<string, unknown> : raw;
      const change = Array.isArray(source?.changes) && source.changes[Number(match[2])];
      const value = typeof change?.value === "string" && foundryAssetPath(change.value, location.origin);
      if (value && !/[@$*{}\[\]="'<>\n]/.test(value) &&
          /\.(?:png|webp|jpe?g|gif|svg|avif|apng|bmp|webm|mp4|ogv|m4v|mov)$/i.test(value) &&
          (change.type === "override" || (change.type === undefined && change.mode === 5)) &&
          tokenArt.some(key => change.key === "token." + key)) return "path";
    }
  }
  if (type === "WorldSetting") {
    if (raw.key === "combatTrackerConfig" && field === "value.turnMarker.src") return "path";
    if (raw.key === "prototypeTokenOverrides" && /^value\.[\w-]+\.turnMarker\.src$/.test(field)) return "path";
  }
}
