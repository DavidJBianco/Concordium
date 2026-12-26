# Milestone C • A second game system

[Architecture](README.md) · [Acceptance cases](scenarios.md#call-of-cthulhu--the-last-broadcast) · [Keeper brief](last-broadcast.md) · [Roadmap](../roadmap.md#system-adapters)

**Review point.** The same development build offers D&D 5e or Call of Cthulhu 7th Edition when the corresponding world connects. The CoC7 proof of concept covers inspection, authorized checks, standby prompts and reading native results. The first observed playthrough is complete. The revised opening is paused separately. Milestone D remains pending review.

## Architecture decision

Keep game rules on the two sides of the existing adapter boundary. No change to core runtime, MCP transport, wire protocol, campaign storage or D&D code was needed. The shared combat guide now checks the active adapter for native prompts before offering manual reminders. Shared test infrastructure can preserve a prepared local world and its campaign assets after the process stops. That option never copies the license or application configuration.

| Responsibility | Location |
| --- | --- |
| Exact system ID, supported builds, schemas, dependencies and player handoff | [Bundled contract](../../systems/CoC7/contract.ts), used by the companion and GM module |
| Safe owned-skill lookup, native checks and card interpretation | [GM adapter](../../systems/CoC7/adapter.ts) |
| Keeper choices, player consent, privacy and fallback steps | [CoC7 guide](../../systems/CoC7/guide.md), available offline via `get_skill` |
| Initiative, maps, asset uploads, journals, ownership and linked tokens | Existing Foundry tools |
| Original scenario and local verification | [Preparation](../../tests/live/broadcast.mjs) and [procedure tests](../../tests/live/coc7.mjs) |

A Keeper needs to call for a skill and revisit the roll after a player's choice. Generic dice have no standby workflow or native result revision. The follow-up adds contest setup and a guarded treatment operation. Named tools and the stable adapter routes use revision 1. Always discover a fresh world context. Use `inspect_actor` to get the exact investigator or token, its resources and the owned skill’s UUID and effective value. No text lookup, fallback Item import or automatic sheet repair is permitted.

1. Check `CoC7.check_coc7_skill` eligibility with `query_system`. Match the expected score, requested audience, current chat mode, ownership and standby behavior. A pending prompt for that skill blocks a duplicate. A conflict or missing skill stops before rolling.
2. With authorization call `check_coc7_skill` once. Supply regular, hard or extreme difficulty and between two penalty and two bonus dice. Zero preserves the native skill modifier. The adapter declines overlapping modifiers. It uses numeric CoC7 difficulty values because a string can silently fall back to regular.
3. A native call can return before chat is written. Correlate the new card by Keeper, actor and skill, then confirm its difficulty, threshold, dice modifier and audience. The adapter serializes its own skill calls. Avoid making an identical manual check concurrently. A timeout, ambiguous match or inconsistent card calls for inspection before any retry.
4. For a standby card, return a pending execution step naming the player and exact card. Wait. Use `inspect_coc7_card` for the revised result. For a native opposed card started outside Concordium, `recentCards` on the actor offers up to five candidate references from the last 100 loaded messages. Verify identity and participants. Never select a card by recency alone.
5. Read the achieved grade separately from passing the required difficulty. A pending result has no grade or total. An individual success does not settle an opposed contest. Compare revisions after a native push, Luck spend or Keeper intervention. A revision is evidence for comparison and confers no write authority.

CoC7’s result reader takes the first dice group even on a pushed ordinary card. The adapter gives the system an unsaved clone with only the last rolled group. It verifies the original did not change during the read. The tests confirm both groups remain on the original. A missing, unsupported or changing card requires native review. The reader supports ordinary, opposed, melee and Sanity cards. Combined and ranged cards remain outside this contract.

### Follow-up from the first playthrough

- **Sanity.** Tomas’s native percentile was 10 against 50, an Extreme success. The generic sum of 20 would have indicated Hard. The adapter feeds the witness’s saved Sanity pool to CoC7’s attribute reader on a detached message. It checks the witness and rolled state, reports the next native step and distinguishes a loss roll from application. Test the units face of ten and double zero. Resolve exposure, loss and follow-ups in Foundry.
- **Opposition.** `start_coc7_opposed` uses the system’s scoped link handler once with two verified unmodified skills. This internal method is version-sensitive. Probe availability and require a single matching public card. Check for a preexisting open contest. Never infer a winner from two individual pass flags. Keep special or combat contests native.
- **First Aid.** `apply_coc7_first_aid` requires a successful ordinary First Aid card, exact healer, reviewed revision, patient, expected HP and explicit Keeper confirmation. For a conscious injured patient without active conditions, reserve the message with a boolean flag before using native HP restoration. Confirm the resulting HP. A reservation prevents duplicate treatment through this bridge and cannot establish whether someone treated the same injury separately. Resolve ambiguous or interrupted updates by inspecting both documents. Never clear the marker automatically.
- **Local rehearsal.** One Keeper and four distinct investigator clients used a disposable copy on 9.2. The Keeper started Cole’s side of a contest. Ruth’s side remained pending until her player answered. Tomas, Leon and Eleanor answered their own standby cards. Mismatched and duplicate answers stopped. Checks covered chat attribution, camera framing, hidden crew and label reveal, individual crossings, both power indicators, action-log separation and reopening a private recap that included the last battery transmission. The observed run and first opening are preserved. No new narrated run was performed.

## Rules and compatibility

Consulted the locally supplied *Keeper Rulebook* v1.9, especially pp. 80–100 and 154–165, alongside the [pinned sources](study.md#call-of-cthulhu--an-outcome-can-change-on-the-same-message). A push needs a changed approach, a stated risk and a player choice. Optional Luck spending is a separate choice. Resolve combat, Sanity and additional consequences in native controls. Neither a button nor a sheet property constitutes permission.

- **Verified** on local Foundry 14.371 with CoC7 9.2 and 8.18, standard era, Pulp off, Keeper standby enabled. Both versions ran independently with the same build. Other Foundry 14 builds with either exact system version are compatible subject to probes. Only 14.371 was exercised.
- **Provisional** for other stable 8.x and 9.x versions. Keep sheet inspection and core tools. Withhold all native procedure tools until the family is reviewed. Unrecognized versions or IDs fall back to core. Failure of the result reader disables skill checks too. Loss of the skill method alone preserves the reader.
- Pulp, other eras, optional modules, hosted setups and simultaneous manual rolls were not tested. The proof of concept does not provide character advancement, free-form skill creation, automatic resolution, automatic Sanity application or persistent resumable actions. No release installer was deployed.

## Local evidence

All 184 source tests and the macOS companion checks passed. All 33 entries of the module ZIP matched the checkout build byte for byte. The procedure tests used temporary GM and player clients. They supplied deterministic dice only for individual test rolls. The archived opening contains no injected rolls. Native test actions represent user decisions and are separate from MCP capabilities.

| Case | Observed evidence |
| --- | --- |
| C1 | Tomas’s player answered a public standby prompt. 24 against 50 was Hard. Duplicate prompts, unauthorized immediate rolls and a chat-mode mismatch stopped. Tested bonus and penalty dice, critical, extreme, hard, regular, failure and fumble. A regular grade could fail a Hard requirement. |
| C2 | Native opposed Persuade against Psychology. Both participants were present before rolling. The reader showed Ruth’s Hard result and Cole’s failure on the same card. The Keeper judges the contest. |
| C3 | Electrical Repair failed at 71 against 60. A native push revised it to 24. A separate 61 became 60 at the cost of one Luck point. Both revisions came through the original UUID. |
| C4 | Missing Locksmith, another actor’s skill and a stale expected score caused no Item or chat change. The prepared Leon also lacks Locksmith. |
| C5 | Native opposed combat used Fighting (Brawl) against Dodge. The test chose Dodge and separately applied a native hit for 4 against armor 1. HP fell from 11 to 8 with no wound condition. This covers the opposed combat path and sheet verification. A full weapon-card sequence and automated defender decisions remain outside the evidence. |
| C6 | Only Ruth and Eleanor received native Keeper-operated Sanity checks. An uninvolved player could not see their contents. Success lost zero. Eleanor lost 3 from 55 and the same reason allowed at most 3 more. A separate fumble cost Ruth 6 and led to an Intelligence check. The reader reported 10 as Extreme, 00 as 100 and distinguished pending from applied loss. |
| C7 | After an actual Keeper reload the old context failed. Fresh discovery recovered the pushed result and private recipients without creating a message. |
| Peer selection | [Bridge regression](../../tests/adapters.mjs) kept a single client and companion with compiled GM tab fixtures for D&D → CoC7 → D&D. Tool lists changed and stale requests failed. The live D&D 6.1.2 regression passed independently. The full live switching matrix remains in D. |

## Reproduction and handoff

Use the [local harness](../../tests/live/harness.mjs) with a licensed local Foundry installation. Set `COC7_PATH` to an extracted CoC7 system directory containing `system.json`. Use the existing Chrome and Playwright environment overrides when needed. Run these separately, using each system version for the procedures and 9.2 for preparation.

```sh
npm test
npm run package:module
node --test tests/live/coc7.mjs
node --test tests/live/watchtower.mjs
node --test tests/live/broadcast.mjs
```

The last command builds a **new** paused opening in an ignored `Data/last-broadcast/opening-*` directory. Its manifest identifies the cast, maps, door, radios and journals. A future rehearsal can pass that opening directory as `fixture.baseline` with `broadcast: true` to the local harness. Use a copy and keep the original untouched.

Concordium created the Actors, scenes, tokens, locked wall, uploaded artwork, inventory props, ownership and editable journal pages. Fixture code supplied native characteristics, skills, token prototypes and local player accounts. The authoring check verified both backgrounds, token counts, the locked door, distinct radios, skill values, journal editor sources, player access to Tomas and the chart, denial of the log, pause, zero chat and no combat. The first party rescued three crew members and shut down the quay loudspeakers and transmitter. A battery receiver still carried the voice. This account supplements the original archive without rewriting it.

After preparation, set `BROADCAST_BASELINE` to the new opening path printed by the preparation test and run `node --test tests/live/broadcast-check.mjs`. This checks a copy and discards its test rolls and log. For an observed run, pass a new private session directory to `keeperLog` and use the [operator helpers](../../tests/live/broadcast-controls.mjs) with the copied world. Use the local harness with presentation disabled for this investigation. A visible session can still supply window positioning. Never point the archive destination at an opening or a previous session.
