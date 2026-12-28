import { z } from "zod";
import type { Contract, Operation } from "../../shared/systems.js";

export const id = "dungeon-crawler-carl";
export const stats = ["strength", "intelligence", "constitution", "dexterity", "charisma"] as const;
const stat = z.enum(stats),
  worldActor = z.string().regex(/^Actor\.[\w-]+$/);
const text = z
  .string()
  .trim()
  .min(1)
  .max(96)
  .regex(/^[^<>\n\r]+$/);
const subject = {
  subjectUuid: z.string().regex(/^(Actor\.[\w-]+|Scene\.[\w-]+\.Token\.[\w-]+)$/),
  expectedRevision: z.string().min(1),
};
const message = z.string().regex(/^ChatMessage\.[\w-]+$/);
const audience = z.enum(["public", "gm"]);
const rank = z.int().min(0).max(20),
  bounded = z.int().min(0).max(300);
const trait = z.int().min(1).max(500);
const common = {
  level: trait,
  floor: trait,
  armor: bounded,
  stats: z.strictObject({
    strength: trait,
    intelligence: trait,
    constitution: trait,
    dexterity: trait,
    charisma: trait,
  }),
};
export const setup = z.strictObject({
  ...subject,
  build: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("pc"), ...common }),
    z.strictObject({ type: z.literal("mob"), ...common, mobWhisper: z.boolean() }),
    z.strictObject({
      type: z.literal("vehicle"),
      driverUuid: worldActor,
      speed: z.int().min(0).max(4),
      armor: bounded,
      drivingTarget: z.int().min(1).max(4),
    }),
  ]),
});
export const contents = z
  .array(
    z.strictObject({
      name: text,
      uuid: z
        .string()
        .regex(/^Item\.[\w-]+$/)
        .optional(),
    }),
  )
  .min(1)
  .max(16);
export const itemInput = z.strictObject({
  releaseContents: z
    .literal(true)
    .optional()
    .describe("Required before putting a reward directly on a sheet. Its contents become visible."),
  name: text,
  img: z.string().regex(/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpg|svg)$/),
  owner: z.strictObject(subject).optional().describe("Omit to prepare a world Item."),
  item: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("gear") }),
    z.strictObject({
      type: z.literal("skill"),
      rank,
      stat,
      mark: z.boolean(),
      checkType: z.enum(["opposed", "unopposed", "evade"]),
    }),
    z.strictObject({
      type: z.literal("attack"),
      stat,
      rank,
      die: z.string().regex(/^(?:[1-9]|1[0-9]|20)d(?:4|6|8|10|12|20)$/),
      damageBonus: bounded,
      damageType: text,
    }),
    z.strictObject({ type: z.literal("achievement"), contents }),
    z.strictObject({
      type: z.literal("lootBox"),
      tier: z.enum(["bronze", "silver", "gold", "platinum", "legendary", "celestial"]),
      contents,
    }),
  ]),
});
const itemUuid = z.string().min(1);
const opposition = z
  .strictObject({ ...subject, stat })
  .describe(
    "Exact reviewed opponent and defending stat. The crawler rolls once against 10 + defending modifier + crawler floor.",
  );
const check = {
  chase: z
    .boolean()
    .optional()
    .describe("For an opposed pursuit leg, include both current Move bonuses. Do not add Move again."),
  advantage: z.int().min(0).max(100).optional().describe("Count external sources before cancellation."),
  disadvantage: z.int().min(0).max(100).optional().describe("Exclude the automatic untrained penalty."),
  modifier: z.int().min(-1000).max(1000).optional().describe("Net situational bonus or penalty."),
  withholdOutcome: z
    .boolean()
    .optional()
    .describe("Post dice without difficulty or grade until the player decides on AI Favor."),
  opponent: opposition.optional(),
  difficulty: z.int().min(1).max(1000).optional().describe("Optional GM difficulty for checks without an opponent."),
};
const vehicle = {
  driverUuid: worldActor,
  advantage: check.advantage,
  disadvantage: check.disadvantage,
  move: z
    .int()
    .min(0)
    .max(1000)
    .optional()
    .describe("GM-confirmed current Move in feet. Never substitute the sheet Speed rating."),
  nativeRules: z
    .literal(true)
    .optional()
    .describe("Only when explicitly choosing the alternate native sheet vehicle formulas."),
};
export const maneuvers = ["accelerate", "stop", "longhaul"] as const;
export const roll = z.strictObject({
  ...subject,
  audience,
  action: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("skill"), itemUuid, ...check }),
    z.strictObject({ kind: z.literal("stat"), stat, ...check }),
    z.strictObject({ kind: z.literal("untrained"), name: text, stat, ...check }),
    z.strictObject({ kind: z.enum(["attack", "damage"]), itemUuid }),
    z.strictObject({
      kind: z.literal("drive"),
      ...vehicle,
      difficulty: check.difficulty,
      maneuver: z
        .enum(maneuvers)
        .optional()
        .describe("Specify the intended maneuver. Omission uses the reviewed sheet setting."),
    }),
    z.strictObject({ kind: z.literal("race"), ...vehicle }),
    z.strictObject({ kind: z.literal("ram"), ...vehicle, targetEvade: z.int().positive().max(1000).optional() }),
    z.strictObject({
      kind: z.literal("ramDamage"),
      driverUuid: worldActor,
      move: z.int().positive().max(1000),
      confirmedHit: z.literal(true),
      ramMessageUuid: message.optional().describe("Original core ram card. Verify hit, driver and Move separately."),
    }),
  ]),
});
const portion = z.strictObject({
  type: text,
  resistant: z.boolean().optional(),
  vulnerable: z.boolean().optional(),
  immune: z.boolean().optional(),
});
const packet = {
  points: z.int().positive().max(100000),
  portions: z.array(portion).min(1).max(12).describe("Distinct, equal damage types with GM-confirmed defenses."),
  divisor: z
    .union([z.literal(1), z.literal(2), z.literal(4)])
    .optional()
    .describe("Area or splash reduction before DR."),
};
const hit = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("hit"), ...packet }),
  z.strictObject({ kind: z.literal("debuff"), ...packet }),
]);
export const preview = z.strictObject({ ...subject, preview: hit });
const previewOutput = z.object({
  subjectUuid: z.string(),
  before: z.int(),
  after: z.int(),
  incoming: z.int(),
  absorbed: z.int(),
  effective: z.int(),
  pointsPerSlot: z.int(),
  parts: z.array(z.object({ type: z.string(), share: z.int(), points: z.int(), immune: z.boolean() })),
  needsConCheck: z.boolean(),
});
const reviewed = {
  ...packet,
  eventId: z.string().uuid().toLowerCase().describe("One random UUID per hit or tick. Reuse for reconciliation only."),
  expectedAfter: z.int().nonnegative().describe("Reviewed slot result from preview_carl_damage."),
};
export const health = z.strictObject({
  ...subject,
  change: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("hit"), ...reviewed }),
    z.strictObject({ kind: z.literal("debuff"), ...reviewed, failedConCheck: z.literal(true).optional() }),
    z.strictObject({
      kind: z.literal("damage"),
      nativeVehicle: z.literal(true).optional(),
      points: z.int().positive().max(100000),
    }),
    z.strictObject({
      kind: z.literal("heal"),
      nativeVehicle: z.literal(true).optional(),
      slots: z.int().positive().max(1000),
    }),
  ]),
});
export const reward = z.strictObject({
  ...subject,
  itemUuid: z.string().min(1),
  step: z.enum(["claim", "open"]),
  releaseContents: z
    .literal(true)
    .optional()
    .describe("Required for claim. The new owner may immediately inspect every linked box and its contents."),
  gmConfirmed: z
    .literal(true)
    .describe("Confirm award eligibility for a claim, or current saferoom access for opening."),
});
export const advancement = z.strictObject({
  ...subject,
  checkpoint: z.enum(["session", "floor"]),
  gmConfirmed: z.literal(true),
  audience,
});
const checks = {
  preparation: "Prepare the character or item on its native sheet.",
  checks: "Roll from the native sheet.",
  vehicles: "Use the vehicle sheet.",
  health: "Use Health Bar controls.",
  rewards: "Review rewards in Foundry.",
  advancement: "Review marks and floor eligibility in Foundry.",
};
const op = (
  tool: string,
  feature: keyof typeof checks,
  input: z.ZodObject,
  description: string,
  output: z.ZodObject,
  publicCard = false,
): Operation => ({
  id: id + "." + tool,
  tool,
  revision: ["create_carl_item", "advance_carl_actor", "change_carl_health", "resolve_carl_reward"].includes(tool)
    ? 2
    : 1,
  readOnly: false,
  eligibility: true,
  input,
  output,
  description,
  requiresAny: [feature],
  audience: publicCard ? "Explicit GM or public, matching Foundry." : "GM action. Sheet changes visible to readers.",
});
const ref = z.string().min(1);
const action = op(
  "roll_carl_action",
  "checks",
  roll,
  "Roll a native stat, untrained (disadvantage), owned skill, standalone attack, damage, driving, ram or race card. Supply opponent for opposed checks and maneuver for driving. Clear targets first. Vehicles use core rules and current Move in feet. Confirm targetEvade for ram and roll ramDamage only after a hit. Marks eligible public trained crawler skills. Review private marks separately. Withhold outcomes for Favor decisions. No automatic damage.",
  z.object({
    messageUuid: ref,
    ramMessageUuid: message.optional(),
    subjectUuid: ref,
    rolls: z.array(z.object({ formula: ref, total: z.number() })),
    check: z
      .object({
        type: z.enum(["opposed", "unopposed", "stat"]),
        difficulty: z.int(),
        floor: z.int(),
        natural: z.int(),
        outcomeWithheld: z.literal(true).optional(),
        chase: z.object({ chaser: z.int(), quarry: z.int() }).optional(),
        degree: ref,
        opponent: z.object({ subjectUuid: ref, stat, modifier: z.int() }).optional(),
      })
      .optional(),
    vehicle: z
      .object({
        rules: z.literal("core"),
        driverUuid: worldActor,
        move: z.int().optional(),
        difficulty: z.int().optional(),
        ramDice: z.int().optional(),
        moveBonus: z.int().optional(),
      })
      .optional(),
    advancementMark: z.enum(["recorded", "alreadyMarked", "review", "unknown"]).optional(),
    driving: z.object({ maneuver: z.enum(maneuvers), driverUuid: worldActor, difficulty: z.int() }).optional(),
  }),
  true,
);
action.revision = 3;
action.progress = (result) => {
  const check = result.check as { natural: number; outcomeWithheld?: boolean } | undefined;
  const unknown = result.advancementMark === "unknown";
  const pending = check?.outcomeWithheld && check.natural !== 1;
  const instruction = "Confirm AI Favor eligibility and ask the owner before announcing the outcome.";
  return {
    status: unknown ? "unknown" : pending ? "pending" : "complete",
    completedSteps: ["roll"],
    remainingSteps: [
      ...(unknown ? ["Inspect the skill mark against the posted card. Do not repeat the original roll."] : []),
      ...(pending ? [instruction] : []),
    ],
    pendingSteps: pending
      ? [{ id: "ai_favor", sourceUuid: String(result.messageUuid), decisionMaker: "player", instruction }]
      : [],
  };
};
action.capabilityFor = (i) => ("driverUuid" in (i.action as object) ? "vehicles" : "checks");
export const contract: Contract = {
  id,
  guide: id,
  version: "1.2.0",
  api: 2,
  compatibility(version, foundry) {
    if (!/^14\.[1-9]\d*$/.test(foundry)) return;
    if (version === "2.0.0") return foundry === "14.371" ? "verified" : "compatible";
    if (/^2\.\d+\.\d+$/.test(version)) return "provisional";
  },
  tested: "Foundry 14.371 • Dungeon Crawler Carl 2.0.0",
  checks,
  features: Object.keys(checks),
  dependencies: { vehicles: ["checks"] },
  itemOptions: z.strictObject({
    releaseContents: z.literal(true).describe("Confirm all sheet readers may see this reward and its contents."),
  }),
  profileLabel: () => "Dungeon Crawler Carl",
  operations: [
    op(
      "configure_carl_actor",
      "preparation",
      setup,
      "Set base stats and armor on a crawler or mob, or assign the driver on an empty vehicle. Inspect the exact sheet first.",
      z.object({ subjectUuid: ref, revision: ref }),
    ),
    op(
      "create_carl_item",
      "preparation",
      itemInput,
      "Prepare one world Item or owned inventory entry, including validated skills, attacks and linked rewards. Reject duplicate names.",
      z.object({ itemUuid: ref }),
    ),
    action,
    {
      id: id + ".inspect_carl_card", tool: "inspect_carl_card", revision: 1, readOnly: true, requiresAny: ["checks"],
      audience: "GM only via MCP",
      input: z.strictObject({ subjectUuid: subject.subjectUuid, messageUuid: message,
        replacementUuid: message.optional().describe("GM-selected candidate only. No native reroll link.") })
        .refine(i => i.messageUuid !== i.replacementUuid, "Choose two different cards."),
      output: z.looseObject({ subjectUuid: ref, cards: z.array(z.looseObject({ messageUuid: message })).min(1).max(2) }),
      description: "Inspect exact Carl cards, current Favor, counters and marks privately. Verify replacement and spending with the owner. No automatic decision."
    },
    {
      id: id + ".preview_carl_damage",
      tool: "preview_carl_damage",
      revision: 1,
      readOnly: true,
      input: preview,
      output: previewOutput,
      requiresAny: ["health"],
      audience: "GM only via MCP",
      description:
        "Preview a single typed hit or end-of-round debuff against the inspected subject. Debuffs bypass ordinary DR. Resolve any required Constitution check before applying.",
    },
    op(
      "change_carl_health",
      "health",
      health,
      "Apply one plain damage amount in points, heal whole slots, or use the same typed hit/debuff, subject revision and expectedAfter from preview_carl_damage with a unique eventId.",
      z.object({ subjectUuid: ref, before: z.number(), after: z.number() }),
    ),
    op(
      "resolve_carl_reward",
      "rewards",
      reward,
      "Claim only when the owner may see all contents (releaseContents), then open separately in a confirmed saferoom. Verify inventory after any interruption.",
      z.object({ itemUuid: ref, grants: z.array(ref) }),
    ),
    op(
      "advance_carl_actor",
      "advancement",
      advancement,
      "Run one confirmed native end-session or end-floor checkpoint for an independent crawler. This also changes a counter. Check marked skills and timing first.",
      z.object({ subjectUuid: ref, counter: z.number(), messageUuid: message.nullable(), rolls: z.record(z.string(), z.number()) }),
      true,
    ),
  ],
};
