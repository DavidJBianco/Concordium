import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/server";
import { installed } from "../shared/installed.js";

// Output objects describe the stable fields. A compatible peer may add more.
// Dynamic keys belong in maps and selected fields stay constrained by the GM module.
const object = z.looseObject;
const string = z.string(), number = z.number(), boolean = z.boolean();
const strings = string.array(), values = z.record(string, z.unknown());
const objects = values.array(), offset = number.nullable();
const extensions = z.record(string, values).optional();
const file = { campaign: string, path: string, hostPath: string };
const page = { pageUuid: string, title: string };
const source = object({ ...page, format: z.enum(["markdown", "plain", "html"]), source: string });
const markdown = object({ ...page, markdown: string });
const doc = object({ uuid: string, type: string, id: string, name: string.nullish(), fields: values.optional() });
const ownership = object({ uuid: string, default: number.nullable(), players: object({ id: string, name: string, active: boolean }).array() });
const entries = object({ entries: objects, total: number, nextOffset: offset });
const selection = { sceneUuid: string, selected: object({ uuid: string }).array(), levelId: string.nullish() };
const item = object({ uuid: string, name: string, type: string, extensions });
const preview = { previewId: string, rows: object({ uuid: string, fields: objects }).array() };
const operation = object({
  id: string, revision: number.int(), description: string, readOnly: boolean,
  audience: string, tool: string.optional(), input: values, output: values
});
const execution = object({
  status: z.enum(["complete", "pending", "partial", "unknown", "not_started"]),
  completedSteps: strings, remainingSteps: strings, retrySafe: boolean,
  pendingSteps: object({ id: string, decisionMaker: string, sourceUuid: string, instruction: string }).array()
});
function systemResult(result: z.ZodType) {
  return object({ delivery: z.literal("confirmed"), execution, result });
}
// The generic dispatchers select and validate the operation by ID and revision
// in FoundryBridge. A named tool can also advertise its exact result at discovery.
const outputs = new Map<string, z.ZodObject>(Object.entries({
  describe_capabilities: object({
    worldContext: string, world: string.optional(), system: string.optional(), systemVersion: string.optional(),
    foundryVersion: string.optional(), actions: strings.optional(), compatibilityReport: string,
    adapter: object({ id: string.optional(), support: string, operations: operation.array(),
      skills: object({ id: string, description: string }).array() })
  }),
  query_system: systemResult(values),
  invoke_system: systemResult(values),
  campaign_context: object({ campaign: string, instructions: string.nullable(), folders: z.record(string, string), targets: strings }),
  locate_campaign_file: object(file),
  list_campaign_files: object({ campaign: string, files: strings }),
  read_campaign_text: object({ ...file, text: string }),
  write_campaign_text: object(file),
  read_campaign_document: object({ source: string, available: boolean.optional(), files: strings.optional(),
    path: string.optional(), bytes: number.optional(), text: string.optional() }),
  publish_foundry_adventure: object({ reviewDigest: string, validation: string, sha256: string.optional() }),
  read_journal_title: object({ world: string, foundryVersion: string, journal: object({ uuid: string, title: string }).nullable() }),
  read_markdown_page: markdown, update_markdown_page: markdown, create_markdown_page: markdown,
  create_image_page: object({ ...page, src: string }),
  read_journal_page: source, update_journal_page: source, create_journal_page: source,
  validate_scene_json: object({ ready: boolean, digest: string.optional(), name: string, warnings: strings, movement: values }),
  import_scene_json: object({ sceneUuid: string, reused: boolean }),
  import_dungeon_alchemist_map: object({ sceneUuid: string, levelId: string, walls: number }),
  describe_document_type: object({ type: string, fields: object({ path: string, writable: boolean }).array() }),
  find_documents: object({ documents: doc.array(), total: number, nextOffset: offset }),
  read_document: doc,
  invoke_action: object({ uuid: string, status: string.optional(), active: boolean.optional(), started: boolean.optional() }),
  use_roll_table: object({ tableUuid: string, total: number.nullish(), results: objects.optional(), resultCount: number.optional() }),
  reset_scene_fog: object({ status: z.literal("requested"), sceneUuid: string }),
  get_document_ownership: ownership, set_document_ownership: ownership,
  list_handout_recipients: object({ recipients: objects }),
  show_handout: object({ status: z.literal("requested"), handoutUuid: string, userIds: strings, temporaryReveal: boolean }),
  browse_assets: entries.extend({ directory: string, source: string }),
  create_asset_folder: object({ directory: string, source: string }),
  upload_asset: object({ path: string, bytes: number }),
  list_compendiums: entries, search_compendium: entries,
  import_compendium_entry: object({ uuid: string, name: string, sourceUuid: string }),
  clone_scene: object({ uuid: string.optional(), name: string.optional(), sourceUuid: string.optional(), status: string.optional() }),
  inspect_token_selection: object(selection),
  set_token_selection: object({ ...selection, status: z.enum(["confirmed", "unknown"]) }),
  inspect_actor: object({ subjectUuid: string, actorUuid: string, name: string.optional(), type: string.optional(),
    inventory: item.array().optional(), detail: string.optional(), extensions }),
  give_actor_item: item,
  place_actor_token: object({ tokenUuid: string, actorUuid: string, sceneUuid: string, reused: boolean }),
  stage_encounter: object({ combatUuid: string, started: boolean, placements: object({ tokenUuid: string }).array() }),
  check_scene_readiness: object({ sceneUuid: string, findings: objects, roster: objects, predictions: objects.optional() }),
  list_chat_recipients: object({ users: object({ id: string, name: string, isGM: boolean, active: boolean }).array() }),
  read_chat_history: object({ messages: object({ messageUuid: string }).array(), nextBeforeUuid: string.nullable() }),
  post_chat: object({ messageUuid: string, recipientIds: strings }),
  roll_dice: object({ engine: string.optional(), seed: string.optional(), rolls: object({ formula: string, total: number }).array() }),
  search_campaign: object({ total: number, results: object({ pageUuid: string, journalUuid: string }).array(), nextOffset: offset }),
  preview_scene_map: object({ sceneUuid: string, bounds: values, markers: objects }),
  preview_document_updates: object(preview),
  use_update_preview: object({ ...preview, results: objects }),
  inspect_encounter: object({ combatUuid: string, roster: objects, conditions: objects, extensions }),
  set_initiative: object({ uuid: string, initiative: number.nullable(), order: strings }),
  set_condition: object({ subjectUuid: string, statuses: strings }),
  switch_scene: object({ sceneUuid: string, operation: string, active: boolean }),
  control_playlist: object({ playlistUuid: string, playing: boolean, sounds: objects }),
  apply_document_batch: object({ results: object({ index: number.int(),
    status: z.enum(["completed", "failed", "partial", "unknown", "not_started"]),
    document: values.optional(), error: string.optional(), movement: values.optional() }).array() }),
  asset_library: object({ status: string.optional(), path: string.optional(), files: strings.optional(),
    available: boolean.optional(), total: number.optional(), nextOffset: offset.optional(),
    sha256: string.optional(), provider: string.optional(), review: string.optional(), reference: string.optional() }),
  upload_campaign_asset: object({ status: string, reference: string.optional(), review: string.optional() }),
  asset_references: object({ scanned: number.optional(), confirmed: objects.optional(), possible: objects.optional(),
    review: string.optional(), replacements: z.record(string, string).optional(), changes: values.optional(),
    counts: values.optional(), unscanned: values.optional(), partial: boolean.optional(), referenceSummary: values.optional() }),
  migrate_assets: object({ status: string, review: string.optional(), skipped: z.array(z.unknown()).optional() }),
  asset_backup: object({ archives: strings.optional(), archive: string.optional(), complete: boolean.optional(),
    sha256: string.optional(), verified: boolean.optional(), manifest: values.optional(), status: string.optional() }),
  restore_assets: object({ status: z.enum(["review", "incomplete", "restored"]), steps: objects.optional(),
    results: objects.optional(), replacements: z.record(string, string).optional(), review: string.optional() })
}));
for (const adapter of installed) for (const op of adapter.operations) {
  if (op.tool) outputs.set(op.tool, systemResult(op.output));
}

export function toolOutput(name: string) {
  const output = outputs.get(name);
  if (!output) throw new Error("Missing output schema for " + name);
  return output;
}

// SDK validation runs after the handler and can replace a committed write's
// reply with a text-only error. Preserve existing error and partial evidence.
export function checkedReply(schema: z.ZodObject, reply: CallToolResult, readOnly: boolean): CallToolResult {
  if (reply.isError) return reply;
  try {
    if (schema.safeParse(reply.structuredContent).success) return reply;
  } catch {
    // A failing adapter refinement must also leave the write non-retryable.
  }
  const text = readOnly ? "Unexpected result. Check module compatibility."
    : "Unexpected result after dispatch. Inspect the outcome before retrying.";
  return { isError: true, content: [{ type: "text", text }],
    ...(!readOnly && { structuredContent: { status: "unknown", retrySafe: false } }) };
}
