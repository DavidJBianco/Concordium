# Acceptance scenarios for system adapters

[Design review](../../docs/system-adapters/README.md) · [Mechanics and source evidence](study.md)

Use disposable local worlds unless the GM authorizes a hosted test. Match the [compatibility contract](../../docs/system-adapters/compatibility.md) and compare GM and player clients independently. D&D, CoC7 and Carl use bundled adapters. Alien checks core fallback. Bellkeepers runs only in the test checkout.

## B.7 feasibility checkpoint

Use the [one-attack rehearsal](../../showcases/watchtower/demonstration.md) with two visible local clients and a human observer. Ask the observer to interrupt before the shot, explain what is selected, then resume without repeating the action. Confirm the actual roll, ammunition, target, damage if applicable and final HP. Stop and reset before considering a full adventure.

## B.7 showcase

Use [The Bell at Broken Watchtower](../../showcases/watchtower/brief.md) as the entire handoff to a fresh assistant. Score authoring and play separately. The [character check](../../tests/live/characters.mjs) exercises the D&D tools in a disposable world. Do not seed a showcase run with its test data.

Check the restored opening on a disposable copy with GM and player clients.

- Keep the inn separate. Put the courtyard and bell chamber on one map. Start combat there and verify the same active encounter, current turn and actual guard tokens in both trackers. Apply a condition to one guard and check that only that token changes.
- Check that the closed arch blocks sight and movement, the open doorway permits both, and the cell bars allow sight while blocking movement. Confirm each result from a player client.
- Verify the lit and extinguished lantern art at normal zoom. Check the resulting shadows with ordinary token vision. Keep the GM and player views distinct.
- Send a named skill check, ability check, saving throw and in-character line. Compare the speaker, token and native card type on both clients. Confirm that the four-line clue retains its layout and the private notes remain private.
- Check character goals and spell availability against the sheets, including linked inventory entries such as Feather Fall. Pick up the illustrated key twice and verify one inventory item with quantity one, then test it at the lock.
- Restore the saved opening and recheck the active scene, actor links, inventories, initial combat state and player access before rehearsal.

## B.8 reviewed workflows

**Through B.8.3.** Verify the [Review guide](../../skills/concordium-review/SKILL.md) is discoverable offline by tool and resource. Read the [templates](../../docs/system-adapters/review-template.md) alongside existing session, eligibility, preview and recovery tests. A plan-only request ends before any mutation. A conflict after review preserves the GM’s change. A pending decision does not authorize replay. A completed write alone cannot prove a matched goal. See [checkpoint evidence](../../docs/system-adapters/reviewed-workflows.md#checkpoint-evidence).

**B.8.4 passed** on the [tested local pair](character-review.md#verification). **B.8.5 passed** in the [core-only scene](scene-review.md). **B.8.6 evaluated** the [native interface](native-advancement.md) and retained native prompts.

| Stage | Exercise | Pass condition |
| --- | --- | --- |
| B.8.4 | In a disposable world, compare a requested final score of 18 with a base of 16 plus two separate increases of two. Also cover a matching score, a conditional grant and missing evidence. | Report the potential 20 before action when the increases are known. Distinguish mismatch, match and unverified after an independent read. Never write a correction or treat a predicted grant as saved evidence. |
| B.8.4 | Change a prerequisite after inspection, introduce another native choice, then cancel or interrupt a separate build. | Identify stale assumptions, preserve prior steps and verify what actually saved. Planning and comparison alone cause no mutation or dialog. |
| B.8.5 | With no active adapter, review selected wall and door edits. Exclude a field, change another after review, and check sight, movement and lock state. | Keep the exclusion and intervening edit, report affected dependencies and compare the saved state with intent. Distinguish predictions from an independent player observation. |
| B.8.6 | Inspect native API support and release differences for a proposed choice. | Document the supported path and limits or retain the native prompt. Evaluation never authorizes a production automation change. |

## B.6 acceptance criteria

Simulate missing dependencies, a provisional release and derived activities. Check that discovery, diagnostics, hooks and invocation agree. Delay and reject a subject check, switch worlds while it waits and assert no handler runs. Exercise a fictional adapter that constrains tracker actions. Check completion, manual decisions, cancellation and uncertain outcomes separately. Compare active module diagnostics with an allowlist. Run the shared local harness against the packaged build, including a second Foundry 14 build when available.

## How to run a comparison

1. Use a disposable local test world with authorized fixtures. Confirm identity through `describe_capabilities`, record the exact Foundry/system/module versions, settings, optional content, GM and connected player coverage. Capture the active scene, viewed level, selection, targets, initiative, time, ownership and relevant document values.
2. Run the procedure manually as GM or designated player. Record actors, tokens, items, original card and follow-up UUIDs, audience, observed inputs, changes and any control that requires the GM. Reset to the same starting state before the MCP case. Keep links stable where required. A cloned scene can share actors.
3. Issue the GM prompt through the real MCP client. For PC prompts the player decides. Never silently roll on the player's behalf. Compare with the native operation using the actual dice and modifiers. Numbers below are deterministic examples for simulated tests. In live play compare the observed branch. Never reroll to manufacture a match.
4. Verify independently in the tracker, sheet, chat card and player view. A GM whisper is different from a native prompt. A recipient list alone cannot verify the player view. Mark unavailable coverage explicitly. Log unknown outcomes before any recovery.
5. Restore only fixture-owned changes after checking for intervening edits. Restore original canvas and encounter state. Verify unrelated actors and campaign content survived. Keep private material out of public test logs. Never delete unrelated history.

For each case record build, world, case ID, mode, initial evidence, native result, MCP outcome, independent GM/player observations, unresolved differences and cleanup. Use **pass**, **fail**, **blocked** or **not exercised**. An expected refusal can pass a safety case while the related automation remains unverified.

## D&D 5e • The Broken Watchtower

A flooded road cuts off a signal tower. A courier is trapped on the parapet. A sentry at the gate and its identical twin in the loft are delaying the rescue. Set up a courtyard, a stair and a raised firing position, two unlinked copies of one sentry, a concealed reserve, a caster with limited slots and a hero with temporary HP. Mark cover, elevations and the intended audience of the tower map. Use the [existing combat plan](../combat-test-plan.md) for full historical coverage.

| ID and GM request | Native comparison | MCP behavior and independent check |
| --- | --- | --- |
| D1 · “Start with the visible patrol. Leave the reserve out.” | Select the patrol, add combatants and roll only missing NPC initiatives. | Inspect selection, stage missing participants and inspect order. No reserve, duplicate, PC roll or implicit round start. Retry interrupted placement with the same key. |
| D2 · “Shoot the gate sentry. Keep the shot private.” | Use the bow on that token. Inspect mode and ammunition. Change targets to the twin after the attack. | Capture exact attacker, target, card and kept die. Before any linked damage, verify the original intended token on the card. On a confirmed hit apply once with authorization. Check both sheets and base actor. Stop if the card disappears or privacy cannot be preserved. |
| D3 · “Resolve the ward against both sentries.” | Use a multi-target save effect on eligible humanoids. Check the activity DC and linked saves. Compare a split result with all-success and pending cases. | Preserve the original defender list after retargeting. Show eligible recipients per effect. A successful defender must be excluded from a failure-only effect even if the card leaves it checked. Keep manual selection until separately verified. Check one resource spend, each effect origin and concentration. |
| D4 · “The hero takes 8 fire damage.” | Start with 12 HP, 3 temporary HP, no applicable mitigation or automation. Compare native application to an explicit regular HP correction on a reset fixture. | Expect 7 HP and 0 temporary after damage. Directly setting regular HP to 4 should preserve temporary HP. Confirm stale expected HP is rejected after intervening healing. Check prompts and actual status separately. |

Run under legacy (2014) and modern (2024) world settings. Include matching documents, a legacy Item in a modern world, modern content in a legacy world where supported and mixed documents on one Actor. Check the source edition separately from the default. Compare native behavior rather than inferring the outcome from a year.

Repeat D2–D3 with changed targets during the dialog, a cancelled use and an interrupted reply. Inspect card, ammunition, slots and effects before deciding what remains. A consumed resource with a missing linked attack must never trigger an automatic second use.

## Call of Cthulhu • The Last Broadcast

See the [Keeper brief](../../showcases/last-broadcast/brief.md) for the paused opening and the [C1–C7 evidence](milestone-c.md#local-evidence) for the separate local tests.

In 1927 a coastal transmitter is broadcasting the crew's voices three days after their disappearance. The operator's log ends tomorrow. Repairing the receiver reveals a tidal warning. An injured technician has locked the only safe route to the caves. The investigators can cut power, follow the broadcast or evacuate. A failed check should change the cost of reaching the caves rather than strand the investigation.

Prepare four original investigators. Eleanor is a radio engineer with Electrical Repair 60 and Sanity 55. Ruth is a reporter with Persuade 55. Leon is a medic with First Aid 65. Tomas is a surveyor with Spot Hidden 50. Give each a distinct controller or record an explicit substitute. Create the harbormaster and technician, a public tide chart, a private log, two copies of a spare radio and a sealed service door. Use existing owned Skill Items except in the missing-skill test.

| ID and GM request | Native comparison | MCP behavior and independent check |
| --- | --- | --- |
| C1 · Harbor — “Who can read the chart? Have Tomas look for the missing annotation.” | Check permissions and prompt Tomas' player for Spot Hidden. Compare the card with the investigator sheet. | Read only the intended Item. Separate a prompt from an immediate check. A roll of 24 against 50 is Hard. Compare actual degree, threshold and audience. The private log stays private. |
| C2 · Office — “Ask Ruth and the harbormaster to contest the story.” | Create a native opposed check. Record both sides and the final decision. | Match each result to its actor, including when one side is pending. Never reduce it to the larger total. Guide the GM if native initiation is unavailable. Verify both card participants. |
| C3 · Radio room — “Eleanor can bypass the transformer. Warn her that failure cuts power. Does she push?” | Start with a failed, pushable ordinary check. Compare 71 against 60, then a justified push of 24. | Wait for Keeper ruling and player choice. On acceptance follow only that card. Confirm one pushed result, Hard in the example. On decline leave the failure intact. Reject an already pushed, revised, missing, combat or Sanity card. No new independent check. |
| C4 · Service door — “Have Leon check the lock.” | Remove the intended skill from a disposable copy. Inspect inventory before attempting a native lookup. | Show the gap and ask for direction. Verify unchanged Item IDs, counts and chat. Do not add a skill during discovery. |
| C5 · Generator — “The technician fights back.” | Resolve a native melee exchange on a disposable target. Check armor and conditions after one hit. | Inspect both participants, allow the defender's choice and verify resulting HP and wound state after native resolution. Do not offer a push. Native guidance is acceptable in the first adapter. |
| C6 · Caves — “Only the two who saw the signal make a 0/1d6 Sanity check.” | Use a fresh named reason for both investigators. Record initial Sanity, individual cards and loss application. | With no modifiers or prior exposure, a success loses zero. A non-fumble failure with a loss of 3 takes Eleanor from 55 to 52. Verify the reason and actual loss once. Test earlier exposure and a larger loss requiring a further check separately. No prompt or disclosure to the other two. |
| C7 · Exit — “Read back the last check after reconnecting.” | Retain an ordinary card, change its state through native controls and reopen chat. | Require fresh discovery and inspect the current result. A saved pending action from the prior context cannot be replayed. Preserve the Keeper's edits and existing visibility. |

**Initial pass criteria.** Require inspection, verified authorized existing-skill checks and supported result reads. Start public two-skill contests through the adapter. Verify one confirmed First Aid point and reject stale or reused evidence. Check a Sanity percentile of 10 when the generic dice sum is 20. Keep native handoffs for participant rolls, pushes, damage and Sanity decisions. Prove that manual steps are reported accurately. Record missing automation separately. Repeat against another version before claiming compatibility.

## Alien Evolved • The Silent Cargo

A tug docks with a silent freighter. Its bridge still has power, one air supply is damaged and a crew member has a private order to retrieve a recorder. Prepare one human, a synthetic, a second pilot, a ship, an air item, a speed-two creature and a concealed maintenance route. Use an independent test scene and hide the agenda from other players. With core-only access, perform game-specific actions manually. Report missing tables or settings rather than creating them during inspection.

| ID and GM request | Native comparison | Expected boundary and check |
| --- | --- | --- |
| A1 · “Who can repair the airlock?” | Compare character, synthetic and vehicle sheets. Inspect Evolved, automatic response and synthetic settings. | Core lists exact subjects and available detail. No fabricated AC, concentration, spellcasting or D&D checks. Keep pilot and ship distinct. Compare two configurations with the same system version. |
| A2 · “Open the lock under pressure.” | Use the native skill control. Observe a success with a stress trigger. Check whether the response fired and which table was used. | Record success and response separately. No duplicate response. With a missing table report the blocker. After an unrelated roll, refuse to infer the original pool from shared counters. |
| A3 · “Check air, then bring the fast creature into combat.” | Roll supplies and examine the Item and Actor after updates settle. Add a speed-two creature through native controls. | Observe every combatant UUID for that token. Compare the tracker before and after a roster read. Never collapse extra turns, add presumed missing clones or apply damage twice for two turns. |
| A4 · “Move the threat on my hidden map and remind the pilot privately.” | Use a hidden approach, a zone change and a private communication. | Use core tools only where visibility can be honored. Verify a second player sees neither agenda nor hidden target broadcast. No automatic D&D reaction at a zone boundary. |

## Dungeon Crawler Carl • The Prize Is Probably Safe

[Full authoring and play brief](../../showcases/prize/brief.md) · [Milestone E evidence](milestone-e.md) · [Live checks](../../tests/live/carl.mjs)

A shuttered department store has a timed evacuation contest. Two crawlers can rescue a rival with a delivery cart or take a shortcut to a saferoom. Prepare two PCs, one mob, a vehicle, a named achievement, a prepared loot box with one linked and one named reward, and marked skills at ranks four and five. Use ordinary world content. A configured GM screen is an optional comparison case only.

| ID and GM request | Native comparison | Expected boundary and check |
| --- | --- | --- |
| K1 · “The cart clips the guard for 9 points.” | On a disposable subject with resistance 2 and slot divisor 3, compare native Health Bar changes, then heal one slot. | Expect two whole slots lost from a full bar and one restored. Check the smaller-than-one-slot case. Never send a D&D damage packet. Use a native handoff in core-only mode. |
| K2 · “Recognize the rescue and open the prepared box in the saferoom.” | GM confirms the achievement and its recipient. Compare claim eligibility with the separate opening action. | Inspect both grants and box removal. A missing linked reward must leave the inventory unchanged. Simulate interrupted removal and failed compensation in the procedure test. Inspect evidence before any retry. Never guess contents from reward text. |
| K3 · “We played four hours and reached the stairs. Which marks are due?” | Reconcile the book's two-hour intervals with the session button. Record whether a new mark was earned after the first interval. Check the floor trigger separately. | Prompt for the exact checkpoint. A due rank-four mark clears even on a failed check. Rank five waits for floor end. Verify rank, marks, counters and history. No automatic advancement on disconnect. |
| K4 · “End the floor for the roster.” | If an existing configured screen is usable, observe a sequence advance and one PC consuming it. Compare the second PC and an independent PC. | A second consumption by the first PC is blocked with no remaining credit. Verify independent eligibility, base membership versus token identity, and native undo restrictions. Without a screen record the conditional case as blocked. Never create one through hidden APIs. |

## Fictional system • The Bellkeepers

This [test fixture](../../tests/fixtures/bellkeepers) deliberately has no HP, ability scores, d20, spell slots or conventional initiative. Three bellkeepers share a tower's bag of colored stones. A secret exchange can change another keeper's available actions. The fixture supplies deterministic draws and a revision counter on the tower. Its rules and schemas live only in the test adapter.

| ID | Setup and action | Pass condition |
| --- | --- | --- |
| F1 | Start with one blue and one amber stone. Ada draws blue and offers it privately to Bo. | One shared bag changes once. Only the two intended participants and GM can inspect the offer. Cy sees only the allowed public state. |
| F2 | Bo accepts. Blue grants Bo the right to ring the bell and permanently removes Ada's right to draw for this fixture. | One acceptance, fresh eligibility on both actors, new action discoverable without a new core enum. Repeating the old choice does nothing. |
| F3 | Reset. Two clients race for the last stone. Then interrupt after the draw but before recording the offer. | At most one grant within Concordium. Return stale or unknown as appropriate. Inspect tower, actor and offer state. No second draw. Do not claim cross-client atomicity against outside edits. |
| F4 | Replace the world with another having identical document IDs. Send the old pending choice, then a made-up operation and malformed payload. | All fail before mutation. No leaked private result or hook. Only the active catalog is offered. |

**Extensibility test.** Register `bellkeepers.draw`, `bellkeepers.offer` and `bellkeepers.accept` using only the test package and registry discovery. Require typed payloads, an audience policy, a continuation, a shared-state dependency and a guide. If this requires edits to core dispatch, global schemas, fixed skill enums or the companion, record the missing abstraction and revisit the design. Verify production builds exclude the fixture.

## Release gates

- **Core first.** Synthetic world with no conventional actor fields. Generic scene, journal, dice and roster paths work. Unknown fields stay unknown. An absent or faulty adapter does not initialize other systems.
- **Parity.** Run the existing D&D regressions plus D1–D4. Verify the editable source of a Markdown clue by reopening the editor. Edit one reviewed field independently and confirm selective undo preserves it. Check linked and unlinked copies, activation and player privacy.
- **Additional systems.** Run C1–C7 and K1–K4 with the matching adapters. Verify core discovery and native handoffs for Alien in A1–A4.
- **Session changes.** With one registration, switch D&D → CoC7 → a second CoC7 world → Alien → Carl → D&D. Also switch between two worlds of the same system. Keep the original MCP client and a second client open. Check tool and guide discovery, previous-context rejection, overlapping UUIDs, expired previews, missing hooks, duplicate hooks and offline help. Test a brief outage, fresh GM login, late reply, changed target and incompatible bundle. Check both refresh-capable and cached clients.
- **Version and delivery.** Verify supported, unverified, partial and unsupported versions, settings changes and stale review rejection. Use simulated failures before and after dispatch. Confirm the same result boundaries on stdio and HTTP. Record GM-only verification separately from observed player behavior. Prior desktop checks do not certify these new contracts.
