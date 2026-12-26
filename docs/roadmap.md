# Concordium development roadmap

**Next up — verify module installation and updates** for the private 0.8.0 build. Stage version-specific manifests for the installer ZIPs and exercise Foundry Setup in an isolated local world. The [Carl showcase](system-adapters/prize.md) has a separate mid-session save. The original opening remains available. A [direct tester handoff](releases.md#direct-handoff-to-a-tester) can precede public hosting once licensing and installation checks are complete.

**Combat follow-up.** The [mixed Hold Person test](combat-072-results.md#split-decision-on-072) exposed the manual safeguard now covered by a reviewed D&D5e workflow. Keep native checks for other spells. Resume the [guide selection check](desktop-checks.md#guide-selection-check) separately. Revisit GM-directed NPC turns after resolving the high-impact combat gaps.

Use the [interview decisions](skill-decisions.md) for agreed behavior, the [gap analysis](skill-gaps.md) for existing capabilities and missing operations, and the [acceptance scenarios](skill-gaps.md#recommended-implementation-order) for verification. The order below is recommended. Follow the GM's current priorities.

## Active work

### System adapters

#### D · Verify switching before integration

- [x] [Local matrix and failure review](system-adapters/milestone-d.md). All 186 source tests and six local worlds passed with one companion and two retained clients. Confirmed core-only fallback, same-system replacement, stale preview rejection and recovery after interrupted requests. Conditional Carl GM-screen credits and third-party desktop refresh remain unverified.
- [x] Fast-forwarded dev to `def5199`, pushed and verified it. Branched `feature/dungeon-crawler-carl` from that integration.

#### E · Dungeon Crawler Carl

[Implementation and verification](system-adapters/milestone-e.md) · [Adventure brief](system-adapters/prize.md)

The initial packaged module passed the Carl procedures, both rehearsal paths and the six-world switching matrix on local Foundry 14.371. After the observed session, all 189 source tests and the expanded Carl procedures passed with the adapter fixes.

**Next step** — Continue development on dev. Keep the paused Dispatch save separate from the unplayed opening. The supplied installation supports independent advancement. The [experimental GM Screen test](system-adapters/milestone-e.md#optional-gm-screen-test) passed in isolation. Native Foundry handles linked advancement. The opening remains independent.

- [x] E.1. Branch from integrated dev. Compare the supplied rules with the installed system. Verify what an ordinary world supports without a purchased compendium or configured GM screen.
- [x] E.2. Add a peer adapter for crawler, mob and vehicle sheets, character and item preparation, native actions, Health Bar, achievements, rewards and advancement. Separate conditional features and GM decisions. Test stale requests and interruption.
- [x] E.3. Expand *The Prize Is Probably Safe* into an original 45–60 minute showcase. Author a standalone brief and assets for connected locations, hazards, rival rescue, vehicle encounter, saferoom and floor exit.
- [x] E.4. Build from the brief in a blank local world through Concordium. Verify uploads, maps, walls, permissions, distinctive portraits, linked rewards, private clues and player handouts. Report any native setup separately.
- [x] E.5. Rehearse diverging choices as GM and players in copies of the exact build. Verify mechanics, inventories and progression. Hold the fresh opening for the GM's review before observed play. Keep Alien core-only.
- [x] E follow-up. [Verify raw and untrained checks, opposed difficulty and driving maneuvers](system-adapters/milestone-e.md#observed-session-follow-up) with the packaged module. Leave the adventure, prior results and rehearsal controls unchanged.

#### C · Call of Cthulhu 7th Edition

- [x] C.1. Consult the Keeper Rulebook and pinned system sources. Verify a compatible local Foundry 14 release.
- [x] C.2. Register CoC7 alongside D&D. Inspect investigators and owned skills without writing, perform explicitly authorized percentile checks, report native success levels and distinguish prompts.
- [x] C.3. Exercise bonus and penalty dice, opposition, pushing, optional Luck, melee and selective Sanity. Keep Keeper and player choices in native controls where needed.
- [x] C.4. Test changes between D&D and CoC7, old contexts, guide discovery and the D&D baseline. Document core edits and compatibility limits. Leave the wider switching matrix to D.
- [x] C.5. Prepare [The Last Broadcast](system-adapters/scenarios.md#call-of-cthulhu--the-last-broadcast) and check C1–C7 on disposable fixtures. The first observed run is archived separately.
- [x] C.6. Verify native Sanity readings, two-party opposed setup and guarded one-point First Aid through MCP. Keep adjudication and participant choices explicit.
- [x] C.7. Rebuild the paused opening with portraits, visible names, the gallery, three survivors and two power indicators. Test separate player control, framing, attribution, action logging and private recap on a disposable copy.

**Review checkpoint.** [Milestone C results](system-adapters/milestone-c.md) and [The Last Broadcast](system-adapters/last-broadcast.md) are ready. The revised local opening is paused. The original opening and completed session are preserved. Continue to D. Wait for the GM before another observed run.

All 184 source tests, companion checks and the local Foundry 14.371 procedures passed. Tested CoC7 9.2 and 8.18 with independent Keeper and player clients and reran the D&D 6.1.2 regression. The module ZIP matched all 33 build files. A single companion followed compiled GM fixtures through D&D → CoC7 → D&D. No shared runtime change was needed. Shared guidance now defers to a verified adapter prompt when present.

The follow-up passed all 184 source tests, both CoC7 procedure suites, the D&D regression, the 33-file ZIP comparison and a five-client rehearsal on CoC7 9.2. Native controls handle contested rolls, push, Luck, combat and Sanity application. The fixture supplies investigator sheet data and token display preferences. Pulp rules, other Foundry builds, the revised voice pacing and desktop UI refresh remain unverified.

#### B.9 · Area templates before the next rehearsal

- [x] Keep GM placement as the default. Report card and placement separately.
- [x] Preview an exact point, a token-relative offset or a constrained search. Recheck the reviewed area before spending a slot.
- [x] Automatically consider Sculpt Spells when the GM asks to spare creatures. Prefer keeping them outside when hits and collateral tie. Honor strict exclusions, check sight and feature limits, and verify the protected set before spending a slot.
- [x] Exercise NPC Fireball through MCP in a disposable local world with a GM and player. Leave the showcase closed for review.

**Verified and stopped for review.** All 177 source tests passed. All 33 ZIP entries matched the build. The packaged [NPC Fireball test](../tests/live/templates.mjs) passed on local Foundry 14.371 and D&D5e 6.1.2 with both the 2014 and 2024 compendiums. The GM and player saw the same Regions. With Mira between the guards, the caster without Sculpt Spells could safely hit only a subset. The eligible caster automatically protected Mira and the native damage card retained all three guards. Strict exclusion still prevented that shot. See [architecture, evidence and limits](system-adapters/templates.md). No hosted work or showcase launch. Next, review before starting the paused two-scene showcase on a matching build.

#### B.7 · Live rescue follow-up

The party escaped with Orin and the ledger after the alarm. Both clients confirmed the key, ledger and silk. A guessed ledger icon failed to load. The replacement book icon loaded on both clients. The shared content guide now asks for a suitable verified inventory icon.

- [x] Interrupt a real move after one waypoint. Return the saved position and distance to goal, stop the batch and require reconciliation. The test injects the failure because the original native exception is intermittent.
- [x] Resume Hold Person on its original card. Verify split saves, both failed, repeat saves, precise release, rejected stale steps and explicit concentration cleanup. Keep other spells and special reactions under native GM control.
- [x] Join Orin at release. Remove a departing combatant without skipping the next turn. Remove linked tokens and hide unlinked backing tokens. Check effects and concentration across an exit.
- [x] Verify named skill cards and in-character dialogue on both clients. Keep private rolls private and preserve GM authorship. Check inventory artwork and correct broken references in place.
- [x] Pair lantern art with illumination and mark the exits through scene Tiles. Keep chat open with the carousel. Test active hero vision, the NPC overview and GM-only Epic cue starts. Separate recording and interactive pacing in the [brief](system-adapters/bell-at-broken-watchtower.md).

**Local evidence.** 182 source tests passed. The [presentation, save and rescue checks](system-adapters/demonstration.md#verification) passed on Foundry 14.371 with D&D5e 6.1.2 and 2024 rules, alongside Fireball and the original Watchtower regression. All 33 module ZIP entries matched the build. Two consecutive packaged showcase checks passed after waiting for both clients’ movement animations. Both caster exit variants retained the original start time and 60 seconds at the same round. The private opening was checked on a fresh copy. No hosted work.

**Next on the GM’s cue.** Listen to the GM recording level, review one-screen legibility and time an uninterrupted run. Validate any unplayed attack, healing or reaction branch separately. Keep the private baseline and completed playthrough intact.

#### B.7 · Five priorities verified

**[Replacement showcase ready for review](system-adapters/showcase-five.md).** The local world is closed at the paused Copper Kettle. Use the [two-scene brief](system-adapters/bell-at-broken-watchtower.md). Wait for the GM’s explicit start cue. The subsequent observed run and debrief are recorded above.

- [x] **Active combat.** Start activates the encounter. Both clients agreed on the first and next turn. One guard kept the same token, combatant and condition across the new arch.
- [x] **Character attribution.** Shared D&D checks show the chosen speaker with the GM as author. Verified public, GM-only and unposted checks.
- [x] **Controlled lighting.** Verified ordinary sight, lantern and interior torch independently with the shared arch open and closed.
- [x] **Readable clue.** Verified editable Markdown and four separate clue lines in the player handout.
- [x] **Physical key.** Two pickup attempts produced one illustrated key. Verified possession at the cell lock on a copy. The opening inventory remains unchanged.

All 169 source tests and the packaged local Foundry regression passed. The three-scene [previous rehearsal](system-adapters/showcase-rebuild.md) stopped during round two. Its data remains separate. B.8 is complete. Retain the [shared guidance](system-adapters/scene-review.md) and [native advancement decisions](system-adapters/native-advancement.md). Use Foundry 14 locally. Hosted work requires explicit GM authorization. External distribution remains deferred. See C above for the later CoC7 implementation.

[Architecture](system-adapters/README.md) · [Implementation](system-adapters/milestone-b.md) · [Compatibility](system-adapters/compatibility.md) · [Hardening](system-adapters/hardening.md) · [Local showcase](system-adapters/showcase-build.md) · [Pre-play fixes and research](system-adapters/showcase-checks.md)

- [x] **0. Establish the baseline.** Branch from `dev` at `0b5528e`. On Node 24, all 126 tests passed with no skips. The unmodified macOS companion checks passed in an isolated build. See the [baseline record](system-adapters/README.md#baseline-and-stop-point).
- [x] **1. Study four systems.** Compare pinned D&D5e, CoC7, Alien Evolved and Dungeon Crawler Carl source with available rules and prior checks. Record the [capability matrix, profiles and remaining evidence gaps](system-adapters/study.md). No test world or player was accessed.
- [x] **2. Propose the design.** Document peer adapters, compatibility, session binding, custom operations, skills, extraction boundaries and [acceptance scenarios](system-adapters/scenarios.md), including the fictional Bellkeepers test. No implementation or new live verification.
- [x] **Design review.** Clean protocol/schema break. Preserve shared campaign directories, storage paths, flags and the existing Level 2 manual boundaries. Test both D&D editions and mixed content. Use agent-operated local clients.
- [x] **A · 3–4.** Added protocol 3, per-session activation, core-only fallback, operation schemas and discovery. Exercised the Bellkeepers package in a separate build.
- [x] **B · 5–7.** Extracted D&D5e and its guide. All 130 tests passed. The macOS companion checks passed and all 30 ZIP files matched. Tested the local module through MCP on Foundry 14.371 with D&D5e 6.1.2 in both editions, mixed equipment, separate GM/player views and manual linked follow-ups. No hosted work. The [B.5 evidence](system-adapters/compatibility.md) supersedes these version limits.
- [x] **B.1** Target generation 14 only. Set a common D&D5e floor of 14.367. Reviewed the 5.3, 6.0 and 6.1 families.
- [x] **B.2** Replaced the patch allowlist with per-family support and independent runtime checks. Restricted activity use on 5.3 after observing missing target evidence. Unreviewed 6.x minors get inspection only from the adapter.
- [x] **B.3** Added the disposable [local harness](../tests/live/watchtower.mjs). Passed eight packaged-module runs on Foundry 14.371, covering both edition defaults and mixed sources on 5.3.3, 6.0.6, 6.1.0 and 6.1.2.
- [x] **B.4** Added a privacy-filtered report and a read-only refresh to the companion and MCP workflow. Verified CLI parity, decoding and isolated clipboard copy.
- [x] **B.5** Protocol 4 separates namespaced interpretations, item overrides, subject eligibility and execution results. Verified unchanged state on read paths. All 139 regressions and macOS companion checks passed. All 30 ZIP entries matched. No hosted or external installation.
- [x] **B.6 required.** Protocol 5 and adapter API 2 use shared capability dependencies, consistent custom D&D activity classification, awaited eligibility with session and revision checks, and restrictions on native tracker actions. Separated the [live harness](../tests/live/harness.mjs) from the [D&D fixture](../tests/live/dnd5e.mjs).
- [x] **B.6 recommended.** Added manual follow-up steps tied to the original card, native damage verification, an independent Foundry 14 core policy and selected active module diagnostics. Kept partial 5.3 and provisional later 6.x support.
- [x] **B.6 verification.** All 145 tests, companion checks, 31 ZIP comparisons and eight packaged local scenarios passed. See [evidence and limits](system-adapters/hardening.md#verification-and-stop-point). No second local Foundry 14 build was available. Only 14.371 was exercised live. Repeat on another build when available. Optional module diagnostics were tested with fixtures.
- **Review before C.** Check the effective permissions, human decision handoff and tester report. Real automation module combinations, desktop client tool refresh and installation or upgrade testing remain release work. No hosted or external deployment.

- [x] **B.7.1 · Technical rehearsal.** The [local runner and evidence](system-adapters/demonstration.md#checkpoint-record) cover a public shortbow attack, separate native damage roll, explicit application, client views and fresh reset. 147 tests passed. Two visible windows reached the opening hold. Live miss evidence remains open.
- [x] **B.7.1 · Observer check.** Both views and live narration worked with the GM. The [observed run](system-adapters/demonstration.md#checkpoint-record) confirmed a hit, damage and reset. Voice interruption did not prevent reset and one answer needed repeating. Hold the outcome for explicit acknowledgment. Review before B.7.2.
- [x] **B.7.1 · Damage detail.** Both game views retain the verified shortbow dice and modifier. The headless rehearsal and 149 tests passed, including regression coverage of the observed critical hit.
- [x] **B.7 · D&D character authoring.** Added adapter-only sheet changes and native advancement. [Local verification](system-adapters/demonstration.md#character-authoring) includes 154 passing tests, the original Watchtower scenario and two real level-five PCs on Foundry 14.371 and D&D5e 6.1.2. The test client answered native GM prompts. Other versions and backgrounds still need live coverage.
- [x] **B.7 · Showcase brief.** [The Bell at Broken Watchtower](system-adapters/bell-at-broken-watchtower.md) originally specified three scenes, original art, two PCs, encounters, private and player-facing material, and separate build and play evidence.
- [x] **B.7 · Local showcase build.** [Built, inspected and restored](system-adapters/showcase-build.md) three maps, ten assets, two linked PCs, player and GM journals, a staged encounter and its reserve. Foundry handled native advancement choices. The follow-up below addresses the initial inventory and visibility gaps.
- [x] **B.7.2a · D&D5e inspection.** Resolved forwarded spell mechanics, separated resource use and guarded selection. The GM handles forwarded uses on the native sheet.
- [x] **B.7.2b · Shared diagnostics.** Preserve valid activities and identify the affected subject, field, index and recovery step without exposing exception details.
- [x] **B.7.2c · Core scene expectations.** Added GM-side visibility, sight and movement predictions. Deferred player-side code. [Verification](system-adapters/showcase-checks.md#verification) covers 157 passing tests, a core-only fixture, 32 matching ZIP files, packaged character and combat regressions and the opaque cell check against a separate local player. The matched copy is paused and closed.
- [x] **B.7.2d · Advancement research only.** [Current native choices and proposed review template](system-adapters/showcase-checks.md#what-advancement-does-today). Review before any change to advancement. A shared implementation and automated choices remain unapproved.
- [ ] **B.7 · Observed showcase and review.** Local play stopped on Nessa’s second turn. A started but inactive chamber encounter left both courtyard clients without a current tracker. Hold Person affected the courtyard guard copy outside the roster. The [revised brief](system-adapters/bell-at-broken-watchtower.md) puts the courtyard and chamber on one map with controllable lighting. The replacement passed those checks on disposable copies. After review, run the new world on the GM’s cue. Debrief before reset. Evaluate reusable adventure packages and guided runs separately.
- [x] **B.8.1 · Shared workflow.** Defined [intent, planning, review, execution and verification](system-adapters/reviewed-workflows.md), including delegated choices, protected values, audience, conflicts and uncertain effects.
- [x] **B.8.2 · Reusable guidance.** Added the [Review guide](../skills/concordium-review/SKILL.md) to existing offline MCP discovery and provided [skill and developer templates](system-adapters/review-template.md). No additional tool.
- [x] **B.8.3 · Reuse assessment.** [Mapped existing contracts and gaps](system-adapters/reviewed-workflows.md#b83-reuse-and-gaps). Keep protocol 5, adapter API 2 and existing writers. All 157 source tests, companion checks and explicit guide retrieval in both desktop coding runtimes passed. Automatic guide selection is still open.
- [x] **B.8.4 · D&D5e pilot.** Added [read-only character planning and goal verification](system-adapters/character-review.md) in adapter 1.4.0. Tested the score overshoot, unresolved choices, stale revision, native cancellation and 23 goals for each showcase PC. All 162 tests passed. All 32 ZIP files matched. Packaged local character and combat regressions passed on Foundry 14.371 and D&D5e 6.1.2.
- [x] **B.8.5 · Independent core example.** [Window and locked gate](system-adapters/scene-review.md) passed with no adapter. Selected apply skipped the conflicted gate. Independent player visibility changed only through the window. Selective undo kept the later edit. Reuse the templates and existing contracts. Dependencies across documents still require separate checks.
- [x] **B.8.6 · Native advancement decision.** [Compared four releases](system-adapters/native-advancement.md). Retain native prompts and automatic grants. No supported manager API found to submit the proposed ability choice. An actual stale wizard completion was vetoed after two new steps appeared. Production automation requires a separate decision.
- [x] **B.8.5–6 verification.** All 162 source tests, 32 ZIP comparisons and four packaged local MCP tests passed on Foundry 14.371. Core used a minimal system. Live advancement used D&D5e 6.1.2 with 2024 content only. No changes to production code or protocol.
- [x] **B.7 · Rebuild after B.8.6.** [Fresh local authoring and restore](system-adapters/showcase-rebuild.md) passed with the packaged module on Foundry 14.371 and D&D5e 6.1.2. Verified 46 character goals, ten uploads, three scenes, 20 path and visibility predictions, native journal source, permissions, player visibility and both doors on a separate copy. Native progression choices remain. The previous build is intact.
- [x] **Integrate dev at `a07395e`.** Merged Apple Silicon packaging and automatic pairing into the adapter branch. Keep per-client world context and refresh active tools when a paired site or system changes. Passed 165 source tests, companion checks, the DMG same-build replacement test with seven guides, and three packaged loopback tests on Foundry 14.371 including core only and D&D5e 6.1.2. Separate temporary copies of the paused showcase passed all 46 character goals with the original and merged checkout modules. The saved game remains intact.
- **Packaging limit.** The two local build 4 checkouts use different bridge protocols. Use matching artifacts. Allocate a distinct build number before sharing. A cross-branch installer upgrade, hosted testing and a clean-machine installation remain unverified.
- [x] **C · 8–9.** Implemented the CoC7 proof of concept and prepared The Last Broadcast for review. See C.1–C.7 above.
- [x] **D · 10–11.** Verify version and world switching, including Alien and Carl in core-only mode. Review [release gates](system-adapters/scenarios.md#release-gates) before merging. Leave independent adapter distribution and other proposed extensions deferred.

### Release preparation

#### Documentation for release

- [x] Introduce Concordium and give GMs a read-only first request in the [README](../README.md). Move setup, examples, troubleshooting and reference material to the [usage guide](usage.md). Link it from the [Quick Start](quick-start.md).
- [x] Add [For Developers](../README.md#for-developers) with the [architecture guide](architecture.md), [adapter walkthrough](system-adapters/create-an-adapter.md), [contributor instructions](../CONTRIBUTING.md) and [security policy](../SECURITY.md). Check internal links and run the Bellkeepers example through MCP in the fixture checkout.

#### Source and distribution

- [x] **Review open-source readiness.** Retain the MIT license. The initial review of 49 reachable commits and 23 Actions runs found no confirmed secrets or personal home-directory paths. A tracked-files-only checkout passed 189 tests. Local rulebooks are excluded from Git. Current documentation uses generic descriptions for the hosted campaign, test environments and original test scene. The repository remains private pending explicit approval.
- [x] **Protect branches and release tags.** Verified active GitHub rules for `dev`, default branch `main` and `v*` tags. See [promotion requirements](releases.md#branches-and-approval). Enabled Dependabot alerts. Updated Hono from 4.13.23 to 4.13.28 on the development line. The local npm audit found zero vulnerabilities.
- [x] **Check private material before committing.** Added [local Git hooks](desktop-checks.md#local-privacy-checks), redacted Gitleaks checks, private local terms and a portable CI check. All 194 source tests passed on Node 24, including five privacy tests in disposable repositories. The module ZIP built, the companion tests passed and the CI scan ran locally. Record outside influences in [Credits and further reading](../CREDITS.md).
- [x] **Prepare the source for review.** Retain the accepted historical names and use generic names in current docs. Record [license scope](../CREDITS.md#license-scope) and [private build storage](releases.md#prepare-a-private-build). Restrict external Actions to checkout and setup-node, require full commit pins, remove the old dependency caches and disable automatic caching.
- [x] **Verify locally.** A clean export passed all 194 source tests, the companion checks and same-build DMG replacement with a simulated GM tab. Checked both packages’ notices, checksums and exclusions. Local npm audit found no vulnerabilities. This development build is for verification only.
- [ ] **Review before promotion.** Check the candidate diff and CI evidence with the GM. Keep the repository private. Finish the release checks below and obtain explicit approval before merging into `main`.
- [ ] **Complete the [source publication checklist](releases.md#source-publication).** After promotion, verify the default branch, Hono alert and final audit including any new logs or refs. Obtain separate visibility approval. Enable and verify private vulnerability reporting when public.
- [x] **Agree on release policy.** Record [promotion, verification and distribution rules](releases.md). In memory, Foundry 14.371 ranked `0.8.0-rc.4` above `0.8.0`, accepted four-part numeric module versions and ordered the tested numeric examples correctly. Actual installation and update checks remain open.
- [x] **Coordinate versions.** Generate companion, server and module metadata from [one version record](releases.md#build-from-a-release-record). The initial checkout build used `0.8.0-dev` build 1 and module `0.8.0.1`. Protocol 2 keeps legacy peers compatible. The compiled module reported its product, build and manifest versions through MCP with a simulated GM tab.
- [x] Verify the development ZIP and isolated trial, RC, stable and patch examples. All 27 ZIP entries matched each build. Foundry 14.371 accepted the generated manifest and ordered updates in memory. The Node 24 suite passed 131 tests with no skips and the macOS companion checks passed. No live installation, external handoff or publication. Cross-branch build allocation remains part of release automation.
- [x] **Package the companion.** Build the Apple Silicon DMG, matching ZIP and checksums for `0.8.0-dev` build 2. Bundle Node 24.24.0, the server, guides and notices. Separate installed and checkout identities. Document [moving to the installed app](usage.md#install-from-a-private-mac-build) with an existing campaign folder and new credentials.
- [x] [Test the disk image](desktop-checks.md#test-the-disk-image) on Apple Silicon macOS 27.2.1. Fixed a missing JSON parser dependency and the Swift/Node path mismatch under `/private/var`. Verified copied app launch after eject, upgrade from build 1 to 2 with both module ZIPs, retained registration and campaign data, saved pairing reuse and guide reads through MCP. The GM tab was simulated. Manual clean-machine qualification, external testing and live Foundry installation remain open.
- [x] **Guide first launch.** Build 3 prompts for a missing Foundry address, shows the site to approve and starts the server on save by default. Added a download badge to the local DMG and its volume. Verified both icon flags, all 131 Node tests, the native setup and menu checks, and a disposable build 2 to 3 upgrade with a simulated GM tab. Transfers can strip the file icon. The volume icon is embedded.
- [x] **Pair automatically.** Build 4 (`0.8.0.4` in Foundry) supersedes the address prompt. The companion starts without a site. Authorized GM tabs request pairing for new sites, worlds and browsers. One code approves the site and browser together. Saved pairings reconnect silently. See [Connect the GM tab](usage.md#4-connect-the-gm-tab).
- [x] Verify build 4 on Apple Silicon. All 134 source tests, native companion, menu bar and desktop checks passed. Checked fresh pairing, declines, cancellation, profile reset, switching sites and worlds, and revocation. Verified checksums, ZIP contents, launch after eject, same-build replacement and upgrade from build 3 with no repeat approval. Codex and Claude Code used a simulated GM tab. Live Foundry and manual clean-machine checks remain open.
- [x] Deploy module `0.8.0.4` to the hosted test site over WebDAV. Backed up 0.7.2, added three files and replaced ten. Verified all 27 against the matching installer ZIP and checked the manifest and five scripts over HTTPS. Left the world running.
- [x] Verify the installed build 4 companion through a direct MCP connection after the GM paired the hosted tab. Foundry 14.371 reported D&D5e 6.1.2 and module 0.8.0.4 on protocol 2.
- [x] Link the editable [Quick Start](quick-start.md) from the README and prepare a private 7-Zip archive. Extracted and compared the DMG, module ZIP, guide PDF and checksums byte for byte with the originals.
- [ ] **Package the module.** Generate version-specific manifests and ZIPs. Automate install and upgrade through Foundry Setup in an isolated local D&D 5e world. Check the packaged companion through MCP and verify GM and player behavior.
- [ ] **Qualify a private build.** Coordinate build numbers across branches and jobs. Keep tester files in restricted storage outside the source repository. Automate installation and upgrade checks on a fresh runner in a separate private build environment. Complete initial manual Mac qualification and record [release checks](releases.md#verification) and any limits.
- [ ] **Prepare external testing.** Check each package’s third-party notices against [Credits](../CREDITS.md) and verify that test and showcase dependencies stay outside the release. Review [artwork](desktop-checks.md#artwork-and-release-review) and prepare GM installation and upgrade instructions. Verify the matching DMG and module ZIP for a direct handoff by the GM.
- [ ] **Prepare public distribution.** With approval, configure the separate public repository, restricted publishing workflow and stable manifest. Rehearse publication privately first.
- [ ] **Release 0.8.0.** Review the tested candidate and known limitations with the GM. Follow [stable promotion](releases.md#stable-promotion), verify downloads and the stable update path, then return fixes to `dev`. Revisit system adapters with the GM.

### Companion and local server

- [x] Build module 0.7.6 and the local server with optional game connection status on protocol 2. A temporary Foundry outage keeps the MCP client and authenticated browser link open. A fresh login from the same paired browser can replace a disconnected or unresponsive GM page. A responsive session and pending work are protected.
- [x] Pass all 126 source tests and verify all 27 files in the release ZIP. Tests used the compiled module with a simulated Foundry socket, HTTP and stdio MCP clients. Verified offline errors, local help, same-socket recovery, stale request rejection, a new GM login, active-tab protection, user changes and an interrupted batch. No live game was restarted.
- [x] Deploy 0.7.6 to the hosted campaign through Finder WebDAV. Replaced five module files and verified all 27 against the ZIP. Left the running world, GM tab and companion untouched.
- [ ] Verify 0.7.6 after restarting the companion and reloading the GM tab. Test a brief network loss and a full Foundry restart with a paired GM, then confirm status and world identity through the original MCP client. See the [desktop checks](desktop-checks.md#build-and-test).
- [x] Make the companion own the server process. Closing the window leaves the menu bar app running. Stop, Quit and loss of the app close the server even with active clients. Remove independent startup, **Keep Running** and the idle timer. Retain existing registrations and profile compatibility. See [Manage the local server](usage.md#manage-the-local-server).
- [x] All 116 source tests and the [companion, menu and desktop checks](desktop-checks.md#build-and-test) passed. The native test covered normal quit and force quit with an attached client. Simulated tests covered simultaneous GM, HTTP and stdio connections, a stale socket, legacy settings and client attempts to restart. Rebuilt and checked the local ZIP with the updated setup guide.
- [x] Replaced the idle detached server on the development computer. Verified the running app was the server’s parent and a fresh MCP session identified the hosted campaign on Foundry 14.370, D&D5e 6.0.6 and module 0.7.3. No hosted code change was needed.
- [ ] Check automatic reconnection in each desktop chat UI after restarting the companion. For clients that miss the connection, reopen the AI app after the companion reports **Server running**.

### 1. Verify guide selection

- [x] Document the interview decisions and engineering gaps (`5683cb3`).
- [x] Implement Setup, Content Management, Maps, Media & Handouts, Combat & Gameplay, and Storage, Backup & Recovery (`5c8987a`). Retire the session guide and defer local campaign reads until requested.
- [x] Validate the five guides and run the source suite and companion checks. All 79 source tests passed. The [desktop runtime checks](desktop-checks.md#repeat-the-desktop-runtime-check) confirmed explicit guide reads in Codex and Claude Code using simulated inputs.
- [ ] Test automatic selection in ChatGPT's ChatGPT tab.
- [ ] Test automatic selection in ChatGPT's Codex tab.
- [ ] Test automatic selection in Claude Desktop's Chat tab.
- [ ] Test automatic selection in Claude Desktop's local Code mode.
- [ ] Try requests typical of an ongoing campaign using supplied or synthetic examples. Review [journal presentation](skill-decisions.md#presentation-during-play), private notes and handout visibility with the GM. Adjust guidance and retest missed or misleading cases.

Record the prompt, observed guides, unexpected access and any manual prompting required in [desktop checks](desktop-checks.md#guide-selection-check). Keep the historical three-guide results separate. A scripted tool call verifies retrieval. Only an unprompted choice in a fresh conversation verifies automatic selection.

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

- [x] Implement native scene cloning, exact actor name and token inspection, D&D5e sheet details, GM selection and targets, activity use and `combat.end`. Update the combat, content and delivery guides and discovery descriptions. Preserve manual rolls and damage as fallbacks. See [the updated workflow](usage.md#run-a-combat-round).
- [x] Build and package 0.7.0. All 83 source tests passed, including simulated MCP checks for cloning, targeting, weapon use and ending or cancelling an encounter. Verified the hosted test world ran 0.5.0 on Foundry 14.371 with D&D5e 6.1.2. Backed up the old module, stopped the world and verified all 24 files uploaded via WebDAV against the ZIP.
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

- [x] Build module 0.7.3 and the macOS companion with provider-specific upload defaults, a campaign folder chooser, local edits and removal, a world settings comparison and a separate public sample read. Existing connections and uploaded files keep their settings. See [the GM workflow](usage.md#change-a-saved-connection).
- [x] Pass all 109 source tests and the macOS companion checks. Verified retained keys, stale edit and removal rejection, endpoint confirmation, campaign discovery, named target suggestions and anonymous delivery outcomes with disposable profiles and simulated services. The two-GM MCP test used a local S3 fixture. Reviewed rendered companion views.
- [x] Update the hosted campaign from 0.6.0 to 0.7.3 over Finder WebDAV without a backup at GM request. Replaced nine files and checked all 24 against the ZIP. Only the GM was connected. Reloaded the paused GM tab without restarting the world. Confirmed the warning and cancelled draft in Campaign Storage. Restarted the local service with the new companion and verified 0.7.3 through fresh stdio MCP on Foundry 14.370 with D&D5e 6.0.6. The review correctly identified the upload mode difference and retained both keys. No live storage settings were saved.
- [x] Redesign companion Storage around the current campaign. Separate upload settings from connection and public link checks. Support one-click matching of upload permissions on the running server and review existing files by page (superseded by [automatic repair](usage.md#fix-existing-files)). All 113 source tests and the macOS companion checks passed. The two-GM test verified matching without restart. Simulated S3 tests covered selected publication, stale files, changed grants, restricted paths and unknown writes.
- [x] Relaunch the new companion and verify the active campaign, collapsed alternatives and named sample failure in the hosted campaign. The saved key could list files and anonymous listing was denied. After the settings matched, the service reported ready and live MCP confirmed S3 picker access on 0.7.3. No additional module deployment was needed.
- [x] Replace manual page selection with **Fix Existing Files**. One confirmation starts automatic batches for the whole bucket or just the configured campaign folder. Show progress, exceptions and a stop control. The common header now toggles between **Start Server** and **Stop Server**. **Keep Running** moved to the menu bar.
- [x] All 116 source tests, companion and menu checks passed. The simulated companion run verified 62 repairs and one already-public file over three batches. Source tests covered scope, stale confirmations and interrupted writes. Verified the rendered header in both states and relaunched the companion. The hosted campaign reconnected and the displayed sample test reported a readable public link. The agent did not confirm a live repair.
- [x] Give **Fix Existing Files** and **Stop Server** a shared companion confirmation panel. The companion checks passed. Reviewed light and dark previews, tested Escape and completed the simulated 63-file repair through the running app. Opened and cancelled both panels in the hosted campaign. Foundry stayed connected and no live files changed.
- [ ] Verify automatic permission changes with a disposable provider fixture and check delivery in a player browser. A sample read does not establish CORS, upload rights or access to every object. Pause concurrent changes when updating unversioned files.
- [ ] Support reviewed file changes, wildcard-safe backup names, selective repairs and conditional source removal. Confirm what each storage provider supports.
- [ ] Implement reviewed cleanup, backup scope choices, partial archive reporting and failed-file retries.
- [ ] Verify [restoration and reference checks](skill-gaps.md#storage-backup-and-recovery) with changed, excluded and extra files. Preserve changes made since review.

### 6. Rehearse complete migrations

- [x] Build and check the 0.7.4 module ZIP. Add the [readiness report and reviewed repairs](usage.md#move-assets-and-repair-links), including prototype and placed-token rings, turn markers, effects, card faces and additional artwork and rich text. Keep world setup, custom fonts, scripts, history, flags and unfamiliar fields for manual review. Report file verification and reference changes separately.
- [x] Pass all 122 source tests, including an isolated stdio MCP preview, apply and undo, a local S3 copy used by three fields, and stale array and setting checks. The [installed schema check](desktop-checks.md#build-and-test) covered 45 native file and HTML fields on Foundry 14.371. In-memory Foundry models accepted eight edits and restored the original sources on undo.
- [x] Deploy 0.7.4 to the hosted campaign over Finder WebDAV. Added two files and replaced five, then verified all 26 files against the release ZIP. The local companion was stopped. No world restart, GM tab reload or live migration was performed.
- [x] Confirm the hosted campaign’s GM tab reported 0.7.4 through companion status. Reproduced the possible match on a versioned actor ring with a disposable fixture.
- [x] Build and verify the 0.7.5 ZIP with shared handling for local cache tags, timestamps and viewer fragments. The 124 passing source tests include simulated MCP preview, apply and undo, one S3 copy for multiple variants, native Foundry ring fields, conflict detection on a changed version, and rejection of mixed or signed queries. All 27 package files matched the build.
- [x] Deploy 0.7.5 to the hosted campaign through Finder WebDAV. Added one file, replaced four and verified all 27 against the ZIP. Left the active GM session, world and companion running as requested.
- [ ] Verify the active GM tab advertises 0.7.5 and `asset_readiness` after the GM restarts the companion and reloads Foundry. Check a versioned ring through a read-only scan before starting a new migration preview.
- [ ] Test the packaged module in an isolated copy of the local test world with a GM and player. Verify rendered ring art, settings persistence after reload, native journal editing and player delivery. The running hosted GM session was left alone. No live migration was performed.

- [ ] Resolve [migration feasibility](skill-gaps.md#migration-feasibility-checks), including separate source and destination access, exclusivity across GMs, safe archiving and restart recovery.
- [ ] Implement the [two approvals and recovery safeguards](skill-decisions.md#migration). Test joins, interrupted writes, explicit resume and whole-migration rollback.
- [ ] Rehearse native to S3, S3 to native and S3 to S3 in disposable libraries. Verify shared files, exclusions and player access before claiming support.

## Deferred work

Revisit these only when the GM wants to resume them.

- [ ] Level 3 combat resolution through native follow-up rolls, saves, damage and effects. Current scope is Level 2 with native dialogs for choices that need the GM.
- [ ] [Source mappings, reference indexing, GM preferences and migration access controls](skill-decisions.md#deferred-work).
- [ ] [Browser pairing credential protection](desktop-checks.md#deferred-work).
- [ ] Windows and Linux installers and platform qualification. Revisit macOS Developer ID signing, notarization and automatic desktop updates separately.
- [ ] Moving alpha, beta and nightly manifest URLs, scheduled nightly builds and an official Foundry registry listing with a route to the companion.

## Maintaining this plan

Check off a task when its stated outcome has been verified. For partial work, leave the box open and record what passed and what remains. Update **Next up** when the priority changes. Link to detailed results so the next session can resume without reconstructing the conversation.
