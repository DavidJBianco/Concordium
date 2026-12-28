import { z } from "zod";
import type { Operation } from "../../shared/systems.js";

const messageUuid = z.string().regex(/^ChatMessage\.[\w-]+$/);
const step = z.enum(["initial", "apply", "repeat", "release", "finish"]);
export const reviewSaves = z.strictObject({ messageUuid });
export const resolveSave = z.strictObject({
  messageUuid,
  step,
  targetUuid: z
    .string()
    .regex(/^Scene\.[^.]+\.Token\.[^.]+$/)
    .optional(),
  expected: z.string().min(1).describe("Exact review value from inspect_save_card. Refresh after every change."),
});
const output = z.looseObject({
  messageUuid,
  expected: z.string(),
  targets: z.array(
    z.looseObject({
      tokenUuid: z.string(),
      saves: z.array(z.looseObject({ messageUuid, total: z.number() })),
      next: step.nullable(),
    }),
  ),
});
const inspection = z.looseObject({ messageUuid, inspectionOnly: z.literal(true), casterUuid: z.string(),
  targets: z.array(z.looseObject({ tokenUuid: z.string() })), attacks: z.array(z.object({ messageUuid })),
  damage: z.array(z.object({ messageUuid })) });
export const saveOperations = [
  {
    id: "dnd5e.inspect_activity_card", tool: "inspect_activity_card", revision: 1,
    input: reviewSaves, output: inspection, requiresAny: ["target_cards"], readOnly: true,
    audience: "GM only via MCP",
    description: "Read one original usage card, linked attacks, saves, damage rolls and current message-linked effects. Never infers applied damage or authorizes follow-up."
  },
  {
    id: "dnd5e.inspect_save_card",
    tool: "inspect_save_card",
    input: reviewSaves,
    output: z.union([output, inspection]),
    revision: 1,
    requiresAny: ["save_followup"],
    readOnly: true,
    audience: "GM only via MCP",
    description:
      "Inspect linked saves for a D&D5e usage card. Only Hold Person returns an expected value for follow-up. Other saves are inspectionOnly.",
  },
  {
    id: "dnd5e.resolve_save_step",
    tool: "resolve_save_step",
    input: resolveSave,
    output,
    revision: 1,
    requiresAny: ["save_followup"],
    readOnly: false,
    audience: "Saves use the card audience. Effects are visible on sheets.",
    description:
      "Perform one GM-approved Hold Person step on a reviewed target. Use repeat only at the target’s turn end. Use finish without a target to end unused concentration. Never advances combat.",
  },
] as const satisfies readonly Operation[];
