import { readFileSync, statSync } from "node:fs";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { CampaignWorkspace } from "./campaign-files.js";
import { placement, validateConfig } from "./campaign-paths.js";
import { targetContext } from "./foundry-bridge.js";

export function configuredSettings() {
  const filename = process.env.CONCORDIUM_CONFIG;
  if (!filename) return;
  const raw = JSON.parse(readFileSync(filename, "utf8"));
  if (raw.storage && (statSync(filename).mode & 0o077)) throw new Error("Protect config.json with mode 0600.");
  return validateConfig({ ...raw, campaignRoot: process.env.CONCORDIUM_HOST_ROOT ?? raw.campaignRoot });
}

export function configuredWorkspace(config = configuredSettings()) {
  const root = process.env.CONCORDIUM_CAMPAIGN_ROOT;
  if (config && root) return new CampaignWorkspace(config, root, config.rcloneConfig ? process.env.CONCORDIUM_RCLONE_CONFIG : undefined);
}

export async function campaignInstructions(workspace?: CampaignWorkspace, campaign?: string) {
  if (!workspace) return undefined;
  const selection = "When the GM selects or switches campaigns, call campaign_context immediately. Apply the selected campaign's guidance to all work, including questions and live play. The GM's current request takes precedence. Keep optional session recordings and transcripts local. Never upload or paste them into Foundry.";
  if (!campaign) return selection;
  const { instructions } = await workspace.context(campaign);
  const heading = "Selected campaign: " + campaign;
  return [heading, selection, instructions && ("Campaign AGENTS.md:\n" + instructions)].filter(Boolean).join("\n\n");
}

export function registerCampaignTools(server: McpServer, workspace?: CampaignWorkspace) {
  const campaign = z.object({campaign: z.string()});
  const target = z.object({target: z.string()});
  async function run(input: {campaign?: string; target?: string}, action: (ws: CampaignWorkspace) => Promise<Record<string,unknown>>) {
    try {
      if (!workspace) throw new Error("Enable the campaign workspace with the setup and up commands in the README.");
      const scope = targetContext.getStore();
      if (scope?.name && ((input.target !== undefined && input.target !== scope.name) ||
        (input.campaign !== undefined && input.campaign !== scope.campaign))) throw new Error("Choose this endpoint's configured campaign and target.");
      const result = await action(workspace);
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
  server.registerTool("list_target_files", {description: "List staged files under one target's managed directory.",
    inputSchema: target.extend({directory: z.string().optional()}), annotations: readOnly}, input => run(input, ws => ws.remoteFiles(input)));
  server.registerTool("campaign_transfer", {description: "Preview or apply selected uploads or downloads. Session recordings and transcripts are local-only. Inspect each result for conflicts, missing sources and unknown outcomes.",
    inputSchema: target.extend({direction: z.enum(["upload","download"]), paths: z.array(z.string()).min(1).max(100), apply: z.boolean().optional(),
      downloadDirectory: z.string().optional()})}, input => run(input, ws => ws.transfer(input)));
}
