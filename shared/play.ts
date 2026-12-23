import { z } from "zod";

const uuid = z.string().min(1);
const tokens = z.array(z.string().regex(/^Scene\.[^.]+\.Token\.[^.]+$/)).max(100)
  .refine(list => new Set(list).size === list.length, "Supply each token only once.");
export const cloneInput = z.strictObject({ sceneUuid: uuid, name: z.string().trim().min(1).max(160) });
export const canvasInput = z.strictObject({ sceneUuid: uuid.optional() });
export const selectionInput = z.strictObject({
  sceneUuid: uuid, kind: z.enum(["selected", "targeted"]), tokenUuids: tokens
});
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
export type PlayCommand =
  | ({ action: "clone_scene" } & z.infer<typeof cloneInput>)
  | ({ action: "inspect_token_selection" } & z.infer<typeof canvasInput>)
  | ({ action: "set_token_selection" } & z.infer<typeof selectionInput>)
  | ({ action: "use_activity" } & z.infer<typeof activityInput>);
