# Concordium development roadmap

**Next combat priority — protect successful defenders from ineligible effects.** The [mixed Hold Person test](combat-072-results.md#split-decision-on-072) confirmed a manual safeguard. Resume the [five-guide selection check](desktop-checks.md#five-guide-selection-check) separately. Revisit GM-directed NPC turns after resolving the high-impact combat gaps.

Stay on the macOS development checkout until the GM is satisfied with the experience. Keep engineering choices portable. Installers and public distribution are deferred.

Use the [interview decisions](skill-decisions.md) for agreed behavior, the [gap analysis](skill-gaps.md) for existing capabilities and missing operations, and the [acceptance scenarios](skill-gaps.md#recommended-implementation-order) for verification. The order below is recommended. Follow the GM's current priorities.

## Active work

### 1. Verify the five guides

- [x] Document the interview decisions and engineering gaps (`5683cb3`).
- [x] Implement Setup, Content Management, Maps, Media & Handouts, Combat & Gameplay, and Storage, Backup & Recovery (`5c8987a`). Retire the session guide and defer local campaign reads until requested.
- [x] Validate the five guides and run the source suite and companion checks. All 79 source tests passed. The [desktop runtime checks](desktop-checks.md#repeat-the-desktop-runtime-check) confirmed explicit guide reads in Codex and Claude Code using simulated inputs.
- [ ] Test automatic selection in ChatGPT's ChatGPT tab.
- [ ] Test automatic selection in ChatGPT's Codex tab.
- [ ] Test automatic selection in Claude Desktop's Chat tab.
- [ ] Test automatic selection in Claude Desktop's local Code mode.
- [ ] Try representative Treevers-style requests using supplied or synthetic examples. Review [journal presentation](skill-decisions.md#presentation-during-play), private notes and handout visibility with the GM. Adjust guidance and retest missed or misleading cases.

Record the prompt, observed guides, unexpected access and any manual prompting required in [desktop checks](desktop-checks.md#five-guide-selection-check). Keep the historical three-guide results separate. A scripted tool call verifies retrieval. Only an unprompted choice in a fresh conversation verifies automatic selection.

### 2. Improve imports and content management

- [ ] Verify [world adoption](skill-gaps.md#guide-discovery-and-setup) with no local materials and with a partial local collection. Report consequential settings the bridge cannot inspect.
- [ ] Support reviewed, dependency-aware imports with selective retries and preserved GM edits. Extend actor and item fields where supported.
- [ ] Review journal revisions by section, retain editable source and support page organization. Scan links and pins on demand, with selective repairs and large-world performance checks.
- [ ] Verify [permissions and privacy](skill-gaps.md#content-management) with Owner and Observer players. Check prototype art changes on customized, linked and independent tokens.

### 3. Preview maps and deliver media

- [ ] Preview proposed pins, grid alignment and supported map data before writing. Allow adjustments and exclusions without displacing existing elements.
- [ ] Verify [scene names, image-only handouts and lasting access](skill-gaps.md#maps-media-and-handouts) from player clients, including after an offline player returns.
- [ ] Support reviewed scene audio links and verify that changing music preserves ambience.

### 4. Operate combat and movement

- [x] Implement native scene cloning, exact actor name and token inspection, D&D5e sheet details, GM selection and targets, activity use and `combat.end`. Update the combat, content and delivery guides and discovery descriptions. Preserve manual rolls and damage as fallbacks. See [the updated workflow](../README.md#run-a-combat-round).
- [x] Build and package 0.7.0. All 83 source tests passed, including simulated MCP checks for cloning, targeting, weapon use and ending or cancelling an encounter. Verified the hosted GM testing world ran 0.5.0 on Foundry 14.371 with D&D5e 6.1.2. Backed up the old module, stopped the world and verified all 24 files uploaded via WebDAV against the ZIP.
- [x] Verify 0.7.0 through live stdio MCP on the hosted GM test world. Scene cloning, actor and token reads, selection, targeting, a dagger attack, an upcast spell, a potion and both answers to End Combat passed. Checked the GM interface and restored fixtures. See [the verification record](desktop-checks.md#native-combat-on-the-hosted-test-world).
- [x] Verify [combat outcomes in a started encounter](desktop-checks.md#combat-outcomes-in-a-started-encounter) through hosted GM MCP. Confirmed weapon damage, poison damage and timed expiry, both Ice Knife saves, grapple and escape on the defender’s turn. Used separate resolution calls and GM input for the timed effect and ending combat.
- [x] Implement structured Save Activity inspection and audit [the other saving throw paths](desktop-checks.md#saving-throw-audit-for-071). Module 0.7.1 separates defender choices, prepared DC, calculation, roll bonus, successful-save damage and effect settings. Updated the combat guide. All 94 tests passed, including compiled MCP and all six save abilities.
- [x] Back up the hosted GM test module and install 0.7.1 over WebDAV with the world at Setup. Verified all 24 backup files against 0.7.0 and all 24 installed files against the 0.7.1 package.
- [x] [Verify 0.7.1 through hosted GM MCP](desktop-checks.md#live-save-verification). Sacred Flame, Ice Knife and Grapple/Shove all matched the defender choices in the item data. Confirmed DCs, effect settings and unchanged resources. Removed the temporary mage.
- [x] Run the [six-round acceptance plan](combat-test-plan.md) through hosted GM MCP and native Foundry controls. Recorded [results and limits](combat-071-results.md) for targeting, equipment, spell effects, linked saves, damage, concentration, death saves, consumables, resource exhaustion and turn boundaries. Removed the fixtures and retained the 103 private chat messages at GM request. Added three regression tests. All 97 passed.
- [x] Bind linked D&D5e damage previews to the latest associated attack for targeted Concordium uses. Verify the [Club and Twin reproduction](combat-test-plan.md#check-the-recipient-before-applying-damage), empty and changed targets, and changes during the damage dialog. All five confirmed hits affected only the intended token, once each.
- [x] Expose kept d20, critical and fumble flags, native roll mode, card UUID and target results. Separate usage from confirmed attack rolls. Report reach, normal and long weapon ranges. Verify adjacent and long shots and explicit opposing modifiers.
- [x] Extend the [tactical plan](combat-test-plan.md#tactical-movement-encounter) and report recorded movement cost on selected tokens. Run five rounds each before and after the hosted update. Verify wall collision, terrain cost, turn reset, Dash, Disengage and manual reaction handling. See the [run report](combat-072-results.md).
- [x] Back up 0.7.1 and install 0.7.2 via WebDAV. Verify all 24 hosted files and exercise the build through GM MCP and Foundry controls. All 104 source tests passed.
- [x] Verify linked saves and retargeting on 0.7.2 with Sacred Flame, Shatter and Hold Person. Damage followed the original defenders and final saves. Native effect application included a successful defender until manually excluded. Recorded [results and the safe control](combat-072-results.md#split-decision-on-072). Retained 20 private messages and restored fixtures.
- [x] Update the combat skill for effect selection, pending damage and [D&D5e reaction timing](https://www.dndbeyond.com/sources/dnd/free-rules/playing-the-game#OpportunityAttacks). Treat GM over-speed movement as expected. Offer eligible opportunity attacks explicitly, honor delegated reactions and track refresh without assuming an automatic prompt. All 104 tests passed. Verified the revised guide through live MCP after the local service restarted.
- [ ] Investigate a per-effect recipient check using linked saves and explicit GM choices. Test all-success, mixed, missing and repeated saves, effects that apply on success, multiple effects with different recipients and Legendary Resistance before automating.
- [ ] Test missing or deleted attack cards, multiple linked rolls after a reload, and duplicate application prevention. Continue verifying multiattack, riders and reaction timing.
- [ ] Evaluate native path checks, speed budgets, reaction eligibility and range modifiers before automating tactical movement. Exercise delegated NPC reactions and declined offers in a fresh client session.
- [ ] Improve item detail serialization for D&D5e activities. In 6.1.2 the raw prepared activity collection serialized as an empty object. Source activities and structured summaries were available. Check other prepared collections for the same limitation.
- [ ] Preserve the originating activity, target DC and roll bonus on native save requests. Verify linked chat outcomes, per-target damage multipliers, conditional effects and Legendary Resistance. Keep direct ability saves available separately.
- [x] Verify native GM concentration prompts for both temporary-only and regular HP loss, replacement and manual breaking. Verify stabilization and healing through native GM controls.
- [ ] Add dedicated support for concentration and death saves, including owner audience, duplicate avoidance, stable state and condition reconciliation on reaching or leaving zero HP. Check installed world automation settings.
- [ ] Check repeat saves and expiry after Foundry finishes processing a turn. Explore native application of timed effects with the correct origin. Validate save DC overrides for scrolls, linked casts, summons and enchantments. Document unsupported inline, description-only and module-specific cases.
- [ ] Check visibility of temporary targets, private cards and hidden creatures with a connected player. Verify physical area placement, mixed damage in one packet, scroll DC differing from caster DC and linked spells.
- [ ] Resolve assigned players and substitutes. Test [native prompts](skill-gaps.md#combat-and-gameplay) for multiple PCs per controller, group saves and inline save requests. Protect hidden creatures and private DCs.
- [x] Verify fixed initiative ordering and forward and reverse round boundaries with 14 combatants.
- [ ] Verify joining an active encounter.
- [ ] After the native controls are verified, revisit running one or more NPCs at the GM's direction.
- [ ] Check native movement restrictions for the entire party before moving anyone. Verify transitions, partial failures and approved undo.

### 5. Protect files and verify recovery

- [ ] Support reviewed file changes, wildcard-safe backup names, selective repairs and conditional source removal. Confirm what each storage provider supports.
- [ ] Implement reviewed cleanup, backup scope choices, partial archive reporting and failed-file retries.
- [ ] Verify [restoration and reference checks](skill-gaps.md#storage-backup-and-recovery) with changed, excluded and extra files. Preserve changes made since review.

### 6. Rehearse complete migrations

- [ ] Resolve [migration feasibility](skill-gaps.md#migration-feasibility-checks), including separate source and destination access, exclusivity across GMs, safe archiving and restart recovery.
- [ ] Implement the [two approvals and recovery safeguards](skill-decisions.md#migration). Test joins, interrupted writes, explicit resume and whole-migration rollback.
- [ ] Rehearse native to S3, S3 to native and S3 to S3 in disposable libraries. Verify shared files, exclusions and player access before claiming support.

## Deferred work

Revisit these only when the GM wants to resume them.

- [ ] Level 3 combat resolution through native follow-up rolls, saves, damage and effects. Current scope is Level 2 with native dialogs for choices that need the GM.
- [ ] [Source mappings, reference indexing, GM preferences and migration access controls](skill-decisions.md#deferred-work).
- [ ] [Browser pairing credential protection](desktop-checks.md#deferred-work).
- [ ] macOS installer builds and testing in GitHub Actions, then Windows and Linux support.
- [ ] [Artwork and release review](desktop-checks.md#artwork-and-release-review), repository publication, GitHub Releases and the official Foundry registry listing with a route to the companion.

## Maintaining this plan

Check off a task when its stated outcome has been verified. For partial work, leave the box open and record what passed and what remains. Update **Next up** when the priority changes. Link to detailed results so the next session can resume without reconstructing the conversation.
