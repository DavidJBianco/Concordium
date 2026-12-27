# Milestone E · Dungeon Crawler Carl

[Roadmap](../../docs/roadmap.md#system-adapters) · [Rulebook and system comparison](study.md#dungeon-crawler-carl--linked-records-and-compound-writes) · [GM guide](../../systems/dungeon-crawler-carl/guide.md) · [Authoring brief](../../showcases/prize/brief.md)

## Integration and scope

The D baseline fast-forwarded into dev at `def5199`. E branches from that point. The exact system ID is `dungeon-crawler-carl`. The existing build discovers its [contract](../../systems/dungeon-crawler-carl/contract.ts), [browser adapter](../../systems/dungeon-crawler-carl/adapter.ts) and guide. No production changes to core, the bridge, D&D or CoC7. Alien remains a fallback test.

The [K1–K4 cases](scenarios.md#dungeon-crawler-carl--the-prize-is-probably-safe) use Foundry 14.371 and Carl 2.0.0. A blank world with no premium content supports the independent procedures below. Treat 2.0.0 on other Foundry 14 builds as compatible subject to probes, other stable Carl 2.x versions as inspection only and unknown major versions as core only. Do not infer support from the presence of an Actor type alone. The independent advancement operation is withheld when a GM screen is configured. The original installation had no configured screen. A subsequent isolated test exercised the native linked workflow.

## Operations and decisions

The original vehicle checks below describe sheet behavior. The current adapter defaults to published vehicle formulas and requires the same stat on both sides of a foot pursuit. Regular mobs supply fixed targets. Standalone attacks reject item links even when the primary skill is blank. For current calls follow the [Carl guide](../../systems/dungeon-crawler-carl/guide.md). Sheet conventions require explicit selection. Confirm disclosure before copying a linked reward to an actor or claiming it.

The GM uses ordinary content tools to create world Actors and copy an earned achievement. The local reward check must also run when system negotiation falls back to core tools. Generic editing cannot describe a Carl skill, tie a vehicle to its driver, roll a native race, distinguish damage units or safely grant a linked reward. Keep these procedures together with the system's derived values.

| GM intent | Adapter work | GM decision or limit |
| --- | --- | --- |
| Prepare two crawlers, a mob and a van | Inspect base scores, slots, resistance, driver, marks and reward links. Configure starting stats or assign an empty vehicle. Create reviewed owned or world Items. | Use native editing for spells, linked attacks, other crew, classes and character choices. |
| Make a check or hit | Request one native action card with an exact subject and audience. Compare stored card totals, token speaker and player visibility. | GM resolves stakes, attack outcome, damage and consequences separately. No automatic application of a ram. |
| Apply a hit or healing | Apply resistance once per hit, drop sub-slot remainder and check the native slot count. A fresh 10-slot PC with resistance 2 and divisor 3 stayed at 10 after 4 points, fell to 8 after 9, then healed to 9. | Damage is incoming points. Healing is slots. A separate unlinked mob test verifies that its base Actor is unchanged. |
| Reward a rescue | Grant the achievement, resolve the claim, then open the resulting box in the saferoom. Validate world Item links and names before issuing grants. Unlinked names create plain gear. | Confirm eligibility and saferoom separately. Read grants and inventory before continuing. |
| Finish a checkpoint | Run native session or floor advancement and verify affected rows and counters. A rank-four mark clears at session and a rank-five mark waits for floor. | The book's two-hour cadence on p. 169 differs from a button that also adds a pending level. A short demo never silently earns a session. Keep undo and level-up on the native sheet. |

### Observed session follow-up

The [Carl procedure tests](../../tests/live/carl.mjs) exercised the packaged module through the local companion in a disposable 14.371 world with Carl 2.0.0. GM and player clients checked the public cards. A GM-only check stayed private.

- Use the native card renderer for a stat and the system's untrained skill method for an active skill without training. In the test, dice of 15 and 5 kept the 5 and added 2. Neither procedure added a skill or changed advancement marks.
- Opposed checks bind the exact defender and revision. The target is 10 plus the defending modifier plus the crawler's floor. An unlinked token changed the target from 13 to 14 without changing its base mob. The tests cover equality, near misses, critical results, an unopposed skill used in a contest, and refusals for stale, hidden or whispering opposition. The GM still chooses the appropriate stat and stakes.
- For a single Driving roll, request acceleration, stopping or long-distance travel. An unsaved vehicle clone carries a different mode when needed. The system's native cards showed difficulties 12, 13 and 16 respectively with the same driver. The stored mode and speed did not change. Requests without a maneuver retain the reviewed sheet mode.

The prior arm-wrestling result and the played character sheet are unchanged. Resuming that save requires a GM ruling on the existing rank-zero entry before treating the same skill as untrained. No rehearsal or scenario changes are included.

### Recovery

Review revisions bind to an exact Actor or token reference, the observed document and relevant driver and reward data. Re-inspect after changes and after reconnecting. A changed revision blocks the old request. Another GM can still edit the document during an operation.

A claim preflights the complete supported chain before creating Items. The system's sheet claim can skip broken links, so the adapter uses a checked grant followed by a claimed flag. Box opening uses the installed system's native helper, including its compensation logic. That helper is a version-specific dependency. An owned source receives a persistent reservation first. If the session breaks or compensation fails, inspect the source, grant IDs, current inventory and claimed state. Reconcile manually. Do not grant again. The reservation covers Concordium operations on that source. A separate click in Foundry can bypass it.

The [live procedure test](../../tests/live/carl.mjs) covers missing links, stale health requests, private mob rolls, card ownership, drive/race/ram, failure before grant, interruption during box removal and failed rollback. Successful compensation removed just the new grant. Failed compensation left the grant visible for review. A second attempt was refused in both cases.

## Showcase build and evidence

[The Prize Is Probably Safe](../../showcases/prize/brief.md) targets 45–60 minutes. Observed play paused in Dispatch before braking. The [builder](../../tests/live/prize.mjs) consumes the cast, placement data, player pages and private brief directly. Other mechanics are encoded in the build recipe. The checked-in [atlas](../../showcases/prize/cast.png) was generated for this original adventure. The [renderer](../../showcases/prize/art.mjs) draws four maps, two control states, ticket and tool. No rulebook text, licensed compendium assets, Foundry installation, license or saved world is distributed.

- The blank build used the companion's MCP entry point for uploads, seven Actors, inventory, rewards, permissions, journal pages, scenes, level backgrounds, tokens, walls, doors, lighting and controls. Each scene has one functional shutter and two boundary walls to prevent bypassing it through signage. Controls are a tile, light and door changed together by GM instruction. Only a GM operation changes their state.
- Native harness setup covers disposable local launch, module enablement, account creation, character assignment, prototype token art and nameplate preferences, removal of the default welcome scene, pause and archive. Browser clients independently checked asset decoding, ownership, visible names, hidden actors, reward links, handouts, private notes and reopened editable Markdown.
- The [rehearsals](../../tests/live/prize-check.mjs) use separate copies of the same archived opening with a GM and two player accounts. The owners speak in character. The GM issues the mechanics through MCP. The chosen paths exercise real rolls with prescribed GM decisions. They do not attempt to automate adjudication.
- Rescue takes Jo through Returns, uses the driver and race cards and claims the award in the saferoom. Check that the box disappears, the award remains, and the Passenger Pass and Emergency Mint each appear once. The shortcut tests a nine-point hit, surrenders the ticket and gets no rescue award. Both paths switch all four scenes, operate the gates, verify floor 2 on each owner's sheet and leave rank-four marks for the session checkpoint. Verify a private closing page. Neither path tests every optional combat or narrative branch.

## Recorded verification

All 188 source tests passed. The extracted module ZIP passed ten Node test entries including the parent switching suite. This covered Carl procedures, two three-client rehearsals and six world sessions with two retained MCP clients. The sequence was D&D 5e 6.1.2 → CoC7 9.2 → a second CoC7 world → Alien 4.1.21 in core-only mode → Carl 2.0.0 → D&D 5e 6.1.2. The Alien test locates the creature by Actor type because relying on return order made the initial check unreliable. The final archived opening matched the brief digest and all 17 referenced asset files were present.

## Optional GM Screen test

[Experimental screen check](../../tests/live/carl-screen.mjs) on Foundry 14.371 and Carl 2.0.0. In a disposable copy only, the GM created a screen with Foundry’s public Actor creation API, rendered its sheet, selected it in the world setting and added the two crawlers. The normal creation dialog hides this type. Creation in this test does not establish a supported GM setup workflow.

- Both owners saw the same roster. A player could not issue a group floor completion. A third independent crawler advanced before the GM issued one.
- The GM could retract an unused completion. After Mira used it, GM undo was blocked until Mira reversed her advancement. Each player could consume a new floor completion once. A second request from either owner was refused.
- At floor three with one pending level, Mira was blocked until the GM enabled the safehouse. One level-up succeeded and consumed the pending level.
- After reloading and waiting for reconnection, MCP kept Carl rolls available and withheld independent advancement. The test used the native system methods for progression. It did not exercise simultaneous edits, add a production tool or change the saved opening.

## Reproduce without opening a demo

Follow [local setup](../../showcases/README.md#local-setup) and set `CARL_PATH` to the extracted 2.0.0 package. Run the procedure tests with `node --test tests/live/carl.mjs`, then [build and rehearse both routes](../../showcases/README.md#the-prize-is-probably-safe). Use the same opening for the separate GM Screen test.

```sh
PRIZE_BASELINE=Data/prize/opening-REPLACE node --test tests/live/carl-screen.mjs
```

The [world-switching regression](milestone-d.md#reproduce-locally) also needs the other system packages.
