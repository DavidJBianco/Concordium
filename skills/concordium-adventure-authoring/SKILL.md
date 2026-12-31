---
name: concordium-adventure-authoring
description: Design, adapt, review or prepare an adventure and publish Markdown first, optionally adding PDF, HTML or a complete Foundry adventure.
---

# Adventure Authoring

Use **Guided** to develop an adventure with the GM, even from partial notes. Use **Adapt** to preserve and organize existing material. For page layout alone use `journal-authoring`, for a diagram alone use `journal-diagrams` and for direct edits or verbatim imports use `content`. For advice or a chat-only draft use supplied material and built-in help. Leave files and Foundry untouched.

For a direct publication request, resume at **Preview, reconcile and publish** with the approved source. Skip the design interview and proposal. Use `journal-authoring` for the selected journal exports.

## Agree on scope

Identify the source, adventure, campaign and destination. Keep originals intact. State the defaults briefly and invite the GM to adjust them, respecting instructions already given.

- Guided interviews the GM and acts as a **developmental editor** by default. Ask a few focused questions at a time. Proactively identify consequential gaps, explain their effect on play and offer help. Respect a deliberately simple scene.
- Switch to **creative collaboration** only for the requested topic and task. If asked for three motives, offer three and leave the choice open. Resume developmental editing elsewhere. Record the permission separately from any idea the GM adopts.
- In Adapt, ask at intake or with the first review, “I’ll organize and copyedit the material you supplied. Would you like a different level of creative help?” Analysis can proceed while creative choices are open.
- Adapt permits reorganization, formatting and copyediting for spelling, punctuation and grammar. Preserve meaning, voice, uncertainty and mechanics. Compile GM summaries, timelines, NPC references and clue lists from established facts. Separating an encounter from a biography is organization. Writing atmospheric prose is creative work.
- Preserve existing narration, dialogue and handouts with their audiences and reveal conditions. Omit missing player-facing text, including read-aloud blocks, even in Classic.
- Ask before proposing or drafting substantive rewrites, new descriptions, clues, encounters or other creative fixes. An explicit request covers only its scope. Flag anything with potential narrative or mechanical consequences for GM review even when delegated. Automatic continuation never expands creative, write or sharing permissions.

## Play environment and publication targets

For Guided and Adapt, record two separate choices per adventure in `authoring.md` or the agreed private notes. Reuse them across skills and sessions. Infer from the GM’s instructions, ask only when a decision affects the work and update affected entries when a choice changes. Never infer intent from connection status.

- **Play environment** determines preparation. Suggest **Foundry** by default. **Standalone** supports play without Foundry, including print or another tabletop. **Both** requires independent usability in each environment. **Undecided** allows common work to continue without assuming either setup. A one-shot independent of a campaign can still be played in Foundry.
- **Publication targets** determine what to deliver. Every publication includes **Markdown first**. Add **PDF**, **HTML**, **Foundry** or any combination the GM requests. Foundry includes the playable adventure by default. Honor narrower requests such as journals only. Record preferences separately from approval for the current run. Choosing Both for play does not request publication.

Track three milestones independently. **Authoring complete** means the manuscript was reviewed and approved. **Preparation complete** means required resources are ready in every chosen play environment. **Publication complete** means all targets requested for this revision were delivered and verified. Mark publication unrequested when none was chosen. Optional extras never block completion.

## Gather context and resume

For authorized source PDFs and rulebook lookups, use `local-references`. Prefer the client's suitable reader and use the local companion as a fallback.

Use relevant authorized campaign context by default. For a standalone adventure proceed with what exists. Ask about ambiguous targets. Record unchecked areas.

- For authorized local work call `campaign_context` on campaign selection or switch. Follow the GM’s layout. Use `list_campaign_files` and `read_campaign_text` to find the manuscript, overview, relevant character backgrounds, earlier authoring notes, session outcomes and references to returning people, places and clues. Keep recordings and transcripts local.
- Before live work call `describe_capabilities` and confirm the intended world and system. Use `content` for document inspection and the applicable system guide for rules. Continue offline where possible.
- Give priority to GM instructions and corrections, then events established in play, then established lore and character histories. Separate facts from beliefs, rumors and plans. Unplayed adventures have equal standing. Cite conflicting passages and explain dependencies on both sides. Leave the choice to the GM.
- Keep private notes at `adventures/<adventure>/notes/authoring.md` by default. For Foundry-only work offer a GM-only notes journal. Track sources, permissions, approval checkpoints, progress, open findings and dependencies, decisions and rationale, deliberate departures, campaign implications and the preparation checklist. Update at decisions and section boundaries. Mark superseded decisions. On resuming compare the notes with current sources and drafts, honor valid approvals and resume pending work. Keep creative permissions scoped to this adventure unless explicitly extended.

## Local adventure layout

Use the GM’s existing conventions. For a new adventure create folders only as needed. On an authorized reorganization, inventory the original tree first.

- Keep the root for `README.md` and complete editions named for the adventure. Publish `<title>.md` alongside requested `<title>.pdf` and `<title>.html`. Keep the verified ZIP and all generated Foundry documents under `dist/foundry/`. Link the ZIP from the README. A live Foundry publication alone produces no ZIP. Give partial editions a distinct scope and preserve the full edition.
- Write a GM-facing README with a one-paragraph maximum overview, then a short bulleted roadmap of relative links. Lead with the editions present. Link major resources, including individual key character folders, named maps, handouts and the preparation checklist. Keep the file inventory in the notes. Refresh links after changes. Keep the README private.
- Keep editable pages and diagrams in `journals/`, player props in `handouts/`, each character’s materials in `characters/<name>/`, illustrations in `art/`, playable maps in `maps/<location>/`, supplied sound in `audio/` and editable geometry and build inputs outside `dist/`.
- Under `notes/` keep decisions and inventory, reusable masters and prompts in `sources/`, reviews and playtests in `reviews/`, private installation records in `publication/` and temporary previews, rejected alternatives, superseded drafts and intermediate renders in `drafts/`. Keep drafts through authoring. Never infer approval or disposability from a filename.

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

When game information would help, consider relevant Foundry documents and visible compendiums, local references or a rules tool exposed by the client through another MCP server. These are options in no fixed order. Respect the GM’s system, edition, approved sources and access choices. Query by rule or creature name without sending private campaign material to outside services.

In Guided proactively suggest applicable checks, difficulties and encounter assessments. Load `mechanics-design` when evaluating mechanics, including at final review across connected scenes. In Adapt preserve existing mechanics and flag concerns separately. Skip this for prose work alone. Keep proposed rules out of settled text until the GM chooses them. Creative permissions and scene approvals are independent.

## Plan and draft

Load `journal-authoring` for presentation. Propose journals and their page outlines, references, links, audience separation and style. Default to Classic. Allow mixed groupings such as shared campaign references, several locations together and a separate finale.

When presenting or revising the structure and journal proposal, load `adventure-proposal`. Show the review **in chat** whenever possible, with a complete Markdown fallback. Include the Guided structure or Adapt analysis and the journal plan for **one combined approval** by default. Respect separate reviews or waivers. Wait for the applicable approval before drafting. Skip the proposal guide for interviews, standalone diagrams, ordinary scene work and resuming an approved plan.

**Guided.** Explain the scene review default with the plan and invite changes then or at any time.

- Develop and draft scenes as they become ready, in the GM’s preferred order. Leave unresolved scenes in outline, continue independent work and revisit them when decisions land. Track each scene’s status, open questions and dependencies in `authoring.md`.
- Show **each newly drafted scene in full** as you go. Choose a representative scene for the first draft. By default pause for approval of that first complete scene only. Apply requested revisions and wait for approval before drafting further scenes. Afterward show each scene and continue without asking for sign-off.
- The GM can waive scene approvals, require them for every scene or specify other checkpoints. Follow the latest instruction, including any change to a pending review. Record the schedule, pending reviews and actual approvals separately so resuming never repeats or skips a checkpoint. Showing a draft alone grants no approval.

**Adapt.** Draft one complete representative section showing typical material. Present the full text for feedback on fidelity, organization, style and detail. Apply requested corrections. Wait for approval before drafting the rest. After approval or waiver, proceed independently unless asked for more checkpoints.

Honor explicit opt-outs at the specified checkpoints. Still show the review material. Silence grants no approval. A GM may approve the approach while leaving specific issues open.

## Draft and review

Default to local Markdown, one file per page under the adventure’s `journals/` unless the GM prefers another layout. Keep selected diagrams as separate editable HTML pages. Separate handouts. Follow `journal-authoring` for the opening cast list, navigation and complete journal PDF. Use `write_campaign_text` with campaign-relative paths. Create new files without `expectedText`. For revisions pass the exact current text from `read_campaign_text` as `expectedText`. On conflict reread and preserve intervening edits. Retain drafts and notes after publication.

Preserve section secrets and clues in every system. Keep fixed evidence with its trigger and flexible clues flexible. Show which conclusions depend on which leads. Never supply missing checks or solutions just to fill a template.

At each section or chapter boundary report progress, point to the full draft and group **all** findings privately, even if only minor. For each cite the source, distinguish risk from contradiction, explain the impact on play and offer help. Ask before developing fixes.

- **Blocking** — Hold only the affected passages and dependencies. Continue other sections while decisions are pending. Interrupt early only when no independent work remains.
- **Significant** — Flag material risks such as a sole witness who may die before sharing a lead. Keep drafting.
- **Minor** — Include smaller inconsistencies in the same report.

Review the assembled adventure afresh against the source, GM decisions and available campaign history. Trace timelines, NPC knowledge, clue paths, alternate choices and failure consequences across chapters. Check mechanical fidelity, intended mood and genre, diagram accuracy, navigation, audience boundaries and links. Respect deliberate exceptions. Present the full draft with a brief summary of remaining decisions and unchecked scope, followed by findings by severity. Offer a simulated playthrough during final review. Load `simulated-playthrough` only when the GM requests or accepts it. If declined, finish the editorial review without loading it.

## Preparation checklist

**Review preparation alongside the draft.** In Guided, after each scene or revision, show a short private **Scene preparation** note in chat. In Adapt do this at the section review. Identify what the GM needs to run it, optional enhancements and what is already usable. Say when no extra assets are needed. Consider maps, art, tokens, handouts, audio, actors, items, scenes, encounters and tables only where relevant. Keep this outside narration and the journal page. Continue independent drafting while asset decisions are pending.

Maintain one running checklist in `authoring.md` for authorized local work. Otherwise keep it in the agreed private medium. Update existing entries on revision, cross-reference shared assets across scenes and retire obsolete tasks without losing GM choices. Summarize changes in chat. Reconcile the complete list at final review.

For Foundry play track an actor sheet and a usable prototype token for every key NPC by default. Cross-check the cast and Key NPCs page against the scenes. Include patrons, witnesses and potential companions even without a planned combat or map appearance. Respect GM exclusions. Distinguish purely historical references from characters who could appear in play and flag uncertain cases. Record the agreed system statistics, artwork and unresolved decisions for each NPC. A prepared token does not commit the character to accompanying the party.

For each entry track the scenes and purpose, priority, audience and reveal trigger, dependencies, separate local and Foundry evidence, remaining setup, GM choice and verified outcome. Example — a signed note handed over in scene 1 and compared in scene 4 needs one entry. Record the signature as a dependency, when players receive it and whether the GM can actually show it.

- Load `asset-preparation` for finding, selecting, creating or revising assets, inventory and credits. Skip for checklist reminders alone. Before proposing creation, check the requested source or search the adventure, campaign and shared Assets in order. Stop at suitable candidates and show new selections for confirmation. Expand to Foundry or other collections on request. Verify required world setup separately when preparing for Foundry.
- Load `battlemap-design` when the GM chooses to design a tactical map or prepare a supplied map for play. Skip for a checklist entry, illustration, adventure diagram or publication of an already prepared scene.
- Track status per environment. **Ready** means verified for use, **Available** means reusable with setup, **Needed** means confirmed missing and **Deferred** records a GM choice. Mark a relevant inaccessible source **Pending verification**. For Standalone omit Foundry setup or mark it **Not applicable**, even with a connected GM tab. A disconnected Foundry campaign still needs its world checks. For Both, a usable printable map can be Ready while the corresponding scene is Pending verification.
- For Standalone check that the GM can run the adventure with the selected materials alone. Consider accessible rules or stat references, encounters, maps, player props and tracking aids as relevant. Do not require actors, tokens, UUIDs or live previews to finish standalone preparation.
- Distinguish ready content from material available to reuse, upload or import. Local token art may still need assigning to a world actor. Let the GM choose tasks and timing. Reconcile required setup when publishing a Foundry adventure. Keep deferred items. Recheck on resumption and use specialized guides for selected work.
- A requested read-aloud belongs in the current draft at its trigger. Listing a supporting artifact grants no permission to create, import or reveal it. Work on explicitly requested materials when ready, even before scene approval. Keep unresolved details open.
- **Review new or revised supporting assets.** Show the result to the GM and ask for approval or changes. A verified file is still a draft. Leave its checklist entry open and mark the version awaiting approval until the GM accepts it or explicitly waives that review. Record the decision for that version and preserve it on resume. Keep asset approval separate from scene approval, Foundry setup and player sharing.

## Preview, reconcile and publish

Record the required adventure title and two independently optional fields in the private publication notes, the author byline and the copyright notice. Reuse the GM’s exact approved wording across Markdown, PDF, HTML, the print companion and Foundry. Omit absent fields entirely, including from file metadata. Never infer a name, rights holder, year or notice from a profile, login or file. Preserve required third-party credits separately. Recheck on revision.

Use the `journal-authoring` layout defaults without an extra approval step. Let the GM override each format independently and record those choices for later editions. Changing presentation does not change authorship or authorize new artwork.

| GM request | Deliver in order |
| --- | --- |
| Keep drafting | No publication |
| Publish Markdown | Markdown |
| Publish just the PDF | Markdown → PDF |
| Publish HTML | Markdown → HTML |
| Publish to Foundry | Markdown → Foundry adventure |
| Publish to Foundry and PDF | Markdown → PDF + Foundry adventure |
| Publish Foundry Journals and PDF | Markdown → PDF + Foundry Journals |
| Publish a Foundry module | Markdown → private Foundry module ZIP |
| Publish all formats | Markdown → PDF + HTML + Foundry adventure + private Foundry module ZIP |

Offer all approved content, selected pages or no publication. Establish the revision, scope, audience, destinations, dependencies and unresolved links for each selected target, including Markdown. Honor explicit publication instructions within their scope. Obtain any missing approval before publishing. Offer private previews separately. Drafts, proposal exports and previews do not grant publication or player access. Keep handouts separate. Use `delivery` for authorized Foundry sharing.

For editions using assets or third-party material, use `asset-preparation` to review provenance and credits for the intended audience. Default to private GM use. A format request alone never implies public distribution.

When revisiting a preview or publication, compare editable sources section by section. Neither location nor timestamp wins. Show differences and let the GM keep either version or select changes from both. Defer disputed or unchecked passages. Recheck both copies before applying choices. If either changed, renew review of affected sections.

- **Publish Markdown first**, even for a single requested format. Follow `journal-authoring` to deliver and verify the approved Markdown source for the selected scope. If it cannot be published or verified, explain the blocker and pause dependent outputs. Use that exact revision for all additional targets already authorized. Recheck the revision before each output and on resume. If it changed, reconcile before continuing and flag earlier outputs that need refreshing.
- **PDF or HTML.** Use `journal-authoring` to render and verify each requested edition from the published Markdown. For a full adventure PDF, include a separate print companion beside it when printable supporting materials exist, unless the GM opts out. Link both in the README. Local editions require no Foundry connection unless the selected source or a required asset exists only there. An intermediate file is not an additional publication.
- **Foundry module ZIP.** For a personal installable module, load `foundry-adventure-publication`. Publish the approved Markdown first. Build offline without a destination world. Skip this guide for live publication alone.
- **Foundry.** For an adventure use the full procedure below. For an explicit journals-only export or private journal preview, perform only the journal checks and resolve included assets and links. For approved previews or publication use `content` and `review`. Confirm the destination with `describe_capabilities`. Check parent and page access before putting private material there. Verify saved editable source, links and privacy. Report uncertain writes as unknown and inspect before retrying.
- **Mixed requests.** Complete independent targets even if one is unavailable. For “Foundry Journals and PDF” with Foundry offline and approved local material, deliver Markdown then PDF and leave just the journal publication pending. For a full adventure keep the outstanding world setup pending too. Record each target’s source revision, scope, destination path or UUID, verification and outstanding work. Resume only unfinished or changed targets. Keep prior editions until replacement is authorized. Leave unrelated preparation for the GM’s chosen time.

### Finish local publication

After final publication or an authorized cleanup, distinguish current files, dependencies, history and disposable drafts. Reconcile differences first. Preserve GM files, original sources, approvals, credits, version history and private notes. Stage moves in a separate copy, update relative links and inventory paths, and verify editable sources, diagrams, file hashes and local navigation before switching. Recheck for intervening edits. Keep a recoverable original. Never change live Foundry paths or the world during local cleanup.

Offer to retain, archive or delete unneeded drafts with a summary of scope and size. Delete only with explicit GM approval. Skip unresolved dependencies and retain any working material required for unfinished targets. Reopen editions and verify links after cleanup. On repeat publication update the same layout without accumulating extra exports.

### Publish a Foundry adventure

Publishing an adventure to Foundry includes creating missing documents and staging approved files for the selected adventure or chapters. Skip this setup for local exports, previews and journal-only requests. Keep optional ideas and explicit exclusions separate. A connection, a checklist or an approved illustration alone grants no publication authority.

1. **Reconcile the scope.** Build one inventory from the approved encounters, cast, scene descriptions, references, handouts and preparation checklist. Include shared dependencies once. Confirm the world and game system. Check prior UUIDs, world documents, local assets and applicable compendiums before creating anything. Match by purpose, version and contents. Reuse verified matches, preserve customizations and resolve ambiguous matches or replacements with the GM. Use `review` for coordinated edits.
2. **Actors and items.** Use `character-management` and `content` to import or create all necessary world Actors and Items, including encounter creatures, participating NPCs, specified pregens, equipment, consumables and treasure. Check system and edition, statistics, actions, inventory and approved portrait and prototype token art. Verify a token can be placed from each required actor with the intended size, vision and linkage. Repeated creatures can share one actor with independent tokens. Keep test placements off the published map. A stat block, compendium hit or image alone cannot satisfy a required world document.
3. **Maps and scenes.** Use `scene-preparation` for every required Scene, including approved backgrounds, maps, levels, grids, walls, doors, windows, lighting and pins where applicable. Verify alignment and references. Place tokens only for approved starting positions and visibility. Keep other actors ready in the sidebar. Keep new scenes inactive and out of player navigation.
4. **Music, ambience and effects.** Use `delivery` to stage all supplied, approved music and other audio, create the playlists and tracks, and verify file access, order, repeat and volume. Include approved scene sound sources and playlist associations where supported. Keep playback stopped. Require explicit instructions for autoplay. Report missing recordings or unsupported setup without inventing substitutes.
5. **Journals and handouts.** Include all approved journals, diagrams, artwork and handouts. Follow `journal-authoring` for the Foundry sidebar, folders and discovery order. Resolve references to the verified world documents, retain editable source and check links in the rendered pages. Keep player-safe handouts separate and private. Publication alone never grants player access, reveals content, starts playback or activates scenes.
6. **Verify and resume.** Read back each required document, asset and dependency. Record UUIDs, paths, revision, audience and verification in the private checklist. Report reused, created, missing, deferred and unverified work by category. Keep the Foundry edition incomplete while required components are missing or unverified, even if all journals passed. Finish independent work. Inspect unknown writes before retrying and resume only outstanding changes without duplicating documents, tracks or placements.
