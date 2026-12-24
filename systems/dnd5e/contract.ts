import { z } from "zod";
import type { Contract } from "../../shared/systems.js";

const uuid = z.string().min(1);
const actor = { subjectUuid: uuid.describe("World Actor UUID or scene Token UUID. A token selects its own effective actor.") };
const audience = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("public") }).strict(), z.object({ kind: z.literal("gm") }).strict(),
  z.object({ kind: z.literal("whisper"), userIds: z.array(uuid).min(1) }).strict()
]);
const tokens = z.array(z.string().regex(/^Scene\.[^.]+\.Token\.[^.]+$/)).max(100)
  .refine(list => new Set(list).size === list.length, "Supply each token only once.");
export const hpInput = z.strictObject({ ...actor, expectedHP: z.number().int().nonnegative(), hp: z.number().int().nonnegative() });
export const checkInput = z.strictObject({ ...actor, kind: z.enum(["ability", "save", "skill"]), key: z.string().min(1), audience: audience.optional() });
export const activityInput = z.strictObject({
  subjectUuid: uuid.describe("Exact scene Token UUID or world Actor UUID."),
  itemUuid: uuid.describe("Owned item UUID from inspect_actor on this subject."),
  activityId: uuid.optional(), spellSlot: uuid.optional().describe("Available slot key from inspect_actor, e.g. spell3 or pact."),
  attackMode: uuid.optional(), ammunitionId: uuid.optional(),
  advantage: z.boolean().optional().describe("Include a situational source of advantage on this attack."),
  disadvantage: z.boolean().optional().describe("Include a situational source of disadvantage. Opposing sources cancel."),
  targetUuids: tokens.optional().describe("Temporary GM targets visible to others. Omit to use current targets."),
  mode: z.enum(["auto", "dialog"]).default("auto"),
  audience: z.enum(["self", "gm", "public"]).default("self")
});
export const damageInput = z.strictObject({
  subjectUuid: uuid, amount: z.number().int().positive(), type: z.string().min(1).describe("A D&D5e damage type, healing, or temphp."),
  properties: z.array(z.string().min(1)).max(30).default([])
});

const hitPoints = z.object({ value: z.number(), max: z.number(), temp: z.number() });

export const contract = {
  id: "dnd5e", api: 1, version: "1.0.0", guide: "dnd5e",
  features: ["structured_saves", "attack_details"],
  supports: (version, foundry) => /^14\./.test(foundry) && ["6.0.6", "6.1.2"].includes(version),
  operations: [
    { id: "dnd5e.use_activity", tool: "use_activity", revision: 1, input: activityInput,
      readOnly: false, interactive: true, audience: "self by default, temporary targets broadcast",
      description: "Use a D&D5e weapon, spell or consumable with GM authority. May spend resources. Inspect first. Check range and situational advantage or disadvantage before attacking. Supply activityId or use the dialog. Temporary targeting broadcasts. Audience covers the usage card and supported attack. Check attackRolls for actual mode, d20, critical, fumble and targets. Verify damage recipients on the linked card. Never repeat an unconfirmed use.",
      output: z.looseObject({ status: z.enum(["used", "unknown"]) }) },
    { id: "dnd5e.set_actor_hp", tool: "set_actor_hp", revision: 1, input: hpInput,
      readOnly: false, audience: "visible on sheet",
      description: "Set current D&D5e HP on a world actor or the effective actor of a token. Supply the last observed HP.",
      output: z.looseObject({ actorUuid: uuid, hp: z.looseObject({ value: z.number() }) }) },
    { id: "dnd5e.roll_actor_check", tool: "roll_actor_check", revision: 1, input: checkInput,
      readOnly: false, audience: "MCP unless explicitly shared",
      description: "Roll a D&D5e check or save immediately for an actor or token. This does not prompt the player. Follow the combat guide for audience and player authorization. Omit audience to keep the result in MCP.",
      output: z.looseObject({ rolls: z.array(z.object({ formula: z.string(), total: z.number() })) }) },
    { id: "dnd5e.apply_actor_damage", tool: "apply_actor_damage", revision: 1, input: damageInput,
      readOnly: false, audience: "visible on sheet",
      description: "Apply typed D&D5e damage or healing to a token or world actor using system rules. Returns before and after hit points.",
      output: z.looseObject({ subjectUuid: uuid, before: hitPoints, after: hitPoints.nullable() }) },
  ] as const
} satisfies Contract;
export type Command = { [O in typeof contract.operations[number] as O["tool"]]:
  { action: O["tool"] } & z.output<O["input"]> }[typeof contract.operations[number]["tool"]];
