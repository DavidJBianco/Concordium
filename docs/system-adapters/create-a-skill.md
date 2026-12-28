# Create a system-specific skill

Use a skill for a GM procedure that belongs to one game. Keep the adapter’s essential rules and handoffs in `guide.md`. Add a separate skill when the assistant should load the procedure only for certain requests. Each adapter can have any number of these skills, including none.

For cross-system procedures use [shared skill discovery](../architecture.md#selective-skill-loading). Start with a GM request and a [maturity target](maturity.md#choose-the-workflow-and-target). A planning skill can work entirely from the GM’s instructions. For live play, combine existing tools and identify decisions that stay at the table. If the procedure needs a missing Foundry operation, follow the [adapter guide](create-an-adapter.md).

## Write one Markdown file

Create `systems/<system-id>/skills/<name>/SKILL.md` in the source checkout. Use the exact Foundry system ID, including case. The [D&D skill challenge guide](../../systems/dnd5e/skills/skill-challenges/SKILL.md) has the ID `dnd5e.skill-challenges` and works alongside the primary `dnd5e` guide.

Here is a complete example for the [Bellkeepers test adapter](../../tests/fixtures/bellkeepers/skills/draw-counter/SKILL.md).

```markdown
---
name: draw-counter
description: >
  Draw a tower counter and
  check who can see its color.
---

# Draw a counter

Read the tower with the primary Bellkeepers guide. Verify the keeper can draw.
Use the observed revision for one authorized draw. Inspect the same keeper
after an interruption. Keep the ticket and color private.
```

- Start with YAML front matter containing exactly `name` and `description`. Match the folder name using lowercase ASCII letters and digits with single hyphens between words. The build adds the system prefix. Different systems may reuse a local name.
- Describe when to load the skill in terms a GM would use. A folded description like the example appears on one line in discovery. The assistant uses the description to select a procedure.
- Give the skill a nonempty, self-contained Markdown body. Reference other guides by their MCP IDs. The client receives the file as written and cannot follow links into the developer checkout.
- Explain when the procedure applies, including optional or house rules. Preserve the GM’s choice of rules. For advice only, stay offline. For live actions, identify prerequisites, the decision maker, the audience, how to check the result and how to recover after interruption. See the [recipe template](review-template.md#recipe-for-a-skill).
- Use original, distributable text and fictional examples. Keep campaign notes and rulebooks out of the checkout. Credit outside sources in [CREDITS.md](../../CREDITS.md).

## Build and discover

Run the [development checks](../desktop-checks.md#build-and-test) from the repository root.

```sh
npm run build
node --test tests/adapter-skills.mjs tests/adapters.mjs tests/auto-start.mjs
```

The [builder](../../scripts/adapter-sources.mjs) discovers the files automatically. No per-skill registration or TypeScript edit is needed. It rejects invalid names, missing files, malformed headers, duplicate IDs and symlinks. The server embeds the skill text. Both builds include the adapter fingerprint, so a skill edit requires matching builds. Follow the [checkout instructions](../desktop-checks.md#run-from-a-checkout) to refresh the module and restart the companion and AI client. Installed apps use the guides built into that release.

| Where to look | What to expect |
| --- | --- |
| MCP instructions and `get_skill` | The offline catalog includes the primary guide and each optional skill with its full ID and description. Read the example with `get_skill` and `{"skill":"bellkeepers.draw-counter"}` in the fixture build. |
| MCP resources | The same Markdown is available at `concordium://skills/concordium-bellkeepers.draw-counter/SKILL.md` in that build. |
| `describe_capabilities` | `adapter.guide` identifies the primary guide. `adapter.skills` lists only the active adapter’s optional `id` and `description` pairs. An adapter without skills or a core-only session returns an empty list. |

The offline catalog stays available across world changes. For live requests, refresh capabilities, read the primary guide and select relevant entries from the current `adapter.skills`. Check `adapter.operations` and the current `worldContext` before acting. Reading a skill from any system grants no authority and never changes the active adapter.

## Check the result

1. Without a connected world, compare the tool and resource responses with your source. Check that the description distinguishes this workflow from ordinary requests for the primary guide.
2. In a disposable matching world, verify the ID and description in live discovery. Exercise the intended request and one exception. Check any player-visible claim with a player client.
3. Switch the same client to an unrelated system. Confirm the skill disappears from live recommendations and remains available for explicit offline advice. Check that the old world context cannot perform an action.
4. Use a [fresh conversation](../desktop-checks.md#guide-selection-check) to test automatic selection separately. Try one request that should use the skill and one that should skip it. Record which guides the client actually read.

The [Bellkeepers regression](../../tests/adapters.mjs) builds a temporary checkout with two skills, checks both MCP transports and switches systems. The fixture stays out of production builds.
