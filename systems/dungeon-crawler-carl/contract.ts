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
  opponent: opposition.optional(),
  difficulty: z.int().min(1).max(1000).optional().describe("Optional GM difficulty for checks without an opponent."),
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
      driverUuid: worldActor,
      maneuver: z
        .enum(maneuvers)
        .optional()
        .describe("Specify the intended maneuver. Omission uses the reviewed sheet setting."),
    }),
    z.strictObject({ kind: z.enum(["race", "ram"]), driverUuid: worldActor }),
  ]),
});
export const health = z.strictObject({
  ...subject,
  change: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("damage"), points: z.int().positive().max(100000) }),
    z.strictObject({ kind: z.literal("heal"), slots: z.int().positive().max(1000) }),
  ]),
});
export const reward = z.strictObject({
  ...subject,
  itemUuid: z.string().min(1),
  step: z.enum(["claim", "open"]),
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
  revision: 1,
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
  "Roll a native stat, untrained (disadvantage), owned skill, standalone attack, damage, driving, ram or race card. Supply opponent for opposed checks and maneuver for driving. Clear targets first. No automatic damage.",
  z.object({
    messageUuid: ref,
    subjectUuid: ref,
    rolls: z.array(z.object({ formula: ref, total: z.number() })),
    check: z
      .object({
        type: z.enum(["opposed", "unopposed", "stat"]),
        difficulty: z.int(),
        floor: z.int(),
        natural: z.int(),
        degree: ref,
        opponent: z.object({ subjectUuid: ref, stat, modifier: z.int() }).optional(),
      })
      .optional(),
    driving: z.object({ maneuver: z.enum(maneuvers), driverUuid: worldActor, difficulty: z.int() }).optional(),
  }),
  true,
);
action.revision = 2;
action.capabilityFor = (i) => ("driverUuid" in (i.action as object) ? "vehicles" : "checks");
export const contract: Contract = {
  id,
  guide: id,
  version: "1.1.0",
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
    op(
      "change_carl_health",
      "health",
      health,
      "Apply one GM-adjudicated hit in points or healing in slots through the native Health Bar.",
      z.object({ subjectUuid: ref, before: z.number(), after: z.number() }),
    ),
    op(
      "resolve_carl_reward",
      "rewards",
      reward,
      "Claim an earned achievement once or open one prepared box in a confirmed saferoom. Verify inventory after any interruption.",
      z.object({ itemUuid: ref, grants: z.array(ref) }),
    ),
    op(
      "advance_carl_actor",
      "advancement",
      advancement,
      "Run one confirmed native end-session or end-floor checkpoint for an independent crawler. This also changes a counter. Check marked skills and timing first.",
      z.object({ subjectUuid: ref, counter: z.number(), rolls: z.record(z.string(), z.number()) }),
      true,
    ),
  ],
};
