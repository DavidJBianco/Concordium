---
name: mechanics-design
description: Plan Dungeon Crawler Carl checks, Floor difficulties, success odds, Mob groups and Boss danger.
---

# Dungeon Crawler Carl mechanics design

Use with `mechanics-design` and `dungeon-crawler-carl` for private planning. Use supplied facts offline. For authorized inspection confirm the current Floor, effective Stat Mods, trained Skills, ranks, gear and relevant resources. Distinguish Floor number F from crawler and Mob levels.

## Choose the check

Ask what failure costs. Consider skipping a repeatable check when attempts have no interesting consequence. Follow the actual Skill, spell or adversary entry first. If the Floor is unknown give the expression and ask for F when needed.

- A raw **Stat Check** normally targets 10 + F and uses only the Stat Mod before situational modifiers. No Help or Skill Ranks.
- An **unopposed Skill Check** typically targets 10 + 2F. For opposition use 10 + F + the relevant defending Stat Mod or the specified substitute. Only the crawler rolls. Use the Mob’s actual attack or Evade value for combat when provided.
- Add Stat Mod, applicable Skill Ranks and eligible adjustments once. An untrained eligible active Skill uses Disadvantage and no ranks. Verify rank-zero entries. Passive Skills require no roll and an unknown spell ordinarily needs a scroll.
- **Lockpicking** uses Dexterity. A normal lock on Floor 3 takes three minutes at Difficulty 16 before upgrades. Missing proper tools imposes Disadvantage unless the lock is crude or Rank 15 removes that penalty. Rank 5 avoids noise and traces, Rank 10 halves time. A complex lock may be harder. A named antagonist’s lock may instead use Intelligence opposition.

## Estimate outcomes

For a fixed total bonus B count the winning d20 faces. A natural 20 succeeds and a natural 1 fails. Otherwise meet or beat Difficulty. Divide by 20 for p. At Difficulty 16 with +5, faces 11–20 succeed (50%). Cancel opposing sources of Advantage and Disadvantage one for one. A remaining advantage gives 1 − (1 − p)², disadvantage gives p², with only one extra die. Distinguish a Mob’s static adjustments from a crawler’s dice.

For graded stakes count the actual kept faces by result. Critical dice take precedence. A margin of at least 10 above target is Amazing, a miss by 1–2 is Near and a miss by 10 or more is Major. For escalating information thresholds compare the same total against each tier. For a party check each rolls without Help, at least half must succeed, and Amazing or better and Major or worse can convert another member’s result. Include these conversions before quoting group odds or limit estimates to individuals. Keep AI Favor and ally decisions separate. A Major or Critical failure prevents a same-scene retry of the Skill.

## Assess the pressure

For ordinary groups on an appropriate Floor start with Table 49. For 2–7 crawlers use roughly half as many Mobs for Weak, equal numbers for Moderate, one and a half times for Strong (round fractions up) and at least double for Overwhelming. Four crawlers give benchmarks of 2, 4, 6 and 8+ Mobs. Outside that party range flag extrapolation. Account for actual levels, attacks, debuffs, defensive slots, terrain and tactics. Check Boss tier, actions, Health Bar and supporting Mobs separately. One Boss can pose more danger than many ordinary Mobs.

Compare plausible paths through the Floor. Consider healing, Mana, remaining AI Favor, cooldowns, movement, trap delays and time to collapse. Estimate whether failure still leaves time for recovery or escape. Flag forced dead ends and offer help before adding a cost or changing the fiction.

References: Renegade Game Studios, Dungeon Crawler Carl Roleplaying Game Core Rulebook pp. 58–63, 173, 195, 254, 268 and 271.
