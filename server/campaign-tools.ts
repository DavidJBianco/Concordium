import type { IdleShutdown } from "./idle.js";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { CampaignWorkspace } from "./campaign-files.js";
import { placement } from "./campaign-paths.js";
import { targetContext } from "./foundry-bridge.js";

export async function campaignInstructions(workspace: CampaignWorkspace, campaign?: string) {
  const selection = "When the GM selects or switches campaigns, call campaign_context immediately. Apply the selected campaign's guidance to all work, including questions and live play. The GM's current request takes precedence. Keep optional session recordings and transcripts local. Never upload or paste them into Foundry.";
  if (!campaign) return selection;
  const { instructions } = await workspace.context(campaign);
  const heading = "Selected campaign: " + campaign;
  return [heading, selection, instructions && ("Campaign AGENTS.md:\n" + instructions)].filter(Boolean).join("\n\n");
}

export function registerCampaignTools(server: McpServer, workspace: CampaignWorkspace, idle: IdleShutdown) {
  const campaign = z.object({campaign: z.string()});
  async function run(input: {campaign?: string}, action: (ws: CampaignWorkspace) => Promise<Record<string,unknown>>) {
    try {
      const scope = targetContext.getStore();
      if (scope?.name && input.campaign !== scope.campaign) throw new Error("Choose this endpoint's configured campaign and target.");
      const result = await idle.track(() => action(workspace));
      return { structuredContent: result, content: [{type: "text" as const, text: JSON.stringify(result)}] };
    } catch (error) {
      return { isError: true, content: [{type: "text" as const, text: error instanceof Error ? error.message : "Campaign operation failed."}] };
    }
  }
  const readOnly = { readOnlyHint: true };
  server.registerTool("campaign_context", {description: "Select or switch campaigns. Read this campaign’s standing instructions immediately for all tasks, including questions and live play. Also returns default folders and available targets.", inputSchema: campaign, annotations: readOnly},
    input => run(input, ws => ws.context(input.campaign)));
  server.registerTool("locate_campaign_file", {description: "Resolve a campaign-relative path and its host path for an authoring tool.", inputSchema: placement, annotations: readOnly},
    input => run(input, ws => ws.locate(input)));
  server.registerTool("list_campaign_files", {description: "List local campaign files, optionally by directory and case-insensitive path substring.",
    inputSchema: campaign.extend({directory: z.string().optional(), query: z.string().optional()}), annotations: readOnly}, input => run(input, ws => ws.list(input)));
  server.registerTool("read_campaign_text", {description: "Read the exact UTF-8 source of a campaign file up to 1 MiB.",
    inputSchema: campaign.extend({path: z.string()}), annotations: readOnly}, input => run(input, ws => ws.read(input)));
  server.registerTool("write_campaign_text", {description: "Create a local UTF-8 file or replace it when expectedText matches its current contents.",
    inputSchema: placement.extend({text: z.string(), expectedText: z.string().optional()})}, input => run(input, ws => ws.write(input)));
}
