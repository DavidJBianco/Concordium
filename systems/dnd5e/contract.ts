import { compatibility, checks, restrictions } from "./compatibility.js";
import { z } from "zod";
import type { Contract, Progress } from "../../shared/systems.js";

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
  id: "dnd5e", api: 2, version: "1.2.0", guide: "dnd5e",
  compatibility, checks, restrictions,
  observedModules: ["midi-qol", "dae", "dfreds-convenient-effects", "tidy5e-sheet"],
  dependencies: { attack_details: ["activity", "target_cards"], linked_damage: ["attack_details"], spell_slots: ["activity"] },
  tested: "Foundry 14.371 with D&D5e 5.3.3 (partial), 6.0.6, 6.1.0 and 6.1.2",
  profileLabel: profile => profile.edition === "2014" ? "2014 rules" : profile.edition === "2024" ? "2024 rules" : "Unknown rules setting",
  features: ["structured_saves", "attack_details", "linked_damage"],
  itemCapability: "item_overrides",
  itemOptions: z.strictObject({ quantity: z.number().int().positive().optional(), equipped: z.boolean().optional() }),
  operations: [
    { id: "dnd5e.use_activity", tool: "use_activity", requiresAny: ["activity"], revision: 1, input: activityInput,
      readOnly: false, eligibility: true, interactive: true, audience: "self by default, temporary targets broadcast",
      description: "Use a D&D5e weapon, spell or consumable with GM authority. May spend resources. Inspect first. Check range and situational advantage or disadvantage before attacking. Supply activityId or use the dialog. Temporary targeting broadcasts. Audience covers the usage card and supported attack. Check attackRolls for actual mode, d20, critical, fumble and targets. Verify damage recipients on the linked card. Never repeat an unconfirmed use.",
      progress(result: Record<string, unknown>): Progress {
        const sourceUuid = result.messageUuid;
        const completedSteps = typeof sourceUuid === "string" ? ["usage_card"] : [];
        if (result.attack === "rolled") completedSteps.push("attack");
        if (result.status !== "used" || typeof sourceUuid !== "string" || result.temporaryTargets === "unknown")
          return { status: "unknown", completedSteps, remainingSteps: ["Inspect chat, targets and resources before any retry."] };
        if (result.followUpKind === "none") return { status: "complete", completedSteps, remainingSteps: [] };
        const unconfirmed = result.attack === "not_confirmed";
        const id = unconfirmed ? "verify_attack" : result.attack === "rolled" ? "review_damage"
          : result.followUpKind === "save" ? "linked_saves" : "review_card";
        const instruction = unconfirmed ? "Check the existing card for an attack before continuing."
          : id === "review_damage" ? "Verify the hit, reactions and recipients before applying damage once."
          : id === "linked_saves" ? "Resolve saves on the linked card. Verify effect recipients separately."
          : "Review the native card for any remaining rolls, damage and effects.";
        return { status: unconfirmed ? "partial" : "pending", completedSteps, remainingSteps: [instruction],
          pendingSteps: [{ id, sourceUuid, decisionMaker: id === "linked_saves" ? "participant" : "gm", instruction }] };
      },
      output: z.looseObject({ status: z.enum(["used", "unknown"]), subjectUuid: uuid, itemUuid: uuid,
        followUpKind: z.enum(["none", "save", "review"]).optional(), attack: z.enum(["rolled", "not_confirmed"]).optional(), messageUuid: uuid.optional(), targetUuids: z.array(uuid) }) },
    { id: "dnd5e.set_actor_hp", tool: "set_actor_hp", requiresAny: ["hp"], revision: 1, input: hpInput,
      readOnly: false, eligibility: true, audience: "visible on sheet",
      description: "Set current D&D5e HP on a world actor or the effective actor of a token. Supply the last observed HP.",
      output: z.strictObject({ subjectUuid: uuid, actorUuid: uuid, hp: hitPoints }) },
    { id: "dnd5e.roll_actor_check", tool: "roll_actor_check", requiresAny: ["ability","skill","save"], revision: 1, input: checkInput,
      capabilityFor: (input: Record<string, unknown>) => String(input.kind),
      readOnly: false, eligibility: true, audience: "MCP unless explicitly shared",
      description: "Roll a D&D5e check or save immediately for an actor or token. This does not prompt the player. Follow the combat guide for audience and player authorization. Omit audience to keep the result in MCP.",
      output: z.looseObject({ rolls: z.array(z.object({ formula: z.string(), total: z.number() })) }) },
    { id: "dnd5e.apply_actor_damage", tool: "apply_actor_damage", requiresAny: ["damage"], revision: 1, input: damageInput,
      readOnly: false, eligibility: true, audience: "visible on sheet",
      description: "Apply typed D&D5e damage or healing to a token or world actor using system rules. Returns before and after hit points.",
      progress(result: Record<string, unknown>): Progress {
        return result.evidence === "unconfirmed"
          ? { status: "unknown", completedSteps: [], remainingSteps: ["Check HP and native automation before any retry."] }
          : { status: "complete", completedSteps: ["native_damage"], remainingSteps: [] };
      },
      output: z.strictObject({ subjectUuid: uuid, before: hitPoints, after: hitPoints.nullable(),
        evidence: z.enum(["changed", "no_change", "unconfirmed"]) }) },
  ] as const
} satisfies Contract;
export type Command = { [O in typeof contract.operations[number] as O["tool"]]:
  { action: O["tool"] } & z.output<O["input"]> }[typeof contract.operations[number]["tool"]];
