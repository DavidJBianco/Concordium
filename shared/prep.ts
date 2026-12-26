import { z } from "zod";

const imagePath = z.string().min(1).max(1024)
  .regex(/^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))(?:[\w ./()-]|%20)+\.(?:jpe?g|png|webp|gif)$/i,
    "Select a relative Foundry image path.");
export const imagePageInput = z.object({
  journalUuid: z.string().regex(/^JournalEntry\.[^.]+$/), title: z.string().trim().min(1).max(200),
  src: imagePath, caption: z.string().max(2000)
});

const unit = z.number().min(0).max(1);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const coord = z.number().int();
const legacySense = z.union([z.literal(0), z.literal(1), z.literal(2)]);
// The legacy Foundry export has a numeric grid. Reject newer/unknown formats before writing.
export const dungeonMapInput = z.object({
  key: z.string().regex(/^[\w-]{1,80}$/), background: imagePath,
  map: z.strictObject({
    name: z.string().trim().min(1).max(200), width: coord.positive(), height: coord.positive(),
    grid: coord.min(20), gridDistance: z.number().positive(), gridUnits: z.string().min(1),
    gridColor: color.optional(), gridAlpha: unit.optional(), padding: z.literal(0),
    shiftX: coord.default(0), shiftY: coord.default(0), globalLight: z.boolean(), darkness: unit,
    img: z.string().nullable().optional(), foreground: z.null().optional(),
    walls: z.array(z.strictObject({ c: z.tuple([coord, coord, coord, coord]), move: z.union([z.literal(0), z.literal(1)]),
      sense: legacySense, sound: legacySense, door: legacySense, ds: legacySense.optional() })).max(5000),
    lights: z.array(z.strictObject({ x: coord, y: coord, dim: z.number().nonnegative(), bright: z.number().nonnegative(),
      tintColor: color.nullable().optional(), tintAlpha: unit.optional() })).max(2000)
  })
});
export type PrepCommand =
  | ({ action: "create_image_page" } & z.infer<typeof imagePageInput>)
  | ({ action: "import_dungeon_alchemist_map" } & z.infer<typeof dungeonMapInput>);
