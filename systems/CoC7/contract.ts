import { obstacle, obstacleSnapshot } from "./obstacle-contract.js";
import { preflightOperation } from "./preflight-contract.js";
import { constitution } from "./constitution-contract.js";
import { chaseOperation } from "./chase-contract.js";
import { damage, ranged } from "./combat-contract.js";
import { z } from "zod";
import type { Contract, Progress, Data } from "../../shared/systems.js";

export const pulpSettings = [
  "pulpRuleArchetype",
  "pulpRuleDevelopmentRollLuck",
  "pulpRuleDoubleMaxHealth",
  "pulpRuleFasterRecovery",
  "pulpRuleIgnoreAgePenalties",
  "pulpRuleIgnoreMajorWounds",
  "pulpRuleLuckAvoidDeath",
  "pulpRuleLuckHalfSanityLoss",
  "pulpRuleLuckHeal",
  "pulpRuleLuckLookOutMaster",
  "pulpRuleLuckMalfunction",
  "pulpRuleLuckSecondAttack",
  "pulpRuleLuckUnconsciousness",
  "pulpRuleOrganization",
  "pulpRuleTalents",
];

function profileLabel(p: Data) {
  const count = Array.isArray(p.pulpRulesEnabled) ? p.pulpRulesEnabled.length : 0;
  const variant = p.pulp && count === pulpSettings.length ? "Pulp" : p.pulp || count ? "mixed Pulp" : "standard";
  const unknown = typeof p.pulp !== "boolean" || (Array.isArray(p.pulpRulesUnknown) && p.pulpRulesUnknown.length > 0);
  const era = ["standard", "modern", "modernPulp", "pulp"].includes(String(p.era)) ? p.era : "other era";
  return "CoC7 · " + (unknown ? "Pulp unknown" : variant) + " · " + era;
}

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
export const attributeInput = checkInput.omit({ skillUuid: true }).extend({
  attribute: z
    .enum(["str", "con", "siz", "dex", "app", "int", "pow", "edu", "lck"])
    .describe("Use edu for Know, int for Idea or reasoning and lck for Luck. Sanity requires a witness card."),
});
export type AttributeInput = z.infer<typeof attributeInput>;
const participant = checkInput.pick({ subjectUuid: true, skillUuid: true, expectedValue: true });
export const opposedInput = z.strictObject({ first: participant, second: participant, audience: z.literal("public") });
export const aidInput = z.strictObject({
  messageUuid,
  expectedRevision: z.string().min(1),
  healerUuid: z.string().min(1),
  patientUuid: z.string().min(1),
  expectedHP: z.number().int().positive("Use native emergency care at zero HP."),
  keeperConfirmed: z
    .literal(true)
    .describe("Keeper has checked the time window and verified no healer has treated this same injury on any card."),
});
export type OpposedInput = z.infer<typeof opposedInput>;
export type AidInput = z.infer<typeof aidInput>;
const results = z.object({
  messageUuid,
  kind: z.enum([
    "CoC7Check",
    "CoC7ConCheck",
    "CoC7ChatCombinedMessage",
    "CoC7ChatOpposedMessage",
    "CoC7ChatCombatMelee",
    "CoC7ChatCombatRanged",
    "CoC7ChatDamage",
    "CoC7ChatChaseObstacle",
    "CoC7SanCheckCard",
  ]),
  revision: z.string(),
  obstacle: obstacle.optional(),
  warnings: z.array(z.string()).optional(),
  firstAidReserved: z.boolean().optional(),
  opposed: z
    .object({
      pools: z.array(z.object({ actorUuid: z.string(), labels: z.array(z.string()), modifier: z.number() })),
      instruction: z.string(),
    })
    .optional(),
  combined: z.object({ mode: z.enum(["all", "any"]).nullable(), passed: z.boolean().nullable() }).optional(),
  constitution: constitution.optional(),
  damage: damage.optional(),
  ranged: ranged.optional(),
  melee: z
    .object({
      role: z.enum(["attacker", "defender"]),
      checkRevealed: z.boolean(),
      counterpartUuid: messageUuid.nullable(),
      damageMessageUuid: messageUuid.nullable(),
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
      fixedLoss: z.boolean(),
      temporary: z.boolean(),
      indefinite: z.boolean(),
      permanent: z.boolean(),
      previouslyInsane: z.boolean(),
      repressed: z.boolean(),
      immuneInBout: z.boolean(),
      exposureLimitReached: z.boolean(),
      reviewMythos: z.boolean(),
      mythosGained: z.number().nullable(),
      bout: z
        .object({
          mode: z.enum(["real_time", "summary"]).nullable(),
          duration: z.number().nullable(),
          over: z.boolean(),
        })
        .nullable(),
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
  participants: z.array(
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
  ),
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
  version: "0.3.0",
  api: 2,
  compatibility(version: string, foundry: string) {
    if (!/^14\.[1-9]\d*$/.test(foundry)) return;
    if (["9.2", "8.18"].includes(version)) return foundry === "14.371" ? "verified" : "compatible";
    if (/^(8|9)\.[0-9]+(?:\.[0-9]+)?$/.test(version)) return "provisional";
  },
  tested: "Foundry 14.371 with CoC7 9.2 and 8.18",
  features: ["percentile_cards", "skill_checks", "attribute_checks", "opposed", "first_aid", "chases", "preflight"],
  profileLabel,
  checks: {
    preflight: "Review the native audience and spell inventory in Foundry.",
    chases: "Review the native Chase Item.",
    opposed: "Start the contest in Foundry.",
    first_aid: "Resolve First Aid in Foundry.",
    percentile_cards: "Use the native CoC7 card.",
    attribute_checks: "Use the native characteristic or Luck on the sheet.",
    skill_checks: "Use the investigator's native skill sheet.",
  },
  dependencies: {
    attribute_checks: ["percentile_cards"],
    opposed: ["percentile_cards"],
    first_aid: ["percentile_cards"],
    skill_checks: ["percentile_cards"],
  },
  operations: [
    preflightOperation,
    chaseOperation,
    {
      id: "CoC7.inspect_coc7_card",
      tool: "inspect_coc7_card",
      input: z.strictObject({
        messageUuid,
        priorObstaclePageUuid: z.string().regex(/^JournalEntry\.[\w-]+\.JournalEntryPage\.[\w-]+$/).optional()
          .describe("Private journal page containing the resolved checkpointMarkdown for this closed obstacle, instead of priorObstacle."),
        priorObstacle: obstacleSnapshot
          .optional()
          .describe(
            "The original resolved obstacle snapshot, before native validation. Use on that same closed card only.",
          ),
      }).refine(i => !(i.priorObstacle && i.priorObstaclePageUuid), "Choose one prior observation."),
      output: results,
      revision: 1,
      readOnly: true,
      requiresAny: ["percentile_cards"],
      audience: "Keeper only via MCP",
      description:
        "Read a native check, combined or opposed roll, Sanity, CON, melee, ranged, damage or chase obstacle card. Pause on warnings and compare the sheet. Keep concealed checks private. Compare revisions after Luck or a push. Verify actual sheet changes before continuing.",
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
      id: "CoC7.check_coc7_attribute",
      tool: "check_coc7_attribute",
      input: attributeInput,
      output: results,
      eligibility: true,
      progress,
      revision: 1,
      readOnly: false,
      requiresAny: ["attribute_checks"],
      audience: "Explicit public or GM. Player prompts are public.",
      description:
        "Request one native characteristic or Luck check with the reviewed score. Use owner prompts for players on standby. Never substitute a roll or use for Sanity.",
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
        "Restore one HP once after a verified ordinary successful First Aid check. Requires an eligible conscious patient and explicit Keeper confirmation of injury and timing. Reserves only this card. Verify other healers and the injury record separately.",
    },
  ],
} as const satisfies Contract;
