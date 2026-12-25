# B.7 · Narrated Foundry demonstration

[Architecture](README.md) · [Scenarios](scenarios.md) · [Roadmap](../roadmap.md#system-adapters)

## B.7.1 · Feasibility checkpoint

The observer watches a short exchange at the Broken Watchtower. The operator runs the GM and player sessions on a disposable loopback server using the normal MCP entry point. The GM belongs on the primary screen and a separate player on the second. Use independent browser contexts. Leave regular profiles, campaigns and hosted games alone.

- Confirm both views and the narrator’s audibility. The observer starts voice chat. Test whether narration, questions and tool calls work together. A silent rehearsal or on-screen cues alone cannot pass the voice check.
- Introduce the courier and gate sentry in the third person. Describe what will happen and where to look. Pause after targeting. Invite an interruption and answer it before resuming.
- Fire one genuine attack. Narrate the actual die, total, hit or miss and ammunition. Verify the target against the linked card. On a hit, separate the native GM damage roll from the explicit MCP application. On a miss show unchanged health. Never repeat a roll to change the story.
- Distinguish story, MCP operations and native GM steps. Describe outcomes only after confirmation. Stop on ambiguous evidence. Respect the audiences of both views and reserve private details for the observing GM.
- Reset to a clean fixture and confirm repeatability. Stop for a joint decision on visibility, narration, interruption, pacing and reliability.

## Run the checkpoint

Use Node 24.24, the same local Foundry app, license, system and Playwright prerequisites as [the live tests](../../tests/live/harness.mjs), and a build with D&D5e activity use and linked damage available. Set `PLAYWRIGHT_PATH` and `CHROME_PATH` when Playwright and Chromium are installed outside their default locations.

- `npm run demo:check` builds and runs one exchange headlessly, then creates a second clean world to verify reset. Set `DEMO_CHECK_VIEWS=1` to inspect the disposable game pages in `dist/b7-gm.png` and `dist/b7-player.png` after the attack.
- `npm run demo:watchtower` builds and opens two independent windows. This prototype uses Swift and AppKit on macOS to position them. The operator controls the terminal. The observer watches, listens and interrupts without clicking in Foundry.

Wait for the observer to confirm both views and voice. Point out the blue courier on the left and the orange shield on the right. Enter `target`. Compare the GM's targeting markers with the player’s view. Take a question and wait for a clear go-ahead before entering `fire`. Read the actual roll and explain the outcome. Cards are public to this disposable party. The GM can see the sentry's health bars.

On a hit, `damage` rolls on the native linked card. Confirm the amount before `apply`. Explain temporary HP and any regular HP lost. On a miss, confirm no damage. Use `reset` to replace the world, verify the starting state, then `finish`. Every prompt holds for up to 15 minutes. Unrelated input never advances play. Use `quit` to stop. Closing input or timing out also tears down the temporary session. A stop cannot retract a write already sent.

Voice is a separate conversation with the operator. The runner neither listens for commands nor generates speech. If the client cannot carry narration and tool use together, record that limit and review it with the observer.

## Checkpoint record

The 147-test suite, existing headless Watchtower scenario and `demo:check` passed locally on Foundry 14.371 and D&D5e 6.1.2. In the final unattended check, the courier rolled 16 for 22 against AC 10 and spent one of 12 arrows. A linked 5 piercing damage consumed 3 temporary HP and left the sentry at 10 of 12 HP. The original actor and courier were unchanged. A fresh world restored 12 arrows and 12 HP plus 3 temporary HP. The observed rehearsal rolls were hits. The miss branch still needs live evidence.

Inspection of both game pages caught first-run dialogs blocking each view. The runner now dismisses them, opens chat and frames both tokens. Checked the public attack cards on both clients and health bars on the GM only. The visible run confirmed separate windows on the primary and left displays and held before targeting. The runner used a temporary module copy and companion profile. No deployment or hosted access.

**Observed run.** The GM confirmed both displays over voice and chose to proceed at the targeting pause. The courier rolled 9 for 15 against AC 10. One arrow was spent. The separate native roll yielded 8 piercing. Application removed 3 temporary and 5 regular HP, leaving 7 HP. The operator confirmed a clean reset and teardown. The observer rated the timing positively.

Voice and game operations coexisted, with limits. The observer interrupted during the outcome narration, while the runner had already advanced to reset. Reopening the windows was easy to mistake for interference from another session. A garbled explanation needed repeating. Before the next reset, wait for explicit acknowledgment that the observer is finished looking. A successful voice interruption alone does not guarantee that the runner stopped. An interruption before a pending write still needs an observed test.

**Observed replay.** The second run rolled a natural 20 for 26. The native critical damage roll returned 10 piercing. The sentry had 5 regular HP and no temporary HP after application. The courier had 11 arrows. The operator paused before reset to allow inspection of both views.

**Dice reporting follow-up.** The replay’s original damage card showed two six-sided dice (2 and 4) plus 4 Dexterity. The updated harness reads the linked card terms, verifies active dice, critical status, modifier, type and total against this specific shortbow fixture and keeps the breakdown on both public views after application. A fresh headless run showed a normal 6 plus 4, also totaling 10. It verified the resulting 5 HP and clean reset. The 149-test suite includes the recorded critical example and rejects a missing die, wrong modifier or mismatched total. The revised display has not been watched live on a new critical hit.

## Character authoring

The [standalone showcase brief](bell-at-broken-watchtower.md) drove the [local build](showcase-build.md). See the [pre-play checks and advancement research](showcase-checks.md). Keep that assessment separate from the narrower automated checks below.

- The D&D adapter adds `configure_character` and `advance_character` on eligible 6.x sessions. The former checks the observed actor revision and each expected field before writing either an actor patch or one spell preparation change. The latter starts the system’s advancement manager and reports a native decision as pending. While the adapter is active, a pre-completion hook guards only its own managers against intervening edits. The GM must check the saved sheet after any pending step. General document scope, core commands and other systems are unchanged.
- Run `npm test` under Node 24, then `node tests/live/characters.mjs` and `node tests/live/watchtower.mjs` with the local prerequisites above. The [character test](../../tests/live/characters.mjs) uses MCP to create two blank world PCs, change reviewed values, start advancement, add gear and spells, set ownership and place linked tokens. The test client fills the real English-language GM dialogs, including skill, HP, subclass, ability and origin feat choices. These UI actions are test-only. A real GM completes pending choices in Foundry.
- On local Foundry 14.371, D&D5e 6.1.2 and 2024 defaults, the rogue progressed to level four and then five. Nessa had Thief, Human, 38 HP, Dexterity 18, Investigation +8, a +7 shortbow and 12 arrows. Ivo had Evoker, Human, 32 HP, Intelligence 18 and Investigation +7. Both gained Skilled. A separate player client selected both tokens. A stale edit, duplicate advancement and over-capacity slot proposal were rejected. The wizard’s third-level capacity was two with zero initially available. Explicit setup filled the available slots. A third-level Hold Person on two test tokens spent one slot and left saves pending. No effects were applied.
- The full suite passed 154 tests. The original Watchtower and new character tests passed in fresh temporary worlds using the compiled module and companion server. The new workflow has live evidence on the above pair only. Other system releases, 2014 advancement, background-specific prompts, multiclass builds, optional modules and a complete rules audit are outside this evidence. No native GM choice is inferred from a class name. Do not assume that a named character or a completed feature grant means every optional decision has been made.

## After the observed rescue

The observed run ended with Orin and the ledger safe. The alarm sounded. Nobody was injured. The branching adventure took much longer than the proposed recording, including questions. Keep interactive play open-ended. For a recording use the [brief](bell-at-broken-watchtower.md) and time the narration separately from troubleshooting.

### Local presentation

The [harness](../../tests/live/harness.mjs) starts an isolated world on loopback and calls `describe_capabilities` before play. The [presentation helper](../../tests/live/presentation.mjs) installs the pinned Carousel Combat Tracker 5.1.0 release by theripper93 in that world’s temporary data folder, verifies its checksum and keeps the archive in the local showcase cache. Normal system tests do not need this download. The default visible mode uses two displays. Set `SHOWCASE_VIEW=gm` for one visible GM window with a separate headless player. The player has no combat theme. The GM uses Epic and half interface volume. Combat starts, next-up reminders and GM turns follow Foundry ownership rules.

Start with chat open. Suppress staged portraits until combat begins. On each harness-driven turn check both trackers without changing sidebar tabs. In recording mode use the active PC token for vision. Release selection on NPC turns and fit the whole scene beside the sidebar. This deliberately exposes GM knowledge. Review the footage for private information. Never share the GM recording as a player view.

The [Watchtower helper](../../tests/live/showcase.mjs) takes a copy of the pre-play manifest and the paired session. Use its `call` for MCP operations so a light change also updates its tile. Use `say` for approved dialogue with an explicit audience, `freeOrin` at the unlocked cell and `leave` after a confirmed exit. A reaction exit leaves the current turn alone. A departing current combatant advances once. For unlinked actors, hide the original token and suppress its GM ghost to retain synthetic actor data. Preserve the effect clock separately and check remaining duration with the GM. The exit policy belongs to this rehearsal.

The local operator launcher uses `Data/watchtower-five/baseline` and the current build. It saves each observed run under a fresh private directory and leaves the baseline unchanged. The launcher, maps, saved world and manifest stay local. The headless fixture test requires the same private baseline. The generic save and presentation tests create their own actors and maps.

### Verification

With local Foundry 14, D&D5e, Playwright and Chrome configured, run these from the worktree root.

```sh
npm test
node --test --test-concurrency=1 tests/live/presentation-check.mjs tests/live/save-followup.mjs tests/live/showcase-check.mjs
```

The presentation test checks three native sound starts on the GM, silence on the player, both carousels and PC → NPC → PC vision. The showcase check injects a rejection after a real waypoint, checks the stopped batch on both clients, toggles the lamp and verifies roster changes. Foundry may commit token coordinates before it starts animating. Wait for both rendered positions to settle before announcing arrival. The save check forces contrasting bonuses in a disposable world, exercises the original spell card through MCP, and rejects stale requests. These are regression fixtures. Use natural rolls in demonstrations. Speaker volume, pacing and intelligibility still require a human listening pass.

## Beyond the checkpoint

B.7.2 refines controls and timing. B.7.3 prepares a complete illustrated adventure. B.7.4 is a private rehearsal, B.7.5 the observed adventure and B.7.6 a debrief. The adventure was prepared early to test the authoring workflow. Keep the original snapshot and use the separately verified copy with the matching module. Keep observed play on the GM’s cue.

Retain a fast headless regression path. A later demonstration runner can share the same launch, pairing, fixture and verification layers. Each game supplies a scenario package with content, initial state, decision branches, expected observations, narration cues and reset instructions. Free play follows genuine rolls. Guided demonstrations disclose any controlled inputs or outcomes. Keep voice playback replaceable and separate from game actions. No recording, voice cloning, automatic follow-up resolution or production module changes are required for this experiment.
