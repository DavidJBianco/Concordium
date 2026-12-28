# How to create a game system adapter

[Architecture](../architecture.md) · [System design record](README.md) · [Compatibility decisions](compatibility.md)

Start with one GM question the core cannot answer. For example, a game might assign a keeper by drawing a colored counter from a shared bag. The GM needs to know who may draw, what remains and who can see the result. Modeling it as a generic die roll would lose the contents of the bag and the current offer.

Use the [adapter maturity model](maturity.md) to set a target for that workflow before choosing tools. Identify which decisions stay with the table and what evidence would show that the GM got the intended result.

## 1. Run the example

Use the [development prerequisites](../../CONTRIBUTING.md). From the repository root, run:

~~~sh
npm run build
node --test --test-name-pattern Bellkeepers tests/adapters.mjs
~~~

[The test](../../tests/adapters.mjs) builds a temporary checkout containing [Bellkeepers](../../tests/fixtures/bellkeepers). It connects two MCP clients to a simulated GM tab, draws a counter and transfers a private offer. It also checks that the production build excludes this fixture. The example requires no installed Bellkeepers game. Its `game.tower` object stands in for an actual system API.

## 2. Define the boundary

Record the exact, case-sensitive Foundry system ID, the Foundry and system versions you can exercise, the native operation, its permissions and its observable result. Inspect the system’s installed behavior before assuming that a sheet button is callable. Identify an existing core tool for each ordinary document step.

For a new bundled adapter, add these files under `systems/<system-id>/`. The [build script](../../scripts/build.mjs) discovers each directory and compiles both registries. Leave generated files in `dist/` alone.

| File | Export or content | Example |
| --- | --- | --- |
| `contract.ts` | Named export `contract` implementing [Contract](../../shared/systems.ts). Keep it safe to load on the server and in a browser. | [CoC7 contract](../../systems/CoC7/contract.ts) |
| `adapter.ts` | Named export `adapter` implementing [Adapter](../../module/adapters.ts). Keep native system calls on the GM side. | [CoC7 adapter](../../systems/CoC7/adapter.ts) |
| `guide.md` | Explain checks, consent, audiences, interruptions and manual fallbacks to the AI client. | [CoC7 guide](../../systems/CoC7/guide.md) |
| `skills/<name>/SKILL.md` (optional) | Add [system-specific procedures](create-a-skill.md) that clients can discover individually. | [Bellkeepers draw](../../tests/fixtures/bellkeepers/skills/draw-counter/SKILL.md) |

Use the exact system ID as the directory name and contract ID. The build accepts letters, digits, underscores and hyphens. Use NodeNext imports with `.js` extensions in TypeScript. Rebuild both packages when the contract, implementation or guide changes.

## 3. Start with an inspection

Read the [small fixture contract](../../tests/fixtures/bellkeepers/contract.js). Set `api: 2`, a package version, guide key, features, compatibility function and operations. Use namespaced IDs and a strict input schema. Define an output schema that excludes secrets and other players’ choices. Each operation declares a revision, audience, description and access mode. A named MCP alias via `tool` is optional.

Here is the first request in a fresh tower, using `query_system`. Replace the context placeholder with the value returned to this client by `describe_capabilities`.

~~~json
{
  "worldContext": "<current context>",
  "operation": "bellkeepers.inspect",
  "revision": 1,
  "input": { "keeper": "Ada" }
}
~~~

For the test’s two-counter bag, expect `remaining: 2`, state `revision: 0` and the available action `draw`. No color or ticket should be visible yet. The outer revision selects the operation schema. The state revision belongs to the game and changes after a draw.

## 4. Add one guarded write

After the GM chooses to draw, send `bellkeepers.draw` through `invoke_system` using the same operation revision and input `{"keeper":"Ada","revision":0}`. Use the current state revision returned by inspection in actual play.

Follow the [fixture implementation](../../tests/fixtures/bellkeepers/adapter.js) through `run`:

1. Serialize competing writes to the same resource. Re-read its state and check the supplied revision and `valid()` immediately before mutation, including after an asynchronous wait.
2. Use the system’s native method. Check current ownership, intended subject, audience and resource costs. A declared audience describes intent. The code must enforce it.
3. Report the new state and any pending decision. For Bellkeepers, the draw returns one remaining counter and a private ticket. The offer rotates the ticket. Only the intended recipient may accept the current offer.
4. On an interrupted draw, inspect before continuing. A second draw could consume another counter. Use `progress` for multi-step results and `eligibility` with `check` for a supported preflight. A preflight never authorizes a later write by itself.

## 5. Withhold unsupported operations

- Return `undefined` for unsupported versions. Use `provisional` for read-only inspection, `compatible` for a reviewed family and `verified` for exercised combinations. Document the evidence.
- Pair named contract `checks` with browser `probes`. Declare their `dependencies`, apply `requiresAny` to gate whole operations and use `capabilityFor` for input-dependent requirements. Missing probes or prerequisites must leave unrelated operations usable.
- Use `coreRestrictions` when a generic action would bypass the system’s rules. Bellkeepers disables ordinary initiative rolls. Register cleanup with `start(dispose)` for every hook and pending continuation. Never carry a ticket to a new world.
- Add guide examples for a normal action, an unavailable action and recovery. Include who decides and what the GM can check in Foundry.

## 6. Prove the integration

~~~sh
npm run package:module
node --test tests/adapters.mjs tests/adapter-hardening.mjs tests/world-switching.mjs
npm test
~~~

Add coverage for your system. Assert discovery and alias visibility through MCP, input and result validation, withheld writes, duplicate attempts, changed revisions, disconnects and core-only fallback. Include an unrelated adapter in switching tests. Keep purchased systems and world data outside Git.

For live verification, use a disposable world and the matching rebuilt module. Call `describe_capabilities` first. Run the action through MCP and check the actual document, card or resource independently. Verify player prompts and private results on an ordinary player client. Restore the fixture and record versions, outcomes and untested limits. See the [CoC7 live procedures](../../tests/live/coc7.mjs) and [switching harness](../../tests/live/switching.mjs).

Compare the demonstrated level with the target using the [assessment template](maturity.md#assessment-template). Record what still needs a native handoff or a separate test.
