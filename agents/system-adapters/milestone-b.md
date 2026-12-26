# Milestone B review

Historical protocol 3 baseline. See [adapter compatibility](../../docs/system-adapters/compatibility.md) for the current protocol, support matrix, contracts and tests.

[Architecture](../../docs/system-adapters/README.md) · [Acceptance scenarios](scenarios.md) · [Roadmap](../../docs/roadmap.md#system-adapters)

**Review point.** The development build selects D&D5e in a supported world and offers core functions elsewhere. Call of Cthulhu has no implementation. Review the D&D workflows and support boundaries before starting the Keeper Rulebook review and proof of concept.

## What changed

The [shared contract](../../shared/systems.ts), [module lifecycle](../../module/adapters.ts), [MCP server](../../server/index.ts) and [D&D5e package](../../systems/dnd5e) replace the game-specific core dispatch. Native checks, HP correction, typed damage and activity use retain their tool names. The adapter supplies detailed sheets, combat enrichment, Item validation, HTML fallbacks, attack targeting and a [supplement](../../systems/dnd5e/guide.md) to the five common guides. The companion shows the system and adapter status in Help.

- Protocol 3 requires matching builds and a fresh `worldContext` for live calls. Existing campaign paths, storage configuration format, world module ID, placement keys and document flags are unchanged. There is no migration. Reselect the same campaign root if using a separate profile. Do not edit the same files or world concurrently.
- D&D5e supports exactly 6.0.6 and 6.1.2 on Foundry 14, subject to native method probes. Other releases stay core-only pending review. `legacy` and `modern` select 2014 and 2024 defaults. Document sources can differ or be absent.
- Native follow-ups remain manual. A creature's ordinary independent save never counts as the native linked save. A reported hit does not authorize applying damage. The GM must check effect eligibility and recipients on the card.

## Reproducible checks

On Node 24.24.0, `npm run package:module` built the ZIP. All 30 files matched the module directory byte for byte. `npm run test:companion` built the Swift app and passed lifecycle, settings and simulated storage checks. The complete Node suite passed 130 tests with no failures or skips. Run `npm test` for a fresh build and suite.

[Adapter tests](../../tests/adapters.mjs) cover exact ID and version matching, a partial probe, failed hook setup, cross-client and stale requests, old tool removal, unknown systems and invalid access modes. The test copies the build into a temporary checkout, adds [Bellkeepers](../../tests/fixtures/bellkeepers) and uses the same builder, compiled GM bridge and MCP server. F1–F4 cover a deterministic shared bag, private views, offer/accept tickets, discovery of a newly eligible action, a race over the last stone, interruption and replacement with reused IDs. Privacy here is a simulated per-keeper view through a GM client. The fixture is absent from production registries.

## Local Foundry evidence

Ran an isolated loopback copy of `foundrymcp-test` with Foundry 14.371, D&D5e 6.1.2, module 0.7.6 and server 0.2.0 on protocol 3. Installed the compiled module only into that copy, paired a private companion-server profile and called `describe_capabilities` first over stdio. Used separate agent-operated browser contexts for the GM and a disposable player. Checked native documents, cards, tracker, canvas and editor independently of MCP responses. No hosted server, shared campaign directory or original world was changed. Stopped the isolated process and removed the copy after testing.

| Case | Result on the final build |
| --- | --- |
| D1 · Patrol | Activated the test scene and confirmed both clients reached it. Staged one linked courier and two unlinked sentries. Retrying the same plan preserved all identities. Selected both sentries, rolled only their initiatives and kept the courier unrolled, reserve hidden outside combat and round at zero. |
| D2 · Private shot | A 2014 shortbow and arrows shared an inventory with a 2024 dagger and Hold Person under both defaults. Each private shot spent one arrow. The player could not read the cards or roll result. The player client could retain a masked roll element. Temporary targeting can still broadcast. The restored GM target was Loft. A separate native damage roll remained bound to Gate. Applied once after a confirmed hit. In the modern run Gate went from 7 to 2 and Loft remained at 6. |
| D3 · Ward | A third-level Hold Person spent one slot, left one concentration effect and retained two recorded targets after retargeting. No effect was applied while saves were pending. Test-only save bonuses forced a split and an all-success case. Independent MCP checks left the card pending. Native rolls linked to that usage card supplied the actual outcomes. Under the modern default, Loft passed with 46 and Gate failed with −22 against Wisdom DC 14. Both were still checked. Manually excluded Loft and confirmed a single Paralyzed effect with an origin on Gate. With the legacy default both passed and neither received the effect. The private usage card was unreadable to the player. |
| D4 · Damage and HP | Compared native application and MCP on reset fixtures. Eight fire damage consumed 3 temporary HP and left 7 of 12 regular HP. Setting a sibling directly to 4 preserved 3 temporary HP. Healing to 6 made the old correction fail. The base actor and courier stayed at 12 plus 3 temporary HP. |
| Editing | Reopened the native Markdown editor and checked the editable source. Applied an Item name and quantity preview, changed the name independently, then verified undo restored only quantity. |
| Interrupted use | Cancelling the native attack dialog left a usage card and an unconfirmed attack, restored targets and spent no arrow. Disconnecting the bridge during a second dialog returned an unconfirmed outcome. Cancelled the outstanding dialog and checked ammunition independently. No automatic retry. Target changes during usage are also covered by the simulated regression. |

## Limits for review

These checks establish the tested GM workflows on 6.1.2. They do not certify every spell, optional module combination, hosted environment, desktop tool-list refresh or 6.0.6 live behavior. Temporary target changes are visible even during private use. The successful-defender hazard remains native behavior and requires manual review. Session expiry blocks subsequent Concordium dispatch, but cannot recall a native action already underway. There is no automatic resolution.

Leave CoC7, the full real-system switch matrix, independent adapter distribution and installer work for later milestones. The supplied Keeper Rulebook is available when C is authorized.
