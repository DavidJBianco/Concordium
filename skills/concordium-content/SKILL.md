---
name: concordium-content
description: Import campaigns and compendiums, edit journals, actors, items and roll tables, check permissions and links.
---

# Manage Foundry content

For advice only, use supplied material and bundled help. For live work, confirm the world and system with `describe_capabilities`. Keep source files intact. The GM and their AI supply content, game statistics and creative choices. Leave gaps visible rather than filling them.

For a personal Adventure compendium in an installable module ZIP, read `foundry-adventure-publication`. Skip it for ordinary compendium imports. For publishing a whole adventure to Foundry, guided adventure design or adaptation, read `adventure-authoring`. For adventure flowcharts and clue maps use `journal-diagrams`. For drafting, organizing or restyling journal pages, read `journal-authoring`. Skip it for a lookup, typo fix, verbatim import or permission check. Keep the existing layout and editable format for routine edits. Prefer native Markdown for new text unless the GM requests another format.

For related edits, exclusions or an interrupted import, use the `review` guide with these content rules.

## Import and revise

1. Identify the intended documents. Search `find_documents` by type and parent, follow pagination and inspect exact UUIDs. A matching name is a candidate. Use `list_compendiums` and `search_compendium` for requested sources. Ask only when a choice matters. Never select a base creature on the GM's behalf.
2. Compare existing values with the source. Authority may differ by field, even within one NPC. Follow prior directions where applicable and ask about remaining conflicts. An omitted field stays untouched. Removal requires explicit direction.
3. Follow existing folder conventions or propose an organization based on the material. Get approval before creating folders. Show new entries, updates, conflicts and dependencies. Let the GM inspect, revise, exclude items or approve all independent changes together.
4. Check `describe_document_type` before writing. Use `apply_document_batch` for supported fields and `import_compendium_entry` for an approved world copy. Each import creates a new copy. Save returned UUIDs for dependent operations. For existing fields, `preview_document_updates` and `use_update_preview` support selected fields and conditional undo. Recheck current values before writing.
5. A batch stops at its first failure. Reconcile confirmed, failed, unknown and unattempted items. Continue independent approved work in fresh batches when the connection is valid. Skip dependents and explain why. Inspect unknown outcomes before retrying. Do not repeat successful creates. Report what still requires work in Foundry.

## Protect private material before writing

Headings and quotes confer no privacy. Inspect effective ownership on both the journal and page with `get_document_ownership`, including offline readers. New pages inherit their parent. Never stage private text under an exposed parent while planning to fix access later.

- Flag every proposed Secret Block for review. Warn which players have Owner access. If a player owns the page, pause before adding secrets and offer a separate GM-only page in a private entry. If secret formatting cannot be verified in the chosen editor and a player view, use the same safe alternative with approval. Never change permissions without approval.
- Omit facts already on the item sheet. Keep private item notes out of player-owned items entirely. Follow existing conventions or propose one private **GM Item Reference** journal with a page per relevant item. Link from the GM side.
- Use spoiler-free player labels. Check the destination, surrounding text and reader access before linking. See `delivery` for publishing or granting access.

## Journals, links and tables

- Use `create_markdown_page` or `create_journal_page` for supported sources. For edits, read with `read_markdown_page` or `read_journal_page`. Compare section by section. Offer individual changes and **Approve All**. Highlight direct Foundry edits and require explicit approval to replace them. If history is uncertain, ask which version takes precedence.
- Merge only approved sections into the full current source. Submit the exact previous `expectedMarkdown` to `update_markdown_page` or `expectedSource` with unchanged format to `update_journal_page`. Re-read and repeat review on conflict. Verify saved source. Generic page writes cannot rename or reorder pages. Guide those edits in Foundry.
- Add unambiguous `@UUID[uuid]{label}` links automatically. For ambiguous matches offer candidates. Before changing headings or page structure, inspect current sources and scene notes on demand. `search_campaign` finds candidates and outgoing links, but can miss incoming references. Inspect page sources and pins directly where practical. Identify unchecked scope. Asset reference tools only address file paths.
- Include proposed link and pin fixes in the same review, with exclusions. Check each source again before applying. Retain successful journal edits if repairs fail. Report each affected reference, cause and remedy. Flag unsupported heading anchors for manual verification.
- Offer to turn a clear random table into a `RollTable` with `TableResult` children. Flag gaps, overlaps and unclear formulas. Suggest mechanical corrections for approval without inventing missing results. Verify the approved table before replacing the inline table with a link. `use_roll_table` normalization rebuilds ranges and can change authored probabilities.

## Actors and placed tokens

- Inspect an existing actor by unique world `name` or `subjectUuid` using `inspect_actor`. For a specific placed creature use the Token UUID. Request `detail` of `system`, `effects` or `item` with its owned `itemUuid` as needed. Follow `nextOffset` for large results and protect private notes. Read `combat` for activities, targeting and rolls.
- For creation, inventory grants, portraits, prototype or placed art, ownership and pregens load `character-management`. Keep new PCs private. Never propagate prototype changes to customized tokens without review.
- For tactical map creation and import planning load `battlemap-design`. For prepared maps, linked pins or coordinated vision checks load `scene-preparation`. Verify the exact scene, level, token and player before sharing.
