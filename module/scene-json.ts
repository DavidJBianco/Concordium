import type { NativeMap, SceneImport } from "../shared/scene-json.js";
import { NotStarted, validSession } from "./adapters.js";
import { exclusive } from "./session.js";

interface Scene {
  uuid: string;
  active: boolean;
  navigation: boolean;
  getFlag(scope: string, key: string): unknown;
  toObject(): NativeMap;
  importFromJSON(json: string): Promise<unknown>;
}
declare const game: { scenes: { contents: Scene[] }; version: string };
declare const CONFIG: { Scene: { documentClass: {
  new(data: object, options: object): Scene;
  create(data: object, options: object): Promise<Scene | undefined>;
} } };

async function checkArt(map: NativeMap) {
  // Decode one image at a time, including references to files already staged in Foundry.
  for (const level of map.levels) for (const layer of ["background", "foreground"] as const) {
    const src = level[layer]?.src;
    if (!src) continue;
    const image = new Image();
    try {
      image.src = src;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    } catch {
      throw new NotStarted("Cannot load " + layer + " on " + level.name + ". Check the artwork and staged paths.");
    } finally { image.removeAttribute("src"); }
  }
}

function pathOnly(src?: string | null) {
  return src && !src.startsWith("data:") ? src : null;
}

function differences(map: NativeMap, saved: NativeMap, preview = false) {
  const changes: string[] = [];
  if (map.width !== saved.width || map.height !== saved.height || map.grid.size !== saved.grid.size ||
      map.grid.type !== saved.grid.type || map.initialLevel !== saved.initialLevel) changes.push("dimensions, grid or initial level");
  if (saved.levels.length !== map.levels.length || map.levels.some(l => {
    const found = saved.levels.find(f => f._id === l._id);
    return !found || found.elevation.bottom !== l.elevation.bottom || found.elevation.top !== l.elevation.top ||
      (["background", "foreground"] as const).some(k => {
        const src = l[k]?.src, actual = found[k]?.src;
        if (!preview && src?.startsWith("data:")) return !pathOnly(actual);
        return (src ?? null) !== (actual ?? null);
      });
  })) changes.push("levels or artwork");
  const sort = (rows: unknown[]) => rows.map(r => JSON.stringify(r)).sort().join("\n");
  const walls = (m: NativeMap) => sort(m.walls.map(w => [w.c, w.levels, w.move, w.light, w.sight, w.sound, w.door ?? 0, w.ds ?? 0]));
  const lights = (m: NativeMap) => sort(m.lights.map(l => [l.levels, l.x, l.y, l.elevation ?? 0,
    l.config.bright.toFixed(2), l.config.dim.toFixed(2)]));
  const routes = (m: NativeMap) => sort(m.regions.map(r => [r._id, r.levels, r.elevation.bottom, r.elevation.top,
    r.behaviors.map(b => [b.type, b.disabled ?? false, b.type === "teleportToken" ? b.system.destinations : b.system.movementActions ?? []])]));
  if (walls(saved) !== walls(map)) changes.push("walls or doors");
  if (lights(saved) !== lights(map)) changes.push("lights");
  if (routes(saved) !== routes(map)) changes.push("regions or travel behaviors");
  return changes;
}

export function importScene(command: SceneImport) {
  const { map, key, digest } = command;
  return exclusive("map/" + key, async () => {
    const matches = game.scenes.contents.filter(s => s.getFlag("concordium", "mapKey") === key);
    let scene: Scene | undefined = matches[0];
    const reused = !!scene;
    if (matches.length > 1 || (scene && scene.getFlag("concordium", "mapDigest") !== digest))
      throw new NotStarted("Import key already used. Inspect the matching scene before continuing.");
    if (!scene) {
      if (Number(map._stats.coreVersion.split(".")[1]) > Number(game.version.split(".")[1]))
        throw new NotStarted("This export requires a newer Foundry build.");
      if (typeof CONFIG.Scene.documentClass.prototype.importFromJSON !== "function")
        throw new NotStarted("Native Scene JSON import is unavailable.");
      try {
        const preview = new CONFIG.Scene.documentClass(structuredClone(map), { strict: true });
        const changes = differences(map, preview.toObject(), true);
        if (changes.length) throw new NotStarted("Foundry would change " + changes.join(", ") + ". Review the source.");
      } catch (error) {
        if (error instanceof NotStarted) throw error;
        throw new NotStarted("Foundry rejected the scene data. Check the source against the installed version.");
      }
      await checkArt(map);
      if (!validSession()) throw new NotStarted("GM session changed before import.");
      const flags = { mapKey: key, mapDigest: digest };
      // The first write reserves the key even if import fails, or the reply is lost.
      scene = await CONFIG.Scene.documentClass.create({ name: map.name, active: false, navigation: false,
        flags: { concordium: { ...flags, mapState: "pending" } } }, { renderSheet: false });
      if (!scene || scene.active || scene.navigation || !validSession() ||
          scene.getFlag("concordium", "mapState") !== "pending" || scene.getFlag("concordium", "mapDigest") !== digest)
        throw new Error("Private import target unconfirmed. Inspect the scene collection before retrying.");
      try {
        await scene.importFromJSON(JSON.stringify({ ...map, active: false, navigation: false,
          flags: { concordium: { ...flags, mapState: "imported" } } }));
      } catch {
        throw new Error("Native import unconfirmed. Inspect " + scene.uuid + " and its assets before retrying.");
      }
    }
    if (scene.getFlag("concordium", "mapState") !== "imported")
      throw new Error("Import incomplete. Inspect " + scene.uuid + " and its assets. No automatic overwrite.");
    const saved = scene.toObject();
    const changes = differences(map, saved);
    const changedBounds = map.regions.filter(r => r.elevation.topInclusive !== undefined &&
      r.elevation.topInclusive !== saved.regions.find(s => s._id === r._id)?.elevation.topInclusive).length;
    return { data: { sceneUuid: scene.uuid, reused, active: scene.active, navigation: scene.navigation,
      levelId: saved.initialLevel, levels: saved.levels.map(l => ({ id: l._id, name: l.name,
        uuid: scene.uuid + ".Level." + l._id, background: pathOnly(l.background.src), foreground: pathOnly(l.foreground?.src) })),
      walls: saved.walls.length, doors: saved.walls.filter(w => w.door).length, lights: saved.lights.length,
      regions: saved.regions.length, changedBounds, changes } };
  });
}
