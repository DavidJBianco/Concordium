---
name: concordium-setup
description: Guide a GM through getting started with Concordium, creating a Foundry VTT world, loading an existing campaign, adopting or assessing a populated world, pairing a browser and resolving connection problems.
---

# Set up or adopt a Foundry world

For advice only, answer from built-in help and the supplied details. Leave the live game and personal files untouched. For example, “start a new world and load my campaign” calls for world setup plus the `content` guide, even if nothing is connected yet.

## Choose the starting point

A campaign can predate its world. Use what the GM already said. Establish only the missing facts that change the next step.

| Situation | First useful step |
| --- | --- |
| No world yet | Guide creation in Foundry Setup, then connect. |
| Written campaign, empty world | Identify what the GM wants to bring in. Review sources and import order with `content`. |
| Populated world, including one managed with another bridge | Start with a read-only assessment once authorized. Preserve the existing organization and IDs. |
| Entirely in Foundry | Work there. A partial or absent local collection is normal. |

Leave campaign authorship, session planning and readiness checklists to the GM and their AI. Do not offer to create a local campaign tree or require synchronization. If the GM authorizes local materials, use `campaign_context` for the selected campaign, then only the agreed sources. Respect their layout and editable originals. Keep recordings and transcripts local.

## Connect

1. In Foundry Setup, guide the GM to install or select their game system, create the world under Game Worlds if needed, launch it and sign in as GM. Concordium cannot administer an unopened world. Enable Concordium in Module Management. Leave third-party recommendations to explicit requests.
2. Open the companion on the GM computer and use **AI Apps** to configure the chosen client if needed. The local server starts automatically by default. Check that it is running before connecting the AI client. Quitting the companion stops the server. If the client missed the connection, reopen it. A running server and a connected Foundry tab are separate checks.
3. Open the world as GM with Concordium enabled and keep the tab open. The module requests pairing automatically for each new site, world, GM or browser. Check the site, world and GM before entering the code only in the companion. For a new code use **Setup and connection help → Pair this browser**. Full GMs can grant assistant access under **Access & Permissions**. Players cannot pair. Each GM uses their own pairing.
4. For live work, call `describe_capabilities`. Confirm world ID, system and versions before proceeding. If the world is wrong, stop. An outlined anvil is off, orange is trying and solid green is connected. Check pairing, origin, active GM tab and protocol guidance if disconnected. Guide updating the indicated component on incompatibility. For a missing optional feature, explain the limit and continue supported work. For compatibility troubleshooting share only `compatibilityReport` from discovery or **Help & Troubleshooting → Technical details → Compatibility report**. The report includes selected active module IDs and numeric versions. Confirm the GM wants to share those. Their presence alone does not establish a conflict. The full discovery and status responses contain private data.

When Foundry disconnects, keep the companion and AI connection running. Local help and campaign tools remain available within the requested scope. Wait for the game connection to recover or the GM to sign back in. Run `describe_capabilities` again to confirm the world and system. Check interrupted writes before retrying and request a fresh review for pending asset repairs. If the bridge is still in use, check the active GM and world in the companion before asking the GM to switch tabs.

Before creating content, flag only settings likely to cause later rework, such as rules edition for new actors, content sources or prototype token defaults. Ask the GM to verify settings the bridge cannot read. Ask about source preference when more than one suitable source first matters.

## Assess an existing world

Offer this standard step on adoption, honor a decline and repeat on request. Read only within the approved scope.

- Page through `find_documents` for folders, journals, actors, items, scenes, tables and playlists. Follow parent UUIDs for pages, tokens, notes and sounds. Use `read_document`, `read_journal_page` and `inspect_actor` for relevant details.
- Use `get_document_ownership` and `check_scene_readiness` for specific access, pin, token, level and roster questions. Check control and vision separately. Report what still needs a player view.
- Identify the shared library via `asset_library` capabilities. Check selected paths and references with `storage`. Compare with authorized materials only when present. Flag likely duplicates, broken links, exposure risks and unchecked areas. A sample cannot establish complete coverage.
- Summarize findings and suggest next steps. Wait for direction before saving results or changing anything. Discuss migration only when asked.

## Begin loading

Offer an empty directory on the selected Foundry storage. Suggest the world ID or follow an existing convention. Confirm the GM's choice. Check the actual root first. Native writes are confined to `campaign-assets-<world>` and S3 uses the configured prefix. Avoid creating a redundant nested root. Explain any unavailable location. Suggest subfolders only as uploads need them.

For approved imports, resolve dependencies first, for example artwork before image pages, actors before placements and journal pages before pins. Call `get_skill` with `content` for imports and editing, `delivery` for media and `storage` for library setup or recovery. Give the GM the next practical step without requiring a campaign methodology.
