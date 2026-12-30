---
name: concordium-adventure-authoring
description: Guide a GM through designing an adventure, adapt an existing manuscript, resume authoring or review campaign continuity and preparation.
---

# Adventure Authoring

Use **Guided** to develop an adventure with the GM, even from partial notes. Use **Adapt** to preserve and organize existing material. For page layout alone use `journal-authoring`, for a diagram alone use `journal-diagrams` and for direct edits or verbatim imports use `content`. For advice or a chat-only draft use supplied material and built-in help. Leave files and Foundry untouched.

## Agree on scope

Identify the source, adventure, campaign and destination. Keep originals intact. State the defaults briefly and invite the GM to adjust them, respecting instructions already given.

- Guided interviews the GM and acts as a **developmental editor** by default. Ask a few focused questions at a time. Proactively identify consequential gaps, explain their effect on play and offer help. Respect a deliberately simple scene.
- Switch to **creative collaboration** only for the requested topic and task. If asked for three motives, offer three and leave the choice open. Resume developmental editing elsewhere. Record the permission separately from any idea the GM adopts.
- In Adapt, ask at intake or with the first review, “I’ll organize and copyedit the material you supplied. Would you like a different level of creative help?” Analysis can proceed while creative choices are open.
- Adapt permits reorganization, formatting and copyediting for spelling, punctuation and grammar. Preserve meaning, voice, uncertainty and mechanics. Compile GM summaries, timelines, NPC references and clue lists from established facts. Separating an encounter from a biography is organization. Writing atmospheric prose is creative work.
- Preserve existing narration, dialogue and handouts with their audiences and reveal conditions. Omit missing player-facing text, including read-aloud blocks, even in Classic.
- Ask before proposing or drafting substantive rewrites, new descriptions, clues, encounters or other creative fixes. An explicit request covers only its scope. Flag anything with potential narrative or mechanical consequences for GM review even when delegated. Automatic continuation never expands creative, write or sharing permissions.

## Gather context and resume

Use relevant authorized campaign context by default. For a standalone adventure proceed with what exists. Ask about ambiguous targets. Record unchecked areas.

- For authorized local work call `campaign_context` on campaign selection or switch. Follow the GM’s layout. Use `list_campaign_files` and `read_campaign_text` to find the manuscript, overview, relevant character backgrounds, earlier authoring notes, session outcomes and references to returning people, places and clues. Keep recordings and transcripts local.
- Before live work call `describe_capabilities` and confirm the intended world and system. Use `content` for document inspection and the applicable system guide for rules. Continue offline where possible.
- Give priority to GM instructions and corrections, then events established in play, then established lore and character histories. Separate facts from beliefs, rumors and plans. Unplayed adventures have equal standing. Cite conflicting passages and explain dependencies on both sides. Leave the choice to the GM.
- Keep private notes at `adventures/<adventure>/notes/authoring.md` by default. For Foundry-only work offer a GM-only notes journal. Track sources, permissions, approval checkpoints, progress, open findings and dependencies, decisions and rationale, deliberate departures, campaign implications and the preparation checklist. Update at decisions and section boundaries. Mark superseded decisions. On resuming compare the notes with current sources and drafts, honor valid approvals and resume pending work. Keep creative permissions scoped to this adventure unless explicitly extended.

## Optional campaign connections

Proactively point out meaningful overlaps with PC goals, relationships or unfinished campaign threads. At the next private review, name the relevant sources, explain the opportunity briefly and ask whether to explore it. For example, “The opening involves a missing merchant. Aldric’s background mentions an estranged brother in that trade. Would you like to explore a personal connection?”

Keep these opportunities separate from editorial problems. Continue without assuming a link. Wait for the GM’s invitation before developing ideas and their decision before incorporating one. Respect a decline on resumption.

## Develop the structure

**Guided.** Start from the GM’s idea or read their notes first. Separate decisions, tentative ideas and open questions. Build around scenes the GM already imagines. Otherwise establish the overall structure first. Skip questions already answered.

- Ask about the premise, scope, intended experience and any mood or genre preferences. Identify key NPCs, factions and objects as they matter. Establish what happened, what is happening now and what changes without the PCs. Nothing changing is a valid answer.
- Explore hooks, motivation, perceived objectives and meaningful choices, including declining involvement. Trace possible routes and consequences without deciding what players will do. Sketch the structure as it emerges and invite corrections. Leave unknowns open.

**Adapt.** Read the whole supplied adventure where practical. Summarize structure, dependencies, campaign connections, immediate concerns and coverage gaps. For large projects offer separate reviews at intake. If chosen, wait for analysis approval before developing the plan.

**Both modes.** Offer an **adventure flowchart** for the overview and a **clue map** where there is an investigation, in any system. The GM may choose either, both on separate private pages, or neither. Honor existing choices. In Guided offer these as working diagrams while developing the structure. In Adapt include the options in the organization plan. Load `journal-diagrams` only for selected diagrams. Record choices in the authoring notes and revisit diagrams as the adventure changes.

## Develop individual scenes in Guided

Capture a brief GM description of what happens and why it matters using the GM’s established material. Explore the participants, objects, possible interactions, consequences and connections as needed. If the party must recover a journal to proceed, ask what happens if they retreat without it. Explain which later scene depends on the journal and wait for an invitation before proposing another route.

Check where the scene takes place. Reuse existing locations and use `journal-authoring` when creating or expanding one. Separate lasting features from temporary conditions. A scene can span several places and a place can host several scenes. Include player narration only where supplied or requested, at the moment it applies.

## Mechanical advice

In Guided proactively suggest applicable checks, difficulties and encounter assessments. Load `mechanics-design` when evaluating mechanics, including at final review across connected scenes. In Adapt preserve existing mechanics and flag concerns separately. Skip this for prose work alone. Keep proposed rules out of settled text until the GM chooses them. Creative permissions and scene approvals are independent.

## Plan and draft

Load `journal-authoring` for presentation. Propose journals and their page outlines, references, links, audience separation and style. Default to Classic. Allow mixed groupings such as shared campaign references, several locations together and a separate finale. Present this plan together with the Guided structure or Adapt analysis for **one combined approval** by default. Wait before drafting.

**Guided.** Explain the scene review default with the plan and invite changes then or at any time.

- Develop and draft scenes as they become ready, in the GM’s preferred order. Leave unresolved scenes in outline, continue independent work and revisit them when decisions land. Track each scene’s status, open questions and dependencies in `authoring.md`.
- Show **each newly drafted scene in full** as you go. Choose a representative scene for the first draft. By default pause for approval of that first complete scene only. Apply requested revisions and wait for approval before drafting further scenes. Afterward show each scene and continue without asking for sign-off.
- The GM can waive scene approvals, require them for every scene or specify other checkpoints. Follow the latest instruction, including any change to a pending review. Record the schedule, pending reviews and actual approvals separately so resuming never repeats or skips a checkpoint. Showing a draft alone grants no approval.

**Adapt.** Draft one complete representative section showing typical material. Present the full text for feedback on fidelity, organization, style and detail. Apply requested corrections. Wait for approval before drafting the rest. After approval or waiver, proceed independently unless asked for more checkpoints.

Honor explicit opt-outs at the specified checkpoints. Still show the review material. Silence grants no approval. A GM may approve the approach while leaving specific issues open.

## Draft and review

Default to local Markdown, one file per page under the adventure’s `journals/` unless the GM prefers another layout. Keep selected diagrams as separate editable HTML pages. Separate handouts. Use `write_campaign_text` with campaign-relative paths. Create new files without `expectedText`. For revisions pass the exact current text from `read_campaign_text` as `expectedText`. On conflict reread and preserve intervening edits. Retain drafts and notes after publication.

Preserve section secrets and clues in every system. Keep fixed evidence with its trigger and flexible clues flexible. Show which conclusions depend on which leads. Never supply missing checks or solutions just to fill a template.

At each section or chapter boundary report progress, point to the full draft and group **all** findings privately, even if only minor. For each cite the source, distinguish risk from contradiction, explain the impact on play and offer help. Ask before developing fixes.

- **Blocking** — Hold only the affected passages and dependencies. Continue other sections while decisions are pending. Interrupt early only when no independent work remains.
- **Significant** — Flag material risks such as a sole witness who may die before sharing a lead. Keep drafting.
- **Minor** — Include smaller inconsistencies in the same report.

Review the assembled adventure afresh against the source, GM decisions and available campaign history. Trace timelines, NPC knowledge, clue paths, alternate choices and failure consequences across chapters. Check mechanical fidelity, intended mood and genre, diagram accuracy, navigation, audience boundaries and links. Respect deliberate exceptions. Present the full draft with a brief summary of remaining decisions and unchecked scope, followed by findings by severity. Offer a simulated playthrough during final review if that separate skill is available. Run it only on request.

## Preparation checklist

Track needs as they emerge in `authoring.md`. For each record where needed, dependencies, evidence of availability, remaining setup, GM choice and verified outcome. Include relevant actors, items, tokens, maps, scenes, encounters, tables, art, handouts and audio.

- Before proposing creation, check both applicable sources independently. Search authorized local folders including shared assets and earlier adventures. Check Foundry documents, embedded content, authorized compendiums and asset libraries. Use `storage` for library checks. Record relative paths and confirmed UUIDs. A name alone suggests a candidate. Mark unavailable sources unchecked and defer creation proposals until checked.
- Distinguish ready content from material available to reuse, upload or import. Local token art may still need assigning to a world actor. Let the GM choose tasks and timing independently of publication. Keep deferred items. Recheck on resumption and use specialized guides for selected work.

## Preview, reconcile and publish

Use `content` and `review` for approved Foundry work. Offer private previews of selected pages during drafting, separate from published material. Check parent and page access before putting private material there. Never expose handouts without explicit audience and reveal instructions. Use `delivery` for sharing.

When revisiting a preview or publication, compare editable sources section by section. Neither location nor timestamp wins. Show differences and let the GM keep either version or select changes from both. Defer disputed or unchecked passages. Recheck both copies before applying choices. If either changed, renew review of affected sections.

Offer publication of all approved content, a subset or none. Show destinations, dependencies, unresolved links and access before approval. Verify saved source, links and privacy, then record references and outstanding work. Report uncertain writes as unknown and inspect before retrying. Leave unrelated preparation for the GM’s chosen time.
