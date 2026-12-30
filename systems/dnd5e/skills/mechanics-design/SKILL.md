---
name: mechanics-design
description: Plan D&D 5e checks, DCs, success chances and combat XP budgets under 2014 or 2024 rules.
---

# D&D 5e mechanics design

Use with `mechanics-design` and `dnd5e` for GM preparation. Stay offline for supplied scenarios. For live inspection confirm the adapter profile and the actual actors’ and items’ rules. Mixed content is possible. Determine which edition governs encounter building separately. If unresolved, label alternatives or ask. Keep ordinary rolls in the primary guide.

## Choose the test

- Call for an ability check for meaningful uncertainty. A save resists an effect. Use any DC specified by the action, equipment, trap, spell or other source first. For GM judgments, typical very easy through nearly impossible tasks use 5, 10, 15, 20, 25 and 30. Explain the fiction behind the choice. Never apply the optional `dnd5e.skill-challenges` house procedure to ordinary checks.
- Establish what is observable without a roll. Compare applicable passive Perception with a detection threshold. Distinguish noticing something concealed (Wisdom, Perception) from deducing how it works (Intelligence, Investigation). In 2024 consider Search versus Study. For Influence, willingness can settle a request without dice. For hesitation the default DC is the greater of 15 and the creature’s Intelligence score. Check attitude and approach.
- **Listed Lock.** Under 2014 rules picking it requires proficiency with thieves’ tools and a DC 15 Dexterity check. Under 2024 rules use Thieves’ Tools and DC 15 Dexterity (Sleight of Hand). When both skill and tool proficiencies apply in 2024, grant Advantage. Apply proficiency once, respecting Expertise. Verify equipment and special features before estimating odds.

For an ordinary d20 check with fixed total bonus B and target T, clamp (21 + B − T) / 20 to [0,1] for success p. Advantage gives 1 − (1 − p)² and Disadvantage gives p². Opposite sources cancel. A natural 1 or 20 alone does not decide an ordinary ability check. Account separately for minimum die results, variable bonuses and rerolls. A DC 15 check at +4 succeeds 50% normally or 75% with Advantage. Passive comparisons have no fresh die roll.

## Assess combat

Use actual participating PCs, levels, relevant monster stat blocks and their XP. Show the arithmetic and identify missing inputs. These are per-character XP values. Read only the applicable edition's columns.

| Level | 2024 Low / Moderate / High | 2014 Easy / Medium / Hard / Deadly |
| --- | --- | --- |
| 1 | 50 / 75 / 100 | 25 / 50 / 75 / 100 |
| 2 | 100 / 150 / 200 | 50 / 100 / 150 / 200 |
| 3 | 150 / 225 / 400 | 75 / 150 / 225 / 400 |
| 4 | 250 / 375 / 500 | 125 / 250 / 375 / 500 |
| 5 | 500 / 750 / 1100 | 250 / 500 / 750 / 1100 |
| 6 | 600 / 1000 / 1400 | 300 / 600 / 900 / 1400 |
| 7 | 750 / 1300 / 1700 | 350 / 750 / 1100 / 1700 |
| 8 | 1000 / 1700 / 2100 | 450 / 900 / 1400 / 2100 |
| 9 | 1300 / 2000 / 2600 | 550 / 1100 / 1600 / 2400 |
| 10 | 1600 / 2300 / 3100 | 600 / 1200 / 1900 / 2800 |
| 11 | 1900 / 2900 / 4100 | 800 / 1600 / 2400 / 3600 |
| 12 | 2200 / 3700 / 4700 | 1000 / 2000 / 3000 / 4500 |
| 13 | 2600 / 4200 / 5400 | 1100 / 2200 / 3400 / 5100 |
| 14 | 2900 / 4900 / 6200 | 1250 / 2500 / 3800 / 5700 |
| 15 | 3300 / 5400 / 7800 | 1400 / 2800 / 4300 / 6400 |
| 16 | 3800 / 6100 / 9800 | 1600 / 3200 / 4800 / 7200 |
| 17 | 4500 / 7200 / 11700 | 2000 / 3900 / 5900 / 8800 |
| 18 | 5000 / 8700 / 14200 | 2100 / 4200 / 6300 / 9500 |
| 19 | 5500 / 10700 / 17200 | 2400 / 4900 / 7300 / 10900 |
| 20 | 6400 / 13200 / 22000 | 2800 / 5700 / 8500 / 12700 |

- **2024.** Choose a difficulty and total its budgets across the group. Spend up to that budget using raw monster XP without count multipliers. Report where an existing encounter falls relative to the budgets. Four level 5 PCs have 3000 XP for Moderate.
- **2014.** Sum each threshold across the party. Add monster XP and adjust for the number contributing materially to the fight. For 1, 2, 3–6, 7–10, 11–14 or 15+ monsters respectively multiply by 1, 1.5, 2, 2.5, 3 or 4. Shift up one step for fewer than three PCs (maximum 5), down one for six or more (minimum 0.5). Use the highest threshold reached, flag below Easy, and keep adjusted XP separate from awards. Assess distinct waves separately.

Check numbers of actions, synergy, defenses the party cannot bypass, disabling effects, single-hit lethality and terrain. Compare likely resource demands with actual opportunities for short and long rests, especially between waves. Do not turn an XP category into a win probability.

References: Wizards of the Coast, SRD 5.2.1 pp. 6–9, 93–94, 98, 184–189, 202–203 and Basic Rules (2014), chapters 5, 7 and 13. See project credits for attribution.
