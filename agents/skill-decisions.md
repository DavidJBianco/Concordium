# Concordium skill decisions

This record explains the decisions behind six core guides. Five cover specific tasks. Review applies across them. The [usage guide](../docs/usage.md#built-in-foundry-guides) lists the current bundle, including three system supplements. The [gap analysis](skill-gaps.md) records the original baseline. See the [roadmap](../docs/roadmap.md) for open work.

| Guide | Use it for |
| --- | --- |
| [Review](../skills/concordium-review/SKILL.md) | Planning, reviewing and verifying related changes, including interrupted work |
| [Setup](#setup) | Starting a Foundry world or adopting one, with or without existing campaign material |
| [Content Management](#content-management) | Imports, documents, permissions, tokens and journal operations. Load [Journal Authoring](../skills/concordium-journal-authoring/SKILL.md) for [presentation](#presentation-during-play). |
| [Maps, Media & Handouts](#maps-media-and-handouts) | Maps, scene setup, images, handouts, playlists and reveals |
| [Combat & Gameplay](#combat-and-gameplay) | Operating Foundry during encounters, actions, rolls and movement |
| [Storage, Backup & Recovery](#storage-backup-and-recovery) | Libraries, file changes, backups, restores and [whole-library migrations](#migration) |

The topic numbers below trace decisions to the interview. Later answers supersede earlier suggestions.

## Common rules

- **The GM decides how to run the game.** The GM and their AI handle campaign planning, creative content, rules interpretation, session readiness, recaps and live coaching. Drop the standalone session and live-play guides (64–65). Keep specific operations such as checking token vision available on request.
- **Respect the scope of the request.** Consult relevant bundled help even for advice-only questions. Reading help needs no world, workspace content or player interaction. A request for advice gives no permission to inspect a campaign or make changes. For live work, confirm the world, system and capabilities first.
- **Use what the GM has.** Preserve their organization, terminology, sources and explicit choices. Ask only about genuine ambiguity. Keep private recordings and transcripts local. Do not invent missing information, impose a file layout or prescribe a campaign process.
- **Make reviews useful.** Show proposed changes and consequences before approval where specified. Allow bulk approval and individual exclusions. Respect separate approvals for sensitive decisions. Recheck reviewed values before writing or undoing. Report changes made since review and ask before overwriting them.
- **Report actual outcomes.** Distinguish completed, failed, skipped and unknown operations. If a write loses its reply, inspect before retrying. Report anything that could not be checked. Keep unrelated supported operations available.

## Setup

**Starting point (1–4).** Establish independently whether the campaign exists, whether the Foundry world exists and where the GM keeps material. A new world can hold a long-running campaign. An existing world may hold everything, even if another bridge was previously used. Local material is optional and may be incomplete. No synchronization requirement.

- Guide the GM through creating or launching a world in Foundry Setup, choosing the system, enabling the bridge, connecting, pairing and checking compatibility. Distinguish setup outside the world from work available through a connected GM tab.
- Make a read-only assessment a standard step when adopting a world. Let the GM decline or request it again anytime. Inventory documents, folders, scenes, actors, items, journals, playlists, storage, references, access risks and likely matches to any approved source material. Report gaps in coverage and recommend next steps. Save results only on request.
- Do not propose migration merely because the world uses native storage. Wait for the GM to ask.

**Folders and settings (17–23).** Offer one empty campaign directory on the chosen Foundry storage, defaulting to the world ID with an override. An S3 prefix can serve this purpose. Do not offer to create a local campaign tree. For later uploads, follow existing conventions or suggest an appropriate subdirectory as needed. Honor overrides.

- Raise settings proactively only if changing them later would require reworking content. Examples include the rules version for new actors, source compendiums and token defaults. Leave unrelated options alone. Recommend third-party modules only on request.
- Ask about content sources at the first real choice between suitable options. Proceed when only one fits. Leave readiness checklists to the GM and their AI.

## Adventure Authoring

The shared [Adventure Authoring skill](../skills/concordium-adventure-authoring/SKILL.md) supports [Adapt](../docs/usage.md#adapt-an-adventure) and [Guided](../docs/usage.md#develop-an-adventure). Both review the overall plan before drafting by default. Guided also tracks [individual scenes and reviews](#guided-scene-reviews).

### Guided interviews and creative control

Guided uses an interview to provide **developmental editing** by default. Ask a few focused questions at a time, organize the GM’s answers and proactively flag consequential gaps. Explain why they matter in play and offer help. Choose Guided when the GM wants to develop an idea together, even if they bring written material. Use Adapt when they want to preserve and organize an existing adventure.

- **With a loose idea**, start with whatever caught the GM’s imagination. Ask what they already know or want the players to experience. Leave room to discover the rest as the interview progresses.
- **With partial notes**, read the supplied material first. Briefly reflect back what seems decided, what is tentative and what remains open. Ask about consequential gaps or conflicts without making the GM repeat decisions or complete a questionnaire.
- **Creative help is optional throughout.** Offer help when useful and wait for an invitation before suggesting or drafting new material. If the GM asks for three possible motives, supply those options and leave the choice open. Continue interviewing on other topics. Record the scope of the request and the GM’s decisions separately in the [authoring notes](#adventure-authoring-notes). An unanswered question grants no creative permission.

### Guided adventure concept and structure

During the concept discussion, ask what kind of adventure the GM has in mind (**genre**) and how they want it to feel at the table (**mood**). Both are optional. Keep the GM’s own words, even when a phrase covers both. A heist could feel like a lighthearted caper. Body horror could feel oppressive and stifling. Leave either open if the GM has no preference.

Use the intended experience to guide follow-up questions, drafting and both stages of [editorial review](#editorial-review). Consider the effect of what players can discover and do as well as the prose. If a choice seems to pull the adventure away from the GM’s intent, point to the passage and explain the likely effect. Allow deliberate changes of mood and room for contrast. Never infer permission to add genre conventions or rewrite a scene.

Build the overall structure before detailing individual scenes by default. Establish the underlying situation, stakes, reasons for the characters to get involved and connections between possible scenes. Leave the players’ choices open.

- **Start with what the GM already sees clearly.** Preserve any scenes, locations or moments they bring and explore how those fit together. A haunted lighthouse might be a setting, a single encounter or the focus of several scenes. Ask what the GM already imagines happening there before assuming a sequence or an explanation for the haunting.
- **Identify key NPCs and objects as soon as they matter.** Capture those central to the premise during the concept discussion. When exploring the situation, ask who wants what, who controls it, why it matters and what could change. For a heist, the target and its custodian may define the stakes. Develop details as needed and follow their consequences through scenes and possible outcomes.

### Guided underlying situation

Cover three questions by default, drawing on the GM’s notes and earlier answers. Scale each answer independently. A sentence may be enough for one while another warrants a timeline.

1. **What has already happened?** Record the events and decisions that explain how the situation arose.
2. **What is happening now?** Establish the circumstances when the adventure opens, including what key people are doing.
3. **What happens if the PCs never intervene?** Record what changes on its own and what stays as it is. Include timing or triggers only where they matter. Once the PCs act, reconsider which events still follow.

“Nothing changes until the PCs act” is a complete answer. Distinguish it from a question the GM has left open. Never invent urgency, escalation or a deadline to fill this section.

### Guided scenes and locations

Every scene needs a GM description of the situation and its purpose. Explore relevant people, objects, interactions, consequences and connections in the order that helps the GM. Respect a straightforward encounter. If the only route forward depends on recovering a journal, ask what happens if the party retreats without it. Offer to brainstorm if useful. An invitation to develop the ghost’s motives covers only that topic. Continue as a developmental editor on the rest of the encounter.

Reuse existing locations and follow [Journal Authoring](../skills/concordium-journal-authoring/SKILL.md#present-scenes-in-play-order) when developing a place. Keep the permanent layout separate from changes such as a storm obscuring the view. Combine a scene and location on one page when convenient. Reference shared locations across scenes or link several places from a single scene. Read-aloud text is optional and belongs at its trigger.

### Guided mechanical advice

Offer applicable mechanics proactively by default, independently of permission to invent story content. Start with the GM’s intended outcome, stakes and desired challenge. Explain when a roll would help, suggest a check and difficulty where appropriate, and assess encounter difficulty against the intended party and purpose. A dangerous encounter can be intentional. Distinguish published rules, table conventions and recommendations.

Establish the adventure’s target system, edition and relevant options. For offline work use the GM’s brief and authorized campaign context. For live work verify the connected world and adapter. Resolve material discrepancies before giving specific numbers. Where the rules or party details are missing, explain the uncertainty and continue independent preparation. Never assume D&D mechanics for another system.

Keep proposed mechanics separate from settled scene text until the GM chooses them. Group decisions for convenient review and carry unresolved suggestions forward. Waiving scene approvals grants no authority to adopt mechanics, add fiction, roll dice or change Foundry.

Use the [Mechanics Design architecture and rule references](system-adapters/mechanics-design.md) for three levels of assessment. Check individual challenges as they arise, the encounter as a whole and cumulative difficulty across plausible routes through the adventure.

- **Party-aware by default.** Establish the system’s baseline first. Explain how the known characters, equipment and resources affect it. Flag gaps or unexpectedly easy solutions without automatically adjusting the challenge.
- **Party-tailored by invitation.** Suggest adjustments for the encounter the GM names. Keep recommendations pending until accepted. Resume the default elsewhere, including after a break. An invitation to adjust mechanics grants no permission to invent story content.
- **Rules-based fallback.** With no party information, use the system’s guidance and any stated audience. With partial information, use what is known and identify the remaining assumptions. Leave party-dependent estimates open when inputs are missing.

Show [probabilities](system-adapters/mechanics-design.md#when-to-show-probabilities) by default when the odds reveal something useful or when either success or failure has a meaningful consequence. Let the GM request odds for every recommendation where they can be calculated and switch back at any time. Record the preference in the authoring notes independently of party tailoring and creative permissions.

### Guided scene reviews

Establish the overall structure, then alternate between developing and drafting individual scenes as they become ready. The first complete draft can come from anywhere in the adventure. Keep unresolved scenes in outline and revisit them as dependencies clear. Track scene status, dependencies and open decisions in the [authoring notes](#adventure-authoring-notes).

Show each complete scene as it is drafted. By default, ask for approval only on the first representative scene and wait before drafting further scenes. Offer to change this at planning time and accept changes throughout. The GM can waive that pause, review every scene or set custom checkpoints. Preserve the current schedule and outstanding reviews on resumption. Distinguish showing a draft from receiving approval, including when multiple scenes share a page. Scene review preferences leave creative permissions, overall plan review and publication decisions unchanged.

### Player involvement and campaign connections

In Guided, explore how the PCs learn about the situation, why they might care, what they think their objectives are and which choices they can make, including declining involvement. Revisit their understanding as discoveries change what they know.

In both Guided and Adapt, proactively point out promising connections to established backgrounds, goals, relationships and unresolved events. Cite what each source establishes, explain the potential relevance and offer to explore it privately. For example, a missing merchant and a PC’s estranged brother in the same trade could give the PC a personal stake. The shared occupation alone establishes no relationship.

Treat these as optional opportunities outside the editorial severity levels. Continue independent work if the GM leaves one open. Permission to brainstorm leaves the decision to incorporate a connection with the GM. Record the decision in the authoring notes so a declined idea stays closed when work resumes.

### Adventure diagrams

Offer the two views independently in Guided as the structure emerges and in Adapt during organization. Record the GM’s choices, including a decision to skip either view. Load [Journal Diagrams](../skills/concordium-journal-diagrams/SKILL.md) only to draft or revise a selected diagram. A list of clues can stand alone.

- An **adventure flowchart** helps the GM navigate scenes, choices, timing and possible outcomes. It applies even when the adventure has no investigation.
- A **clue map** helps the GM trace evidence to conclusions and rulings. Preserve nested alternatives and prerequisites. Finding a document, understanding it and proving a claim can be separate events.

Use separate private, editable HTML pages so a GM can consult either view without losing the other. Preserve the original scene sources. Check both diagrams against the adventure at review, including any changes to timing, clues or decisions.

### Adapt and authorial control

At the start of an adaptation, explain the defaults and ask what latitude the GM wants, taking any instructions already given into account. Keep the original source intact.

- **Included in Adapt.** Format, reorganize and copyedit for spelling, punctuation and grammar while preserving meaning and voice. Compile GM summaries, NPC references, timelines and clue lists from supplied facts. Keep uncertainty visible. A suspected motive stays a suspicion.
- **Player-facing text.** Preserve identifiable narration, dialogue and handouts with their original audience and reveal conditions. If a room has only GM notes, omit the read-aloud section unless the GM asks for one. Even a paraphrase of known facts can give players new information.
- **Additional permissions.** Ask before substantive rewriting or creative contributions unless the GM already requested them. Honor the scope of the request. Permission to write missing introductions does not extend to adding clues or changing encounters.
- **Review.** Always call out proposed changes that could affect mechanics or the narrative, even within delegated work. Explain the possible effect and leave the decision to the GM.

### Adapt analysis and organization plan

Read the whole supplied adventure where practical and check relevant [campaign context](#campaign-context). Give the GM a brief account of the adventure’s structure, key dependencies, campaign connections and immediate concerns. Identify any material that remains unread or unavailable.

Use [Journal Authoring](../skills/concordium-journal-authoring/SKILL.md#propose-the-journal-outline) to propose journal groupings and a table of contents for each journal. Show where supporting references, cross-links and player-facing material belong. Identify the proposed presentation, using Classic by default.

- **Combined review by default.** Present the analysis and organization plan together. Wait for GM approval of both before drafting.
- **Separate reviews by choice.** For larger adventures or campaigns, offer this option at intake. If selected, get approval of the analysis before preparing the organization plan, then get approval of the plan before drafting.

If the GM explicitly directs automatic continuation, still present the review material and proceed within that instruction’s scope. Record the review choice, corrections and approvals or standing instructions in the [authoring notes](#adventure-authoring-notes) so a resumed session respects those decisions. The GM can leave individual questions open for [editorial review](#editorial-review). Creative contributions and Foundry changes retain their own permission requirements.

### First representative section

Start with one complete section typical of the adventure. For example, choose a scene with both GM guidance and a conditional clue if that combination recurs throughout the manuscript. Present the full adaptation so the GM can judge its style, organization, level of detail and fidelity to the source. Apply requested revisions and wait for approval before adapting further sections unless the GM explicitly opts out. Record the approval or waiver and any guidance in the [authoring notes](#adventure-authoring-notes).

After approval or a waiver, continue independently unless the GM requests more frequent approvals. At each section or chapter boundary, summarize progress, point to the full draft and report [editorial findings](#editorial-review) together. Give the GM the assembled draft and final review before publication.

### Drafts and Foundry previews

Draft and revise in local Markdown by default. Keep the original manuscript intact and retain the editable drafts after publication. At the GM’s request, preview selected pages privately in Foundry during authoring. Keep previews separate from published pages and check access before writing.

When revisiting a preview or published page, compare its editable source with the corresponding local file section by section. Neither location nor modification date gives a version priority.

- Show differences and let the GM keep the local version, keep the Foundry version or select changes from each. Leave disputed passages untouched and continue independent work. If either copy is unavailable, identify the unchecked material and defer reconciliation.
- Before applying the GM’s choices, recheck both copies. If either changed during review, show the new differences for the affected sections. Use the [local file](../docs/usage.md#named-targets) and [journal editing](../skills/concordium-content/SKILL.md) safeguards and verify each approved update.

### Campaign context

Use relevant campaign context throughout Adventure Authoring by default. Skip the mode picker. A standalone one-shot with no wider context can proceed from the supplied material alone.

- Identify the intended campaign from the GM’s request and established context. Ask when the target is ambiguous, for example when a single world hosts several unrelated adventures. Respect any limits the GM places on sources.
- Within the authorized material, select relevant references as the work develops. Start with the campaign overview if available. Follow connections to earlier adventures, session outcomes, characters, factions and unresolved clues. For local campaign access follow the [campaign selection guidance](../docs/usage.md#named-targets).
- Use those references during drafting and again in the final review. If relevant history is unavailable, say which checks remain open and continue independent work. Route conflicts through editorial review. Finding a conflict gives no permission to rewrite the adventure.

### Campaign canon

Weigh each claim by what establishes it. Give priority to explicit GM instructions and corrections, then events established in play, then established campaign lore and character histories. Distinguish what happened from what characters believe and what the GM planned. A session recap can establish that the party heard a rumor while leaving its truth unresolved.

Previously prepared but unplayed adventures and the adventure being adapted have equal standing as plans. Preparation order gives neither priority. If they conflict, show what each assumes, cite both passages and explain what depends on each version. Let the GM decide which to change. Continue unaffected work and include the discrepancy in the next [editorial review](#editorial-review).

### Adventure authoring notes

Keep one private Markdown file per adventure and retain it after completion by default. Use `adventures/<adventure>/notes/authoring.md` within the selected [local campaign](../docs/usage.md#named-targets), respecting the GM’s layout and access choices. For a Foundry-only campaign, offer a private **Adventure Authoring Notes** journal for that adventure.

- Record source references, authoring preferences and permissions, progress by section, open issues and dependencies, GM decisions and their rationale when known. Note deliberate departures from the source and implications for later adventures.
- Update the notes at section or chapter boundaries and when decisions change. Preserve GM edits and mark superseded decisions. On resuming, check the notes against the current draft and pick up outstanding work.
- When preparing another adventure in the same campaign, consult relevant earlier notes. Distinguish campaign-wide rulings from adventure-specific choices and unplayed plans. A decision to let an NPC escape if possible does not establish that they escaped. Creative permission for one adventure stays with that adventure unless the GM explicitly extends it.

### Editorial review

At both stages, identify the issue, point to the relevant material, explain the consequence for play and offer to help. Wait for the GM’s invitation before developing creative fixes. Keep editorial findings private.

- **During authoring**, collect findings as they arise. At the end of each section or chapter, report all three levels together and group related decisions for the GM. Between approval checkpoints, continue independent work across sections while decisions are pending. Interrupt the GM early only when no useful independent work remains.
  - **Blocking** — A GM decision is needed to draft part of the material accurately. Set aside only the affected passages and their dependencies. Identify what is waiting on each decision, then resume those passages once resolved.
  - **Significant** — Drafting can continue, but the issue could materially affect play. For example, if the only witness may die before sharing an essential clue, explain which lead the party could lose.
  - **Minor** — Include smaller observations alongside significant findings in the same section or chapter report, even if they are the only findings.
- **At the end**, review the assembled draft afresh, even when every section has been checked individually. Compare an encounter with the rest of its adventure and an adventure with relevant campaign material the GM supplied or authorized. Trace dependencies across scenes, timelines, NPC knowledge, clues and outcomes already established in play. Revisit unresolved issues and respect deliberate GM decisions.

Distinguish confirmed contradictions from possible risks and state what context was unavailable. A useful regression case is a scene that works in isolation but depends on a witness who died in a previous session. The [Review skill](../skills/concordium-review/SKILL.md) handles planning and verifying changes in Foundry. Editorial review alone authorizes no changes.

### Publication and preparation checklist

Record the intended play environment per adventure independently of publication targets and connection status. Follow [Adventure Authoring](../skills/concordium-adventure-authoring/SKILL.md#play-environment-and-publication-targets) across Guided and Adapt. Standalone excludes world checks. For Both, evaluate each environment separately. Revisit applicability when the GM changes plans.

Maintain a private preparation checklist in the adventure’s [`authoring.md`](#adventure-authoring-notes) as needs emerge. Summarize the [scene preparation review](../skills/concordium-adventure-authoring/SKILL.md#preparation-checklist) after each Guided draft or revision and each Adapt section. Distinguish essentials from optional enhancements. Reference all uses of a shared asset in one entry. Record dependencies, audience, reveal timing, availability and the GM’s choices separately. Finding a map does not mean the scene is ready.

- **Use [Asset Preparation](../skills/concordium-asset-preparation/SKILL.md) for selection and creation.** Honor a specified source. Otherwise check the adventure, campaign and shared workspace Assets in order. Show likely candidates and confirm newly discovered selections. Expand the search to Foundry or other collections on request. Check world setup independently for Foundry play.
- **Use [Battlemap Design](../skills/concordium-battlemap-design/SKILL.md) for tactical maps.** Resolve layout before painting. Review the plan, artwork and playable edition separately unless the GM delegates a review or accepts a combined import review. Keep the geometry editable and private placements separate. Hand off to Scene Preparation for Foundry setup. Skip map design for a checklist reminder or installation of a prepared map.
- **Persist creative decisions.** Use private notes for art direction, approved references and outstanding work. Track versions, component sources, uses and provenance in scoped inventories. Review credits for the intended audience independently of publication format. Leave creative generation to the client.
- **Track availability separately from setup.** Inspect candidates beyond their names and flag ambiguous matches. A relevant inaccessible source is pending verification. An excluded environment is not applicable. A local token image may still need uploading and assigning to an existing actor. Offer to use the image and identify the remaining work. An unchecked optional search source does not block local work.
- **Let the GM choose what to tackle and when.** Offer reuse, upload or import as appropriate. Leave deferred and skipped items in the checklist. When resuming, recheck availability before proposing new work. Use the relevant specialized skills for selected tasks and verify results before marking them complete.

The GM may publish all approved journals, select a subset or defer publication. Every publication delivers verified Markdown first. Use that revision for each requested PDF, HTML or Foundry edition. A [Foundry adventure](../skills/concordium-adventure-authoring/SKILL.md#publish-a-foundry-adventure) includes required world documents and assets by default. Respect narrower journal exports. Follow [Journal Authoring](../skills/concordium-journal-authoring/SKILL.md#navigation-and-complete-journal-exports) for format checks. Track each result separately. Optional preparation can remain on the checklist. Missing required world documents keep the Foundry target open. Flag dependencies that affect selected pages, including unresolved links. Verify published content and access. Keep handouts private until the GM authorizes sharing with specific recipients.

## Simulated Playthrough

Design a separate, selectively loaded skill for GMs across systems. Offer it during Adventure Authoring’s final review. Load it only when the GM requests or accepts a playthrough. The editorial review stands on its own if the GM declines.

Support direct requests about existing adventures, including supplied manuscripts and authorized Foundry journals. Skip adaptation, reformatting and publication. A GM can ask, “Can the party still find the wreckers if they miss the clue at the boathouse?”

Trace plausible choices using only what the party could know at each step. Account for missed clues, failed checks and alternate routes. Report the path, where progress could stall and what remains untested. Keep findings private and separate hypothetical outcomes from [campaign canon](#campaign-canon). When run during authoring, include findings in the [editorial review](#editorial-review). A simulation alone authorizes no edits or live game actions.

### Playthrough procedure

1. Start with an analytical walkthrough. Identify obstacles, rule uncertainties and sequences worth testing. Continue with unaffected paths when a ruling is missing.
2. Establish the system, edition, party and starting resources. Use authorized character data when available or state the assumptions behind a representative party. Foundry is optional unless the requested evidence lives there. Keep all changes to time, health, resources and NPC state private to the run.
3. For a standard review, run three independent parties with varied playstyles. Give each player a distinct approach separate from their character’s capabilities. Prefer isolated player agents when supported. Give each only their own brief and discoveries. Otherwise track each player’s knowledge explicitly and disclose the limitation. Keep test objectives out of player briefs and reset knowledge between runs.
4. Use adaptive detail. Resolve consequential actions, combat and time pressure step by step. Abstract routine activity. Reuse [Mechanics Design](../skills/concordium-mechanics-design/SKILL.md) and the relevant adapter guidance. Add system-specific simulation procedures where actual resolution and state tracking require them.
5. Revisit missed paths. Direct an attempt with ordinary rolls, or force a specified outcome or degree of success at a named step. For a bounded sequence, test all requested combinations, including retries, costs and automatic outcomes. Preserve prerequisites. Record unreachable combinations and why. Keep forced outcomes separate from dice results and frequency estimates.
6. Consolidate paths, pacing, resource use, what worked, findings by severity, rule confidence and remaining gaps. Distinguish natural play from directed tests. Label each consequential result as rolled, automatic, forced or adjudicated. Record consequential GM improvisations and test plausible alternatives when a disputed ruling changes the outcome.

### Offline dice

Extend `roll_dice` with an optional `engine`. Omission and `foundry` retain existing live context, audience and recovery behavior. Explicit `offline` uses the companion even with a connected world. Offline rolls are private, require no world context and reject chat audiences and posting IDs. Never switch engines on disconnect or error.

Support common Foundry-style dice and arithmetic, keep/drop, rerolls, explosions, pools and success counting. Document supported syntax and bound expansion and rerolls. Generate randomness in code. Return individual dice and totals, support repeat rolls and allow a seed for replay. Keep forced test outcomes in the simulation procedure.

Validate the whole expression before rolling. Distinguish malformed input, unsupported syntax and evaluation limits. Identify the engine, offending term and position when known, explain the problem and suggest a correction when unambiguous. Return no partial total. For example, `2d20kh1 +` should produce “Offline roll failed at the end of the formula. Expected a number, die or expression after ‘+’. No dice were rolled.” Report evaluation failures accurately if rolling already began.

### Shared rules and document access

The workspace setting selects a single folder, by default `~/Documents/Concordium/` on macOS. Derive `Campaigns/` and the optional read-only `System Rules/` from that root. Keep the current campaign and target boundaries. Move both managed folders together. Preserve unrelated files and keep settings and credentials in the profile. Recognize the default [campaign collection](../docs/usage.md#manage-campaign-files) in place. Keep custom campaign locations usable until the GM explicitly selects a workspace. Never infer permission to access an arbitrary parent directory.

Share rules across campaigns without additional configuration. Accept loose PDFs and arbitrary subfolders. Search recursively by filename, then check metadata, title pages or contents to identify the system and edition. Ask only about material ambiguities. Honor campaign house rules and adventure rulings, and consult only relevant sections. Identify rule references and disclose missing or unreadable evidence.

For authorized campaign documents and rules, prefer direct access or the AI client’s own suitable reader. Only when those cannot supply the needed content, use a read-only MCP document reader in the local companion. Support searching PDF text, retrieving selected pages and document metadata, and reporting pages that need OCR. Keep extraction local and return only requested material. Maintain separate access boundaries for the selected campaign and the shared library. Never broaden access to the parent folder or bypass a permission denial. No Foundry connection is needed.

## Content Management

### Imports and edits

- **Authority (24–25).** A name match suggests a candidate. Compare before updating. Follow an explicit source preference at the level it applies, even when backstory and statistics come from different sources. Ask about unresolved conflicts. Omission never authorizes deletion.
- **Batches (26–28).** Preview new, changed and conflicting entries. Allow review, exclusions and bulk approval of independent work. Continue independent imports after failures. Skip dependent items, explain why and support retry without duplicating successes. Defer persistent source mappings.
- **Organization (29–30).** Follow existing sidebar conventions or propose a structure based on the supplied material. Obtain approval before creating folders. Create actors from the supplied information. Choosing a base creature, writing statistics and filling gaps belong to the GM and their AI.

### Actors and tokens

- **Art (31–33).** Respect token defaults. When creating an actor with only a portrait, try it as token art and warn that the fit may be poor. For a prototype change, offer updates across all scenes. Show affected scenes and tokens, preserve custom artwork by default and allow exclusions at either level.
- Update approved fields in place only after confirming reliable preservation of position, rotation, elevation, conditions, HP, visibility, combat participation and individual customizations. Verify afterward. Never replace placed tokens wholesale or silently propagate edits.
- **Access (34–36).** Keep PCs private by default. Ask about access once per creation request, including a batch of pregens. Offer control and vision separately for familiars, companions and mounts. On reassignment offer to review related creatures. Ownership does not establish who is playing a PC. Require GM confirmation before permission changes.

### Journals and tables

- **Authoring (37–38).** Suggest pages based on headings and let the GM review and reorganize them. Prefer editable Markdown for newly authored text wherever supported, including item and actor fields, unless the GM requests another format. Preserve imported or copied formats unless adaptation is approved. Create unambiguous document links automatically within the approved content. Suggest candidates for ambiguous links.
- **Spoilers (39).** Use player-safe link labels. Flag Secret Blocks for GM review and warn about every player with effective Owner access. Before putting secrets on a player-owned page, pause and offer a separately protected GM page. Check inherited access too. Never change permissions to solve this without approval. Keep private item information separate as described below.
- **Revisions (40–42).** Compare sections against current editable source. Offer selective changes and Approve All. Identify direct Foundry edits and require explicit approval to replace them. If history is unknown, treat conflicting content as unresolved.
- When a change could break references, scan current world journal sources and scene pins on demand, including heading links. Show proposed repairs in the same review. Allow bulk approval and individual exclusions. Recheck before applying. Preserve successful journal changes even when a repair fails. Report each failure, cause and remedy. Defer indexing.
- **Tables (43–44).** Offer to convert clearly defined tables into native rollable tables. Once creation succeeds, replace the inline table with a link in the imported journal. Flag gaps, overlaps and unclear formulas. Suggest mechanical fixes for approval. Leave missing results to the GM and their AI.

### Presentation during play

These are recommendations for Foundry content. Apply the GM's preferences first. For existing material, recommend an adapted preview by default. Let the GM edit it or import the original as-is. Never change the source files (120).

- **Read aloud (114–115).** Use a clearly labeled blockquote when a location, NPC, item or discovery warrants description. Include only what is immediately apparent. Put conditional discoveries under their supplied trigger, such as Passive Perception or Investigation. Use brief additional quotes for meaningful reveals and bullets for minor details.
- **Find information quickly (116–119).** Keep what the GM needs together on one page where practical. Minimize scrolling, page switching and simultaneous journals. Use short headings, bullets and emphasized cues. Repeat essential tactics, motives or clues sparingly. Link to fuller material. No fixed page length.
- **Scope.** Offer the GM an outline with a reason for each split. Group a small adventure together, link larger adventures or phases from a campaign journal and support mixed groupings of locations. The GM chooses the boundaries. Separate audiences before writing.
- **Scene order.** Classic is the default for new and adapted scenes. Use connected prose with nested headings in the Foundry table of contents. Preserve the existing layout for routine edits and honor GM overrides. Open with the location and its purpose for the GM. For complex encounters use **GM At-a-Glance** for that introduction or a dedicated overview. Follow with read-aloud text, immediate observations and supplied entry checks, then motives, consequences and clues grouped by trigger. Omit inapplicable sections. Give reference pages their own structure.
- **Items (121–122).** Omit facts already on the item sheet. Keep private notes out of player-owned items, including their Secret Blocks. Follow the GM's conventions or propose one private *GM Item Reference* journal with a page per relevant item. Link to the item from the GM side.
- **Handouts (123).** Keep references easy to scan. Preserve voice and formatting in letters, diaries and other in-world documents unless asked to change them.
- **NPCs (124).** Offer a private **Key NPCs** page with a heading per character. Place recurring figures at campaign level and local ones with their adventure or phase. Include relevant appearance, roleplaying cues, motivation, knowledge versus willingness to share, secrets and background. Link to scenes and retain immediate reactions there. Use the supplied material only. Omit empty sections.

#### Example of a GM page

An illustrative layout for supplied facts. Only the quoted description is intended to be read immediately.

**The abandoned watchtower**

The watchtower hides a way underground. Three goblins keep watch upstairs.

> **Read aloud**
>
> A wooden door hangs from one hinge. From somewhere inside the tower comes a faint scratching.

##### What the party notices

**Immediately apparent** — Fresh tracks lead inside.

**Passive Perception 15+** — A second sound comes from beneath the floor.

##### Key information

The goblins flee if outnumbered.

###### Search the floor · Investigation DC 15

> **Read aloud on discovery**
>
> Under the debris, an iron ring lies flush with a trapdoor.

The headings in this example are navigation aids. A heading alone provides no access control.

## Maps, media and handouts

### Scenes and pins

- **Pins (45–46).** Offer linked GM-only pins for keyed locations. Preview proposed positions. Allow bulk approval, moves and individual exclusions. Preserve existing pins, avoid duplicates and flag suspected misplacements. Never move existing pins without approval.
- **Grid (47–48).** Offer alignment for new maps and visibly misaligned existing maps. Preview the overlay and possible repositioning of tokens, walls, lights, pins and other affected elements together. Permit adjustments and exclusions per element. Apply only after approval.
- **Imports (49–52).** Warn about missing wall data. Do not propose inferring walls from artwork. Include all supported embedded data in the preview. Allow category exclusions and individual edits or exclusions. A deliberate reimport creates a new scene with separate artwork where needed. Preserve the original scene and its files. A retry of an interrupted request must avoid duplicates.
- **Visibility (52–54).** New scenes stay inactive and hidden from players until requested. Flag revealing names before sharing. Suggest a player-facing name for approval or editing and preserve the GM name. “Show the players this scene” means activate it. Clarify “show this map” only if image display versus activation is unclear. Never move players without an explicit request.

### Handouts and audio

- **Images (55–59).** Default to lasting access for all campaign players, including offline players, unless narrowed. Temporary display requires an explicit request. In either mode expose only the intended image. Use an isolated image entry when necessary. Follow existing organization or propose a *Handouts* folder for approval. Check what else recipients could see and obtain approval for any required access changes.
- Warn before revising material existing readers will see. Offer a separate version and wait for a decision. Flag possible spoilers, look for a player-safe alternative in approved material and let the GM choose. Never remove annotations yourself.
- **Playlists (60–63).** Suggest playlists from existing organization and playback settings from apparent purpose. Allow renaming, moving tracks and exclusions in the import preview. Import silently. Offer scene links individually, explicitly explaining playback on activation. Require approval per link. On a music change, preserve ambience and unrelated sounds unless instructed otherwise.

## Combat and gameplay

**Use the installed system (66–69).** Invoke native operations for typed damage, healing, temporary HP, conditions and other mechanics. A direct instruction to subtract HP specifies an adjustment already decided by the GM. Clarify ambiguous instructions to avoid applying mitigation twice. Explain unsupported operations and offer a manual edit for approval. Leave rules and calculations to the GM and their AI. For an ambiguous creature name, use the GM's target only if exactly one target matches. Otherwise ask.

### Rolls and ownership

- **GM rolls (70–71).** Default to public unless another audience is requested. If the roll could reveal a hidden creature or its identity, warn and obtain confirmation before public dispatch. Keep unrelated private actions private.
- **PC requests (72–75).** Prompt a connected controller through the game system when supported. For a named PC without a connected controller or an unsupported prompt, ask the GM. Never roll or act on behalf of the player without explicit instruction.
- Resolve named lists per PC. “Everyone” includes each PC with a connected active controller, skipping absent uncontrolled PCs. Prefer the assigned player, then the designated substitute. A GM can control a PC, but GM permissions alone are insufficient. Ask about uncertain assignments. One person controlling two PCs gets two prompts. Do not track responses, impose deadlines or send reminders.

### Combat lifecycle

| Request | Intended behavior |
| --- | --- |
| Start combat (76–78) | Prepare the encounter using selected tokens. Ask which tokens if none are selected. Roll missing NPC initiatives and prompt PC controllers. Preserve existing initiative unless asked to reroll. Wait for an explicit first-round command even if everyone rolled. |
| Add combatants (79) | Apply the same initiative rules to newcomers. Preserve the current round and active combatant. |
| Begin round one or advance (78, 80) | Begin play only when instructed. Use native turn advancement and encounter settings. “Next turn” includes crossing into the next round. |
| End combat (81) | The request is sufficient authorization for native end combat. No additional cleanup unless requested. |
| Undo (82) | Flag intervening changes, including later healing. Ask how to proceed. Never overwrite those changes without explicit approval. |
| Use an item, weapon or spell (83–85) | Use the native workflow. Leave dialogs and choices to the GM or the prompted controller. Apply the same PC authorization rules as rolls. Restore temporary GM targeting only if the GM has not changed it. |

### Movement and transitions

- **Movement (86–88).** Use native movement and respect walls and restrictions. Require an explicit request for teleportation or overrides. For an unreachable destination, leave the token in place and suggest reachable alternatives. Check the whole group first. If anyone is blocked, pause the group for GM direction.
- **Between scenes (89–93).** Clarify accompanying familiars, companions and mounts unless specified. Leave source tokens intact unless asked to remove them. Reuse destination tokens. Ask whether to keep or reposition existing ones. Place missing tokens at the specified location or sole designated entrance. For multiple or no entrances, show a map preview and ask.
- Verify the entire party before activating a requested destination. On placement failure keep players on the current scene, report the changes and offer to undo only those changes. Wait for GM approval.

## Storage, backup and recovery

Keep personal campaign files separate from the world's shared asset library. Support native Foundry storage and S3-compatible providers. Discover non-secret native settings where possible. Guide the GM through the File Browser and companion, using separate limited credentials for Foundry and each GM. Never request secrets in chat. Verify the selected library and player access separately. Never silently redirect to another library.

### File operations

| Operation | Review and safeguards |
| --- | --- |
| Duplicate (94) | If identical bytes already exist under another name, offer reuse or a separate upload. A matching filename alone proves nothing. |
| Overwrite (95–98) | Recommend a different name. Show uses, possible matches, unchecked areas and impact. Incomplete coverage requires an informed decision. Allow replacement only with explicit approval and a verified backup of the original. |
| Restore one previous version (99) | Offer to back up the current version first. Only do so if requested. This is an exception to automatic pre-overwrite backup. |
| Delete (100) | Scan by default. Explain broken references and unchecked areas. Allow an explicit decision to skip this scan. Offer a backup. Require explicit deletion confirmation even when skipping the scan. |
| Move or rename (101–103) | Preview changes and repairs together. Initial approval may authorize conditional source removal. Verify the copy and all repairs first. On any failure, retain the source, identify failed repairs and causes, and ask. **If any repairs are excluded, retain the original and explain that the result is effectively a copy.** |
| Unused assets (104–105) | Assess on request. Explain future-use and incomplete-scan risks. Review candidates, support exclusions and offer a ZIP of the selected files. Require explicit approval before bulk deletion. |

**Previous versions.** Keep the backup in the original directory indefinitely, for example `Maps/2026-12-18T142337Z-tavern.png`. Prefix with a UTC timestamp, avoid collisions and check wildcard references. Warn and suggest an alternative when a pattern could select the backup. Keep these copies out of normal search and duplicate suggestions. No automatic cleanup. An adjacent copy shares the original's storage risks.

### Backups and restores

- **Scope (106–108).** A full asset ZIP includes the entire campaign directory, including unused assets, timestamped copies and online migration archives. Let the GM exclude timestamped copies and migration archives separately. Identify dependencies outside the campaign directory and ask whether to include them. Default to exclusion. Do not silently expand scope to local materials, unrelated campaigns or world databases.
- **Manifest and failures (108–109).** Record paths, hashes, exclusions, external locations, dependent documents and gaps in coverage. Keep a usable partial ZIP clearly labeled incomplete. Explain each failed file and offer to retry just the failures. A verified partial archive is still incomplete. Never proceed with destructive work on the strength of a required or requested backup that failed.
- **Restore (110–111).** Preview missing, identical, changed and extra files. Restore missing files, skip identical files and leave extra files alone. Offer bulk approval with individual overrides and exclusions. Require explicit approval for changed-file overwrites. Verify restored checksums. Automatically scan for broken references, flag unchecked areas and offer repairs for bulk or selective approval.
- **Timing and scope (112–113).** No scheduled backups. Explain that asset ZIPs do not contain world state such as actors, scenes and journals. Offer a guided native Foundry world backup as well.

### Migration

**Only on request (5–16).** Use the same safeguards for native Foundry to S3, S3 to native Foundry, and S3 to another bucket or provider. Treat each migration as one recoverable operation.

1. **Protect the source.** Strongly advise a verified complete server backup before starting. Create and verify a private asset ZIP with original paths and checksums before moving data. A world backup and an asset ZIP serve different purposes.
2. **Review scope.** Inventory the world, propose campaign-owned directories with reasons and let the GM confirm or change them. Include all files within them, referenced or otherwise. Copy approved potentially shared assets and update references while leaving those originals in place. Leave system and module resources referenced in place. Flag anything unsupported or unverifiable. Resolve it or explicitly exclude it after explaining the impact. Leave exclusions and their references untouched.
3. **Approve the plan.** Show scope, size, destination, exclusions and problems. Require a new or empty campaign directory or prefix, defaulting to the world ID with GM override. Other campaigns may share the server or bucket. Reject overlapping paths and never empty a destination automatically.
4. **Require exclusive access.** Identify other connected GMs or players and wait for them to leave. Never kick anyone. Prevent concurrent Concordium changes. If someone joins, pause at a safe checkpoint. Suspend on disconnect. Recheck exclusivity and state before continuing with approval.
5. **Copy and verify.** Preserve the directory structure and durable progress records. Verify every included file against the source. Block completion on unresolved failures. Before changing references or archiving originals, show verification results and obtain the second approval. No per-file approvals between stages unless a problem needs a decision.
6. **Switch and verify.** Update references and the active library. Check links, file access and player visibility. Only archive verified, migrated campaign originals, preserving their directory tree in an online source-side archive such as `MIGRATED`. Keep it outside active use. Never move Foundry's database or the entire world directory. Recheck after archiving and give the GM a tailored manual test list.
7. **Recover.** On startup offer recovery for an interrupted operation. Wait for the GM to choose resume from verified progress or whole-migration rollback. Restore original files, references and library selection together. Flag later edits before overwriting them. No individual-file rollback or automatic deletion of destination copies. Moving a subsequently changed library back is a new migration.
8. **Retain the archive.** Keep the online copy indefinitely, without reminders. Only clean it up on explicit request and approval. Offer a ZIP download at cleanup.

## Deferred work

- **Source mappings (28).** Revisit persistent file and section associations, renames, moves and multiple GMs. Use reviewed matches in the interim.
- **Reference index (41).** Start with on-demand scans. Reconsider indexing only if large-world measurements justify it.
- **GM Preferences (70).** Add a personal section in module settings for defaults such as GM roll visibility. Review other candidates separately.
- **Migration access (15).** Investigate stronger maintenance controls and GM-directed disconnection later. No automatic disconnection in this design.
