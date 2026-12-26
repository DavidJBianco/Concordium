---
name: concordium-content
description: Import, compare or revise campaign material in Foundry VTT. Use for journal pages, at-a-glance GM notes, read-aloud text, NPCs, actors, item descriptions, compendiums, rollable tables, token artwork, control, vision and private information.
---

# Manage Foundry content

For advice only, use supplied material and bundled help. For live work, confirm the world and system with `describe_capabilities`. Keep source files intact. The GM and their AI supply content, game statistics and creative choices. Leave gaps visible rather than filling them.

For related edits, exclusions or an interrupted import, use the `review` guide with these content rules.

## Import and revise

1. Identify the intended documents. Search `find_documents` by type and parent, follow pagination and inspect exact UUIDs. A matching name is a candidate. Use `list_compendiums` and `search_compendium` for requested sources. Ask only when a choice matters. Never select a base creature on the GM's behalf.
2. Compare existing values with the source. Authority may differ by field, even within one NPC. Follow prior directions where applicable and ask about remaining conflicts. An omitted field stays untouched. Removal requires explicit direction.
3. Follow existing folder conventions or propose an organization based on the material. Get approval before creating folders. Show new entries, updates, conflicts and dependencies. Let the GM inspect, revise, exclude items or approve all independent changes together.
4. Check `describe_document_type` before writing. Use `apply_document_batch` for supported fields and `import_compendium_entry` for an approved world copy. Each import creates a new copy. Save returned UUIDs for dependent operations. For existing fields, `preview_document_updates` and `use_update_preview` support selected fields and conditional undo. Recheck current values before writing.
5. A batch stops at its first failure. Reconcile confirmed, failed, unknown and unattempted items. Continue independent approved work in fresh batches when the connection is valid. Skip dependents and explain why. Inspect unknown outcomes before retrying. Do not repeat successful creates. Report what still requires work in Foundry.

## At-a-glance presentation

Recommend an adapted preview for existing material. Offer edits or import as-is. Preserve format on copies. For new text prefer native Markdown where supported, unless the GM requests another format. Keep reference handouts concise. Preserve the voice and formatting of in-world letters, diaries and similar artifacts.

- Group information the GM needs together. Suggest pages from headings and let the GM reorganize before import. Group minor locations when useful. Avoid arbitrary page lengths. Minimize scrolling, page switching and opening multiple entries.
- For complex encounters, start with **GM At-a-Glance** as a short section or first page. Include relevant participants, motives, risks and triggers. Embed links naturally. Add separate navigation only for important links that do not fit. Skip redundant summaries for simple encounters.
- Repeat brief facts the GM will need immediately, such as tactics or what an NPC will divulge. Link to full entries for the rest. Use short bullets and bold cues.
- Include clearly labeled **Read aloud** blockquotes for meaningful introductions unless the GM opts out. Describe only what is immediately perceptible. Put conditional reveals under supplied triggers such as a successful search. Reserve additional quotes for discoveries that benefit from narration.
- For NPCs, include relevant appearance, mannerisms, motivations, knowledge versus willingness to share, secrets and background. For items, omit information already on the sheet. Omit irrelevant sections. Never invent facts, checks or DCs to complete a layout.

Example layout for a private GM page, using only details supplied for the encounter:

> **Read aloud**
>
> A door hangs from one hinge. Something scratches inside the tower.

**After examining the floor** — A second sound comes from beneath the floor.

**Investigation DC 15**

> **Read aloud on discovery**
>
> Under the debris, an iron ring lies flush with a trapdoor.

**GM only** — The guards upstairs flee if outnumbered.

## Protect private material before writing

Headings and quotes confer no privacy. Inspect effective ownership on both the journal and page with `get_document_ownership`, including offline readers. New pages inherit their parent. Never stage private text under an exposed parent while planning to fix access later.

- Flag every proposed Secret Block for review. Warn which players have Owner access. If a player owns the page, pause before adding secrets and offer a separate GM-only page in a private entry. If secret formatting cannot be verified in the chosen editor and a player view, use the same safe alternative with approval. Never change permissions without approval.
- Keep private item notes out of player-owned items entirely. Follow existing conventions or propose one private **GM Item Reference** journal with a page per relevant item. Link from the GM side.
- Use spoiler-free player labels. Check the destination, surrounding text and reader access before linking. See `delivery` for publishing or granting access.

## Journals, links and tables

- Use `create_markdown_page` or `create_journal_page` for supported sources. For edits, read with `read_markdown_page` or `read_journal_page`. Compare section by section. Offer individual changes and **Approve All**. Highlight direct Foundry edits and require explicit approval to replace them. If history is uncertain, ask which version takes precedence.
- Merge only approved sections into the full current source. Submit the exact previous `expectedMarkdown` to `update_markdown_page` or `expectedSource` with unchanged format to `update_journal_page`. Re-read and repeat review on conflict. Verify saved source. Generic page writes cannot rename or reorder pages. Guide those edits in Foundry.
- Add unambiguous `@UUID[uuid]{label}` links automatically. For ambiguous matches offer candidates. Before changing headings or page structure, inspect current sources and scene notes on demand. `search_campaign` finds candidates and outgoing links, but can miss incoming references. Inspect page sources and pins directly where practical. Identify unchecked scope. Asset reference tools only address file paths.
- Include proposed link and pin fixes in the same review, with exclusions. Check each source again before applying. Retain successful journal edits if repairs fail. Report each affected reference, cause and remedy. Flag unsupported heading anchors for manual verification.
- Offer to turn a clear random table into a `RollTable` with `TableResult` children. Flag gaps, overlaps and unclear formulas. Suggest mechanical corrections for approval without inventing missing results. Verify the approved table before replacing the inline table with a link. `use_roll_table` normalization rebuilds ranges and can change authored probabilities.

## Actors and placed tokens

- Inspect an existing actor by unique world `name` or `subjectUuid` using `inspect_actor`. For a specific placed creature use the Token UUID. Request `detail` of `system`, `effects` or `item` with its owned `itemUuid` as needed. Follow `nextOffset` for large results and protect private notes. Read `combat` for activities, targeting and rolls.
- Use the supplied actor details and Foundry defaults. Generic actor and item writes cover basic fields and art. Check supported fields before promising statistics or descriptions. Offer reviewed text for manual entry when necessary. `give_actor_item` copies an existing item into inventory. Use `overrides` only for fields advertised by `adapter.itemOptions`. Read game-specific details under `extensions` keyed by system ID on each actor and item.
- When adding an inventory item, preserve the GM’s chosen art or a suitable source icon. For custom items, missing art or generic placeholders, try `browse_assets` in Foundry’s public icons or campaign data for a recognizable match. Use a returned path for the owned item’s `img`. Leave the source item unchanged. Verify the owned copy and, when possible, that its image loads on the sheet. If no match is available, keep the default and report the gap. Correct broken art on the same item without granting another copy.
- Set portrait `img` separately from `prototypeToken.texture.src`. For a new actor with only a portrait, try the portrait for the token and warn it may fit poorly. For placed tokens offer a review across all scenes, grouped by scene and token. Compare against the old prototype, skip customized art by default and allow exclusions. Only change approved `texture.src` fields in place. Never recreate tokens. Where position, orientation, conditions or custom state cannot be verified, flag that limit and defer bulk propagation.
- For scene expectations use `check_scene_readiness` on the GM’s viewed level. Only preview privately with `switch_scene` operation `view` when authorized. Pair the exact `fromTokenUuid` with `to` (target token UUID) and `kind: "visibility"` expecting `visible` or `obscured`. Check `sight` or `movement` separately with `expected` set to `clear` or `blocked`. These also accept a canvas point. Treat unknown or missing predictions as unresolved. Check `targetHidden` for GM-only tokens. Use a player view to confirm the result.
- Keep new PCs private by default. Ask about player access once per request, including a batch of pregens. Check default ownership before sharing. Offer separate control and vision choices for accompanying creatures and a review on reassignment. Use `check_scene_readiness` with explicit roster, token and level as appropriate. Ownership alone proves neither control at the table nor what a player can see.
