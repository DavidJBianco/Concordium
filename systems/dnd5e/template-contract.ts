import { z } from "zod";
import type { Data, Progress } from "../../shared/systems.js";

const id = z.string().min(1);
const token = z.string().regex(/^Scene\.[^.]+\.Token\.[^.]+$/);
const group = z
  .array(token)
  .max(100)
  .default([])
  .refine((ids) => new Set(ids).size === ids.length, "Duplicate token");
export const previewInput = z.strictObject({
  subjectUuid: token,
  itemUuid: id,
  activityId: id,
  spellSlot: id,
  audience: z.enum(["self", "gm", "public"]).default("self").describe("Card only. The Region is visible to players."),
  placement: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("point"), x: z.number(), y: z.number() }),
    z.strictObject({
      kind: z.literal("relative"),
      tokenUuid: token,
      behindFeet: z.number().nonnegative().default(0).describe("From token center directly away from the caster."),
    }),
    z.strictObject({ kind: z.literal("optimize") }),
  ]),
  prefer: group.describe("Maximize hits among these tokens."),
  require: group.describe("Every one must be affected."),
  spare: group.describe(
    "Keep unharmed. Default for allies to spare. Automatically consider Sculpt Spells if eligible, otherwise keep outside.",
  ),
  avoid: group.describe("Strictly outside the template, even when protection is possible."),
  protect: group.describe("Require these creatures inside with Sculpt Spells. Use spare for ordinary harm avoidance."),
});
const report = z.object({
  planId: id,
  subjectUuid: token,
  sceneUuid: id,
  levelId: id,
  itemUuid: id,
  activityId: id,
  spellSlot: id,
  center: z.object({ x: z.number(), y: z.number() }),
  radius: z.number(),
  distance: z.number(),
  range: z.number(),
  inside: z.array(token),
  affected: z.array(token),
  protected: z.array(token),
  collateral: z.array(token),
  hits: z.number(),
  tested: z.number(),
});
const instruction =
  "Use the linked card for affected creatures only. Sculpted creatures automatically save and take zero damage. Verify recipients before applying damage.";
export const templateOperations = [
  {
    id: "dnd5e.preview_template",
    tool: "preview_template",
    revision: 1,
    requiresAny: ["area_templates"],
    readOnly: true,
    audience: "GM only via MCP",
    input: previewInput,
    output: report.passthrough(),
    description:
      "Preview a D&D5e Fireball-style sphere without casting. Use exact scene pixels, a token offset, or search square centers and corners. Resolve names to UUIDs. Use spare to avoid harm with automatic Sculpt Spells, avoid for strict geometric exclusion. Review all affected and protected creatures before cast_template. Omit location by using use_activity for manual placement.",
  },
  {
    id: "dnd5e.cast_template",
    tool: "cast_template",
    revision: 1,
    requiresAny: ["area_templates"],
    eligibility: true,
    readOnly: false,
    audience: "Visible Region. Card audience as reviewed.",
    input: z.strictObject({
      subjectUuid: token,
      planId: id,
      confirmSight: z
        .boolean()
        .optional()
        .describe("Required for Sculpt Spells. Confirm the caster sees every protected creature."),
    }),
    output: z.looseObject({ status: z.enum(["used", "unknown"]), planId: id }),
    description:
      "Spend a slot once and place a reviewed sphere on the active map. Review preview_template first. No automatic damage. Inspect unknown outcomes before any further action.",
    progress(result: Data): Progress {
      const steps = result.messageUuid ? ["usage_card"] : [];
      if (result.status !== "used" || !result.regionUuid || !result.messageUuid)
        return {
          status: "unknown",
          completedSteps: steps,
          remainingSteps: ["Inspect card, slots and map before continuing. Do not recast."],
        };
      return {
        status: "pending",
        completedSteps: [...steps, "template"],
        remainingSteps: [instruction],
        pendingSteps: [
          { id: "linked_saves", sourceUuid: String(result.messageUuid), decisionMaker: "gm", instruction },
        ],
      };
    },
  },
] as const;
