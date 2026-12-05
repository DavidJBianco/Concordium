import type { PrepCommand } from "../shared/prep.js";
import { resolve, type Doc } from "./documents.js";
import { exclusive } from "./session.js";

interface Journal extends Doc {
  createEmbeddedDocuments(type: string, data: object[]): Promise<(Doc & { src: string; image: { caption: string } })[]>;
}
interface Scene extends Doc {
  initialLevel: Doc;
  walls: { size: number };
  lights: { size: number };
  getFlag(scope: string, key: string): unknown;
}
declare const game: { scenes: { contents: Scene[] } };
declare const CONFIG: { Scene: { documentClass: { create(data: object, options: object): Promise<Scene | undefined> } } };
declare const foundry: { documents: { BaseScene: { metadata: { defaultLevelId: string } } } };

export async function handlePrep(command: PrepCommand) {
  if (command.action === "create_image_page") {
    const journal = resolve(command.journalUuid) as Journal;
    if (journal.documentName !== "JournalEntry") throw new Error("Expected a world journal.");
    const [page] = await journal.createEmbeddedDocuments("JournalEntryPage", [{
      name: command.title, type: "image", src: command.src, image: { caption: command.caption }
    }]);
    if (!page) throw new Error("Image page creation unconfirmed. Inspect the journal before retrying.");
    return { data: { pageUuid: page.uuid, title: page.name, src: page.src, caption: page.image.caption } };
  }
  const { map, key, background } = command;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([map, background])));
  const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  return exclusive("map/" + key, async () => {
    const matches = game.scenes.contents.filter(s => s.getFlag("concordium", "mapKey") === key);
    let scene = matches[0];
    if (matches.length > 1 || (scene && scene.getFlag("concordium", "mapDigest") !== digest))
      throw new Error("Import key already used. Inspect the matching scene before continuing.");
    const reused = !!scene;
    if (!scene) {
      const level = foundry.documents.BaseScene.metadata.defaultLevelId;
      // Legacy Foundry encoding is none, normal, limited; v14 uses 0, 20, 10.
      const sense = [0, 20, 10];
      const data = {
        name: map.name, width: map.width, height: map.height, padding: map.padding, navigation: false, active: false,
        shiftX: map.shiftX, shiftY: map.shiftY, grid: { type: 1, size: map.grid, distance: map.gridDistance,
          units: map.gridUnits, color: map.gridColor, alpha: map.gridAlpha },
        environment: { darknessLevel: map.darkness, globalLight: { enabled: map.globalLight } },
        levels: [{ _id: level, name: "Ground", background: { src: background } }], initialLevel: level,
        walls: map.walls.map(w => ({ c: w.c, door: w.door, ds: w.ds ?? 0, levels: [level], move: sense[w.move],
          sight: sense[w.sense], light: sense[w.sense], sound: sense[w.sound] })),
        lights: map.lights.map(l => ({ x: l.x, y: l.y, levels: [level],
          config: { dim: l.dim, bright: l.bright, color: l.tintColor, alpha: l.tintAlpha } })),
        flags: { concordium: { mapKey: key, mapDigest: digest } }
      };
      const created = await CONFIG.Scene.documentClass.create(data, { renderSheet: false });
      if (!created) throw new Error("Map creation unconfirmed. Inspect the scene collection before retrying.");
      scene = created;
    }
    return { data: { sceneUuid: scene.uuid, levelId: scene.initialLevel.id, walls: scene.walls.size,
      lights: scene.lights.size, reused } };
  });
}
