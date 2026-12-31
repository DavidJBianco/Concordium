import { z } from "zod";

export const sceneReviewInput = z.strictObject({
  source: z.union([
    z.strictObject({ campaign: z.string().min(1), path: z.string().min(1).describe("Campaign-relative .json file, including embedded art.") }),
    z.strictObject({ json: z.string().min(1).describe("Small inline Foundry V14 Scene JSON. Prefer campaign files for embedded images.") })
  ]),
  movement10: z.enum(["block", "pass"]).optional().describe("Only after review. Replace invalid wall move=10 with 20 or 0 in the import copy.")
});
export const sceneImportInput = sceneReviewInput.extend({
  key: z.string().regex(/^[\w-]{1,80}$/),
  digest: z.string().regex(/^[a-f0-9]{64}$/).describe("From validate_scene_json with these exact inputs.")
});

// A native *map* subset. Do not forward arbitrary documents, scripts, module flags,
// world links, ownership or the exported scene's identity into the destination.
const id = z.string().regex(/^[A-Za-z0-9]{16}$/);
const ids = z.array(id).max(64);
const label = z.string().max(250).regex(/^[^<>\x00-\x1f]*$/);
const code = z.string().max(100).regex(/^[\w.-]*$/);
const num = z.number();
const int = z.int();
const unit = num.min(0).max(1);
const color = z.string().regex(/^#[a-f\d]{6}$/i);
const bool = z.boolean();
const empty = z.strictObject({});
const metadata = { _id: id.optional(), flags: empty.optional(), _stats: z.object({}).optional() };
const scoped = { ...metadata, levels: ids };
const elevation = z.strictObject({ bottom: num.nullable(), top: num.nullable(), topInclusive: bool.optional() });
const image = z.strictObject({
  src: z.string().nullable().optional(), tint: color.nullable().optional(), color: color.nullable().optional(),
  alphaThreshold: unit.optional()
});
const level = z.strictObject({
  ...metadata, _id: id, name: label.min(1), sort: int.optional(), elevation, background: image,
  foreground: image.optional(), fog: z.strictObject({ src: z.null() }).optional(),
  textures: z.strictObject({ anchorX: num, anchorY: num, offsetX: num, offsetY: num, fit: code, scaleX: num, scaleY: num, rotation: num }).partial().optional(),
  visibility: z.strictObject({ levels: ids }).optional()
});
const sense = z.literal([0, 10, 20, 30, 40]);
const wall = z.strictObject({
  ...scoped, c: z.tuple([int, int, int, int]), move: z.literal([0, 10, 20]),
  sight: sense, light: sense, sound: sense, door: z.literal([0, 1, 2]).optional(), ds: z.literal([0, 1, 2]).optional(),
  dir: z.literal([0, 1, 2]).optional(), doorSound: code.nullable().optional(), animation: z.null().optional(),
  threshold: z.strictObject({ light: num.nullable(), sight: num.nullable(), sound: num.nullable(), attenuation: bool }).partial().optional()
});
const ambience = { luminosity: num, saturation: num, shadows: num };
const light = { ...ambience, alpha: unit, color: color.nullable(), coloration: int, contrast: num,
  darkness: z.strictObject({ min: unit, max: unit }) };
const lamp = z.strictObject({
  ...scoped, x: int, y: int, elevation: num.optional(), rotation: num.optional(), walls: bool.optional(),
  vision: bool.optional(), hidden: bool.optional(), locked: bool.optional(),
  config: z.strictObject({ ...light, priority: int, negative: bool, angle: num, attenuation: num,
    animation: z.strictObject({ type: code.nullable(), speed: num, intensity: num, reverse: bool }).partial()
  }).partial().extend({ bright: num.nonnegative(), dim: num.nonnegative() })
});
const behavior = { ...metadata, name: label.optional(), disabled: bool.optional() };
const route = z.discriminatedUnion("type", [
  z.strictObject({ ...behavior, type: z.literal("changeLevel"),
    system: z.strictObject({ movementActions: z.array(code.min(1)).max(64).optional() }) }),
  z.strictObject({ ...behavior, type: z.literal("teleportToken"), system: z.strictObject({
    destinations: z.array(z.string().regex(/^\.\.[A-Za-z0-9]{16}$/)).min(1).max(64),
    placement: code.optional(), snap: bool.optional(), choice: bool.optional(), revealed: bool.optional(),
    dialog: z.strictObject({ revealed: z.null(), unrevealed: z.null() }).optional(),
    transition: z.strictObject({ type: code.nullable(), duration: num }).optional()
  }) })
]);
const shape = { hole: bool.optional(), rotation: num.optional(), gridBased: bool.optional() };
const position = { x: num, y: num };
const region = z.strictObject({
  ...scoped, _id: id, name: label, color: color.optional(), elevation,
  shapes: z.array(z.discriminatedUnion("type", [
    z.strictObject({ ...shape, ...position, type: z.literal("rectangle"), width: num.positive(), height: num.positive(),
      anchorX: num.optional(), anchorY: num.optional() }),
    z.strictObject({ ...shape, ...position, type: z.literal("circle"), radius: num.positive() }),
    z.strictObject({ ...shape, type: z.literal("polygon"), points: z.array(num).min(6).max(4096).refine(p => !(p.length % 2)),
      origin: z.strictObject(position).optional() })
  ])).min(1).max(256),
  behaviors: z.array(route).max(32).default([]), visibility: z.literal([0, 1, 2]).optional(),
  highlightMode: code.optional(), hidden: bool.optional(), displayMeasurements: bool.optional(), locked: bool.optional(),
  restriction: z.strictObject({ enabled: bool, type: code, priority: num }).optional(),
  attachment: z.strictObject({ token: z.null() }).optional(), _shapeConstraints: z.null().optional(),
  ownership: z.strictObject({ default: z.literal(0) }).optional()
});
const sky = z.strictObject({ ...ambience, hue: num, intensity: num }).partial();
const none = z.array(z.unknown()).max(0).optional();
export const nativeMap = z.strictObject({
  _stats: z.object({ coreVersion: z.string().regex(/^14\.\d+$/) }),
  name: label.min(1), width: int.positive().max(65536), height: int.positive().max(65536),
  grid: z.strictObject({ type: int.min(0).max(5), size: int.min(20), distance: num.positive(), units: label,
    color: color.optional(), alpha: unit.optional(), style: code.optional(), thickness: num.optional() }),
  padding: num.min(0).max(0.5), shiftX: int.optional(), shiftY: int.optional(), tokenVision: bool.optional(),
  initial: z.strictObject({ x: num.nullable(), y: num.nullable(), scale: num.nullable() }).optional(),
  initialLevel: id, levels: z.array(level).min(1).max(64),
  walls: z.array(wall).max(20000).default([]), lights: z.array(lamp).max(5000).default([]),
  regions: z.array(region).max(2000).default([]),
  fog: z.strictObject({ mode: int, colors: z.strictObject({ explored: color.nullable(), unexplored: color.nullable() }) }).partial().optional(),
  environment: z.strictObject({ darknessLevel: unit, darknessLock: bool, cycle: bool, base: sky, dark: sky,
    globalLight: z.strictObject({ ...light, enabled: bool, bright: bool }).partial() }).partial().optional(),
  weather: code.optional(), transition: z.strictObject({ type: code.nullable(), duration: num, activeOnly: bool }).partial().optional(),
  tokens: none, tiles: none, sounds: none, notes: none, drawings: none, templates: none,
  playlist: z.null().optional(), playlistSound: z.null().optional(), journal: z.null().optional(), journalEntryPage: z.null().optional(),
  // Discard export bookkeeping and all source access/navigation settings.
  _id: id.optional(), folder: id.nullable().optional(), thumb: z.string().nullable().optional(),
  ownership: z.record(z.string(), int).optional(), sort: int.optional(), navOrder: int.optional(), navName: label.nullable().optional(),
  flags: z.strictObject({ concordium: z.object({}).optional(), core: z.object({}).optional() }).optional(),
  active: bool.optional(), navigation: bool.optional()
}).transform(({ _id, folder, thumb, ownership, sort, navOrder, navName, flags, active, navigation, ...map }) => map);
export type NativeMap = z.output<typeof nativeMap>;
export type SceneImport = { action: "import_scene_json"; key: string; digest: string; map: NativeMap };
