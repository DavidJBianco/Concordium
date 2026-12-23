# Six rounds on Concordium 0.7.1

Ran the [combat test plan](combat-test-plan.md) on the hosted GM testing world using Foundry 14.371 and D&D5e 6.1.2. One GM and no players were online. A local stdio MCP client drove the installed module. Foundry's own UI supplied independent evidence and actions outside MCP. Only the GM viewed the inactive, non-navigation scene. The game remained paused while the tracker advanced.

**Highest priority.** A weapon damage preview pointed to the wrong creature after a correctly targeted attack. A second issue hid the shortbow's normal range. Both can lead to incorrect combat outcomes even with a successful activity result.

These were controlled probes in one started encounter. Some actions were repeated, performed out of initiative order or stopped at the roll. This run does not validate action economy, player permissions or autonomous turns.

## 1. Preparation and isolation

| Check | Result | Evidence |
| --- | --- | --- |
| Staging and control | Native | 14 combatants from 10 disposable actors. Fixed initiatives 22 through 9. The original scene, actors and party were excluded. Only Club was linked. |
| Bless | Assisted | Light spent one of four first-level slots and immediately concentrated. The usage card preserved Steel, Veil and Light. Their Blessed effects required **Apply**. Steel's Dexterity save then included 1d4. The previous Twin B target and three selected tokens were restored. |
| Hex | Assisted | Shade spent one first-level slot. The other mages retained four. Applied the Strength choice to Club. Its Strength check used two dice with disadvantage, its Strength save one. |
| Temporary HP | Native | Steel gained 7 temporary HP. Granting 3 left 7. Taking 11 slashing consumed 7 and reduced HP from 58 to 54. The world actor stayed at 58. |
| Identity | Native | Prone on Twin A left Twin B and the base Gladiator unaffected. Club's initial 3 piercing changed both its token and linked actor from 59 to 56. |

## 2. Weapons, riders and reactions

| Check | Result | Evidence |
| --- | --- | --- |
| Hex rider | Assisted | Fire Bolt hit Club with 19 vs AC 11. Applied 11 fire and 3 necrotic separately, leaving 42 HP. A hit on Twin B received only 16 fire. Target eligibility and the rider were handled manually. |
| Multiattack and Sneak Attack | Assisted | Veteran Multiattack posted a description without resolving swings. Separate one- and two-handed rolls totaled 20 and 21. Applied 6 and 12 slashing to Club. With Steel adjacent, Veil hit on 16 and dealt 6 piercing plus a separately resolved 7 Sneak Attack. Club reached 11. |
| Follow-up damage | **Defect in the workflow** | Steel had attacked Club with temporary targeting. After restoration, the native two-handed damage preview offered **Twin −12**. Did not click Apply. Confirmed HP was unchanged and used Club's UUID once. With Club already targeted, the preview correctly named Club. The initial attack was correctly routed. The follow-up was generated after MCP returned. |
| Advantage and disadvantage | Assisted | Explicit native advantage kept 4 and totaled 11 with Bless. Disadvantage kept 5 and totaled 12. The poisoned automatic attack showed a single d20. With both Poisoned and Invisible the total was 21, consistent with an ordinary roll, but cancellation was not independently established. Do not assume the system supplied all situational modifiers. |
| Critical and fumble | Assisted | An 8 total was a natural 1 marked as a fumble. A 20 total was a natural 12. A controlled critical from the one-handed damage dialog rolled 6 + 6 + 3. The two-handed formula was 1d10 + 3. See round six for a natural critical. MCP returned attack totals without natural dice or critical flags. |
| Bow | **Summary discrepancy** | The owned source and native card said 80/320 ft. The activity summary gave 320 for both value and long. A point-blank shot and an 85-foot shot each used just one d20, totaling 21 and 9 with Bless. No HP was applied for these range probes. Ammunition went from 2 to 1 to 0 on the token only. |
| Shield | Assisted | Used a triggering 13 against Mirror's AC 12. Casting spent a slot. Applying the native effect raised AC to 17. The immediate next-turn read and a later read still showed 17. It eventually returned to 12 with Shield suppressed and expired. Exact expiry timing remains unresolved. |

## 3. Area damage

Fireball spent one third-level slot. Concordium, the source and the native card agreed on Dexterity DC 14 and half damage on success. Grid coordinates and four explicit token targets established the test group. The native template preview appeared, but the browser could not place it precisely. Cancelled only the preview. Automatic area membership remains **unverified**.

**Assisted.** Used the native card's four linked saves, a single 8d6 roll of 26, and one Apply action. Verified the exact Twin UUID before applying. The linked result retained all four recipients even though the GM target had returned to Twin B.

| Target | Save | Expected damage | HP observed |
| --- | --- | --- | --- |
| Twin A | 12, failed | 26 | 112 → 86 |
| Ember | 4, failed | 13 after resistance | 65 → 52 |
| Coal | 19, passed | 0 after immunity | 102 → 102 |
| Dust | 15, passed | 13 doubled by vulnerability | 58 → 32 |
| Twin B | Outside | 0 | 96 → 96 |

**Native typed damage.** An additional 9 fire dealt 4 to Ember, then 5 piercing dealt 5. Coal ignored 9 fire. Dust took 10 from 5 fire. The two damage types were separate calls, so combined-packet behavior remains unverified.

**Assisted.** Mirror spent one first-level slot on Magic Missile. The activity did not distribute darts. Used a shared 1d4 + 1 roll of 3 and assigned two darts to Twin A and one to Twin B. HP became 80 and 93.

## 4. Concentration and timed effects

| Check | Result | Evidence |
| --- | --- | --- |
| Temporary HP only | Pass, assisted | Light took 5 piercing against 8 temporary HP. Regular HP stayed at 27. Foundry whispered one DC 10 challenge. The dedicated roll included Bless and totaled 14. This matches the [temporary HP rules](https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game#TemporaryHitPoints) and the [concentration trigger](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#Concentration). |
| Regular HP and failure | Assisted | Eight slashing consumed the last 3 temporary HP and 5 regular HP. The next prompted roll with disadvantage passed on 14. Two more damage triggered another prompt. A controlled −20 situational modifier produced −14. Bless remained until **Break Concentration**. Then all three effects disappeared and Steel's save lost the d4. No duplicate checks were made. |
| Replacement | Assisted | Invisibility opened a dialog identifying Hex. Accepting it removed the curse from Club, spent a second-level slot and started the new concentration. Applied Invisible to Shade from the card. |
| Ending Invisibility | Unsupported automation | Shade attacked with Fire Bolt for 19. Both Invisible and concentration persisted after the attack and turn advancement. Broke concentration from the token's Effects tab and confirmed removal. |
| Hold Person | Assisted | Arc spent one second-level slot. Twin B failed Wisdom DC 14 with 5 using a −15 test modifier. Applied Paralyzed through the native card. Twin A remained unaffected. No automatic repeat prompt appeared at the turn boundary. Manually repeated the linked save after advancing off Twin B, obtaining 35 with +15. Paralysis persisted until ending the single-target spell from Arc's sheet. |

## 5. Casualties and consumables

| Check | Result | Evidence |
| --- | --- | --- |
| Zero HP | Assisted | Pip went from 12 to 0. After settling, Bloodied was the only condition and the tracker did not mark defeat. Manually adding Unconscious also gave Incapacitated and Prone. Inspect the installed world's automation settings before assuming this is a bridge bug. |
| Death saves | Assisted | Used the character sheet on Pip's turn. A natural 10 succeeded. Two extra same-turn test rolls with +12 yielded 21 and 18. Foundry announced stability and reset both counters to zero. The character stayed unconscious at 0 HP. Zeroed counters alone cannot distinguish stable from newly dying. |
| Recovery | Assisted | The priest's legacy Cure Wounds used 2d8 + 3 at second level. One second-level slot was spent. The native 18 healing capped at 12. Unconscious and Incapacitated persisted until explicitly clearing Unconscious, leaving Prone. |
| Potion | Assisted | Steel's stack dropped from 2 to 1, the base stack remained 2. Native healing rolled 9 on 2d4 + 2 and capped at 58 from 54. |
| Scroll | Assisted | A generic first-level scroll had no activities. The bridge rejected it without spending it. Created a Sacred Flame scroll on Light via the sheet. It used a fixed DC 13 Dexterity with no source ability, 1d8 damage and no slot expenditure. The native card agreed. The original spell used the same numerical DC from Wisdom and 2d8. The scroll was consumed once. Twin A rolled 12 and took 2 radiant, leaving 78. A different numerical DC from the caster still needs a test. |

## 6. Failure paths and round boundaries

| Check | Result | Evidence |
| --- | --- | --- |
| Exhaustion | Native | The disabled zero-arrow option was rejected. A fifth-level Magic Missile exhausted Arc's single fifth-level slot. Another request was rejected before casting. |
| Cancellation | Native, conservative result | Closing a first-level Magic Missile dialog returned `unknown`. First-level slots stayed at four, the previous target returned and the chat count stayed at 64. No retry. |
| Activity selection | Assisted | Ice Knife offered Attack and Shard Explosion. Choosing Attack in the UI spent one slot and posted only a usage card. An independent explicit Attack request spent one more slot and returned 24, a natural 18. A used card alone cannot establish an attack roll. A DMG Unarmed Strike had only Attack, unlike the PHB variant tested earlier. |
| Natural critical | Assisted | Reused the attack button for 33 private advantage trials without more slots. A natural 14 plus 6 was an ordinary 20. A natural 20 plus 6 was marked critical. Foundry preselected 2d10 piercing. The roll of 7 reduced Club from 11 to 4 on token and linked actor. This isolated the attack component. No explosion was applied. |
| Scope and privacy | GM side only | Tracker and token both identified Secret as hidden. Never targeted Secret. All 103 run messages carried the whisper marker and belonged to the fixture scene. No player client was connected. |
| Turn order | Native | Checked every next-turn transition against the 14-entry initiative list. Crossed from round 6 turn 13 to round 7 turn 0 and back. HP, statuses and initiatives were unchanged. Earlier damage did not reverse. |

## Cleanup and regressions

The GM requested that all 103 private test messages be kept. End Combat returned `ended`. Verified the empty tracker and all 14 surviving tokens before removing the inactive test scene and ten test actors. Rechecked the original 37 actor UUIDs, nine scenes, no combats, the Warehouse 51 view and level, empty selection and targets, original roll mode, Actors sidebar and paused state. Rechecked the same 103 message IDs and whisper markers after cleanup. The deleted fixtures can no longer be used for follow-up actions on those cards. Combat turns advanced Foundry time. No clock rollback was attempted.

Added three [regression tests](../tests/native-play.mjs) covering same-name token routing during attack and target restoration, resource rejection before targeting, and cancellation of a multi-activity picker. All 97 tests passed. The separate damage preview after a roll is outside the simulated bridge. Keep that as a live regression until the follow-up operation is supported.

## What to test next

1. Guard the exact damage recipient when moving from an attack card to a later roll. Include identical names and intervening GM changes. Test the save-card path separately.
2. Expose ordinary and long weapon range, kept d20, critical and fumble flags, advantage mode and the actual rolled attack's identity. Compare the same inputs in the native dialog and automatic mode.
3. Link concentration, death and repeat-save prompts to their outcomes. Verify after updates settle and avoid duplicate saves or damage. Check Shield at a precisely observed turn start.
4. Repeat physical template placement and test observer visibility with a player. Include simultaneous mixed damage, intentional cancellation of advantage and disadvantage, and a scroll whose DC differs from the caster's.
