# Coding agent references

Start with [AGENTS.md](../AGENTS.md) for repository rules and the [roadmap](../docs/roadmap.md) for current priorities. These notes explain implementation decisions and how to investigate regressions. Milestones describe the build at the time of the work. Check the [current compatibility guide](../docs/system-adapters/compatibility.md) before making support claims.

## Choose a reference

- **Change a bundled skill.** Check [GM decisions](skill-decisions.md) and the [gap analysis](skill-gaps.md) against the current [skills](../skills/).
- **Investigate movement or combat.** Use the [combat test plan](combat-test-plan.md) for recipient, timing and recovery checks.
- **Change an adapter.** Start with the [developer guide](../docs/system-adapters/create-an-adapter.md) and choose the relevant [acceptance scenarios](system-adapters/scenarios.md).
- **Assess an adapter.** Use [`$concordium-assess-adapter`](../.agents/skills/concordium-assess-adapter/SKILL.md) to evaluate one workflow, establish a baseline or compare systems against the [maturity model](../docs/system-adapters/maturity.md).
- **Prepare an adventure.** Read the [showcase brief and setup instructions](../showcases/README.md) for that game. Keep the saved opening separate from each playthrough.

## Adapter implementation history

| Area | Background and checks |
| --- | --- |
| Shared design | [System study](system-adapters/study.md), [extraction](system-adapters/milestone-b.md), [hardening](system-adapters/hardening.md) |
| D&D 5e | [Character review](system-adapters/character-review.md), [scene review](system-adapters/scene-review.md), [native advancement](system-adapters/native-advancement.md) |
| Call of Cthulhu | [Keeper procedures and player ownership](system-adapters/milestone-c.md) |
| World changes | [Switching and fallback](system-adapters/milestone-d.md) |
| Dungeon Crawler Carl | [Actions, rewards and progression](system-adapters/milestone-e.md) |
