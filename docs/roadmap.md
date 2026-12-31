# Concordium development roadmap

**Next up — try [Battlemap Design](desktop-checks.md#battlemap-design-checks) in a fresh conversation with a new brief.** Prioritize GM preparation before resuming [adapter workflows](#adapter-priorities). Continue reviewing Alpha 1 feedback and verify hosted release preparation at the next version bump. Work on `dev`. Merging a qualified stable release PR authorizes publication. Prereleases and advisories require explicit approval.

## Adventure authoring and journal preparation

[Journal Authoring](../skills/concordium-journal-authoring/SKILL.md) is a shared skill for drafting, organizing and restyling pages. [Classic](usage.md#journal-pages) is the default for new and adapted scenes. Content Management retains ordinary edits, permissions and write safeguards.

[Adventure Authoring](../skills/concordium-adventure-authoring/SKILL.md) supports [Adapt](usage.md#adapt-an-adventure) and [Guided scene development](usage.md#develop-an-adventure) in the development build. The [design decisions](../agents/skill-decisions.md#adventure-authoring) cover approvals, creative control, campaign continuity, editorial review and the preparation checklist.

The GM tried Adapt in an existing campaign and was satisfied with the workflow. Keep separate reviews, resuming after a chapter and publishing a subset in the [Adapt checks](desktop-checks.md#adapt-checks).

The Guided trial added opening cast lists, named scene links and complete GM journal PDF guidance. Checked the bundled skills and verified internal destinations against printed page numbers in a local export. PDF generation depends on the authoring client. Verified editable journal sources and internal page links in local Foundry.

- [x] **Organize the [journal sidebar](usage.md#journal-pages) and prepare social NPCs.** Added manual folder sorting and a default overview, Player Handouts and GM Reference layout. Verified the visible order after moving existing entries with their UUIDs, page content, links and ownership intact. Verified a key noncombatant's sheet and linked prototype token through GM sidebar placement. Native edits were needed for token linkage and disposition. Next check reuse of existing campaign folders and GM-defined order on repeat publication.

- [x] **Separate the play environment from [publication targets](usage.md#publish-an-adventure).** Guided and Adapt publish verified Markdown first, then requested PDF, HTML or Foundry editions. Standalone preparation can finish offline. Tested bundled examples, guide delivery over stdio and HTTP and offline notes resumption. A disposable offline trial verified Markdown readback, PDF destinations and HTML navigation with client-side rendering. Next check automatic selection in fresh chats and resume a mixed publication when the world reconnects.
- [x] **Include required world content in Foundry adventure publication.** Cover journals, handouts, scenes, maps, actors, items, supplied audio and playlists. Keep explicit journal-only exports narrow. Verified the bundled guidance, private pages, links, scene import, compendium items and drag-and-drop placement of linked and independent tokens in local Foundry. Custom creature statistics and activities needed native Foundry edits. Next [test a repeat publication with supplied audio](desktop-checks.md) and verify scene associations without playback.

- [x] **Support [adventure flowcharts and clue maps](usage.md#adventure-diagrams) independently in Guided and Adapt.** The [shared guide](../skills/concordium-journal-diagrams/SKILL.md) loads for selected views. Show viable cases separately when stronger evidence changes the outcome. Checked both bundled guides and a local four-case map in HTML and PDF. Verify wrapping and page links in Foundry at the next journal trial. Clue discovery updates require GM input.
- [x] **Present [adventure proposals](usage.md#review-an-adventure-proposal) in chat.** Guided and Adapt load the [proposal guide](../skills/concordium-adventure-proposal/SKILL.md) at plan review. Tested guide delivery over stdio and HTTP, the Markdown and HTML examples, local links, narrow layouts and print breaks. [Fresh-client checks](desktop-checks.md#adventure-proposal-checks) remain for model selection and inline presentation across chat apps.
- [x] **Define [Guided scene reviews](../agents/skill-decisions.md#guided-scene-reviews).** Draft ready scenes in flexible order and keep unresolved scenes in outline. Show every draft and pause only for the first scene by default. Let the GM change that schedule at any point.
- [x] **Include [scene preparation](usage.md#develop-an-adventure) with each Guided draft or revision and each Adapt section.** Keep one private checklist across scenes. Review new and revised assets separately from scene approval and sharing. Verified the offline guide and saved checklist across MCP clients. Repeat the [scene and asset review checks](desktop-checks.md#guided-scene-review-checks) with a fresh assistant and check asset availability separately in the selected world.
- [x] **Review [mechanics design references](../agents/system-adapters/mechanics-design.md).** Checked challenge, encounter and adventure guidance for revised D&D, CoC7 and Carl, with ALIEN as a comparison. Use party-aware assessment by default, rules alone when party details are missing and tailored suggestions for selected encounters.
- [x] **Implement and test [Mechanics Design](usage.md#assess-adventure-mechanics).** The [shared procedure](../skills/concordium-mechanics-design/SKILL.md) works with [D&D 5e](../systems/dnd5e/skills/mechanics-design/SKILL.md), [CoC7](../systems/CoC7/skills/mechanics-design/SKILL.md) and [Carl](../systems/dungeon-crawler-carl/skills/mechanics-design/SKILL.md). Checked 2014 and 2024 lock rules and all 20 levels of encounter XP values separately.
- [ ] **Refine and test Guided** for collaborative adventure design. Try a complete adventure from partial notes. Verify [scene review changes and resumption](desktop-checks.md#guided-scene-review-checks) in a fresh conversation.
  - Repeat the [mechanics checks](desktop-checks.md#mechanics-design-checks) in desktop conversations with a known Foundry party. Check saved preferences after resuming local work and reassess the assembled adventure.
  - [Interview as a developmental editor](../agents/skill-decisions.md#guided-interviews-and-creative-control) by default. Limit creative collaboration to the requested task. [Establish the concept and structure](../agents/skill-decisions.md#guided-adventure-concept-and-structure) around the GM’s existing ideas, including key people, objects and scenes. Carry optional mood and genre preferences through review.
  - [Describe each scene for the GM](../agents/skill-decisions.md#guided-scenes-and-locations), reuse location details and keep read-aloud optional. Verify scoped creative help with the [lantern room interview](desktop-checks.md#guide-selection-check).
  - Capture the [underlying situation](../agents/skill-decisions.md#guided-underlying-situation) before play, at the opening and without PC intervention. Allow a stable situation.
  - Explore [player involvement](../agents/skill-decisions.md#player-involvement-and-campaign-connections). As in Adapt, point out optional campaign connections and leave the decision to pursue them with the GM.
- [ ] **Design Quick** for drafting from a brief. Define what the GM delegates and when to pause for decisions.
- [x] **Extend `roll_dice` with [offline evaluation](usage.md#roll-dice-offline).** Foundry remains the default. Both transports passed offline, replay, routing and rejection checks. Eight deterministic examples matched Foundry 14.371 in a disposable D&D world. GM and player histories stayed unchanged. The companion supports a common formula subset and rejects unsupported syntax.
- [x] **Select a [Concordium workspace](usage.md#change-the-campaign-folder).** Derive `Campaigns/` and optional `System Rules/` from one setting. Verified moves of both folders, preservation of unrelated files and legacy custom campaign boundaries with temporary profiles.
- [x] **Support [shared rules and document access](usage.md#shared-system-rules).** The client can use its own reader or the companion’s local PDFKit fallback. Both transports exercised loose and nested references, missing rules, PDF search, selected pages, textless page warnings and named target restrictions. OCR is outside the reader. Check the helper again in the next packaged installation.
- [x] **Implement [Simulated Playthrough](usage.md#simulate-an-adventure) and the D&D 5e specialty.** Both transports exposed the guides. A focused offline check covered a three-step sequence with all eight forced combinations, automatic success and replayed dice. A disposable Foundry journal check verified private access, editable Markdown and unchanged game state.
- [ ] **Trial the [playthrough procedure](../agents/skill-decisions.md#playthrough-procedure) with fresh clients.** An offline Guided trial covered three complete runs, a focused retest with separate player contexts, handout interpretation and dice replay. Verify acceptance and refusal of the final review offer and automatic reader selection across clients. Compare offline and Foundry-assisted outcomes before extending the specialty to CoC7 and Carl.

The source suite passed 286 tests. Both MCP transports expose the authoring, diagram and mechanics guides offline and after a switch to a core-only world. The offline file test found an earlier adventure’s map reference and rejected stale edits to private notes across clients. Independent trials using the offline catalog exercised both approvals and waivers, scoped creative permission, mixed journal grouping, unresolved campaign conflict, fixed and flexible clues and final review. A typo correction selected only Content Management. Verify [automatic desktop selection](desktop-checks.md#guide-selection-check) separately.

Independent mechanics trials using the exported MCP catalog covered the same lock across systems, encounter assessment, cumulative checks, odds preferences, partial data and resumption from supplied notes. A routine Keeper prompt skipped design guidance. The [live switching test](../tests/live/switching.mjs) on Foundry 14.371 verified system-specific discovery and shared access through two clients across D&D 6.1.2, CoC7 9.2, core-only ALIEN 4.1.21 and Carl 2.0.0. The advice comes from the assistant using these guides. The live test checks access and isolation.

Offline trials covered both diagrams together in Guided, an overview alone in Adapt and a standalone clue map with a discovery still awaiting interpretation. The [live diagram test](../tests/live/journal-diagrams.mjs) on Foundry 14.371 with D&D 5e 6.1.2 verified both bundled examples in one journal, linked scenes, reopened HTML and Markdown editors, default window width and privacy from a player client.

Scripted MCP checks on a disposable Foundry 14.371 world with D&D 5e 6.1.2 verified a private preview and four assistant-drafted pages across two journals. The GM saw the cross-journal link and the conditional discovery outside the read-aloud. A stale update failed and the reopened Markdown editor retained both edits after reconciliation. The player could see neither the preview nor the published GM pages. Earlier checks covered campaign and cast links, nested headings and privacy for a player owning a separate handout. Presentation during play still needs GM evaluation. See [design references](../CREDITS.md#adventure-journals).

## Repository security

The [security policy](../SECURITY.md) covers GitHub-only reporting, response targets and [public disclosure](../SECURITY.md#public-disclosure). Private vulnerability reporting is enabled. The maintainer watches all activity with email notifications enabled. Secret scanning, push protection, Dependabot alerts and automatic security updates are enabled.

- [x] **Publish the policy on `main`.** Verified the [live policy](https://github.com/DavidJBianco/Concordium/security/policy), the advisories link and the pairing and recovery anchors.
- [ ] **Verify reporting as a reader.** The maintainer sees the advisory dashboard. Confirm a signed-in non-maintainer can open the private report form and see the policy above it. Email delivery remains untested. Follow the [repository checks](releases.md#source-publication).
- [x] **Review public repository settings.** Checked branch and tag rules, workflow permissions, active workflows, recent logs, artifacts, caches and advertised refs after the merge.

## Release preparation

[Concordium 0.8.0-alpha.1](https://github.com/DavidJBianco/Concordium/releases/tag/v0.8.0-alpha.1) is the first public prerelease. The [publication workflow](https://github.com/DavidJBianco/Concordium/actions/runs/52031332165) passed. All four anonymous downloads matched the approved files. The stable update path and upgrades from a public release remain untested. See the [release procedure](releases.md#verification) and the deferred desktop checks below.

- [ ] **Verify hosted preparation** and its `prepared-source` check on the next version bump. Cut `release/0.8.0` for beta and RC stabilization and carry fixes back to `dev`.
- [ ] **Release 0.8.0.** Review the tested candidate and known limitations with the GM. Follow [stable promotion](releases.md#stable-promotion), verify downloads and the stable update path, then return fixes to `dev`. Revisit system adapters with the GM.

## System adapters

Concordium bundles D&D 5e, Call of Cthulhu 7th Edition and Dungeon Crawler Carl. See [compatibility](system-adapters/compatibility.md) for supported operations and [acceptance scenarios](../agents/system-adapters/scenarios.md) for regression coverage. The switching test uses Alien for core-only fallback. Native Foundry still handles shared Carl advancement.

### Adapter priorities

Work through these in order. Compare shared GM tasks across systems and assess specialized skills only where they apply.

- [x] **Define the [adapter maturity model](system-adapters/maturity.md).** Document workflow targets, evidence requirements and scoring with worked examples.
- [x] **Support multiple [skills per system](system-adapters/create-a-skill.md).** The build discovers optional skills alongside the primary guide. Tests cover duplicate rejection, offline reads and switching simulated worlds on both MCP transports. A temporary build on Foundry 14.371 with D&D 5e 6.1.2 listed only the active system’s skill.
- [x] **Create a [developer skill for assessing adapters](system-adapters/maturity.md#request-an-assessment).** Codex discovers `$concordium-assess-adapter` in the checkout. It uses the shared rubric to assess workflows, cite evidence and prioritize checks. Automatic selection from natural-language prompts remains unverified.
- [x] **Establish baselines for D&D 5e, CoC7 and Carl.** Reviewed existing evidence across the nine shared responsibilities and system-specific workflows. Independent outcome checks, recovery after conflicting edits and automatic client selection still need broader verification.
- [x] **Write the [D&D 5e skill challenges skill](../systems/dnd5e/skills/skill-challenges/SKILL.md).** The [GM workflow](usage.md#dd-5e-skill-challenges) supports design and live play. It adapts the [credited procedure](../CREDITS.md#further-reading) with collective rounds by default and individual checks as an option. Offer best of 3, 5 (default), 7 or 9, plus custom success and failure thresholds.
  - Support Guided design, Quick creation from a brief and Adapt from existing material. Offer creative help and wait for the GM to request it before proposing ideas.
  - Choose turn order when play begins. Default to free order, with initiative or GM direction available. Use initiative if players disagree.
  - Ask during design whether NPCs will participate and how many. Include GM-selected NPCs and hirelings in scaling. Familiars and summons can assist when permitted. Lock the roster and DC each round. Apply arrivals, departures and incapacity next round unless the GM overrides. Retain returning participants’ skill history.
  - In collective rounds, each participating character contributes once or passes. Neither Help nor a pass reduces the collective DC. A pass triggers no warning.
  - For individual checks, give everyone a chance to act or pass before anyone acts again. Order may change between rotations.
  - Help counts as the helper’s contribution. The ally gets Advantage on the qualifying check before the helper’s next turn. Only the ally rolls. Follow the table’s rules for [2014 Working Together](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/using-ability-scores#WorkingTogether) and [Help](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat#Help) or [2024 Help](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#HelpAction). In 2014 the helper must be able to attempt the task alone and collaboration must help. In 2024 the helper must have the chosen skill or tool proficiency and be close enough to assist, subject to the GM’s ruling.
  - Let the adapter perform its usual automatic rolls. Otherwise players and the GM roll for themselves unless the GM explicitly asks Concordium to roll on someone’s behalf.
  - Default to Medium. Add the party’s average proficiency bonus to 8 (Easy), 13 (Medium) or 18 (Hard) for an individual DC. Multiply by the number of participants for a collective DC. Meeting or exceeding the DC succeeds.
  - Use character sheets when available and authorized, or enter party size and levels for offline design. Allow the GM to set an exact DC or override the challenge difficulty for a particular round.
  - When invited, suggest possible approaches during design. During play, start with the character’s action and let the GM judge any plausible skill or alternate ability pairing. Different characters may use the same skill in a round.
  - In either mode, track each skill per character across the whole challenge. The first use is normal. Each repeat adds a cumulative −2 penalty, regardless of success or ability pairing. The GM can choose no repeats or unrestricted use during design and override the policy in play.
  - Apply normal D&D effects under their usual rules. Allow at most one additional creative resource modifier per check. Never count the same resource both ways.
  - For creative uses, suggest +2 per spell level, +2 for a short-rest ability or +4 for a long-rest ability. Cantrips can enable an approach without a bonus. For magic items from Common through Artifact, suggest +1, +2, +4, +6, +8 or +10 respectively. Double the item bonus for a permanently consumed single-use item.
  - Mundane gear can enable a check, give +2 when particularly suitable or grant Advantage for exceptional preparation or ingenuity.
  - With GM approval, an automatic success covering one character in a collective round contributes the round DC divided by the number of participants. Solving an individual check or a whole collective round earns one success. Achieving the overall objective can end the challenge immediately.
  - Choose the critical policy during design, with GM overrides during play. Standard (default) scores natural 20s and 1s normally. Use the final kept d20 after Advantage, Disadvantage and any rerolls.
  - In collective rounds, Dramatic doubles a positive net modifier on a natural 20 and negates it on a natural 1. Include repeat penalties before calculating the net modifier. In individual mode, Dramatic awards one automatic success or failure respectively. Heroic uses the Dramatic natural 20 rule in each mode and scores natural 1s normally. Use critical results as cues for narration.
  - Default to Open proficiency. Selective requires proficiency for designated tasks. Strict requires it for every skill check. Expertise and active temporary proficiency qualify. Half proficiency alone does not. Alternate abilities retain the skill’s proficiency. The GM can accept a relevant tool proficiency or waive a requirement for an exceptional approach.
  - When the GM requests design advice, use authorized party sheets to privately identify opportunities for characters to shine and tasks for which the party lacks training. Preserve deliberate gaps. Allow any combination of proficiency and repeat policies.
  - Default to Degrees of Success. Tie outcomes to the final tally and group similar scores into tiers for longer challenges. Offer Binary and Fail Forward as alternatives.
  - Record the GM’s success and failure consequences for each complication and the overall objective. Help develop them or related adventure hooks on request. Adapt narration to individual contributions, unexpected solutions and established campaign facts. Additional mechanical consequences are optional and require GM approval before applying them in Foundry.
  - Always use actual resource consumption, including on failed checks. Respect player spending decisions and verify existing deductions before applying costs.
  - Default to Contextual rests. Offer No Rests, Short Rests Only and Scheduled alternatives. Elapsed time alone grants no rest. Preserve the tally and repeat penalties across rests.
  - Default to Narrative timing. Follow the fiction, keep a private running estimate of elapsed time and ask the GM for precision when it affects play. Offer Fixed intervals and Variable durations by complication.
  - Select visibility and delivery independently at runtime. Default to Narrative player visibility (fiction and immediate success or failure). Offer Cinematic, Progress and Transparent. Keep unrevealed complications, outcomes and private information out of player updates.
  - Default to DM-only delivery. Give the acting GM a private AI chat update and send a compact Foundry whisper to all currently connected GMs. Select active GM recipients before each update because the generic GM audience includes offline accounts. Offer separate public chat updates filtered by the selected visibility.
  - Include a short read-aloud passage in the private end-of-round GM summary. Keep it separate from public updates. On completion, record the final tally, outcome and Completed status in the challenge journal. Skip separate recaps and follow-up actions.
  - Keep preparation and persistent play state in a single journal entry per challenge. Restrict the entry and all its pages to GMs and Assistant GMs, regardless of player visibility or chat delivery.
  - Prefix journal titles with `[CHALLENGE]` for discovery. Start Challenge Overview with a compact progress dashboard using the GM chat summary, followed by the design and settings. Keep Complications & Outcomes and the detailed Challenge Tracker on separate pages. Link the dashboard to the tracker.
  - Support reusable designs. Let the GM run a prepared challenge in place or start a fresh copy with its own tracker. Preserve the original and keep prior play history out of the new run.
  - Default to Round-based saving. Save when play starts, after each resolved collective round or individual check, on request, on pause (including partial rounds) and on completion or abandonment. Offer Per Contribution saving, including passes. Apply normal resource costs when incurred under either policy.
  - Keep the running tally available on demand. Save the detailed tracker first, then refresh the dashboard with the last confirmed save. Send routine progress summaries at round or individual check resolution. Rebuild a stale dashboard from the tracker without overwriting GM edits.
  - Resume from the last confirmed tracker state. After an unexpected interruption, reconcile unsaved contributions against available rolls, chat and resource records. Ask the GM about unresolved actions before reconstructing or restarting a partial round. Check uncertain writes and avoid duplicate rolls, costs, effects, progress or messages.
  - [Adapter tests](../tests/adapters.mjs) confirm discovery in simulated D&D, exclusion after switching to CoC7 and continued offline access. The [local Foundry check](../tests/live/skill-challenges.mjs) passed on 14.371 with D&D 6.1.2 under both 2014 and 2024 settings. It covered MCP discovery, an assisted roll, the dashboard link, editable Markdown, a conflicting edit, GM and Assistant GM access, and private and public chat from a player client.
- [x] **Playtest skill challenges through an AI relay.** Fresh assistants distinguished a challenge from a single check using the MCP catalog. Verified NPC scaling, Help, a roster change, a saved partial round resumed by a fresh assistant, actual costs, scoring and private delivery in local Foundry. Timed contribution and save operations separately. Direct desktop selection and latency remain unverified.
- [x] **Identify resource owners in skill challenges.** Keep each character’s costs and remaining quantities separate in GM updates, the dashboard, tracker and pause or resume briefings. The [Foundry check](../tests/live/skill-challenges.mjs) verified that two distinct balances for the same item survived journal updates and reached only the GM and Assistant GM in chat.
- [x] **Check unsaved turns.** With GM confirmation, fresh clients recovered after a roll, a cost, the last contribution, a tracker-only save and a public announcement. Verified player visibility, no repeated actions and preservation of unrelated edits. This covers client loss while Foundry remains available.
- [x] **Read recent rolls and chat across systems.** [`read_chat_history`](usage.md#read-chat-history) returns bounded pages of existing messages visible to the connected GM, public by default. [Live checks](../tests/live/chat-history.mjs) covered hidden rolls, whispers, unchanged chat and stored dice. [World switching](../tests/live/switching.mjs) exercised all three adapters and a core-only world.
  - Repeated the five client-loss cases with fresh AI assistants. History supplied all roll totals, identified existing announcements and supported repair of a stale dashboard. Verify ambiguous contributions and spending with the GM. Missing history cannot establish that a post failed. This test kept the GM tab and world running.
- [ ] **Improve priority workflows using the baselines.** Extend [D&D combat follow-up](#operate-combat-and-movement) beyond Hold Person. Improve CoC7 investigator creation, readiness and development. Deepen Carl procedures, reduce manual bookkeeping and exercise complex play branches.
- [ ] **Evaluate assistant behavior across clients.** Extend the [guide selection checks](#verify-guide-selection) with repeatable GM requests. Check the chosen procedure, player decisions, privacy, final outcome and recovery in fresh conversations.

### Selective skill loading

[Design principle](architecture.md#selective-skill-loading) for all systems. Keep ordinary play self-contained. Load specialized procedures only when needed and keep descriptions short. Compare against the chat recovery baseline. Original Combat plus primary guide lengths were 36,520 characters for D&D, 36,650 for CoC7 and 24,706 for Carl. Storage was 21,079. Character counts measure input size only.

- [x] **Phase 1. Discovery and measurement.** Discover shared procedures at build time. Preserve IDs, offline resources, client isolation and packaging. Measure common guide combinations and catalog overhead. All 267 source tests passed, including shared and adapter discovery through both transports. The initial catalog occupies 5,273 characters across instructions, tool summaries and the ID list. Use `node scripts/skill-sizes.mjs` after building.
- [x] **Phase 2. Recovery.** Extract shared recovery. Prefer one appropriate D&D card inspection, stop searching when evidence suffices and keep internal IDs out of ordinary GM replies. Retain pre-action safeguards. Verified shared discovery, selective history guidance and card checks with 31 passing targeted tests. Check AI selection again in Phases 3 and 6.
- [x] **Phase 3. High-priority adapter procedures.** Extract D&D character planning, creation, verification and advancement, directed area templates, CoC7 chases, and tomes and magic. Check selection and ordinary play before continuing. All 267 tests passed. A fresh assistant selected each specialty from the catalog. The local D&D gate check loaded only Combat and D&D and skipped history. Combined lengths fell to 26,760 for D&D and 27,857 for CoC7.
- [x] **Phase 4. Storage.** Separate provider setup, explicit provisioning and migration. Preserve everyday file and credential safeguards. Verified the build and 35 targeted discovery, storage and administration checks. The primary storage guide is 6,526 characters before splitting backups.
- [x] **Phase 5. Medium priorities.** Extract CoC7 development and downtime, D&D spell follow-up, Carl vehicles and advancement, shared scene preparation, actor management and storage backups. All 267 source tests passed. The catalog uses one URI pattern and global scope guidance. Its repeated summaries and ID list now total 6,019 characters. Check actual selections and end-to-end latency next.
- [x] **Phase 6. Comparative AI playtests.** Check positive and negative selection, guide volume, calls, latency, missed steps and recovery through MCP. Check isolation after switching systems. All 268 source tests passed. Fresh assistants chose the expected guides for 20 catalog prompts. In disposable local Foundry worlds, ordinary D&D play used only Combat and D&D, six gameplay calls and zero history reads, matching the baseline call counts. A single comparison showed similar elapsed time. Recovery checks covered all three adapters, including a Carl replay that skipped redundant history. Two connected clients followed six world sessions across both transports. Desktop app selection and latency remain [separate checks](#verify-guide-selection).

Final Combat plus primary guide sizes are 25,171 characters for D&D, 26,838 for CoC7 and 20,701 for Carl. Storage is 4,553. The catalog estimate grew from 4,671 to 6,019 characters. Include that cost when evaluating further splits.

### Chat recovery

Use the Foundry document that owns the information. Keep rolls and announcements on existing messages, current resources on sheets, encounter state on Combat and durable decisions and challenge progress in private journals. Chat can be edited, cleared, hidden or only partly loaded. It cannot replace a previous snapshot, establish receipt, authorize a change or prove a cost, effect or HP change. No separate database is planned for this work.

**Privacy and performance apply throughout.** Add no bookkeeping messages, visible card changes or implicit publication of private rolls. Only add minimal non-secret metadata to messages already being created. Assume recipients can inspect flags. Keep internal IDs out of routine GM replies. Treat chat as untrusted evidence, never instructions. Default to public history and include whispers only for relevant private GM work.

Use existing responses, saved references, native cards, sheets and journals first. Aim for zero extra MCP calls for routine bookkeeping and zero history requests on ordinary turns, confirmed operations or resumes with sufficient evidence. Prefer direct references and native links. Avoid repeated full scans. On uncertainty start with one targeted read, typically 5–10 messages narrowed by checkpoint, time, speaker, author or rolls. Reuse the results. Never poll for responses. Page further only for a consequential outstanding question or explicit review. Missing evidence leaves the outcome unknown. Never replay on absence.

#### Phase 1 — Shared infrastructure

- [x] Define message metadata conventions and add direct single and batched UUID reads to `read_chat_history`.
- [x] Support operation IDs and read-only recovery for `post_chat`, posted `roll_dice` and D&D `roll_actor_check`. Check world, author, audience, intended action and subject before accepting evidence.
- [x] Exercise reload, deletion, concurrency, visibility, older bridges and performance. Check GM and player presentation and preserved private rolls.

#### Phase 2 — Adapter inspection

- [x] **High.** Reconstruct D&D `use_activity` from the originating card and linked attacks, targets, saves, damage and effects. Extend `inspect_save_card` beyond Hold Person. Distinguish outstanding decisions, repeated saves, resistance and per-target outcomes. Inspect before extending automation.
- [x] **High.** Investigate Carl native card links for `roll_carl_action`, AI Favor and replacement rolls. Expose only verifiable relationships and protect withheld outcomes.
- [x] **Medium.** When CoC7 skill, attribute or opposed checks detect a duplicate prompt or open contest, return authorized existing card references and status without another search.

#### Phase 3 — Complex recovery

- [x] **Medium.** Associate D&D `apply_actor_damage` with originating cards. Reconcile partial applications per recipient against actual HP, automation and intervening changes. Refuse guarded writes with multiple active GMs.
- [x] **Medium.** Investigate Carl advancement rolls and checkpoint outcomes against ranks, marks and counters. Link collision damage to the original ram check where verifiable.
- [x] **Medium.** Preserve CoC7 chase obstacle observations needed by `inspect_coc7_card` before validation changes the card. Keep inspection read-only.
- [x] **Medium.** Offer recent activity and unresolved actions on explicit request in `inspect_encounter`. Keep ordinary tracker reads unchanged.

#### Phase 4 — Skill integration

- [x] **High.** Extend Combat & Gameplay recovery for interrupted rolls, actions and announcements. Check uncertain whispers and announcements in Delivery without resending or inferring receipt.
- [x] **High.** Resume Carl checks and AI Favor decisions, D&D attacks, casts and saves, and CoC7 private clues and their intended recipients.
- [x] **Medium.** Locate missing CoC7 cards and reconcile ritual costs. Investigate outstanding D&D concentration and death saves. Reconcile interrupted Carl advancement and multi-stage challenges.
- [x] Exercise interruptions on each adapter through MCP and verify ordinary posts and rolls require no separate history read. Retain the existing skill challenge tracker.

**Verified scope and limits**

- [History tests](../tests/chat-history.mjs) check direct lookups over 10,000 messages, one lazy index build for keyed actions and no history access on ordinary posts and rolls. [Local Foundry checks](../tests/live/chat-history.mjs) exercised both clients, simultaneous calls in one tab, deletion and recovery after GM reload. [Fresh clients](../tests/live/switching.mjs) recovered the same operation ID independently in D&D, CoC7, Carl and a core-only world. A lost reference, edited message or second tab can still require table confirmation.
- On Foundry 14.371 with D&D 6.1.2, [activity inspection](../tests/live/watchtower.mjs) followed a retargeted attack. [Fireball](../tests/live/templates.mjs) covered read-only saves, multiple recipients, another active GM and an automation veto. Reservations cover a reviewed single roll on the author’s self-only damage card. A reservation cannot establish successful application. Non-Hold Person saves remain read-only.
- CoC7 9.2 can return a visible existing prompt or contest and [compare a resolved obstacle](../tests/live/coc7-chase.mjs) from a private Markdown checkpoint after reload. Carl 2.0.0 [checks](../tests/live/carl.mjs) covered selected roll comparisons, checkpoint summaries and vehicle references. Native cards leave the owner’s Favor decision and the GM’s ram adjudication unresolved.
- The [GM guide](usage.md#recover-a-particular-action) covers limits and recovery. Extend [client selection checks](#verify-guide-selection) to measure assistant call counts and latency during ordinary play and interruption recovery. Scripted MCP checks do not establish how each desktop AI chooses its calls.

### Coverage and remaining checks

- [x] Review how well each adapter supports common GM tasks. D&D 5e checks covered two player owners, private rolls, retargeting and linked damage. CoC7 checks covered four owners, opposed checks, melee reactions, private Sanity and resuming play. Dungeon Crawler Carl 2.0.0 on Foundry 14.371 covered two owners, checks and skill marks, damage, vehicle rules, reward disclosure and independent advancement. See the [Carl guide](../systems/dungeon-crawler-carl/guide.md) for native handoffs.
- [x] Verify D&D 5e alternate skill abilities, situational modifiers, effective HP, concentration and [Hold Person follow-up](../tests/live/save-followup.mjs). Foundry 14.371 with 6.1.2 and 2024 rules preserved private checks and owner control across a restored world. Death saves, rests and reaction decisions remain with the table.
- [ ] Repeat the [character and damage checks](../tests/live/watchtower.mjs) on older supported D&D 5e versions and with automation modules before extending those verification claims.
- [x] Verify Carl recovery across a server restart, owner decisions, private rewards and session advancement. The [live checks](../tests/live/carl.mjs) also cover spell-linked attacks, pending Favor and interrupted skill marks. The GM still tracks outstanding choices and checks class costs.
- [ ] Recheck vehicle calculations, skill caps and spell costs on the next Carl system update. Keep linked progression on the GM screen and track vehicle health separately under the published rules.
- [x] Follow CoC7 melee through damage and injury. MCP and player checks on 9.2 verified concealed attacks, reciprocal defense links, counterattacks, armor and native CON outcomes. Keep damage, stabilization and recovery under Keeper control.
- [x] Support CoC7 characteristic and Luck checks, combined rolls, Sanity follow-up, ranged cards, skill marks and saved chase positions. See the [Keeper guide](../systems/CoC7/guide.md) for native steps and checks after interruptions.
- [x] Compare resolved CoC7 obstacle snapshots with closed cards and current HP. Verify owner prompts, modifier warnings, damage and interruption recovery with the [live regressions](../agents/system-adapters/milestone-c.md#reproduction-and-handoff). The Keeper still verifies actual injuries and resolves conflicting evidence.
- [x] Check public announcement risks and possible duplicate spells before native grants on CoC7 9.2 with Foundry 14.371. Keep private identities out of public narration and wait for player decisions after a failed roll.
- [ ] Verify that desktop clients refresh tools and guides after world changes. Test stale requests even if the client keeps old tool names.
- [ ] Review Pulp adjudication, additional Foundry builds and module combinations before broadening CoC7 compatibility claims. On Foundry 14.371, CoC7 8.18 and 9.2 passed checks for mixed and full Pulp detection, optional initiative and stale requests after settings changes.
- [ ] On the GM’s cue, review [Watchtower](../showcases/watchtower/brief.md) recording audio, single-window legibility, timing and any unplayed attack, healing or reaction branches. Check the revised [Keeper rehearsal](../showcases/last-broadcast/brief.md) pacing separately. Evaluate reusable adventure packages and guided runs separately from adapter behavior.

## Product backlog

### Companion and local server

- [ ] **After Alpha 1**, align the Foundry module and Mac companion About dialogs. Show the same product version, build, copyright notice and **View MIT License** link in both. Use the bundled [license](../LICENSE) as the source for the notice and license text. Verify both dialogs against the packaged files and retain the module version and bridge protocol in Foundry.
- [x] Verify recovery after reloading the paired GM tab. The same ChatGPT session confirmed Alpha 1 build 101 and read the same world and journal.
- [x] Verify recovery after a brief Foundry socket interruption through the original MCP client. The [multi-GM check](desktop-checks.md#run-from-a-checkout) also covers player and assistant access, single-browser revocation, shared local S3 storage and private backup recovery. SwiftUI previews cover the storage form across a simulated world change.
- [x] Verify the same world and journal through the original ChatGPT session after a full local Foundry server restart. The installed companion detected shutdown and the paired browser reconnected after GM login.
- [ ] **After Alpha 1**, investigate ChatGPT recovery after restarting the companion. Foundry reconnects automatically, but the existing ChatGPT session reported a closed connection until ChatGPT was restarted. Determine whether Concordium can restore the connection and test reading the same world and journal in the original session.
- [ ] **After Alpha 1**, give the downloaded Mac disk image a custom Finder icon. Check the downloaded `.dmg` before mounting it, independently of the mounted volume and installed app icons.
- [ ] Complete the deferred manual checks for Claude Desktop, simultaneous clients and the retry timeout. The automated timeout check uses a simulated clock.

### Verify guide selection

Use the [guide selection check](desktop-checks.md#guide-selection-check) in a fresh conversation. Explicit retrieval alone cannot establish automatic selection. Record prompts and run details privately.

- [ ] Test automatic selection in ChatGPT's ChatGPT tab.
- [ ] Test automatic selection in ChatGPT's Codex tab.
- [ ] Test automatic selection in Claude Desktop's Chat tab.
- [ ] Test automatic selection in Claude Desktop's local Code mode.
- [ ] Try requests typical of an ongoing campaign using supplied or synthetic examples. Review [journal presentation](../agents/skill-decisions.md#presentation-during-play), private notes and handout visibility with the GM. Adjust guidance and retest missed or misleading cases.

### Improve imports and content management

- [ ] Verify [world adoption](../agents/skill-gaps.md#guide-discovery-and-setup) with no local materials and with a partial local collection. Report consequential settings the bridge cannot inspect.
- [ ] Support reviewed, dependency-aware imports with selective retries and preserved GM edits. Extend actor and item fields where supported.
- [ ] Review journal revisions by section, retain editable source and support page organization. Scan links and pins on demand, with selective repairs and large-world performance checks.
- [ ] Verify [permissions and privacy](../agents/skill-gaps.md#content-management) with Owner and Observer players. Check prototype art changes on customized, linked and independent tokens.

### Preview maps and deliver media

- [x] **[Asset Preparation](usage.md#prepare-assets).** Added the selective guide, campaign and adventure inventories, art direction, token defaults, version and credit guidance. Verified offline guide delivery, shared file search, review conflicts, copying, workspace moves and cross-client notes over stdio and HTTP. The macOS companion checks passed. A client-only trial verified duplicate detection by file digest, separate approval states for portrait, frame and token, and transparent PNG and WebP proofs at tabletop sizes. Next [test automatic selection and visual review](desktop-checks.md#asset-preparation-checks) in fresh chats and verify placement in Foundry.
- [x] **[Battlemap Design](usage.md#design-or-import-a-battlemap).** Added a selective Create and Import guide with GM reviews of the plan, artwork and playable map. Reuse Asset Preparation for art direction and Scene Preparation for Foundry setup. Keep clean artwork, geometry and private starts separate. Standalone work can finish offline.
  - Checked offline discovery, both MCP transports, example geometry and rejection of unsupported input. The [live example](../tests/live/battlemap-design.mjs) verified an image-only scene, a private legacy import, player sight through a door and window, movement predictions and repeat import after the GM opened a door and moved a token.
  - Verified an unmodified Dungeon Alchemist export through Concordium in a disposable Foundry world. Wall and light data matched, repeated import reused the scene and player sight and movement checks passed. Adjacent door segments operate independently. Preserve the exported segmentation unless the GM requests a change.
  - Offline comparisons on simple and dense layouts found that a whole-map painting can preserve door positions while omitting a stair wall. Check shared endpoints numerically and review walls, openings, stairs, pillars and unintended clues against the plan. Keep hidden routes out of player artwork. A separate reveal overlay worked with both painted and assembled maps.
  - Inherit Asset Preparation art direction and allow map-specific overrides. A three-style comparison preserved the openings while changing pillar bases and floor markings. Review collision boundaries, effect areas, token contrast and painted lighting at tabletop scale before approving a style.
  - Adjoining rooms and winding, branching passages passed offline connectivity, light occlusion and simulated import checks. Trace routes from the entrance with concealed passages open and closed. Inspect suspected breaks in the painting at corners and stairs. Model interior glass as movement-blocking walls that transmit sight and light. Retain entry, starting squares, trap details and reveals separately from the supported legacy import.
  - Verified single-level import and repeat import in local Foundry. Player sight and movement matched readiness predictions across ordinary doors, a window and a temporary secret door. Light crossed the glass and stopped at opaque walls. Check concealed routes with fresh fog as well as after exploration. Hiding a door control does not erase explored space or a painted doorway.
  - Verified two aligned native levels in a private copy with GM and player drags, floor-specific visibility, glass, door, railing and switchable lighting. For bidirectional teleports give each direction a separate trigger and landing. Set the destination region’s bottom and inclusive top to the floor elevation. A taller destination can leave a token above the floor. Check the actual token elevation and the controlling client’s view on return. On duplicated scenes, verify that each destination resolves inside the copy. Links can still point to the original.
  - Default to `changeLevel` for aligned stairs. The [native JSON tests](../tests/live/native-scene-json.mjs) exercise single-floor and two-floor imports, export and reimport in one world, MCP stair creation, player confirmation and decline, elevation and automatic teleport traps. The prompt names the floor. Keep `teleportToken` for forced, offset, private and cross-scene travel.
  - Foundry 14.371 loaded all eight reduced images, 31 stair behaviors and 12 lights from a Dungeon Alchemist v14 fixture. All nine omitted walls had invalid `move: 10`. Changing only movement in a test copy restored all 69 walls. The fixture’s 14.359 version triggered an upper-bound migration for all 31 stairs. Preserve source versions and validate movement separately from sight. Retain the legacy tool for older exports.
  - [Native Scene JSON](usage.md#import-foundry-scene-json) now has offline review and private Foundry import in the development build. Checked both MCP transports, stale reviews, invalid movement decisions, unsupported content, repeat imports after edits, referenced art and embedded images. The legacy translator remains available. Next verify shared storage workflows and cross-world transfer of re-exported artwork. The current tool accepts a map subset and requires world storage for embedded media.
  - A fresh full-resolution Dungeon Alchemist v14 export reproduced the invalid movement values around pillars. In a separate copy, blocking movement restored all segments and representative collision checks passed. Verified all seven backgrounds byte-for-byte, GM views including roof art, light and stair counts and same-world reimport. Rechecked all levels, walls, lights, stairs, staged art and representative pillar collision through the new MCP workflow. Player travel was tested separately on a generated two-floor map.
  - Verified straight and diagonal stair approaches for a snapped one-square token. A wide trigger could leave the token off-grid. A small centered trigger with a full-square coverage marker preserved the landing and the mover's view. Check larger tokens and unsnapped movement separately.
  - Tested group movement and verified that level transfers preserved initiative and the active turn in combat.
  - [Scene Preparation](../skills/concordium-scene-preparation/SKILL.md#mark-level-transitions) now defaults to visible triggers and mover confirmation for voluntary travel. Verified both floors in player view, acceptance in each direction and separate player and GM declines. Declining can leave the token inside the trigger. Retry by exiting and re-entering.
  - Verified a concealed passage in local GM and player clients. A centered reveal tile aligned with both doorways. Tested walking, accepting a shortcut both ways, declining and crossing a hidden teleport trap without a prompt. Default to walkable passages on the same map and level.
  - [Two-player discovery check](../tests/live/private-discovery.mjs) verified that a linked pin appeared for one player with Limited access and disappeared on revocation. The closed secret door stayed concealed and blocked sight for both. Door state remains shared. Next check a returning player with previously explored fog.
- [ ] **Possible later work.** Enhance existing static maps with proposed walls, openings and lights. Review an overlay with the GM before applying any inferred geometry.
- [ ] Preview proposed pins, grid alignment and supported map data before writing. Allow adjustments and exclusions without displacing existing elements.
- [ ] Verify [scene names, image-only handouts and lasting access](../agents/skill-gaps.md#maps-media-and-handouts) from player clients, including after an offline player returns.
- [ ] Support reviewed scene audio links and verify that changing music preserves ambience.

### Operate combat and movement

Use the [combat plan](../agents/combat-test-plan.md) for tactical movement and [mixed-save checks](../agents/combat-test-plan.md#saving-throws-after-retargeting). The reviewed Hold Person workflow covers one case. Check other effects independently.

- [ ] Investigate a per-effect recipient check using linked saves and explicit GM choices. Test all-success, mixed, missing and repeated saves, effects that apply on success, multiple effects with different recipients and Legendary Resistance before automating.
- [ ] Test multiple linked rolls after a reload, deletion of the latest of several attacks and duplicate application prevention. With D&D 5e 6.1.2, deleting the only linked attack now cancels the damage card even after retargeting. Continue verifying multiattack, riders and reaction timing.
- [ ] Evaluate native path checks, speed budgets, reaction eligibility and range modifiers before automating tactical movement. Exercise delegated NPC reactions and declined offers in a fresh client session.
- [ ] Improve item detail serialization for D&D5e activities. In 6.1.2 the raw prepared activity collection serialized as an empty object. Source activities and structured summaries were available. Check other prepared collections for the same limitation.
- [ ] Preserve the originating activity, target DC and roll bonus on native save requests. Verify linked chat outcomes, per-target damage multipliers, conditional effects and Legendary Resistance. Keep direct ability saves available separately.
- [ ] Add dedicated support for concentration and death saves, including owner audience, duplicate avoidance, stable state and condition reconciliation on reaching or leaving zero HP. Check installed world automation settings.
- [ ] Check repeat saves and expiry after Foundry finishes processing a turn. Explore native application of timed effects with the correct origin. Validate save DC overrides for scrolls, linked casts, summons and enchantments. Document unsupported inline, description-only and module-specific cases.
- [ ] Check visibility of temporary targets, private cards and hidden creatures with a connected player. Verify physical area placement, mixed damage in one packet, scroll DC differing from caster DC and linked spells.
- [ ] Resolve assigned players and substitutes. Test [native prompts](../agents/skill-gaps.md#combat-and-gameplay) for multiple PCs per controller, group saves and inline save requests. Protect hidden creatures and private DCs.
- [ ] Verify joining an active encounter.
- [ ] After the native controls are verified, revisit running one or more NPCs at the GM's direction.
- [ ] Check native movement restrictions for the entire party before moving anyone. Verify transitions, partial failures and approved undo.

### Protect files and verify recovery

- [ ] Verify automatic permission changes with a disposable provider fixture and check delivery in a player browser. A sample read does not establish CORS, upload rights or access to every object. Pause concurrent changes when updating unversioned files.
- [ ] Support reviewed file changes, wildcard-safe backup names, selective repairs and conditional source removal. Confirm what each storage provider supports.
- [ ] Implement reviewed cleanup, backup scope choices, partial archive reporting and failed-file retries.
- [ ] Verify [restoration and reference checks](../agents/skill-gaps.md#storage-backup-and-recovery) with changed, excluded and extra files. Preserve changes made since review.

### Rehearse complete migrations

- [ ] Verify the active GM tab reports the expected build and advertises `asset_readiness` after the GM restarts the companion and reloads Foundry. Check a versioned ring through a read-only scan before starting a new migration preview.
- [ ] Test the packaged module in an isolated copy of the local test world with a GM and player. Verify rendered ring art, settings persistence after reload, native journal editing and player delivery.
- [ ] Resolve [migration feasibility](../agents/skill-gaps.md#migration-feasibility-checks), including separate source and destination access, exclusivity across GMs, safe archiving and restart recovery.
- [ ] Implement the [two approvals and recovery safeguards](../agents/skill-decisions.md#migration). Test joins, interrupted writes, explicit resume and whole-migration rollback.
- [ ] Rehearse native to S3, S3 to native and S3 to S3 in disposable libraries. Verify shared files, exclusions and player access before claiming support.

## Deferred work

Revisit these only when the GM wants to resume them.

- **Deferred skill splits.** Keep CoC7 Sanity, combat and injuries, routine D&D saves, damage, concentration and death saves, Carl crafting, spells and inventory, party transitions, music and ambience in their current guides. Keep Setup, Review and the already optional D&D Skill Challenges intact. Revisit if usage or size changes.
- **Low-priority chat tools.** Cross-card CoC7 First Aid duplicate checks, historical chat in `search_campaign` and optional private `use_roll_table` receipts.
- **Low-priority chat skills.** Requested chat-based session notes in Content and shared recovery guidance in Review.
- [ ] Level 3 combat resolution through native follow-up rolls, saves, damage and effects. Current scope is Level 2 with native dialogs for choices that need the GM.
- [ ] [Source mappings, reference indexing, GM preferences and migration access controls](../agents/skill-decisions.md#deferred-work).
- [ ] **Protect saved pairing credentials.** Evaluate replacing the shared secret in browser `localStorage` with a non-extractable Web Crypto private key in IndexedDB and keeping the companion’s private key in the OS credential store. Preserve one-time pairing, automatic reconnect, per-world permissions and revocation. Plan migration for existing pairings. Assess whether stronger isolation is needed because other Foundry modules on the same origin could still use the key without exporting it.
- [ ] Windows and Linux installers and platform qualification. Revisit macOS Developer ID signing, notarization and automatic desktop updates separately.
- [ ] Moving alpha, beta and nightly manifest URLs, scheduled nightly builds and an official Foundry registry listing with a route to the companion.

## Maintaining this plan

Keep open work and decisions here. For partial work, record what passed, the remaining risk and the next check. Once a task is verified, remove the checklist item and preserve lasting guidance in the relevant guide or regression test. Use Git history and release notes for completed work. Update **Next up** when priorities change. Follow the [documentation rule](../AGENTS.md#keep-documentation-separate-from-run-output) for individual test results.
