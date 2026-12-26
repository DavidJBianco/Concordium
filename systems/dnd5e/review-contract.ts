import { z } from "zod";

const key = z.string().regex(/^[a-z][a-z0-9_-]{0,31}$/);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const sourceUuid = z.string().regex(/^Compendium\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.Item\.[a-zA-Z0-9_-]+$/);
const score = z.number().int().min(1).max(30);
const level = z.number().int().min(1).max(20);
const amount = z.number().int().nonnegative();
const goal = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("ability"), key, value: score }),
  z.strictObject({ kind: z.enum(["level", "maxHP", "ac"]), value: amount }),
  z.strictObject({ kind: z.literal("skill"), key, atLeast: z.union([z.literal(0.5), z.literal(1), z.literal(2)]) }),
  z.strictObject({ kind: z.literal("slot"), key: z.string().regex(/^spell[1-9]$/), atLeast: amount }),
  z.strictObject({
    kind: z.literal("item"),
    ref: z
      .union([sourceUuid, z.string().regex(/^Actor\.[a-zA-Z0-9_-]+\.Item\.[a-zA-Z0-9_-]+$/)])
      .describe("Exact owned item UUID or compendium source. Prefer the owned UUID when provenance is missing."),
    levels: level.optional(),
    equipped: z.boolean().optional(),
    quantity: amount.optional(),
    prepared: z.boolean().optional(),
  }),
]);
const assignment = z.strictObject({ key, amount: z.number().int().min(1).max(30) });
const source = z.strictObject({
  sourceUuid,
  levels: level.optional().describe("Target level for a new class only."),
  choices: z
    .array(z.strictObject({ advancementId: id, increases: z.array(assignment).min(1).max(12) }))
    .max(20)
    .optional()
    .describe("Hypothetical allocations for ability improvements by ID from a first plan. Never applied."),
});
const proposal = z.strictObject({
  baseScores: z
    .array(z.strictObject({ key, value: score }))
    .max(12)
    .optional(),
  sources: z
    .array(source)
    .max(3)
    .optional()
    .describe("New background, class and species compendium items. Omit already owned categories."),
});
export const reviewInput = z
  .strictObject({
    subjectUuid: z.string().regex(/^Actor\.[a-zA-Z0-9_-]+$/),
    expectedRevision: amount.describe("Current character revision from inspect_actor. Refresh after each edit."),
    phase: z.enum(["plan", "verify"]),
    goals: z.array(goal).min(1).max(60).describe("Independent end-state goals. Preserve these for verification."),
    proposal: proposal.optional().describe("Plan only. Omit in verify mode."),
  })
  .refine((i) => i.phase === "plan" || !i.proposal, "Verify reads only saved state. Remove the proposal.");

const step = z.strictObject({
  advancementId: id,
  type: z.string(),
  level: amount,
  handling: z.enum(["automatic_grant", "ability_choice", "native_review"]),
  grants: z.array(z.string()).optional(),
  points: amount.optional(),
  cap: amount.optional(),
  locked: z.array(key).optional(),
  fixed: z.array(assignment).optional(),
  proposed: z.array(assignment).optional(),
});
const observation = z.union([
  z.number(),
  z.strictObject({
    uuid: z.string(),
    type: z.string(),
    levels: z.number().optional(),
    quantity: z.number().optional(),
    equipped: z.boolean().optional(),
    prepared: z.boolean().optional(),
  }),
]);
const check = z.strictObject({
  goal,
  observed: observation.optional(),
  base: z.number().optional(),
  projected: z.number().optional(),
  outcome: z.enum(["predicted_match", "predicted_difference", "matched", "different", "unverified"]),
  reason: z.string().optional(),
});
export const reviewOutput = z.strictObject({
  subjectUuid: z.string(),
  revision: amount,
  phase: z.enum(["plan", "verify"]),
  advancementOpen: z.boolean(),
  sources: z.array(z.strictObject({ sourceUuid, type: z.string(), levels: level.optional(), steps: z.array(step) })),
  checks: z.array(check).min(1),
  verified: z.boolean(),
  limits: z.array(z.string()),
});
export type Review = z.infer<typeof reviewInput>;
export type ReviewResult = z.infer<typeof reviewOutput>;
