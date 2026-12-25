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
export const saveOperations = [
  {
    id: "dnd5e.inspect_save_card",
    tool: "inspect_save_card",
    input: reviewSaves,
    output,
    revision: 1,
    requiresAny: ["save_followup"],
    readOnly: true,
    audience: "GM only via MCP",
    description:
      "Inspect a D&D5e Hold Person card, its exact targets, linked saves, current turn and remaining effects. Review again after an interruption.",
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
