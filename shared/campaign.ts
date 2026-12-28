import { z } from "zod";

const uuid = z.string().min(1);
export const searchInput = z.object({
  query: z.string().trim().min(1).max(240), match: z.enum(["all", "any"]).default("all"),
  readerIds: z.array(uuid).max(100).default([]), offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(50).default(15)
});
export const mapInput = z.object({
  sceneUuid: uuid, levelId: uuid, proposals: z.array(z.object({ uuid, x: z.number().int(), y: z.number().int() })).max(50).default([])
});
export const previewInput = z.object({ updates: z.array(z.object({ uuid, data: z.record(z.string(), z.json()) })).min(1).max(50) });
export const usePreviewInput = z.object({
  previewId: uuid, operation: z.enum(["apply", "undo"]), fields: z.array(z.object({ uuid, path: z.string().min(1) })).min(1).max(500).optional()
});
export const overviewInput = z.object({ combatUuid: uuid, recentActivity: z.strictObject({
  since: z.int().nonnegative().describe("Earliest relevant message time in Unix milliseconds."),
  limit: z.int().positive().max(25).default(5),
  audience: z.enum(["public", "whisper", "visible"]).default("public")
}).optional().describe("Only on request. Exact roster token speakers. Activity may be unrelated to this combat.") });
export const initiativeInput = z.object({ combatantUuid: uuid, initiative: z.number() });
export const conditionInput = z.object({ subjectUuid: uuid, condition: z.string().min(1), active: z.boolean() });
export const sceneCueInput = z.object({ sceneUuid: uuid, levelId: uuid.optional(), operation: z.enum(["view", "activate"]) });
export const audioInput = z.object({ playlistUuid: uuid, soundUuid: uuid.optional(), operation: z.enum(["play", "stop"]) });
export type CampaignCommand =
  | ({ action: "search_campaign" } & z.infer<typeof searchInput>)
  | ({ action: "preview_scene_map" } & z.infer<typeof mapInput>)
  | ({ action: "preview_document_updates" } & z.infer<typeof previewInput>)
  | ({ action: "use_update_preview" } & z.infer<typeof usePreviewInput>)
  | ({ action: "inspect_encounter" } & z.infer<typeof overviewInput>)
  | ({ action: "set_initiative" } & z.infer<typeof initiativeInput>)
  | ({ action: "set_condition" } & z.infer<typeof conditionInput>)
  | ({ action: "switch_scene" } & z.infer<typeof sceneCueInput>)
  | ({ action: "control_playlist" } & z.infer<typeof audioInput>);
export type Input<A extends CampaignCommand["action"]> = Extract<CampaignCommand, { action: A }>;
