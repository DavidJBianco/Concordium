import { z } from "zod";
import type { Contract, Progress, Data } from "../../shared/systems.js";

export const difficulties = ["regular", "hard", "extreme"] as const;
const messageUuid = z.string().regex(/^ChatMessage\.[\w-]+$/);
export const checkInput = z.strictObject({
  subjectUuid: z.string().min(1).describe("World Actor or exact Token UUID"),
  skillUuid: z.string().min(1).describe("Existing owned skill UUID from inspect_actor"),
  expectedValue: z.number().int().min(0),
  difficulty: z.enum(difficulties),
  poolModifier: z
    .number()
    .int()
    .min(-2)
    .max(2)
    .describe("Bonus dice positive, penalty negative. Zero uses any native skill modifier."),
  mode: z.enum(["roll", "prompt"]),
  audience: z.enum(["public", "gm"]),
});
export type CheckInput = z.infer<typeof checkInput>;
const participant = checkInput.pick({ subjectUuid: true, skillUuid: true, expectedValue: true });
export const opposedInput = z.strictObject({ first: participant, second: participant, audience: z.literal("public") });
export const aidInput = z.strictObject({
  messageUuid,
  expectedRevision: z.string().min(1),
  healerUuid: z.string().min(1),
  patientUuid: z.string().min(1),
  expectedHP: z.number().int().positive(),
  keeperConfirmed: z
    .literal(true)
    .describe("Keeper confirms this injury is eligible and has not already received First Aid."),
});
export type OpposedInput = z.infer<typeof opposedInput>;
export type AidInput = z.infer<typeof aidInput>;
const results = z.object({
  messageUuid,
  kind: z.enum(["CoC7Check", "CoC7ChatOpposedMessage", "CoC7ChatCombatMelee", "CoC7SanCheckCard"]),
  revision: z.string(),
  firstAidReserved: z.boolean().optional(),
  melee: z
    .object({
      role: z.enum(["attacker", "defender"]),
      checkRevealed: z.boolean(),
      counterpartUuid: messageUuid.nullable(),
      noResponse: z.boolean(),
      responded: z.boolean(),
    })
    .optional(),
  sanity: z
    .object({
      reason: z.string().nullable(),
      loss: z.number().nullable(),
      applied: z.boolean(),
      intelligenceRequired: z.boolean(),
      next: z.enum([
        "roll",
        "involuntary_action",
        "roll_loss",
        "apply_loss",
        "intelligence",
        "keeper_review",
        "complete",
      ]),
    })
    .optional(),
  whisper: z.array(z.string()),
  blind: z.boolean(),
  pending: z.boolean(),
  combat: z.boolean(),
  participants: z
    .array(
      z.object({
        actorUuid: z.string(),
        key: z.string().nullable(),
        threshold: z.number().nullable(),
        modifier: z.number(),
        difficulty: z.string(),
        rolled: z.boolean(),
        total: z.number().nullable(),
        grade: z.enum(["critical", "extreme", "hard", "regular", "failure", "fumble"]).nullable(),
        passed: z.boolean().nullable(),
        pushed: z.boolean(),
        luckSpent: z.number(),
      }),
    )
    .min(1),
});
export type CardParticipant = z.infer<typeof results>["participants"][number];
function progress(result: Data): Progress {
  if (!result.pending) return { status: "complete", completedSteps: ["roll"], remainingSteps: [] };
  const instruction = "Wait for the player to use this native card, then inspect_coc7_card. Do not roll again.";
  return {
    status: "pending",
    completedSteps: ["prompt"],
    remainingSteps: [instruction],
    pendingSteps: [{ id: "player_roll", sourceUuid: String(result.messageUuid), decisionMaker: "player", instruction }],
  };
}
export const contract = {
  id: "CoC7",
  guide: "CoC7",
  version: "0.2.0",
  api: 2,
  compatibility(version: string, foundry: string) {
    if (!/^14\.[1-9]\d*$/.test(foundry)) return;
    if (["9.2", "8.18"].includes(version)) return foundry === "14.371" ? "verified" : "compatible";
    if (/^(8|9)\.[0-9]+(?:\.[0-9]+)?$/.test(version)) return "provisional";
  },
  tested: "Foundry 14.371 with CoC7 9.2 and 8.18",
  features: ["percentile_cards", "skill_checks", "opposed", "first_aid"],
  profileLabel: (p: Data) => "CoC7 · " + (p.pulp ? "Pulp" : "standard") + " · " + p.era,
  checks: {
    opposed: "Start the contest in Foundry.",
    first_aid: "Resolve First Aid in Foundry.",
    percentile_cards: "Use the native CoC7 card.",
    skill_checks: "Use the investigator's native skill sheet.",
  },
  dependencies: { opposed: ["percentile_cards"], first_aid: ["percentile_cards"], skill_checks: ["percentile_cards"] },
  operations: [
    {
      id: "CoC7.inspect_coc7_card",
      tool: "inspect_coc7_card",
      input: z.strictObject({ messageUuid }),
      output: results,
      revision: 1,
      readOnly: true,
      requiresAny: ["percentile_cards"],
      audience: "Keeper only via MCP",
      description:
        "Read a native card. Keep unrevealed melee checks private even in public chat. Compare revisions after Luck or a push. Resolve Sanity decisions in native controls.",
    },
    {
      id: "CoC7.check_coc7_skill",
      tool: "check_coc7_skill",
      input: checkInput,
      output: results,
      eligibility: true,
      progress,
      revision: 1,
      readOnly: false,
      requiresAny: ["skill_checks"],
      audience: "Explicit public or GM. Player prompts are public.",
      description:
        "Make one authorized native check or post a player standby card with an existing skill. Match Keeper standby and core chat mode. May mark development. Never use to push or repeat a pending roll.",
    },
    {
      id: "CoC7.start_coc7_opposed",
      tool: "start_coc7_opposed",
      revision: 1,
      readOnly: false,
      eligibility: true,
      input: opposedInput,
      output: results,
      requiresAny: ["opposed"],
      audience: "Public only",
      description:
        "Post one public opposed card for two distinct owned noncombat skills at regular difficulty. Participants roll in Foundry. Inspect the same card before adjudication.",
      progress(result: Data): Progress {
        const instruction =
          "Recheck player presence before starting in Foundry. The native start rolls for absent owners. Resolve each side, then inspect this card for Keeper adjudication.";
        return {
          status: "pending",
          completedSteps: ["card"],
          remainingSteps: [instruction],
          pendingSteps: [
            { id: "contest", sourceUuid: String(result.messageUuid), decisionMaker: "participant", instruction },
          ],
        };
      },
    },
    {
      id: "CoC7.apply_coc7_first_aid",
      tool: "apply_coc7_first_aid",
      revision: 1,
      readOnly: false,
      eligibility: true,
      input: aidInput,
      output: z.object({
        messageUuid,
        patientUuid: z.string(),
        healerUuid: z.string(),
        before: z.number(),
        after: z.number(),
      }),
      requiresAny: ["first_aid"],
      audience: "Keeper authorizes. Updates the patient and reserves the source card.",
      description:
        "Restore one HP once after a verified ordinary successful First Aid check. Requires an eligible conscious patient and explicit Keeper confirmation of injury and timing. Inspect card and patient before retrying.",
    },
  ],
} as const satisfies Contract;
