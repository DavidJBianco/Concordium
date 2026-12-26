# B.6 · Adapter hardening

[Architecture](../../docs/system-adapters/README.md) · [Current compatibility contract](../../docs/system-adapters/compatibility.md) · [Scenarios](scenarios.md) · [Roadmap](../../docs/roadmap.md#system-adapters)

This record covers the transition to protocol 5 before CoC7 and Carl were bundled. Version numbers and test results below describe that milestone.

Keep one module, companion and active adapter. Continue Foundry 14 only. Keep the D&D 14.367 minimum in its own policy. Preserve the restriction on 5.3 activities, provisional inspection on unfamiliar stable 6.x minors, manual resolution and existing campaign storage.

## Design

1. Compute the effective checks from version policy, native probes and declared dependencies. Apply the result to discovery, aliases, hooks, validation and diagnostics. Distinguish a missing API from a policy restriction.
2. Classify native and derived activities consistently in D&D inspection, eligibility, targeting and execution. Preserve evidence for uncertain results.
3. Await subject checks before returning eligibility or executing. Separate refusal, uncertainty and human decisions. Revalidate session and relevant document state after waits. Never reserve a resource during inspection.
4. Give Foundry core its own policy. Begin with combat and status operations. Allow a bundled adapter to narrow core availability without granting extra authority. Preserve core-only operation when safe.
5. Keep world launch, GM/player browsers, MCP and cleanup independent of system installation, settings and scenario expectations.
6. Describe pending steps with their decision maker and source. Do not introduce replay, automatic resolution or a continuation service.
7. Report selected active optional modules using a fixed allowlist. Presence alone establishes no conflict. Keep world data and private identifiers out of the report.
8. Test another Foundry 14 installation if locally available. No hosted work, distribution or CoC7 implementation.

## Runtime contract

**Bridge protocol 5, adapter API 2, D&D5e adapter 1.2.0.** Install both halves together. The change affects authenticated confirmation, eligibility and operation progress. The local and Foundry campaign directories, system settings, world flags and journal formats are unchanged. The previous [version matrix](../../docs/system-adapters/compatibility.md) remains the starting point for D&D family support.

### Core and effective permissions

The module checks Foundry's active document classes. The server applies its own copy of the [core policy](../../shared/core.ts) to those observations. A numeric generation 14 build is required for the guarded operations. The tested build is 14.371. An untested 14 build is compatible subject to its native checks. The D&D5e 14.367 floor applies only to that package.

| Operation | Required native capability | Adapter control |
| --- | --- | --- |
| `set_condition` | Actor status toggling | Can withhold generic binary toggles |
| `set_initiative` | Combat initiative editing | Can protect system-defined order |
| `combat.roll_initiative` | Native initiative rolls | Can require a game-specific procedure |
| Start, next turn, previous turn and end | Each respective native Combat method | Can restrict each action independently |

A contract's `coreRestrictions` maps guarded action IDs to local explanations. Both peers enforce restrictions. A replacement procedure must be separately advertised and explicitly requested. The shared `invoke_action` tool remains listed while any of its actions is usable. Clients must consult `actions` and `core.checks` for the specific action. Cached tool names confer no authority. Room for further core probes remains in areas such as journals, assets and canvas operations. B.6 does not assign a separate tier to every Foundry API.

The [shared resolver](../../shared/systems.ts) evaluates version policy, native probes and prerequisite checks until no more capabilities can be enabled. Missing dependencies and cycles stay disabled. Each peer computes the effective checks locally. A provisional release with matching native methods can still have **zero enabled adapter writes**. Use `adapter.checks` for availability and reasons. The GM module compares its current profile and core capabilities with the connection snapshot. Changes require fresh discovery after reconnection.

For D&D, attack details depend on activity use and the native target-card APIs. Linked damage depends on attack details and hook availability. Without a safe path, block attacks before spending ammunition. An unrelated activity can remain available. The [shared D&D classifier](../../systems/dnd5e/sheet.ts) recognizes both native types and derived activities through `isLike` where provided. A custom save must meet the same prerequisites as an ordinary save, including when selecting from multiple activities.

### Eligibility and outcomes

For operations advertising `eligibility`, send `query_system` with `eligibility: true` and the intended operation, revision and input. The query has its own answer under `result`. A successful query may report a refusal.

| `result.status` | Action |
| --- | --- |
| `eligible` | Confirm intent. A later write runs the check again. |
| `ineligible` | Read the reason, for example a changed subject or unavailable slot. |
| `unknown` | Eligibility could not be verified. Inspect the subject. |
| `requires_decision` | Consult the indicated `decisionMaker` and recheck. |

The [dispatcher](../../module/adapters.ts) awaits deferred checks. An asynchronous positive answer must supply a synchronous `current()` comparison of the exact references and revisions the adapter observed. It runs before dispatch under the same session. A refused or failed check never enters the handler. Disconnection during a sent write can still leave its outcome unknown. Handlers must check again after their own waits before further actions. There are no reservations or implicit retries.

`execution.pendingSteps` contains manual steps with an ID, decision maker, source UUID and instruction. For example, an attack review refers to the existing usage card. A save refers to the same card and its participants. Preserve the existing audience. Follow-ups are informational. They neither apply damage nor authorize an AI to act for a player.

- A known utility with no roll, effect or template can finish with `complete`. Ambiguous activities prompt card review. Missing attack evidence or uncertain target restoration produces `unknown`.
- For native damage, D&D can return the same actor after a cancelled operation and an entirely legitimate zero change. The adapter matches the native completion hook to the actor and invocation options, removes its temporary hook, and reads the actor again. `result.evidence` distinguishes `changed`, `no_change` and `unconfirmed`. Only the last requires investigation of an uncertain outcome. Never assume immunity or cancellation solely from unchanged HP.

### Diagnostics and privacy

`core.modules` and the [copyable compatibility report](../../server/compatibility.ts) include only active modules on a local allowlist. Core recognizes `dice-so-nice`. The D&D5e contract adds `midi-qol`, `dae`, `dfreds-convenient-effects` and `tidy5e-sheet`. Numeric versions are retained. Unrecognized version strings become `unknown`. Private titles, world identifiers and the general module inventory are excluded. A listed module is a troubleshooting clue. Check whether automation already acted before any manual follow-up. No conflict is inferred solely from installation.

### Repeating the checks

The [common harness](../../tests/live/harness.mjs) accepts a fixture with a system ID, optional installation directory and system settings. It starts a blank loopback world, pairs a GM, performs discovery, supplies the clients and returns full MCP envelopes. The [D&D5e fixture](../../tests/live/dnd5e.mjs) supplies the edition, seed and independent HP reader. The [Watchtower scenario](../../tests/live/watchtower.mjs) owns game-specific assertions. Use the [local setup instructions](../../docs/system-adapters/compatibility.md#dd-coverage). To run a different local Foundry build, set `FOUNDRY_APP_PATH` to the directory containing its `main.js` and `package.json`. Run the scenarios sequentially.

## Verification and stop point

**Local development build only.** Product 0.8.0-dev build 1, module 0.8.0.1, Node 24.24.0. Protocol 5 distinguishes this checkout from the B.5 build. No release number was allocated for distribution.

- `npm test` passed all 145 tests without skips. The compiled module and MCP tests cover missing methods and dependent features, malformed or cyclic prerequisites, stale world and revision checks, human decisions, custom attack and save types, complete utilities, partial work, and allowlisted diagnostics. The isolated Bellkeepers build suppressed native initiative rolls, editing and condition toggles while leaving other actions available.
- `npm run package:module` produced 31 ZIP entries. Checked archive integrity and compared every file against both the build and the extracted module used for testing. The fictional system was excluded.
- `npm run test:companion` passed for the macOS development app. Checked the CLI and MCP report agreement live, with separate fixture tests for optional module version filtering and clipboard copying.

| Local Foundry 14.371 | 2014 | 2024 |
| --- | --- | --- |
| D&D5e 5.3.3 | Passed, restricted activities | Passed, restricted activities |
| D&D5e 6.0.6 | Passed | Passed |
| D&D5e 6.1.0 | Passed | Passed |
| D&D5e 6.1.2 | Passed | Passed |

All eight runs installed the extracted ZIP in separate temporary worlds. Tests used the local 6.1.2 installation as a source and SHA-256 checked release archives for the other versions. Repeated the [B.5 scenario coverage](../../docs/system-adapters/compatibility.md) with separate GM and player clients. Also set initiative and verified the native combatant, toggled prone on only one unlinked sentry, verified a full-health heal with no change, cancelled damage through a native pre-application hook and verified unchanged HP independently. On 6.x the manual review and linked save steps pointed to the actual cards. The 6.1.2 modern run also verified manual effect application after removing the successful defender.

**Limits.** Only one local Foundry 14 build was available. Other core builds and optional module combinations were simulated. No real third-party module interoperability, hosted play, desktop client catalog refresh, clean external installation or upgrade was claimed. The UI buttons themselves were not manually exercised. Run the same scenario against a second local Foundry 14 installation when available. The B.6 review precedes any CoC7 work.
