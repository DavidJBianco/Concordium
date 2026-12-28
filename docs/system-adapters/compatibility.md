# Adapter compatibility and operation contracts

This is the current developer reference. For players and GMs, see [game systems and switching worlds](../usage.md#game-systems-and-switching-worlds). For authors, see [create an adapter](create-an-adapter.md) and [session binding](README.md#session-and-activation).

**Bridge protocol 5 · Adapter API 2 · Foundry 14.** Check the [bridge constant](../../shared/bridge-protocol.ts), [adapter types](../../shared/systems.ts) and [module manifest](../../module/module.json) when changing this contract. A bridge or environment mismatch prevents live operations. A missing adapter or a package fingerprint mismatch can leave core tools available. Offline advice remains available.

## Supported builds

Both peers select by exact system ID. These versions qualify for a native adapter only if the local API checks and individual operation requirements also pass.

| System ID | Reviewed versions | Provisional inspection |
| --- | --- | --- |
| [`dnd5e`](../../systems/dnd5e/compatibility.ts) | Foundry 14.367 or later in v14 with stable 6.0.x or 6.1.x. Stable 5.3.x has partial support. | Later stable 6.x minors |
| [`CoC7`](../../systems/CoC7/contract.ts) | 8.18 and 9.2 | Other numeric 8.x and 9.x releases recognized by the contract |
| [`dungeon-crawler-carl`](../../systems/dungeon-crawler-carl/contract.ts) | 2.0.0 | Other numeric 2.x.y releases |

Foundry 14.371 is the verified build for the [D&D combinations below](#dd-coverage), [CoC7 checks](../../agents/system-adapters/milestone-c.md) and [Carl procedures](../../agents/system-adapters/milestone-e.md). A verified pair can still have partial support. For example, D&D 5.3 withholds character review, setup and advancement, item activities and linked damage. Use the native sheet for those procedures. Unrecognized combinations, including Alien, rely on core operations when a GM tab can connect.

## Compatibility policy

Record Foundry build, system ID and version, adapter implementation and API version, bridge protocol, supported operation revisions and relevant settings independently. Editions, item provenance and optional rules may vary within one installation. Adapters own version parsing and disjoint ranges. Reject ambiguous mappings. Share readers and handlers across versions unless evidence calls for a variant. Do not assume all version strings follow semantic versioning.

| State | Decision |
| --- | --- |
| Verified | Exact combination exercised through MCP. Consult the [coverage table](#dd-coverage) for actions, settings and audiences exercised. This label covers the tested scenarios only. |
| Compatible | Within a declared, reviewed range, with matching schemas and successful non-mutating probes. Mark the untested combination. Allow writes only within an expressly supported write range. |
| Partial | Some verified or compatible operations remain. Disable failing ones with reasons, including missing content, settings, authority or native API. |
| Provisional | An unfamiliar release in a known family. Permit adapter inspection and core work. Withhold adapter writes, overrides and lifecycle hooks. |
| Core only | No bundled match, unknown incompatible release, required probe failure or unusable adapter. Keep verified core functions. Never guess by label or substitute another system. |
| Offline or bridge mismatch | No live operations. Preserve local help and permitted local work, explain how to reconnect or update. |

A prototype does not earn a verified label from source review. Start with narrow candidates from the [study](../../agents/system-adapters/study.md). On an upgrade, rerun the affected operation tests, including side effects, visibility and delayed outcomes. Never invoke a write as a compatibility probe.

## Runtime checks and limits

The [core policy](../../shared/core.ts) guards combat and status operations independently. An adapter can narrow those permissions. It cannot grant additional core access. Dependency checks, session identity and subject revisions must still hold after asynchronous checks. See [hardening](../../agents/system-adapters/hardening.md#runtime-contract) for the design rationale.

The GM tab reports the system and Foundry versions in authenticated confirmation. The [module](../../module/adapters.ts) and [server](../../server/negotiation.ts) intersect locally bundled contracts, version restrictions and probe results. The server can narrow an offer. World-supplied code and schemas are never loaded. The browser recomputes its profile and checks before dispatch. Changes invalidate the session. Reconnect and fetch a fresh `worldContext` before continuing.

- `adapter.tier` describes version evidence. `adapter.support` also reflects missing capabilities. `adapter.checks` records individual decisions and reasons. `adapter.operations` is the callable list. A passing API probe is insufficient to authorize a write.
- `adapter.guide` names the active primary guide. `adapter.skills` lists its [optional procedures](create-a-skill.md#build-and-discover) as ID and description pairs. A listed skill can still require manual steps or operations unavailable in this session.
- Ability, skill and save methods are independent. Losing one method preserves the other kinds. Losing typed damage preserves HP correction. Item fields require both adapter and item schema support. Copying an item without overrides remains a core operation.
- Activity checks include the actual owned item, activity, mode, ammunition, slot and exact scene tokens. Missing linked target support prevents attacks. Missing save support prevents the affected save activities. Sheet data can remain readable when a write is unavailable. Native dialogs and situational rulings still belong to the GM.
- Independent saves have no authority over a linked card. A confirmed attack leaves damage, reactions, saves and effect decisions with the GM. Refreshing compatibility never attempts an action to see whether it works.

## D&D coverage

The following results describe specific D&D operations originally tested under bridge protocol 4. [Hardening checks](../../agents/system-adapters/hardening.md#verification-and-stop-point) repeated the matrix under protocol 5. Consult the live operation list for later additions.

Ran the [Broken Watchtower scenario](../../tests/live/watchtower.mjs) on Node 24 with Foundry **14.371**, module **0.8.0.1**, product **0.8.0-dev build 1** and protocol **4**. Used the locally installed 6.1.2 and checked official release packages for [5.3.3](https://github.com/foundryvtt/dnd5e/releases/tag/release-5.3.3), [6.0.6](https://github.com/foundryvtt/dnd5e/releases/tag/release-6.0.6) and [6.1.0](https://github.com/foundryvtt/dnd5e/releases/tag/release-6.1.0). Source inspection showed that method names alone cannot establish target semantics.

| D&D5e | 2014 default | 2024 default | What passed |
| --- | --- | --- | --- |
| 5.3.3 | Partial | Partial | Core and independent operations. Activity dispatch refused and linked target feature absent. |
| 6.0.6 | Verified | Verified | Core, independent operations, attack, linked damage and save activity checks. |
| 6.1.0 | Verified | Verified | Same coverage as 6.0.6. |
| 6.1.2 | Verified | Verified | Same coverage plus manual linked saves and selective effect application in 2024. |

**Why 5.3 is partial.** In the initial 5.3.3 run a bow attack consumed ammunition and rolled, but the response lacked the expected per-target evidence. Exposing general activity use would also allow an attack through the native picker. Disable that route for the family. Preserve the explicit typed damage operation, which selects its own subject. For a later regression on a supported release, a targeted roll with missing or mismatched evidence returns `unknown` and retains the known steps.

**What the scenario establishes**

1. A separate GM and player join a fresh world. Pair a new profile, call discovery first, switch scenes, copy mixed-source equipment, retry encounter staging and roll initiative. Inspect two unlinked copies of a sentry, their base actor and a linked courier independently.
2. Compare native fire damage with adapter damage including temporary HP, heal the other token, reject a stale HP edit, reopen an edited Markdown page and undo an item edit after an intervening rename. Verify native values independently of tool replies.
3. On 6.x, shoot with temporary targets, confirm ammunition and target restoration, check private card visibility on the player, retarget and produce native linked damage. Apply once only on a hit with positive damage. Cast Hold Person at third level, confirm slot use and concentration, and verify independent saves leave linked saves and effects pending.
4. On 6.1.2 with the modern default, complete one failed and one successful linked save. Both defenders can remain selected. Deselect the successful defender on the card, apply the effect, and verify only the failed defender has it. This is still a manual safeguard.
5. Compare persisted actor, scene, combat, item, chat and world-setting data plus selection and targets before and after discovery, refresh, sheet reads and eligibility checks. Include both eligible and rejected subjects. No difference was observed.

**Reproduce locally.** The [harness](../../tests/live/harness.mjs) needs a licensed local Foundry 14 installation, a compatible Node runtime, the D&D5e system and Playwright with Chromium. It uses macOS defaults. Override `FOUNDRY_APP_PATH` with the app directory containing `main.js`, `FOUNDRY_DATA_PATH` with the root containing `Config` and `Data`, and `DND5E_PATH` with an extracted system directory. Set `PLAYWRIGHT_PATH` to an installed Playwright package and `CHROME_PATH` to a Chromium executable if needed. For archive checks set `TEST_MODULE_PATH` to the extracted module directory.

```sh
DND5E_EDITION=legacy npm run test:live
DND5E_EDITION=modern npm run test:live
```

Run sequentially per system release. The harness starts its own loopback process on an ephemeral port. It copies local license material, the module and system into temporary storage, creates a blank test world and deletes the temporary profile after the test. It accepts no hosted world address. No live world, campaign folder or installed system needs to be edited.

## Compatibility report

Open **Help & Troubleshooting → Technical details → Compatibility report**. **Run compatibility checks** requests fresh read-only discovery from the paired GM tab. If the active profile has changed, reconnect. **Copy report** writes just the report to the clipboard. The same text is returned by MCP as `compatibilityReport` and by local status under `bridge.compatibilityReport`.

The [formatter](../../server/compatibility.ts) uses build identifiers, protocol, numeric versions, a locally recognized system ID, an allowlisted rules label, the tested matrix, active operation names, selected active module IDs and versions, and check results. It excludes the world, origin, users, paths, context handles, credentials and game content. Review the report before sharing it. Keep the full discovery and CLI responses private. Concordium submits nothing automatically.

## Contract used by clients

Core retains subject and actor UUIDs, identity, inventory references and combat order. For example, the D&D adapter supplies `extensions.dnd5e` on actors, inventory rows, copied items, encounters and combatants. Read `inventory[0].extensions.dnd5e.activities`. If an interpretation fails, retain the core reference and report `extensionError`. The adapter owns the optional `give_actor_item.overrides` schema advertised as `adapter.itemOptions`. Both peers validate it.

A client can check a specific action without dispatching it. For example, after inspecting a sentry, use `query_system` with these arguments, substituting live identifiers and observed HP.

```json
{
  "worldContext": "<current context>",
  "operation": "dnd5e.set_actor_hp",
  "revision": 1,
  "eligibility": true,
  "input": { "subjectUuid": "Scene.example.Token.sentry", "expectedHP": 12, "hp": 7 }
}
```

Check `result.eligible` and `result.status`. Only `eligible` permits considering a subsequent action. For `ineligible`, read the reason. For `unknown`, inspect the subject. For `requires_decision`, consult the named decision maker before checking again. A malformed or unsupported request is an error. A successful eligibility query confirms only that the query ran. The check reserves nothing. To perform an authorized write, use the named action or `invoke_system` without the eligibility flag. The module rechecks the subject before invoking the handler.

System replies distinguish `delivery` from `execution.status` and the game-specific `result`. Discovery’s output schema describes that inner result. `execution.completedSteps` and `execution.remainingSteps` separate evidence from work left to do. When present, `execution.pendingSteps` identifies each decision maker, source UUID and instruction. Delivery can be confirmed even when the native outcome is unknown.

| Execution status | Meaning for the GM |
| --- | --- |
| `not_started` | Request rejected before work began. Review the blocker and refresh intent. |
| `complete` | The requested operation finished, including a check that returned ineligible. |
| `pending` | A card or roll is confirmed. Review remaining native decisions manually. |
| `partial` | Usage is known but a follow-up was skipped or unconfirmed. Check the existing card. |
| `unknown` | A material result is uncertain. Inspect chat, resources and recipients. Never infer that no action occurred. |

Inspect the original card for any advertised follow-up. Never automatically retry a dispatched write. Treat `retrySafe` only as evidence about side effects. It confers no authority. Core tools retain their existing reply shapes.
