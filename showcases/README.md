# Foundry showcases

Each folder contains a GM brief with spoilers. Share only the player material identified in the brief. Adventure content and artwork live here. The [live tests](../tests/live/) build or check disposable copies through Concordium.

| Adventure | Preparation | Headless rehearsal |
| --- | --- | --- |
| D&D 5e · [The Bell at Broken Watchtower](watchtower/brief.md) | [Character authoring](watchtower/demonstration.md#character-authoring) and [pre-play checks](watchtower/showcase-checks.md) | [Watchtower verification](watchtower/demonstration.md#verification) |
| Call of Cthulhu · [The Last Broadcast](last-broadcast/brief.md) | [Cast and journals](last-broadcast/inputs.mjs), [portraits](last-broadcast/cast.png), [map art](last-broadcast/art.mjs) | [Keeper and four players](#the-last-broadcast) |
| Dungeon Crawler Carl · [The Prize Is Probably Safe](prize/brief.md) | [Brief reader](prize/inputs.mjs), [portraits and rewards](prize/cast.png), [map art](prize/art.mjs) | [Two routes from the same opening](#the-prize-is-probably-safe) |

## Local setup

Run [the source checks](../docs/desktop-checks.md#build-and-test) from the checkout root. The [harness](../tests/live/harness.mjs) needs a licensed local Foundry 14 installation, an installed game system, Playwright and Chromium. To override the defaults, set `FOUNDRY_APP_PATH` to the application directory containing `package.json`, `FOUNDRY_DATA_PATH` to the user data directory, `PLAYWRIGHT_PATH` to the Playwright package and `CHROME_PATH` to the browser executable. Set the system path to the directory containing its `system.json`.

By default the harness copies `dist/module` into an isolated world. To check a package, run `npm run package:module`, extract `dist/concordium.zip` to an empty local directory and set `TEST_MODULE_PATH` to that directory.

The two builders below each print a new paused opening directory under ignored `Data/`. Substitute that path for the example in the matching rehearsal command. Keep the manifest, world and assets together. Rehearse on copies and preserve the opening. Keep saves and run logs out of Git.

## The Bell at Broken Watchtower

Set `DND5E_PATH` if needed. The full [showcase check](../tests/live/showcase-check.mjs) needs the local `Data/watchtower-five/baseline/` manifest and data from the [build pass](watchtower/brief.md#build-pass). For a standalone smoke test without that opening, use [the shorter checkpoint](watchtower/demonstration.md#run-the-checkpoint).

## The Last Broadcast

Set `COC7_PATH` to CoC7 9.2. The [builder](../tests/live/broadcast.mjs) creates Greyhaven Harbor and North Point Station. The [rehearsal](../tests/live/broadcast-check.mjs) uses separate signed-in players and checks who can see the Keeper’s records.

```sh
node --test tests/live/broadcast.mjs
BROADCAST_BASELINE=Data/last-broadcast/opening-REPLACE node --test tests/live/broadcast-check.mjs
```

For an observed session, follow the [operator notes](last-broadcast/brief.md#operator-notes). Use [the controls](../tests/live/broadcast-controls.mjs) with presentation disabled. Give `keeperLog` a new private session directory. Keep it separate from the opening and previous runs.

## The Prize Is Probably Safe

Set `CARL_PATH` to Dungeon Crawler Carl 2.0.0. The [builder](../tests/live/prize.mjs) reads the cast, map placements, two player pages and private floor log from the brief. The [rehearsal](../tests/live/prize-check.mjs) checks the hash of the whole brief against the opening manifest. Rebuild after any change to the brief or artwork.

```sh
node --test tests/live/prize.mjs
PRIZE_BASELINE=Data/prize/opening-REPLACE node --test tests/live/prize-check.mjs
```

The [optional GM Screen check](../agents/system-adapters/milestone-e.md#optional-gm-screen-test) uses another copy. Wait for GM approval before opening a visible session.
