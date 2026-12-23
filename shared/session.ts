import { z } from "zod";

const uuid = z.string().min(1);
const actor = { subjectUuid: uuid.describe("World Actor UUID or scene Token UUID. A token selects its own effective actor.") };
export const sheetInput = z.strictObject({
  subjectUuid: actor.subjectUuid.optional(), name: z.string().trim().min(1).optional().describe("Exact unique world actor name instead of subjectUuid."),
  detail: z.enum(["system", "item", "effects"]).optional(),
  itemUuid: uuid.optional(), offset: z.number().int().nonnegative().optional().describe("Character offset for large detail JSON.")
}).refine(i => !!i.subjectUuid !== !!i.name, "Supply one subjectUuid or exact actor name.")
  .refine(i => (i.detail === "item") === !!i.itemUuid && (!i.offset || !!i.detail), "Only item detail requires itemUuid. Offsets require detail.");
export const hpInput = z.object({ ...actor, expectedHP: z.number().int().nonnegative(), hp: z.number().int().nonnegative() });
export const giveItemInput = z.object({
  actorUuid: uuid, itemUuid: uuid.describe("Source world or compendium Item UUID."),
  quantity: z.number().int().positive().optional(), equipped: z.boolean().optional()
});
const placement = z.object({ actorUuid: uuid, x: z.number().int(), y: z.number().int(), name: z.string().trim().min(1).optional(),
  levelId: uuid.optional(), hidden: z.boolean().optional(), actorLink: z.boolean().optional() });
const stagingKey = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const placeInput = placement.extend({ sceneUuid: uuid, key: stagingKey });
export const stageInput = z.object({
  sceneUuid: uuid, key: stagingKey.describe("Stable encounter key in this scene. Reuse the same key and placements after an interruption."),
  name: z.string().trim().min(1).max(160), placements: z.array(placement).min(1).max(50)
});
export const readinessInput = z.object({
  sceneUuid: uuid, levelId: uuid.optional(),
  roster: z.array(z.object({
    userId: uuid, subjectUuid: uuid.describe("Expected actor or exact scene token, including companions."),
    needsControl: z.boolean().default(true), needsVision: z.boolean().default(true)
  })).max(80).optional(),
  readers: z.array(z.object({ noteUuid: uuid, userIds: z.array(uuid).min(1) })).default([])
});
const audience = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("public") }).strict(), z.object({ kind: z.literal("gm") }).strict(),
  z.object({ kind: z.literal("whisper"), userIds: z.array(uuid).min(1) }).strict()
]);
export const chatInput = z.object({ text: z.string().trim().min(1).max(12000), audience });
export const diceInput = z.object({ formula: z.string().trim().min(1).max(200), audience: audience.optional() });
export const checkInput = z.object({ ...actor, kind: z.enum(["ability", "save", "skill"]), key: z.string().min(1), audience: audience.optional() });
export type SessionCommand =
  | ({ action: "inspect_actor" } & z.infer<typeof sheetInput>)
  | ({ action: "set_actor_hp" } & z.infer<typeof hpInput>)
  | ({ action: "give_actor_item" } & z.infer<typeof giveItemInput>)
  | ({ action: "place_actor_token" } & z.infer<typeof placeInput>)
  | ({ action: "stage_encounter" } & z.infer<typeof stageInput>)
  | ({ action: "check_scene_readiness" } & z.infer<typeof readinessInput>)
  | ({ action: "post_chat" } & z.infer<typeof chatInput>)
  | ({ action: "roll_dice" } & z.infer<typeof diceInput>)
  | ({ action: "roll_actor_check" } & z.infer<typeof checkInput>)
  | { action: "list_chat_recipients" };
export type Audience = z.infer<typeof audience>;
