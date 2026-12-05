import { z } from "zod";

const uuid = z.string().min(1);
const actor = { subjectUuid: uuid.describe("World Actor UUID or scene Token UUID. A token selects its own effective actor.") };
export const sheetInput = z.object(actor);
export const hpInput = z.object({ ...actor, expectedHP: z.number().int().nonnegative(), hp: z.number().int().nonnegative() });
export const giveItemInput = z.object({
  actorUuid: uuid, itemUuid: uuid.describe("Source world or compendium Item UUID."),
  quantity: z.number().int().positive().optional(), equipped: z.boolean().optional()
});
export const stageInput = z.object({
  sceneUuid: uuid, key: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).describe("Stable encounter key in this scene. Reuse the same key and placements after an interruption."),
  name: z.string().trim().min(1).max(160),
  placements: z.array(z.object({ actorUuid: uuid, x: z.number().int(), y: z.number().int(), name: z.string().trim().min(1).optional(),
    levelId: uuid.optional(), hidden: z.boolean().optional(), actorLink: z.boolean().optional() })).min(1).max(50)
});
export const readinessInput = z.object({
  sceneUuid: uuid, readers: z.array(z.object({ noteUuid: uuid, userIds: z.array(uuid).min(1) })).default([])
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
  | ({ action: "stage_encounter" } & z.infer<typeof stageInput>)
  | ({ action: "check_scene_readiness" } & z.infer<typeof readinessInput>)
  | ({ action: "post_chat" } & z.infer<typeof chatInput>)
  | ({ action: "roll_dice" } & z.infer<typeof diceInput>)
  | ({ action: "roll_actor_check" } & z.infer<typeof checkInput>)
  | { action: "list_chat_recipients" };
export type Audience = z.infer<typeof audience>;
