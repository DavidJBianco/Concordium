import { postedOperationId } from "../../shared/session.js";
import { saveOperations } from "./save-contract.js";
import { templateOperations } from "./template-contract.js";
import { reviewInput, reviewOutput } from "./review-contract.js";
import { compatibility, checks, restrictions } from "./compatibility.js";
import { z } from "zod";
import type { Contract, Progress, Data } from "../../shared/systems.js";

const uuid = z.string().min(1);
const actor = { subjectUuid: uuid.describe("World Actor UUID or scene Token UUID. A token selects its own effective actor.") };
const audience = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("public") }).strict(), z.object({ kind: z.literal("gm") }).strict(),
  z.object({ kind: z.literal("whisper"), userIds: z.array(uuid).min(1) }).strict()
]);
const tokens = z.array(z.string().regex(/^Scene\.[^.]+\.Token\.[^.]+$/)).max(100)
  .refine(list => new Set(list).size === list.length, "Supply each token only once.");
export const hpInput = z.strictObject({ ...actor, expectedHP: z.number().int().nonnegative(), hp: z.number().int().nonnegative() });
export const checkInput = z.strictObject({
  ...actor, kind: z.enum(["ability", "save", "skill"]), key: z.string().min(1), audience: audience.optional(), operationId: postedOperationId,
  ability: z.string().min(1).optional().describe("Alternative ability for a skill only, as ruled by the DM."),
  advantage: z.boolean().optional().describe("Include a situational source of advantage."),
  disadvantage: z.boolean().optional().describe("Include a situational source of disadvantage."),
  modifier: z.int().min(-100).max(100).optional().describe("Flat situational adjustment only. Exclude bonuses already on the sheet.")
}).refine(i => !i.operationId || i.audience, "Only posted checks can have an operation ID.");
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
  source: z.strictObject({
    messageUuid: z.string().regex(/^ChatMessage\.[\w-]+$/),
    expectedHP: z.int().nonnegative(), expectedTemp: z.int().nonnegative(), confirmedUnused: z.literal(true)
  }).optional().describe("GM-reviewed, unapplied single damage roll on your private card. Check automation first. Reserves that recipient before applying."),
  properties: z.array(z.string().min(1)).max(30).default([])
});

const character = {
  subjectUuid: z.string().regex(/^Actor\.[a-zA-Z0-9_-]+$/).describe("World character UUID from inspect_actor."),
  expectedRevision: z.number().int().nonnegative().describe("Observed extensions.dnd5e.character.revision. Inspect again after any edit.")
};
const score = z.number().int().min(1).max(30);
const training = z.union([z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)]);
const statKey = z.string().regex(/^[a-z][a-z0-9_-]{0,31}$/);
export const configureInput = z.strictObject({
  ...character,
  changes: z.array(z.discriminatedUnion("kind", [
    z.strictObject({kind:z.literal("ability"),key:statKey, expected:score,value:score}),
    z.strictObject({kind:z.literal("skill"),key:statKey,expected:training,value:training}),
    z.strictObject({kind:z.literal("slot"),key:z.string().regex(/^spell[1-9]$/),expected:z.number().int().nonnegative(),value:z.number().int().nonnegative()}),
    z.strictObject({kind:z.literal("spell"),itemUuid:uuid,expected:z.boolean(),value:z.boolean()})
  ])).min(1).max(30).describe("A batch of base scores, skill ranks and available spell slots, or one owned spell preparation toggle.")
});
export const advanceInput = z.strictObject({
  ...character,
  step:z.discriminatedUnion("kind",[
    z.strictObject({kind:z.literal("add"),sourceUuid:z.string().regex(/^Compendium\.[^.]+\.[^.]+\.Item\.[a-zA-Z0-9_-]+$/),
      levels:z.number().int().min(1).max(20).optional()}),
    z.strictObject({kind:z.literal("level"),itemUuid:uuid,levels:z.number().int().min(1).max(20)})
  ]).describe("Add a compendium class, race or background, or increase an owned class to a target level. Levels are absolute.")
});

const hitPoints = z.object({ value: z.number(), max: z.number(), temp: z.number() });

export const contract = {
  id: "dnd5e", api: 2, version: "1.7.0", guide: "dnd5e",
  compatibility, checks, restrictions,
  observedModules: ["midi-qol", "dae", "dfreds-convenient-effects", "tidy5e-sheet"],
  dependencies: { save_followup: ["target_cards", "structured_saves", "save"], area_templates: ["spell_slots", "structured_saves", "linked_damage"], advancement: ["character_setup"], attack_details: ["activity", "target_cards"], linked_damage: ["attack_details"], spell_slots: ["activity"] },
  tested: "Foundry 14.371 with D&D5e 5.3.3 (partial), 6.0.6, 6.1.0 and 6.1.2",
  profileLabel: profile => profile.edition === "2014" ? "2014 rules" : profile.edition === "2024" ? "2024 rules" : "Unknown rules setting",
  features: ["structured_saves", "attack_details", "linked_damage"],
  itemCapability: "item_overrides",
  itemOptions: z.strictObject({ quantity: z.number().int().positive().optional(), equipped: z.boolean().optional() }),
  operations: [
    ...templateOperations,
    ...saveOperations,
    { id:"dnd5e.review_character", tool:"review_character", revision:1, readOnly:true, requiresAny:["character_review"],
      input:reviewInput,output:reviewOutput,audience:"GM only via MCP",
      description:"Read-only world PC review. Plan new class, background and species grants and estimate ability scores from proposed allocations. Verify the original goals against the current sheet with no proposal. Inspect first. No advancement, corrections or dialogs." },
    { id: "dnd5e.configure_character", tool:"configure_character", revision:1, input:configureInput,
      requiresAny:["character_setup"], capabilityFor: input => (input as z.infer<typeof configureInput>).changes.some(c=>c.kind==="slot") ? "spell_slots" : undefined, eligibility:true, readOnly:false, audience:"visible on character sheet",
      description:"Set reviewed D&D5e PC base scores, skill ranks or available standard slots, or toggle preparation of one owned spell. Inspect first. Skill ranks are 0, 0.5, 1 or 2. Use advance_character for class choices.",
      output:z.strictObject({subjectUuid:uuid, changed:z.boolean(), revision:z.number()}) },
    { id: "dnd5e.advance_character", tool:"advance_character", revision:1, input:advanceInput,
      requiresAny:["advancement"], eligibility:true, readOnly:false, interactive:true, audience:"GM advancement dialog and character sheet",
      description:"Start native D&D5e advancement for a world PC. Use a class, race or background from search_compendium or level an owned class. The GM completes choices in Foundry, including subclass. Inspect the saved character before continuing.",
      progress(result:Data):Progress {
        if(result.completed===true)return {status:"complete",completedSteps:["native_advancement"],remainingSteps:[]};
        const instruction="Finish or cancel the native advancement in Foundry, then inspect the saved character before any other edits.";
        return {status:"pending",completedSteps:["advancement_requested"],remainingSteps:[instruction],
          pendingSteps:[{id:"review_advancement",sourceUuid:String(result.subjectUuid),decisionMaker:"gm",instruction}]};
      },
      output:z.strictObject({subjectUuid:uuid,completed:z.boolean(),sourceUuid:uuid,steps:z.number().int(),targetLevel:z.number().nullable()}) },
    { id: "dnd5e.use_activity", tool: "use_activity", requiresAny: ["activity"], revision: 1, input: activityInput,
      readOnly: false, eligibility: true, interactive: true, audience: "self by default, temporary targets broadcast",
      description: "Use a D&D5e weapon, spell or consumable with GM authority. May spend resources. Templates default to GM placement. Use preview_template for directed spheres. Inspect first. Check range and situational advantage or disadvantage before attacking. Supply activityId or use the dialog. Temporary targeting broadcasts. Audience covers the usage card and supported attack. Check attackRolls for actual mode, d20, critical, fumble and targets. Verify damage recipients on the linked card. Never repeat an unconfirmed use.",
      progress(result: Record<string, unknown>): Progress {
        const sourceUuid = result.messageUuid;
        const completedSteps = typeof sourceUuid === "string" ? ["usage_card"] : [];
        if (result.attack === "rolled") completedSteps.push("attack");
        if (result.status !== "used" || typeof sourceUuid !== "string" || result.temporaryTargets === "unknown")
          return { status: "unknown", completedSteps, remainingSteps: ["Inspect chat, targets and resources before any retry."] };
        if (result.placement === "unconfirmed" || result.placement === "placed") {
          const placed = result.placement === "placed";
          if (placed) completedSteps.push("template");
          const instruction = placed
            ? "Review Region coverage and actual recipients separately from pre-cast targets before resolving the card."
            : "Inspect the map and use the existing card to place a missing template. Do not recast.";
          return {status:placed ? "pending" : "partial", completedSteps, remainingSteps:[instruction],
            pendingSteps:[{id:"review_template",sourceUuid,decisionMaker:"gm",instruction}]};
        }
        if (result.followUpKind === "none") return { status: "complete", completedSteps, remainingSteps: [] };
        const unconfirmed = result.attack === "not_confirmed";
        const id = unconfirmed ? "verify_attack" : result.attack === "rolled" ? "review_damage"
          : result.followUpKind === "save" ? "linked_saves" : "review_card";
        const instruction = unconfirmed ? "Check the existing card for an attack before continuing."
          : id === "review_damage" ? "Verify the hit, reactions and recipients before applying damage once."
          : id === "linked_saves" ? "Resolve saves on the linked card. For Hold Person, use inspect_save_card when available. Verify effect recipients separately."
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
    { id: "dnd5e.roll_actor_check", tool: "roll_actor_check", requiresAny: ["ability","skill","save"], revision: 2, input: checkInput,
      capabilityFor: (input: Record<string, unknown>) => String(input.kind),
      readOnly: false, eligibility: true, audience: "MCP unless explicitly shared",
      description: "Roll a D&D5e check or save immediately for an actor or token. This does not prompt the player. Follow the combat guide for audience and player authorization. Omit audience to keep the result in MCP.",
      output: z.looseObject({ rolls: z.array(z.object({ formula: z.string(), total: z.number(),
        d20: z.int().nullable(), mode: z.enum(["normal","advantage","disadvantage"]).nullable() })) }) },
    { id: "dnd5e.apply_actor_damage", tool: "apply_actor_damage", requiresAny: ["damage"], revision: 2, input: damageInput,
      readOnly: false, eligibility: true, audience: "visible on sheet",
      description: "Apply typed D&D5e damage or healing to a token or world actor using system rules. Returns before and after hit points.",
      progress(result: Record<string, unknown>): Progress {
        if (result.evidence === "unconfirmed")
          return { status: "unknown", completedSteps: [], remainingSteps: ["Check HP and native automation before any retry."] };
        const remainingSteps = [];
        if (result.zeroHP === "massiveDamage") remainingSteps.push("Review instant death from massive damage and any exception before healing.");
        if (result.zeroHP === "droppedToZero") remainingSteps.push("Check Unconscious and the death save tracker before the next turn.");
        if (result.zeroHP === "damageAtZero") remainingSteps.push("Verify death saves and stability. Account for one failure or two on a critical hit only once.");
        if (result.checkConcentrationEnd) remainingSteps.push("Check incapacitation and the end of concentration and linked effects.");
        if (result.concentrationDC) remainingSteps.push("Review the native concentration save at DC " + result.concentrationDC + ". Check for an existing roll first.");
        return { status: remainingSteps.length ? "pending" : "complete", completedSteps: ["native_damage"], remainingSteps,
          pendingSteps: remainingSteps.map((instruction, index) => ({ id: "damage_review_" + index, instruction,
            sourceUuid: String(result.subjectUuid), decisionMaker: "gm" })) };
      },
      output: z.strictObject({ subjectUuid: uuid, sourceMessageUuid: uuid.optional(), before: hitPoints, after: hitPoints.nullable(),
        evidence: z.enum(["changed", "no_change", "unconfirmed"]), nativeAmount: z.number().optional(),
        zeroHP: z.enum(["droppedToZero", "damageAtZero", "massiveDamage"]).optional(),
        concentrationDC: z.int().optional(), checkConcentrationEnd: z.boolean().optional() }) },
  ] as const
} satisfies Contract;
export type Command = { [O in typeof contract.operations[number] as O["tool"]]:
  { action: O["tool"] } & z.output<O["input"]> }[typeof contract.operations[number]["tool"]];
