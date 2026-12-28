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
const speaker = z.string().regex(/^(Actor\.[^.]+|Scene\.[^.]+\.Token\.[^.]+)$/);
const message = z.string().regex(/^ChatMessage\.[^.]+$/);
const operationId = z.uuidv4().toLowerCase();
export const postedOperationId = operationId.optional().describe(
  "Fresh random UUID v4 for one posted action. Retain before sending. On uncertainty use read_chat_history with this ID, never repeat the write."
);
export const historyInput = z.strictObject({
  messageUuids: z.array(message).min(1).max(25).refine(ids => new Set(ids).size === ids.length, "Supply unique IDs.")
    .optional().describe("Exact saved messages in request order. Omit pagination and operationId."),
  operationId: operationId.optional().describe("Recover a posted action by this GM. Omit pagination and messageUuids."),
  limit: z.number().int().min(1).max(25).optional().describe("Recent history page size, default 10."),
  audience: z.enum(["public", "whisper", "visible"]).default("public")
    .describe("Public only, whispers visible to this GM only, or both. Handle all results privately."),
  beforeUuid: message.optional().describe("Exclusive older-page cursor from nextBeforeUuid."),
  afterUuid: message.optional().describe("Only messages newer than this saved ChatMessage UUID."),
  since: z.number().int().nonnegative().optional().describe("Inclusive creation time in Unix milliseconds."),
  speakerUuid: speaker.optional().describe("Match the speaker’s recorded Actor UUID or exact scene Token UUID."),
  authorId: uuid.optional().describe("Foundry user ID, independent of the speaker."),
  rollsOnly: z.boolean().default(false)
}).refine(q => !(q.messageUuids && q.operationId) && (!(q.messageUuids || q.operationId) ||
  !(q.limit || q.beforeUuid || q.afterUuid || q.since !== undefined)),
  "Choose one exact lookup or a history window.");
export const chatInput = z.strictObject({ text: z.string().trim().min(1).max(12000), audience, operationId: postedOperationId,
  speakerUuid: speaker.optional()
    .describe("Optional exact token or world actor for in-character speech. The connected GM remains the author.") });
export const diceInput = z.object({ formula: z.string().trim().min(1).max(200), audience: audience.optional(), operationId: postedOperationId })
  .refine(i => !i.operationId || i.audience, "Only posted rolls can have an operation ID.");
export type SessionCommand =
  | ({ action: "inspect_actor" } & z.infer<typeof sheetInput>)
  | ({ action: "give_actor_item" } & z.infer<typeof giveItemInput>)
  | ({ action: "place_actor_token" } & z.infer<typeof placeInput>)
  | ({ action: "stage_encounter" } & z.infer<typeof stageInput>)
  | ({ action: "check_scene_readiness" } & z.infer<typeof readinessInput>)
  | ({ action: "post_chat" } & z.infer<typeof chatInput>)
  | ({ action: "read_chat_history" } & z.infer<typeof historyInput>)
  | ({ action: "roll_dice" } & z.infer<typeof diceInput>)
  | { action: "list_chat_recipients" };
export type Audience = z.infer<typeof audience>;
