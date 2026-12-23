# Tactical movement and attack verification

**Five hits, five correct damage previews and five matching HP changes on 0.7.2.** The prior [wrong-recipient case](combat-071-results.md#2-weapons-riders-and-reactions) passed with a different creature targeted. The system also recorded terrain costs and collisions correctly. The GM still had to adjudicate the walking limit, opportunity attacks and situational roll modifiers.

Ran two [five-round encounters](combat-test-plan.md#tactical-movement-encounter) in the hosted GM testing world on Foundry 14.371 and D&D5e 6.1.2. Only the GM was connected. Both scenes were inactive and omitted from navigation. The game stayed paused. The local stdio MCP client staged and started each encounter, checked turns, selected tokens, used activities and read state. Foundry's GM controls handled movement, region behavior, damage dialogs and combat confirmation. Unconstrained Movement stayed off. No coordinate edits simulated a walk. Extra shots and over-budget steps were controlled probes.

## The Breach on 0.7.1

| Round | Observation |
| --- | --- |
| 1 | Runner started at (5, 6). A south-and-back control used 10 feet. The east wall stopped the direct approach. Going south and three squares east reached (8, 7) at 30 feet. The melee attack missed on 7. A further north step to (8, 6) succeeded at 35 feet by hand count. |
| 1 | Archer moved from 75 to 80 and then 85 feet from Sentry. The shortbow card showed 80/320 ft, the old activity summary 320/320. Attacks totaled 14 and 5, spending two arrows. The long shot showed a single natural 1. |
| 2 | Before Runner left reach, Sentry used a longsword reaction. The native attack totaled 13 against AC 12. A separate damage roll gave 7 slashing. Native damage reduced Runner from 27 to 20. Two exits and re-entries before Sentry's next turn produced no automatic reaction prompt or duplicate damage. Archer returned to 75 feet. |
| 3 | Runner used Cunning Action to Disengage and walked 25 feet to (6, 9). HP stayed at 20. Neither exit case produced an automatic prompt, so this does not establish automatic Disengage enforcement. |
| 4 | Runner crossed three rubble squares to (3, 9), then reached (2, 9). The old build could confirm displacement but had no recorded cost readout. |
| 5 | Runner used Dash and walked 40 feet to (9, 8). The earlier overrun makes it impossible to infer that Dash enabled this movement. |

## Crossfire on 0.7.2

Backed up the previous module and verified all 24 files against its ZIP. With the world at Setup, replaced the five changed files via WebDAV and compared the complete installation with the package. Confirmed the connected GM module version and `attack_details` before starting. All 104 automated tests passed. The rebuilt module matched the installed ZIP.

### Damage recipients and attack interpretation

Compared the attack and damage card token UUIDs before each Apply. Checked the token sheet and encounter roster independently afterward. Both Twins had identical displayed names and shared one base actor. Club had AC 11 and the Twins had AC 16.

| Attack and GM targeting | Kept d20 and total | Native result |
| --- | --- | --- |
| Two-handed longsword against Club, Twin B restored | Advantage, 20 → 25 | Critical, 2d10 + 3. Club 59 → 44. |
| One-handed longsword against Twin A, Twin B restored | Advantage, 20 → 25 | Critical, 2d8 + 3. Twin A 112 → 96. Twin B stayed at 112. |
| Shortbow at 80 feet, empty targets restored | Normal, 10 → 14 | Club 44 → 39. |
| Shortbow at 85 feet, both Twins targeted after the attack | Disadvantage, 11 → 15 | Club 39 → 32. Both Twins remained targeted. |
| Shortbow at 85 feet, both modifiers supplied | Normal, 1 → 5 | One die, fumble and miss. Club stayed at 32. |
| Shortbow back at 80 feet, Club already targeted, switched to Runner during the damage dialog | Advantage, 8 → 12 | Club 32 → 27 and Bloodied. Runner stayed at 27 and remained targeted. |
| Shortbow adjacent on round five, Club already targeted | Disadvantage, 6 → 10 | Miss. Club stayed at 27. |

Longsword reach was 5 feet and the shortbow summary matched the card at 80/320 feet. The Scout's token spent five arrows, going from seven to two. Its base still had seven. The base Ogre and Gladiator retained 59 and 112 HP. Attack rolls and damage cards were separate. The GM clicked Apply once per confirmed hit. No automatic damage or extra application was observed.

### Recorded movement

- **Round one.** Bow moved east and west between 80 and 85 feet. Recorded walking cost went from 5 to 10 feet. Runner walked from (6, 9) to (3, 9) through three squares of D&D5e Rubble or Rocks. A 15-foot displacement cost 30 feet. One more open square cost 5, bringing the total to 35 despite a 30-foot walk.
- **Round two.** Both tokens had cleared history on their next turns. Runner used Dash, walked 20 feet to (5, 8), then tried to move through a wall. The position and 20-foot cost held. The detour south through one rubble square, east, north and east ended at (7, 8) for 45 feet total. A missed keyboard step was caught by reading coordinates before completing the route.
- **Rounds three through five.** Bow approached the nearest square of the 2 × 2 Ogre from (26, 6). The successive endpoints were (20, 6), (14, 6) and (11, 6). Costs were 30, 30 and 15 feet, with cleared history on each new turn. The final shot was adjacent.

## Movement and attack test boundaries

The fix follows the latest linked attack on a targeted Concordium usage card. Unrelated damage, old cards, saves and missing attack associations need independent recipient checks. No duplicate-click protection was established. A stale member of a multi-target attack, the activity picker and a noncritical total of 20 were tested in the automated suite. Player visibility and player movement limits were unverified.

Ended each encounter and checked the empty tracker. Returned to Warehouse 51 with the original level, selection, targets and roll mode. Removed only the test scenes and imported actors. The original 37 actors and nine scenes remained. Retained 10 private messages from The Breach and 20 from Crossfire. Did not rewind world time advanced by combat turns.

## Split Decision on 0.7.2

Ran a separate [six-round save test](combat-test-plan.md#saving-throws-after-retargeting) through the hosted GM connection and native D&D5e 6.1.2 cards. Only the GM was online. Concordium supplied temporary token UUIDs and restored the original targets. Foundry resolved the linked saves, damage and effects. Compared the cards with fresh sheet and tracker reads. All saves used DC 14. The ±20 situational modifiers below were controlled inputs.

| Round | Spell and linked outcomes | Result |
| --- | --- | --- |
| 1 | Sacred Flame, Twin A Dexterity 21 | Twin B was targeted again. The 10 radiant preview showed zero on Twin A. Both stayed at 112 HP. |
| 2 | Sacred Flame, Twin A Dexterity −2 with −20 | Changed GM targets to Twin B and Soldier. Rolled 10 before the save and applied once after failure. Only Twin A changed, 112 → 102. |
| 3 | Shatter, Constitution 7 for Twin A, 16 for Soldier and 9 for Brute | Retargeted Twin B and Caster inside the damage dialog. The same 11 thunder roll reduced Twin A 102 → 91, Soldier 58 → 53 and Brute 59 → 48. Neither new target lost HP. Used explicit defenders with template placement off. |
| 4 | Third-level Hold Person, Wisdom 16 for Twin A and −16 for Soldier with −20 | **Incorrect effect on the successful defender.** With the default checkmarks, native Apply paralyzed both original defenders. Twin B stayed clear. Both effects pointed to the caster's concentration. |
| 5 | Replaced concentration with another third-level Hold Person. Wisdom 13 for Twin A and 24 for Soldier with +20 | Both previous effects cleared. Both recipients were checked again. Unchecked Soldier on the usage card, then targeted Soldier and Twin B on the canvas. Apply paralyzed only Twin A. The origin matched the new concentration effect. |
| 6 | Sacred Flame, Soldier Dexterity 24 with +20 | With no canvas targets the existing preview changed from −9 to zero on success. Soldier stayed at 53 HP. |

**Why the effect differed from damage.** D&D5e 6.1.2's `effect-application.mjs` obtains the recipients from `recorded-targets.mjs` and applies checked effects to checked recipients. In these casts a successful save left the recipient checked even though the activity reported `onSave: false`. Concordium's attack hook did not intervene in these save activities. A GM changing canvas targets did not change the recorded defenders. Check the spell card's recipients separately for each effect. A damage preview can also show full damage while a save is still pending.

The caster spent one second-level and two third-level slots. The original actors retained their HP, slots and statuses. Twin B finished at 112 HP without effects. Ended combat, removed the disposable scene and four actors, and confirmed all 37 original actors, nine scenes, empty tracker, GM view, level, selection, targets and chat mode. Retained 20 private messages. Combat time was not rewound.
