import { z } from "zod";

export const documentType = z.enum(["Scene", "Playlist", "PlaylistSound", "Note", "Level", "Token", "Wall", "AmbientLight", "Region", "RegionBehavior", "RollTable", "TableResult", "Actor", "Item", "Combat", "Combatant", "JournalEntry", "JournalEntryPage", "Folder", "CombatantGroup", "Drawing", "Macro", "Cards", "Card", "AmbientSound", "Tile"]);
export type DocumentType = z.infer<typeof documentType>;
const uuid = z.string().min(1);
const fields = z.array(z.string().min(1)).max(40).optional();
const data = z.record(z.string(), z.json());
export const findInput = z.object({
  type: documentType, parentUuid: uuid.optional(), query: z.string().default(""),
  offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(100).default(25), fields
});
export const documentInput = z.object({ uuid, fields });
export const typeInput = z.object({ type: documentType });
export const operation = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), type: documentType, parentUuid: uuid.optional(), data }),
  z.object({ op: z.literal("update"), uuid, data }),
  z.object({ op: z.literal("delete"), uuid })
]);
export const batchInput = z.object({ operations: z.array(operation).min(1).max(50) });
export const combatAction = z.enum(["combat.roll_initiative", "combat.start", "combat.next_turn", "combat.previous_turn", "combat.end"]);
export const actionInput = z.object({ name: combatAction, combatUuid: uuid, combatantIds: z.array(z.string().min(1)).min(1).optional() });
export const tableInput = z.object({
  tableUuid: uuid, operation: z.enum(["normalize", "draw", "reset"]),
  count: z.number().int().min(1).max(50).optional().describe("Draws to make, default 1. Used only with draw.")
});
export const fogInput = z.object({ sceneUuid: uuid });
export const ownershipInput = z.object({ uuid });
export const editOwnershipInput = ownershipInput.extend({
  userId: z.string().min(1).describe("A player ID from get_document_ownership, or default for the document default."),
  level: z.enum(["none", "limited", "observer", "owner", "inherit", "default"])
});
export const recipientsInput = z.object({ handoutUuid: uuid.optional() });
export const showHandoutInput = z.object({
  handoutUuid: uuid,
  userIds: z.array(z.string().min(1)).min(1),
  temporaryReveal: z.boolean().default(false)
});
export type WorldCommand =
  | { action: "describe_capabilities" }
  | ({ action: "get_document_ownership" } & z.infer<typeof ownershipInput>)
  | ({ action: "set_document_ownership" } & z.infer<typeof editOwnershipInput>)
  | ({ action: "use_roll_table" } & z.infer<typeof tableInput>)
  | ({ action: "reset_scene_fog" } & z.infer<typeof fogInput>)
  | ({ action: "list_handout_recipients" } & z.infer<typeof recipientsInput>)
  | ({ action: "show_handout" } & z.infer<typeof showHandoutInput>)
  | ({ action: "describe_document_type" } & z.infer<typeof typeInput>)
  | ({ action: "find_documents" } & z.infer<typeof findInput>)
  | ({ action: "read_document" } & z.infer<typeof documentInput>)
  | { action: "mutate_document"; operation: z.infer<typeof operation> }
  | ({ action: "invoke_action" } & z.infer<typeof actionInput>);
