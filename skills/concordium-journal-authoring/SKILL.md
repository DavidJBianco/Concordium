---
name: concordium-journal-authoring
description: Draft, organize or restyle Foundry journals, read-aloud text, NPC references and clue lists.
---

# Journal Authoring

Use this shared guide to shape supplied material into usable journal pages. For advice or a draft, work offline from the GM’s brief. Leave the game and personal files untouched. Preserve established facts, terminology and uncertainties. Flag missing information.

For routine reads, corrections or verbatim imports use `content`. For authorized Foundry work, first call `describe_capabilities` and confirm the world and system. Use `content` for permission advice, document links, writes and verification. Headings and blockquotes give no access protection. Keep GM notes separate from player material and check the parent and page before writing. A draft never authorizes a write or reveal.

## Choose the presentation

Recommend an adapted preview for existing material. Offer edits or import as-is. Preserve format on copies. For new text prefer native Markdown where supported, unless the GM requests another format. Keep reference handouts concise. Preserve the voice and formatting of in-world letters, diaries and similar artifacts.

Organize overviews and references by topic. For lore or session notes, group related facts, decisions and open questions under searchable names. Link recurring people and places to their main entries. Mark unresolved references in drafts until a destination is confirmed.

## Propose the journal outline

For a GM overview of scene connections offer an adventure flowchart. For tracing evidence to conclusions offer a clue map. Respect prior choices. Load `journal-diagrams` when drafting or revising either diagram. A prose outline or list of clues alone needs no diagram guide.

Recommend a grouping during authoring. Explain the tradeoff between fewer windows and easier navigation or side-by-side reference. Let the GM keep, split or regroup any subset before import. A short adventure usually fits in one entry. For multiple adventures or phases, offer a campaign journal with shared context and links to adventure, phase or major location journals. Group related locations even when others stand alone. Separate material with different audiences.

Offer a private **Key NPCs** page when the cast warrants it. Put recurring figures at campaign level and local ones with their adventure or phase. Use a heading per name, roleplaying cues, motives, secrets, what they know versus what they will share and links to relevant scenes. Repeat immediate reactions in the scene. Avoid duplicating biographies.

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
