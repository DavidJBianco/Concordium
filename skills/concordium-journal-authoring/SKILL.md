---
name: concordium-journal-authoring
description: Draft, organize, restyle or export journals with Markdown source, PDF, HTML and Foundry editions, read-aloud text, NPCs and clues.
---

# Journal Authoring

Use this shared guide to shape supplied material into usable journal pages. For advice or a draft, work offline from the GM’s brief. Leave the game and personal files untouched. Preserve established facts, terminology and uncertainties. Flag missing information.

For routine reads, corrections or verbatim imports use `content`. For authorized Foundry work, first call `describe_capabilities` and confirm the world and system. Use `content` for permission advice, document links, writes and verification. Headings and blockquotes give no access protection. Keep GM notes separate from player material and check the parent and page before writing. A draft never authorizes a write or reveal.

For art direction, illustrated props or credits load `asset-preparation`. Skip it for handout wording or page layout alone.

## Choose the presentation

Recommend an adapted preview for existing material. Offer edits or import as-is. Preserve format on copies. For new text prefer native Markdown where supported, unless the GM requests another format. Keep reference handouts concise. Preserve the voice and formatting of in-world letters, diaries and similar artifacts.

Organize overviews and references by topic. For lore or session notes, group related facts, decisions and open questions under searchable names. Link recurring people and places to their main entries. Mark unresolved references in drafts until a destination is confirmed.

## Propose the journal outline

Make **Dramatis personae** the first section of the GM overview when the adventure has a cast. Before the history, list names and roles in a few lines. Group minor characters by function. Link to **Key NPCs** for detail.

For a GM overview of scene connections offer an adventure flowchart. For tracing evidence to conclusions offer a clue map. Respect prior choices. Load `journal-diagrams` when drafting or revising either diagram. A prose outline or list of clues alone needs no diagram guide.

Recommend a grouping during authoring. Explain the tradeoff between fewer windows and easier navigation or side-by-side reference. Let the GM keep, split or regroup any subset before import. A short adventure usually fits in one entry. For multiple adventures or phases, offer a campaign journal with shared context and links to adventure, phase or major location journals. Group related locations even when others stand alone. Separate material with different audiences.

Offer a private **Key NPCs** page when the cast warrants it. Put recurring figures at campaign level and local ones with their adventure or phase. Use a heading per name, roleplaying cues, motives, secrets, what they know versus what they will share and links to relevant scenes. Repeat immediate reactions in the scene. Avoid duplicating biographies.

## Organize the Foundry journal sidebar

Plan the sidebar alongside the outline. Follow the world's existing conventions first. For a dedicated one-shot keep the main adventure journal at the top level. In a campaign keep the campaign overview at the top level and each adventure overview directly inside its adventure folder. Keep a small adventure in one entry when practical.

- **Player Handouts** holds separate player-safe entries in likely discovery order. Keep related props together. Use neutral titles that do not spoil the investigation.
- **GM Reference** holds separate private notes, annotated maps, charts and artwork collections in likely lookup order. Keep short reference pages in the main journal.
- For larger collections consider **Chapters**, **Locations** or **NPCs** only when several separate entries warrant them. Skip empty folders and avoid a second copy of an entry. Link shared references from the overview.

Obtain approval for new folders as described in `content`. For authorized changes move existing entries in place. Check `describe_document_type` for Folder and JournalEntry. Set a new ordered JournalEntry folder's `sorting` to `m` (manual) and assign spaced numeric `sort` values to its entries. The entry's `folder` takes the folder ID. Alphabetical sorting ignores entry sort values. Respect an existing manual order and the GM's root sorting preference. If manual order is unavailable, offer an ordered index or approved numeric prefixes. Verify the displayed order where possible, UUIDs, links and parent and page access. Folder membership never grants or protects access.

## Navigation and complete journal exports

For adventure publication follow `adventure-authoring` for scope, approval and target status. Reuse the play environment and publication choices. Apply the steps below only to requested publications. A chat draft, review copy or routine journal edit does not start publication.

**Markdown is always the first publication target.** Deliver editable UTF-8 Markdown for the approved pages in reading order, with descriptive filenames, headings and portable relative links. Include a linked contents page for a collection. Keep referenced illustrations and editable HTML diagrams alongside the source with relative paths. Keep private working notes and unselected content out. Separate GM and player files. Preserve the manuscript and working drafts. If the agreed destination already holds the exact approved files, verify and record them as the published edition without duplicating them. Otherwise produce a distinct copy. Reopen and compare with the approved scope, check local links and assets and provide the GM the Markdown location before making dependent editions. With no campaign folder, use an authorized client file or downloadable bundle.

For local adventures keep the editable pages in `journals/`. Assemble the complete approved reading edition at the adventure root as `<title>.md` with linked contents, the page text and usable diagram references. The GM’s `README.md` is a short roadmap. Keep requested PDF and HTML beside the Markdown. Rebase links for each destination and check anchors, handouts and artwork offline. Preserve separate editable diagrams. Keep per-page proofs in `notes/drafts/`. Reconcile changes to either Markdown copy before regenerating.

For a separately requested installable Foundry ZIP, follow `foundry-adventure-publication` after verifying Markdown. Skip for live journals alone.

Build every additional target directly from that verified edition. Preserve the chosen scope and all reveal boundaries. Keep target-specific link transformations out of the source. Use available client export tools for generated files. Never send binary data through `write_campaign_text`. If a renderer is unavailable, report the affected format as outstanding and finish the others.

Identify every adventure edition by title, including the opening GM journal in Foundry. Honor the chosen presentation. Include the optional byline and copyright notice independently where supplied. Collapse missing lines without empty labels or separators. Keep these credits outside in-world props and retain required attributions.

**Default credit layouts.** Let the GM override any format independently. Offer an illustrated opening, a first-page heading or a quiet footer with the title still at the top. Use approved, audience-appropriate artwork. Fall back to the first-page heading when suitable art is unavailable.

- **PDF guide** — illustrated title page before the journal. Include it in pagination and recheck all destinations.
- **HTML** — illustrated opening above the guide with navigation close at hand.
- **Markdown** — first-page heading with credits directly under the title, before the contents.
- **Foundry** — first-page heading on the opening GM journal page. Keep the adventure title as the journal name.
- **Print companion** — abbreviated first-page heading and optional credits on the linked print index. Avoid a separate cover by default.

Use descriptive titles for cross-references throughout the journal, including diagrams. In HTML and Foundry link the title directly. Omit page numbers when links work. Verify local destinations and use verified page UUIDs in Foundry. Keep a readable title if a link is pending.

**HTML.** Produce a complete, locally viewable edition with a linked contents list, stable section anchors, legible headings, read-alouds and diagrams. Escape supplied text. Embed authorized assets or bundle them with relative paths. Avoid scripts and remote dependencies. Open the delivered copy offline, follow navigation and cross-links, and check images and wrapping at narrow and wide widths. Never deploy a website or expose private material through a public link merely because HTML was selected.

For a GM journal PDF include the full journal by default, from the opening reference pages through every playable scene and the aftermath. Keep player handouts separate. Identify any requested excerpt as such. Give each printed page a visible number. Use internal PDF links with the title first and the actual printed destination in parentheses, e.g. **The Return (p16)**. A journal page can span several sheets. Resolve numbers after layout and recheck after changes. Open the exported PDF, compare its contents to the journal outline and verify that links land on the named pages without relying on local files.

**Print companion.** For a full adventure PDF with printable assets, default to a separate `<title> - Print Companion.pdf` beside the guide. Check the selected versions and audience against the inventory. Include approved handouts, portraits, scene art and printable maps. Group by type, using discovery order within each group. Keep private keys, tracking sheets and annotated maps distinct from pages intended for players. Skip drafts, test placements and redundant variants. Do not create new story material or grant player access.

For missing game information consider authorized local references, Foundry actors and compendiums, or relevant rules tools from another MCP server the client can access. No additional connection is required. Keep private details out of external queries. Honor the GM’s edition and custom sheets. Distinguish access for lookup from permission to reproduce material.

- Check the cast, encounters and local or Foundry roster for every available character sheet or stat block, including noncombatants, monsters and supplied pregens. Put each available portrait immediately before its sheet. Include sheets without portraits and portraits without sheets. Use one sheet with separate tracking spaces for identical creatures. Preserve distinct variants. Verify rules, permissions and attribution. Flag missing or restricted material. Exclude test actors. Omit token cutouts unless requested. Include a tracker only when it helps run this adventure.
- Group single-sheet maps together, immediately followed by their tiled sets in matching order. Maximize usable map area within printable margins while preserving geometry and any agreed scale. Use the reference sheets as assembly guides. Keep tile labels compact with coordinates, page number and trim marks. Put shared printing guidance on the index, without repetitive assembly instructions on tiles. State the actual scale and any alternative print percentage for standard miniature spacing.

Use a compact title and any supplied credits on the linked print index. Give actual page numbers and ranges. Make each prop independently printable on a fresh sheet with a neutral, removable title and page number outside the artwork. Preserve aspect ratios and printable margins. Mark GM pages clearly and identify the packet as private when mixed. For tiled maps give assembly coordinates, trim marks, scale, a calibration ruler and actual-size instructions. Distinguish reference maps from scaled maps. Verify the delivered PDF offline, including index destinations, readable details, seams, scale and reveal boundaries. Recheck on revision.

**Foundry Journals.** Use the approved world and access plan. Preserve native editable Markdown for text and editable HTML for selected diagrams. Resolve local references to verified destinations in this edition. Reopen the saved pages to check source, navigation, assets and access. Publication alone never reveals a handout.

## Present scenes in play order

Use **Classic** by default for new and adapted adventure scenes. Write connected prose. In Markdown drafts use `##` for sections and `###` for nested topics so Foundry can build the table of contents. Reserve bold labels for cues within a section. Honor the GM’s choice of Compact (brief cues), Hybrid (narration with action prompts) or another layout. Adapt this order for locations and encounters. Skip empty or redundant sections.

1. Describe the situation and its purpose for the GM in a sentence or brief paragraph. For a location, establish the place and its role. Keep persistent features together and put temporary changes with the relevant scene. For complex encounters use **GM At-a-Glance** here or on a dedicated first page. Flag urgent triggers up front.
2. Read-aloud text is optional. For a new location page, offer a **Read aloud** blockquote for immediate perceptions. For scenes, put narration at its trigger, which may come later. Preserve supplied narration when adapting. In Guided and Adapt, omit missing narration unless the GM requests it.
3. Under **What the party notices**, distinguish automatic observations from supplied passive thresholds and other entry checks. Resolve these before players act.
4. Under **Key information**, explain motives, stakes and consequences. Use descriptive subheadings for features, decisions and developments. Put later discoveries under their actual triggers. Never invent facts, checks or DCs to complete a layout.
5. When useful, add **Secrets and clues** for further leads. Keep evidence with its discovery trigger and link related scenes.

This private GM page uses details and thresholds supplied for the encounter.

```markdown
The abandoned watchtower hides a way underground. Three goblins keep watch upstairs.

> **Read aloud**
>
> A door hangs from one hinge. Something scratches inside the tower.

## What the party notices

Fresh tracks lead inside. **Passive Perception 15+** — A second sound comes from beneath the floor.

## Key information

The goblins flee if outnumbered.

### Search the floor · Investigation DC 15

> **Read aloud on discovery**
>
> Under the debris, an iron ring lies flush with a trapdoor.
```

## Secrets and clues

In any system, an investigation can occupy one scene or the whole adventure. Preserve the GM’s section-by-section secrets and clues. Keep them private until revealed.

- Distinguish the underlying fact from the evidence characters can find. Put each clue with its source, discovery trigger and any lead it opens. Respect fixed locations, witnesses and checks. Keep flexible secrets available to the GM. Suggest new opportunities only when invited, without moving established evidence or assuming discovery.
- For several connected leads, offer a GM reference grouped by conclusion. Link back to the scenes that supply evidence. Flag missing or fragile paths for review and keep player theories separate from confirmed discoveries. Use the active system guide for mechanics.
- When stronger evidence improves an outcome, show what each case establishes and what the party can still achieve with partial evidence. Carry those differences into the clue map. Reserve **AND** for genuine prerequisites within a case and **OR** for alternative routes. Keep the strongest proof optional whenever a weaker case can succeed.
