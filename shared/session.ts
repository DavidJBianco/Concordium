import { z } from "zod";

const uuid = z.string().min(1);
const actor = { subjectUuid: uuid.describe("World Actor UUID or scene Token UUID. A token selects its own effective actor.") };
export const sheetInput = z.strictObject({
  subjectUuid: actor.subjectUuid.optional(), name: z.string().trim().min(1).optional().describe("Exact unique world actor name instead of subjectUuid."),
  detail: z.enum(["system", "item", "effects"]).optional(),
  itemUuid: uuid.optional(), offset: z.number().int().nonnegative().optional().describe("Character offset for large detail JSON.")
}).refine(i => !!i.subjectUuid !== !!i.name, "Supply one subjectUuid or exact actor name.")
  .refine(i => (i.detail === "item") === !!i.itemUuid && (!i.offset || !!i.detail), "Only item detail requires itemUuid. Offsets require detail.");
export const giveItemInput = z.strictObject({
  actorUuid: uuid, itemUuid: uuid.describe("Source world or compendium Item UUID."),
  overrides: z.record(z.string(), z.json()).optional().describe("Only fields from adapter.itemOptions in describe_capabilities.")
});
const placement = z.object({ actorUuid: uuid, x: z.number().int(), y: z.number().int(), name: z.string().trim().min(1).optional(),
  levelId: uuid.optional(), hidden: z.boolean().optional(), actorLink: z.boolean().optional() });
const stagingKey = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const placeInput = placement.extend({ sceneUuid: uuid, key: stagingKey });
export const stageInput = z.object({
  sceneUuid: uuid, key: stagingKey.describe("Stable encounter key in this scene. Reuse the same key and placements after an interruption."),
  name: z.string().trim().min(1).max(160), placements: z.array(placement).min(1).max(50)
});
const endpoint = z.union([uuid, z.strictObject({ x: z.number(), y: z.number(), elevation: z.number().optional() })])
  .describe("Exact target token UUID or canvas pixel point, optionally with elevation in scene units.");
const expectation = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("visibility"), fromTokenUuid: uuid, to: uuid,
    expected: z.enum(["visible", "obscured"]) }),
  z.strictObject({ kind: z.enum(["sight", "movement"]), fromTokenUuid: uuid, to: endpoint,
    expected: z.enum(["clear", "blocked"]) })
]);
export const readinessInput = z.object({
  expectations: z.array(expectation).max(80).optional().describe("GM predictions on the viewed level. Visibility checks hidden state and basic sight. Sight and movement test one direct segment."),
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
export const chatInput = z.strictObject({ text: z.string().trim().min(1).max(12000), audience,
  speakerUuid: z.string().regex(/^(Actor\.[^.]+|Scene\.[^.]+\.Token\.[^.]+)$/).optional()
    .describe("Optional exact token or world actor for in-character speech. The connected GM remains the author.") });
export const diceInput = z.object({ formula: z.string().trim().min(1).max(200), audience: audience.optional() });
export type SessionCommand =
  | ({ action: "inspect_actor" } & z.infer<typeof sheetInput>)
  | ({ action: "give_actor_item" } & z.infer<typeof giveItemInput>)
  | ({ action: "place_actor_token" } & z.infer<typeof placeInput>)
  | ({ action: "stage_encounter" } & z.infer<typeof stageInput>)
  | ({ action: "check_scene_readiness" } & z.infer<typeof readinessInput>)
  | ({ action: "post_chat" } & z.infer<typeof chatInput>)
  | ({ action: "roll_dice" } & z.infer<typeof diceInput>)
  | { action: "list_chat_recipients" };
export type Audience = z.infer<typeof audience>;
