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
