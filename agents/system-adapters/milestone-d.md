# Milestone D • World changes on one registration

[Roadmap](../../docs/roadmap.md#system-adapters) · [Release gates](scenarios.md#release-gates) · [Live sequence](../../tests/live/switching.mjs)

### Current switching test

The [live sequence](../../tests/live/switching.mjs) now checks D&D, two CoC7 worlds, Alien, Carl and D&D again. Alien exercises the core-only path. Carl must advertise `change_carl_health` and its own sheet extension. The [Milestone E integration](milestone-e.md) supersedes the historical Carl fallback below.

### Reproduce locally

Use the [local harness](../../tests/live/harness.mjs), Foundry 14.371 and the [studied versions](study.md). Point `DND5E_PATH`, `COC7_PATH`, `ALIEN_PATH` and `CARL_PATH` at extracted system directories. Keep application, license and system data outside source control. Run `npm test`, then `node --test tests/live/switching.mjs`. No remote server or existing campaign is a target.

The sequence uses a single companion process, profile and loopback origin. One stdio client and one authenticated HTTP client remain connected. Each step starts a disposable world, joins a GM and player and disposes the world before launching the next one. Reuse the same Actor ID and vary its name. Only a new world context may read the current name. Verify available actions and the selected guide on both clients, offline help between worlds and private chat on a player. The browser profiles are fresh. Allow the five-per-minute pairing window to elapse before the sixth new pairing. A returning GM tab separately exercises saved credentials.

This exercises world replacement with local process restarts. It does not certify automatic refresh in third-party desktop UIs, in-place updates, or a hosted service.

### Results on the pre-merge build

All 186 source tests passed. The six disposable worlds passed in order, including the GM reload. Fresh tool lists were checked on both transports. Reusing cached identities or an earlier preview failed. The companion can briefly report a disconnected GM while the tab appears ready. Poll read-only discovery for a fresh context before making a new request. Never use this as permission to replay a write.

| Test | Evidence |
| --- | --- |
| D&D 6.1.2 → CoC7 9.2 → CoC7 9.2 | D&D actions disappeared, CoC7 actions and guide appeared. A new context was required in the second CoC7 world despite identical versions and Actor IDs. |
| Alien 4.1.21 | Core-only in both settings. Checked distinct character, synthetic and spacecraft. The native system registered one success and one stress trigger. Tested a missing response table, with no inferred outcome. Verified unchanged and depleted air supply on both Item and Actor, two Combatants for one creature and hidden movement with a player. Use the system's own JSON-to-LDB build for its starter pack when testing the source checkout. |
| Dungeon Crawler Carl 2.0.0 | Core-only. Native checks confirmed sub-slot mitigation, a nine-point hit costing two slots, one-slot healing, missing linked loot leaving inventory unchanged, two grants and box removal. Session and floor checks cleared different marks and recorded both snapshots. An ordinary blank world had no GM screen. Shared roster credit is conditional and remains unverified. |
| Back to D&D | D&D actions and guide returned. Prior system actions stayed unavailable. |
| Failure boundaries | [Outage tests](../../tests/world-switching.mjs) interrupted a dispatched write over each transport. The result was unknown, stale writes did not start, and a delayed reply could not replace a subsequent discovery response. Existing protocol, lifecycle, eligibility, version and fictional-adapter tests cover mismatched bundles, cleanup, stale targets and missing APIs. |

No system code, saved games, source PDFs, licensed packs or local configuration ship with this test. This suite checks core-only boundaries and selected native procedures. It does not simulate every branch of the Alien story or a full paired-screen floor advancement. No public release or installation into the GM's regular world is implied.
