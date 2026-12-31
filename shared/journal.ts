import type { PrepCommand } from "./prep.js";
import type { CampaignCommand } from "./campaign.js";
import type { SessionCommand } from "./session.js";
import type { LibraryCommand } from "./library.js";
import { z } from "zod";
import type { WorldCommand } from "./world.js";

export const createPageInput = z.object({
  journalUuid: z.string().regex(/^JournalEntry\.[^.]+$/),
  title: z.string().trim().min(1),
  markdown: z.string().max(250_000)
});
export const readPageInput = z.object({
  pageUuid: z.string().regex(/^JournalEntry\.[^.]+\.JournalEntryPage\.[^.]+$/)
});
export const updatePageInput = readPageInput.extend({
  expectedMarkdown: z.string().describe("Exact source from the most recent read_markdown_page call."),
  markdown: createPageInput.shape.markdown.describe("Complete revised Markdown source.")
});
const format = z.enum(["markdown", "plain", "html"]);
export type PageFormat = z.infer<typeof format>;
export const createJournalPage = createPageInput.omit({ markdown: true }).extend({
  format, source: z.string().max(250_000)
});
export const updateJournalPage = readPageInput.extend({
  format, expectedSource: z.string(), source: createJournalPage.shape.source
});
export type JournalCommand =
  | { action: "read_journal_title" }
  | ({ action: "create_journal_page" } & z.infer<typeof createJournalPage>)
  | ({ action: "read_journal_page" } & z.infer<typeof readPageInput>)
  | ({ action: "update_journal_page" } & z.infer<typeof updateJournalPage>);
export type BridgeCommand = import("./systems.js").SystemCommand | import("./play.js").PlayCommand | import('./assets.js').AssetCommand | import('./scene-json.js').SceneImport | PrepCommand | WorldCommand | LibraryCommand | JournalCommand | SessionCommand | CampaignCommand;
export type BridgeRequest = BridgeCommand & { id: string };

const journalResult = z.union([
  z.object({
    world: z.string(),
    foundryVersion: z.string(),
    journal: z.object({ uuid: z.string(), title: z.string() }).nullable()
  }),
  z.object({ pageUuid: z.string(), title: z.string(), format, source: z.string() })
]);
export const bridgeReply = z.union([
  z.object({ id: z.string().uuid(), result: z.union([journalResult, z.object({ data: z.record(z.string(), z.unknown()) })]) }),
  z.object({ id: z.string().uuid(), error: z.string(), notStarted: z.literal(true).optional() })
]);

export type JournalResult = z.infer<typeof journalResult>;
export type BridgeReply = z.infer<typeof bridgeReply>;
