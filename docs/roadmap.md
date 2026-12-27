# Concordium development roadmap

**Next up — requalify Alpha 1 on the updated `dev` branch and review its GitHub draft.** The manual walkthrough is complete with the deferrals below. Work on `dev`. PR #2 installed the workflows on `main` without publishing a release. Merging a qualified stable release PR authorizes publication. Prereleases and advisories require explicit approval.

## Repository security

The [security policy](../SECURITY.md) covers GitHub-only reporting, response targets and [public disclosure](../SECURITY.md#public-disclosure). Private vulnerability reporting is enabled. The maintainer watches all activity with email notifications enabled. Secret scanning, push protection, Dependabot alerts and automatic security updates are enabled.

- [x] **Publish the policy on `main`.** Verified the [live policy](https://github.com/DavidJBianco/Concordium/security/policy), the advisories link and the pairing and recovery anchors.
- [ ] **Verify reporting as a reader.** The maintainer sees the advisory dashboard. Confirm a signed-in non-maintainer can open the private report form and see the policy above it. Email delivery remains untested. Follow the [repository checks](releases.md#source-publication).
- [x] **Review public repository settings.** Checked branch and tag rules, workflow permissions, active workflows, recent logs, artifacts, caches and advertised refs after the merge.

## Release preparation

The first public prerelease target is **0.8.0-alpha.1**. The [build](releases.md#versions-and-builds) derives build 101 and Foundry version `0.8.0.101` from that version. Local checks passed for Foundry version ordering, companion metadata, DMG installation, replacement and upgrade from development build 4 with a simulated GM tab. The [About check](../tests/live/about.mjs) verified the GM dialog and player restrictions in a disposable Foundry world.

Hosted and local checks passed for the earlier five-file candidate. The revised [release process](releases.md#release-notes) keeps notes in a GitHub draft and qualifies four downloads. Local tests cover draft changes, interrupted uploads and retries. Hosted publication remains untested. The [showcase builders](../showcases/README.md) and their assets stay outside the distribution.

- [x] **Verify the packaged module.** Foundry Setup installed Alpha 1 directly and upgraded development build 4 using locally served test manifests. Build 4 needed a local update URL in its installed manifest. Both paths produced identical files from the unchanged Alpha 1 ZIP. GM and player tests passed for both installs with the packaged companion, including MCP reconnection, private Markdown, scene setup and combat.
- [ ] **Qualify the release candidate.** Confirm the tag matches the reviewed product version and has never been published. Retain candidate artifacts for seven days in Actions. Verify fresh-runner installation and upgrade from the previous published version when available. Compare the new packages with the manually tested build and repeat affected [release checks](releases.md#verification). The Mac walkthrough used a clean companion profile on an existing account.
- [ ] **Review release contents.** Check each package’s third-party notices against [Credits](../CREDITS.md) and verify that test and showcase dependencies stay outside the release. Review [artwork](desktop-checks.md#artwork-and-release-review) and prepare GM installation and upgrade instructions. Verify the DMG, module ZIP and installation manifest all identify the same build.
- [ ] **Review before promotion.** Check the candidate diff and CI evidence with the GM. Finish the candidate checks above and obtain explicit approval before merging into `main`.
- [x] **Verify the initial merge.** The tree on `main` matches the reviewed `dev` commit. GitHub marked the Hono alert fixed. The publication gate skipped release creation and no tags were created.
- [x] **Configure release preparation.** Verified the `main` environment restriction, read-only defaults and Actions PR permission. Preparation uses the built-in token. A local Git rehearsal verified the commit passed to read-only CI even when draft creation failed.
- [ ] **Review the first prerelease.** Follow the [release workflows](releases.md#run-the-workflows). Confirm the reviewed commit is still the head of `dev` and its artifact is unexpired. Record local qualification only after manual review. Review the GitHub draft separately and obtain explicit approval before publication.
- [ ] **Verify hosted preparation** and its `prepared-source` check on the next version bump. Cut `release/0.8.0` for beta and RC stabilization and carry fixes back to `dev`.
- [ ] **Release 0.8.0.** Review the tested candidate and known limitations with the GM. Follow [stable promotion](releases.md#stable-promotion), verify downloads and the stable update path, then return fixes to `dev`. Revisit system adapters with the GM.

## System adapters

Concordium bundles D&D 5e, Call of Cthulhu 7th Edition and Dungeon Crawler Carl. See [compatibility](system-adapters/compatibility.md) for supported operations and [acceptance scenarios](../agents/system-adapters/scenarios.md) for regression coverage. The switching test uses Alien for core-only fallback. Native Foundry still handles shared Carl advancement.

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

- [ ] Level 3 combat resolution through native follow-up rolls, saves, damage and effects. Current scope is Level 2 with native dialogs for choices that need the GM.
- [ ] [Source mappings, reference indexing, GM preferences and migration access controls](../agents/skill-decisions.md#deferred-work).
- [ ] **Protect saved pairing credentials.** Evaluate replacing the shared secret in browser `localStorage` with a non-extractable Web Crypto private key in IndexedDB and keeping the companion’s private key in the OS credential store. Preserve one-time pairing, automatic reconnect, per-world permissions and revocation. Plan migration for existing pairings. Assess whether stronger isolation is needed because other Foundry modules on the same origin could still use the key without exporting it.
- [ ] Windows and Linux installers and platform qualification. Revisit macOS Developer ID signing, notarization and automatic desktop updates separately.
- [ ] Moving alpha, beta and nightly manifest URLs, scheduled nightly builds and an official Foundry registry listing with a route to the companion.

## Maintaining this plan

Keep open work and decisions here. For partial work, record what passed, the remaining risk and the next check. Once a task is verified, remove the checklist item and preserve lasting guidance in the relevant guide or regression test. Use Git history and release notes for completed work. Update **Next up** when priorities change. Follow the [documentation rule](../AGENTS.md#keep-documentation-separate-from-run-output) for individual test results.
