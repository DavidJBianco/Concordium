# Concordium development roadmap

**Next up — publish the security policy.** The repository is public. Work on `dev`. Keep PR #2 as a source-only bootstrap. After setup, merging a qualified stable release PR authorizes publication. Prereleases and advisories require explicit approval.

## Repository security

The [security policy](../SECURITY.md) covers GitHub-only reporting, response targets and [public disclosure](../SECURITY.md#public-disclosure). Private vulnerability reporting is enabled. The maintainer watches all activity with email notifications enabled. Secret scanning, push protection, Dependabot alerts and automatic security updates are enabled.

- [ ] **Publish the policy on `main`.** The default branch requires the `source` check and currently lacks its [workflow](../.github/workflows/source.yml). Include the workflow and its prerequisites, `SECURITY.md` and the linked usage guide in the reviewed promotion from `dev`. Confirm the check passes before merging. Verify the policy appears on GitHub’s Security page and above the report form. Check the reporting link and recovery instructions.
- [ ] **Verify reporting as a reader.** Confirm a signed-in non-maintainer can open the form. Email delivery remains untested. Follow the [repository checks](releases.md#source-publication).
- [ ] **Review public repository settings.** Recheck protections, workflows, logs, artifacts and new refs since the last audit.

## Release preparation

The first public prerelease target is **0.8.0-alpha.1**. The [build](releases.md#versions-and-builds) derives build 101 and Foundry version `0.8.0.101` from that version. Local checks passed for Foundry version ordering, companion metadata, DMG installation, replacement and upgrade from development build 4 with a simulated GM tab. The [About check](../tests/live/about.mjs) verified the GM dialog and player restrictions in a disposable Foundry world.

The [showcase builders](../showcases/README.md) work with the extracted module ZIP. The ZIP excludes agent notes, tests and showcase assets. Next, stage version-specific manifests and verify installation and updates through Foundry Setup in an isolated local world.

- [ ] **Verify the packaged module.** The Mac packager now emits matching standalone and embedded manifests with pinned downloads. Automate install and upgrade through Foundry Setup in an isolated local D&D 5e world. Check the packaged companion through MCP and verify GM and player behavior.
- [ ] **Qualify the release candidate.** Confirm the tag matches the reviewed product version and has never been published. Retain candidate artifacts for seven days in Actions. Verify fresh-runner installation and upgrade from the previous published version when available. Complete initial manual Mac qualification and record [release checks](releases.md#verification) and any limits.
- [ ] **Review release contents.** Check each package’s third-party notices against [Credits](../CREDITS.md) and verify that test and showcase dependencies stay outside the release. Review [artwork](desktop-checks.md#artwork-and-release-review) and prepare GM installation and upgrade instructions. Verify the DMG, module ZIP and installation manifest all identify the same build.
- [ ] **Review before promotion.** Check the candidate diff and CI evidence with the GM. Finish the candidate checks above and obtain explicit approval before merging into `main`.
- [ ] **After promotion**, verify the default branch, Hono alert and final [repository checks](releases.md#source-publication), including any new logs or refs.
- [x] **Configure release preparation.** Verified the `main` environment restriction, read-only defaults and Actions PR permission. Preparation uses the built-in token. A local Git rehearsal verified the commit passed to read-only CI even when draft creation failed.
- [ ] **Verify release automation after bootstrap.** Follow the [release workflows](releases.md#run-the-workflows). Qualify the already versioned `0.8.0-alpha.1` on `dev`, rehearse without publishing, then obtain explicit approval for the first prerelease. Verify hosted preparation and its `prepared-source` check on the next version bump. Cut `release/0.8.0` for beta and RC stabilization and carry fixes back to `dev`.
- [ ] **Release 0.8.0.** Review the tested candidate and known limitations with the GM. Follow [stable promotion](releases.md#stable-promotion), verify downloads and the stable update path, then return fixes to `dev`. Revisit system adapters with the GM.

## System adapters

Concordium bundles D&D 5e, Call of Cthulhu 7th Edition and Dungeon Crawler Carl. See [compatibility](system-adapters/compatibility.md) for supported operations and [acceptance scenarios](../agents/system-adapters/scenarios.md) for regression coverage. The switching test uses Alien for core-only fallback. Native Foundry still handles shared Carl advancement.

- [ ] Verify that desktop clients refresh tools and guides after world changes. Test stale requests even if the client keeps old tool names.
- [ ] Before broadening CoC7 compatibility claims, verify Pulp settings and additional Foundry builds.
- [ ] On the GM’s cue, review [Watchtower](../showcases/watchtower/brief.md) recording audio, single-window legibility, timing and any unplayed attack, healing or reaction branches. Check the revised [Keeper rehearsal](../showcases/last-broadcast/brief.md) pacing separately. Evaluate reusable adventure packages and guided runs separately from adapter behavior.

## Product backlog

### Companion and local server

- [ ] Verify the candidate build after restarting the companion and reloading the GM tab. Test a brief network loss and a full Foundry restart with a paired GM, then confirm status and world identity through the original MCP client. See the [desktop checks](desktop-checks.md#build-and-test).
- [ ] Check automatic reconnection in each desktop chat UI after restarting the companion. For clients that miss the connection, reopen the AI app after the companion reports **Server running**.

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
- [ ] Test missing or deleted attack cards, multiple linked rolls after a reload, and duplicate application prevention. Continue verifying multiattack, riders and reaction timing.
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
