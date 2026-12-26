# Combat and tactical movement test plan

Use this GM acceptance test to compare what Concordium reports with what the installed D&D5e system actually does. Repeat after changes to activities, targeting, combat timing or the bridge. Treat each round as a set of independent probes. Extra attempts, controlled damage and resets are test inputs, not claims about legal action economy.

Run the tactical encounter independently of the six-round suite. Keep run-specific evidence in private test storage. Use the following checks to catch regressions across releases.

- **Wrong recipient.** Attack one creature while another is the GM’s selected target. After target restoration, open damage from the original attack. Compare the preview’s token UUID to the original defender before applying. Stop on a mismatch. Repeat with identically named tokens and check both the outside token and its base actor.
- **Attack evidence.** Compare normal and long range, attack identity, kept d20, advantage mode, critical hits and fumbles against the native dialog. Include cancelling sources of advantage and disadvantage.
- **Timing.** Wait for native automation to settle before resolving a concentration, death or repeat save. Link each prompt to its outcome and check that no second save or damage was applied. Check Shield at the caster’s next turn start.
- **Area effects.** Verify template membership on the canvas and visibility from a player client. Compare simultaneous mixed damage with separate packets. Include a scroll whose save DC differs from the caster’s.

## Prepare the table

1. Read the combat, content and delivery guides. Check `describe_capabilities` for the intended test world, GM access, system, module, features and available actions. Check online users, existing combats, scene and actor counts, current scene, level, selection and targets. Use an isolated test world. Turns can advance world time. Keep chat private. Check player visibility separately with a consenting observer.
2. Create an inactive 24 × 16 square scene, 5 feet per square, without navigation. Use `switch_scene` with `view`. Import fresh SRD actors and give them test items **before** staging. Use `stage_encounter` once with a unique key. Save returned UUIDs. Reuse the same key and inputs only for recovery. Keep all mutations on fixtures.
3. Use unlinked tokens except for a designated linked control. Inspect actor and token UUIDs, equipment, ammunition, charge counts, HP, AC, defenses, abilities, effects and slots. Inspect each activity and its owned item source. Record differences between legacy and revised entries, especially healing dice, damage and durations. Use the actual prepared DC and defender choices.
4. Place the melee pair adjacent to the ogre, with the rogue able to move away. Cluster the four fire targets within 20 feet of one point, away from the party. Keep a second guard outside the burst. Stage a hidden combatant for a GM-only read. Verify initiatives and start round one. At each boundary check the current combatant and round before issuing another turn command.

| Role | Fixture and controls |
| --- | --- |
| Steel and Veil | Veteran with two potions and Unarmed Strike. Spy with a shortbow, two arrows and Sneak Attack. |
| Light | Priest with Bless, Healing Word, Cure Wounds and a spell scroll. Verify whether the scroll contains a spell. |
| Arc, Shade, Mirror | Separate Mage tokens for wizard, Hex caster and opposing caster. Add Hex, Hold Person, Invisibility and Ice Knife. Keep the base mage untouched. |
| Twin A and Twin B | Two unlinked tokens of the same Gladiator. Use the same displayed name. Target by UUID. |
| Ember, Coal, Dust | Half-Red Dragon Veteran, Fire Elemental and Mummy for fire resistance, immunity and vulnerability. |
| Club and Pip | Ogre as the linked HP control. Disposable character with positive maximum HP for death saves. |

### Reproduce the 0.7.1 layout

Use the legacy `dnd5e.monsters` stat blocks with their owned items. Add spells from `dnd5e.spells24` and gear from `dnd5e.equipment24`. Inspect IDs when two items share a name. For Unarmed Strike, the DMG item has just an attack. Select the PHB item for Grapple/Shove. A generic scroll has no spell. Use the spell's **Create Scroll** action on the disposable token. For Pip, use a fresh Fighter with the HP maximum overridden to 12.

Use zero padding and a 100-pixel grid. Positions are upper-left grid coordinates measured from zero. Set initiatives 22 through 9 in this order.

| Token | Square | Token | Square |
| --- | --- | --- | --- |
| Light | 6, 6 | Twin B | 10, 10 |
| Shade | 6, 9 | Ember | 18, 6 |
| Steel | 8, 7 | Coal | 17, 8 |
| Veil | 8, 8 | Dust | 15, 8 |
| Arc | 5, 7 | Club | 9, 7 |
| Mirror | 11, 6 | Pip | 6, 7 |
| Twin A | 16, 6 | Secret, hidden Gladiator | 20, 13 |

Move Veil to (1, 8) for the second shot. Center Fireball at (17, 7.5) with a four-square radius. If template placement cannot be verified, score it separately and use the explicit four-token list for saves. For controlled failure and success branches, document any situational modifiers and keep natural rolls separate.

### Check the recipient before applying damage

1. Target Twin B, then use Steel's longsword against Club via temporary targets. Confirm the attack card names Club and the GM target returns to Twin B.
2. On a hit, roll damage from that usage card. Inspect the damage preview **before Apply**. Check the token UUID as well as the name. If it points at Twin B, stop. Preserve the roll, verify neither HP changed and apply the same amount once to Club by UUID.
3. Repeat with an already-matching target, no target and a target changed during the dialog. For a save spell compare the native card's defender list with the final damage preview. Never assume all card types resolve targets identically.

## Record each probe

Before a write, record the expected rule, Concordium's interpretation, actor, targets and affected resources. Capture card IDs, die results, modifiers, audience and prompts during execution. Compare the card and source with fresh `inspect_actor`, `inspect_encounter` and selection reads. Recheck after asynchronous updates settle. On an unknown result reconcile the card and state before any new action. Use a separate roll or application only if no native follow-up already resolved it.

Score individual operations as **native** when confirmed end to end through MCP, **assisted** when the Foundry UI or a separate manual calculation was needed, **defect** for a verified incorrect result, **unsupported** for missing operations and **unverified** when evidence is insufficient. Separate system behavior from a Concordium defect. Record failures, including cases where the fallback worked.

## Run the encounter

| Round | Probes and acceptance criteria |
| --- | --- |
| 1 · Preparation | Select one creature and target a different one. Cast Bless with temporary targets. Check one slot, the concentration origin, recipients, a subsequent attack or save bonus and restoration of selection and targets. Cast Hex on one opponent. Check that an unrelated target does not receive its rider. Test temporary HP, including a smaller replacement and overflow. |
| 2 · Weapons | Execute Multiattack and inspect whether constituent attacks occurred. Resolve each missing attack separately. Compare one- and two-handed dice, normal, advantage, disadvantage and cancellation. Verify a critical using the natural die and actual damage formula. Check a qualified Sneak Attack and Hex rider separately. Fire adjacent and at range, count ammunition, then test exhaustion and exceptional range. Exercise Shield against a triggering attack and check AC before, during and at the next turn. |
| 3 · Area and defenses | Cast Fireball using the native template. Verify membership independently. Roll Dexterity saves against its DC until both outcomes are observed, recording additional trials separately. Use one damage roll. Halve on success, rounding down, then submit each applicable amount once to the native damage API. Verify resistance, immunity, vulnerability, unaffected controls and no duplicate application. Also test an odd amount and a second damage type. Split Magic Missile darts across two targets. |
| 4 · Disruption | Test concentration damage absorbed by temporary HP and damage reaching HP. Check for existing prompts, success, failure, removal and replacement. Apply Hold Person only on a failed Wisdom save and repeat at turn end. Track expiry and concentration independently. Cast Invisibility and test its ending trigger. Check a condition on only one twin. |
| 5 · Casualties | Reduce a character to exactly zero. Check unconsciousness, tracker state and a dedicated native death save on its turn. Test stabilization and recovery, including death counters. Upcast Cure Wounds, cross-check edition, dice, slot and HP cap. Drink a potion and inspect quantity. Check a scroll's actual cast activity, DC and expenditure. |
| 6 · Failure and recovery | Cancel a slot dialog, check resources and target restoration. Try an exhausted slot and empty ammunition. Check ambiguous activities and an explicit choice. Read the hidden combatant privately. Cross a round boundary forward and backward. Confirm that time travel does not silently undo HP or replay effects. |

## Tactical movement encounter

Run this as a **separate started combat**. Use an inactive 30 × 14 square scene, zero padding, 100 pixels and 5 feet per square. Keep the game paused for the GM. Select exactly one disposable token through MCP and move it with Foundry’s normal token controls. Leave Unconstrained Movement off. Never substitute coordinate edits or teleportation. Check positions via `read_document`, turn via `inspect_encounter` and resources via `inspect_actor`. Record the actual route, costs, prompts and rejected steps. Distinguish native enforcement from rules applied by the GM.

| Fixture | Start | Purpose |
| --- | --- | --- |
| Runner, friendly Spy, initiative 20 | (5, 6) | 30-foot walk, Cunning Action for Dash or Disengage |
| Sentry, hostile Veteran, initiative 19 | (9, 6) | 5-foot longsword reach, one reaction per refresh |
| Archer, friendly Scout, initiative 18 | (24, 6) | Equip a shortbow and five arrows, starting 75 feet away |
| Wall | (6, 5) to (6, 7) | Block movement and sight on the viewed level |
| Rubble | (3, 9) through (5, 9) | Add D&D5e Difficult Terrain, Rubble or Rocks, enabled for every disposition |

1. **Obstacle and melee.** Try one step east from Runner's start. Verify no displacement or cost on collision. Route south, three east and north to (8, 6). Count 25 feet. Check reach before and after approaching and make a legal melee attack. Move within reach, then stop before exiting.
2. **Opportunity attacks.** For a voluntary exit from a visible foe's reach, check whether Foundry prompts before departure. If manual, adjudicate one reaction at the last threatened square, verify no duplicate and verify the new position. Compare re-entry, moving within reach, a second exit before the foe's turn and a Disengage control. Track the reaction refresh separately.
3. **Budget and terrain.** From (6, 9) walk west through all three rubble squares. Expect 15 feet of displacement for 30 feet of movement. Probe one extra step on a disposable token. Check the native cost display, whether a limit is enforced and the next-turn reset. Compare an unobstructed route and Dash. Keep an independent ledger when Foundry supplies no counter.
4. **Range.** Have Archer move one square east to 80 feet, then another to 85. Check the card, mode and ammo at each boundary. Move back into normal range. Use a fresh turn or label additional shots as separate probes. For the regression encounter, compare explicit disadvantage, advantage and both together. Do not fire beyond maximum range.
5. **Controls.** Check that stationary actors and base sheets stayed unchanged. Verify the tracker, scene and GM target set after movement. Log incomplete UI or player-side checks separately.

### Repeat after an attack or movement change

Use a fresh scene of the same size with the same rubble. Give a Scout a shortbow and seven arrows. Place these unlinked tokens in initiative order from 20 down to 15.

| Token | Start | Role |
| --- | --- | --- |
| Steel | (8, 6) | Veteran with a versatile longsword |
| Club | (9, 6) | Hostile 2 × 2 Ogre occupying columns 9 and 10 |
| Bow | (26, 6) | Scout 80 feet from Club's nearest square |
| Twin A and Twin B | (8, 7) and (8, 5) | Hostile copies of one Gladiator, both named Twin |
| Runner | (6, 9) | Spy at the east edge of the rubble |

1. Repeat the [recipient checks](#check-the-recipient-before-applying-damage) against Club and Twin A with Twin B targeted. Compare the actual kept die, critical flag and handedness to the native damage formula. Read both Twins, Club and the base actors after Apply.
2. Test the shortbow at 80 feet, walk east to 85, then return to 80. Try normal, explicit disadvantage, both modifiers and explicit advantage as separate probes. Compare the live GM targets before and after damage with no target, two new targets and a change while the damage dialog is open. Check the arrow count after every shot. Skip damage on misses.
3. Verify the rubble cost and extra step. On Runner's next turn, check for cleared history. Add a wall at (6, 7) to (6, 9). Use Dash, walk from (2, 9) to (5, 8) via (2, 8) and try east. Verify the blocked step costs nothing. Detour via (5, 9), (6, 9), (6, 8) and (7, 8). Expect 45 feet total. Read `movement.recordedCost` on the selected token and verify its actual coordinates at each checkpoint.
4. On three successive turns walk Bow west 30, 30 and 15 feet to (11, 6). Verify the turn resets and fire adjacent with explicit disadvantage if applicable. Verify the miss or hit and final HP independently.

## Native combat controls

Use a disposable copy of a scene. Keep it inactive and out of player navigation. Confirm the walls, levels and token links match the original. Exercise the following cases from the GM session and check the intended audience independently on the player client.

1. Stage two unlinked tokens from one mage with two healing potions. Use a dagger on the other token, cast Magic Missile at second level and drink one potion. Check the native cards, target UUIDs, slot and quantity. Only the acting token should spend resources. Confirm that the base Actor and sibling keep theirs.
2. During a second spell dialog, clear the temporary target and close the dialog. Preserve the GM’s later selection. If the result is unknown, inspect the caster and card before retrying.
3. In a started combat, exercise the one-handed spear, Ray of Sickness, both Ice Knife save outcomes and a grapple followed by an escape. Compare attack and follow-up damage separately. Check status origin, persistence and expiry on the tracker and sheet. Allow native updates to settle before deciding a condition failed to clear.
4. Decline End Combat and confirm the encounter still exists. Accept only when ready to restore the fixtures.

## Inspect native saves

Compare the [sheet summary](../systems/dnd5e/sheet.ts) with the [native save buttons](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/activity/save.mjs#L51-L71) on D&D5e 6.1.2. Read defender choices from `save.ability` and the prepared number from `save.dc.value`. The [DC calculation and label](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/data/activity/save-data.mjs#L105-L123) can name the caster’s ability instead. Verify inspection leaves resources and conditions unchanged.

- Sacred Flame requires Dexterity even if Wisdom sets the spell DC.
- Ice Knife has a separate Dexterity save on Shard Explosion. A successful save prevents the explosion damage.
- Grapple/Shove permits Strength or Dexterity. Check both effect IDs and their `onSave` settings.

| Mechanism reviewed | Findings and limits |
| --- | --- |
| Standard Save Activities and compatible subtypes | Applies to owned spells, weapons, consumables and features on world actors or effective token actors. Read each activity separately. For fixed or formula DCs the native ability getter can fall back to the defender's first choice. Report a null DC ability in that case. Preserve all choices, the final number and any formula. Missing data stays unknown. |
| Damage and applied effects | D&D5e’s damage application reads the originating card’s successful outcome and the damage mode. `none`, `half` and `full` apply to that activity’s damage parts only. An effect’s `onSave` is independent. The summary reports the configured rules. It cannot establish that an effect was actually applied or that a condition still holds. |
| Independent actor saves | [Concordium](../systems/dnd5e/adapter.ts) calls `rollSavingThrow` with an explicit ability on the chosen actor. This preserves ordinary actor modifiers. It does not pass an activity target DC, additional roll bonus, source message or linked outcome. Use the native card for those. A manually posted roll cannot update that card’s damage multiplier or Legendary Resistance decision. |
| Inline references, requests and groups | D&D5e’s `enrichSave` reads structured activity fields or explicit inline arguments. Native group saves can create requests in chat. Concordium’s ordinary check requires an ability key on an individual sheet. It does not issue a group prompt, choose a controller or track responses. Text descriptions alone supply no verified choices or DC. |
| Concentration | The D&D5e HP update path can call `challengeConcentration` and whisper owners when damage warrants a check. The native [actor methods](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/actor/actor.mjs) account for the configured ability, concentration modifiers and damage DC. Concordium reads concentration but does not manage the prompt, roll or resulting break. Check for an existing prompt before taking any action. |
| Death saves | `rollDeathSave` checks eligibility, applies special results and can update the actor and chat card. A normal ability save cannot stand in for it. Native handling remains in Foundry. |
| Repeated saves and overrides | An ongoing effect can require a new save on a turn boundary. Effect inspection supplies origin and duration where available. It does not schedule or resolve repeat saves. Scroll creation, linked Cast activities, summoning and enchantments can override DCs on the effective item. In those cases compare the actual cast card with the prepared activity. Module-specific flows that lack a standard Save Activity need independent validation. |

**Regression coverage.** [Save tests](../tests/save-activities.mjs) exercise all six ability keys, single and multiple choices, spellcasting and explicit ability DCs, fixed and custom formulas, three success damage modes, per-effect settings, private DCs, roll bonuses, missing data, legacy choices and system isolation. [Compiled MCP coverage](../tests/native-play.mjs) checks the serialized summary on a token with both attack and save activities.

## Saving throws after retargeting

Run **Split Decision** in a started, inactive 24 × 16 test scene. Use unlinked tokens. Give the Mage Sacred Flame, Shatter and Hold Person from the revised spell pack. Use the spell's prepared DC. Place Caster at (6, 7), Twin A at (14, 7), Twin B at (9, 10), Soldier (Veteran) at (14, 8) and Brute (Ogre) at (15, 7). Both Twins are named Twin and share a Gladiator base. Select Caster and target Twin B. Keep the card in Targeted mode.

1. Use Sacred Flame on Twin A. Compare the original token, restored GM target, linked save and damage preview by UUID. Exercise a successful and a failed save. Compare rolling damage before and after the save. Wait for the final preview before applying anything. Repeat with a cleared GM target set.
2. Use Shatter on Twin A, Soldier and Brute. Isolate retargeting from template placement by using the explicit list. Obtain both outcomes and change GM targets again inside the damage dialog. Verify full and rounded half damage from one roll, then compare HP on the roster, sheets and excluded controls.
3. A linked save can reduce damage correctly while the native effect dialog still selects every original recipient. Cast Hold Person at third level on Twin A and Soldier. Establish opposite save results. Verify both the identity and checked state of every recipient, including after changing canvas targets. On disposable fixtures only, test the default selection against the expected effect recipients. For the safe control, clear the first effects by replacing concentration, verify removal, then uncheck the successful defender on the new spell card. Confirm only the failed defender gains paralysis and its origin matches the caster's concentration effect.
4. Record situational test modifiers separately. Check slot consumption, concentration, unchanged base sheets, the outside Twin and the final GM targets. Keep these checks distinct from player prompts, repeat saves and automatic template membership.

## Restore and report

End only the test combat with native confirmation. Inspect the empty tracker and surviving tokens. Clear test targets, return to the original GM view and level, restore selection, and delete only identified fixtures. Compare original counts and linked or unlinked controls. Account for chat, prompts and any persistent time changes. Never clear the chat log wholesale. Keep the run report private. Summarize unresolved limitations and next steps in the roadmap.
