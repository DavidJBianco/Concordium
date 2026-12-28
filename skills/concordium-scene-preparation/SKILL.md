---
name: concordium-scene-preparation
description: Clone scenes, import maps or Dungeon Alchemist exports, align grids, place pins or test visibility.
---

# Prepare maps and scenes

For advice stay offline. For live work check `describe_capabilities`, the exact scene and level. Prepare privately. Never activate, reveal, play audio or grant access as a side effect. For file staging or an explicit reveal use `delivery`. Confirm changes to existing placements. Inspect uncertain writes before resuming.

## Maps and pins

- To duplicate an existing scene, resolve its exact UUID and use `clone_scene` with `sceneUuid` and the new `name`. Inspect the returned scene and token UUIDs. Keep the copy inactive and out of navigation. Verify inherited permissions before sharing. Tokens are already copied and existing actor links remain. Avoid placing a second set or unlinking them unless requested. Inspect scenes before retrying an uncertain clone.
- Treat a fresh map import as a new scene. Protect the previous artwork and scene. Keep the new scene inactive and out of player navigation. Verify ownership and visibility. Wait for a request to share.
- For `import_dungeon_alchemist_map` accept only the supported legacy zero-padding export and an accepted staged background. Inspect the supplied map data first. Summarize dimensions, grid, walls, doors and lights. Include all supported data by default. Invite category or individual exclusions and adjustments. Present revised input for approval before writing. There is no visual pre-import renderer. If visual review is needed, pause and review the export with the GM.
- Use a new stable key for a new import. On an unknown result inspect first. Reuse the same key and unchanged inputs only to recover that request. Verify the new scene and level, then test representative doors, lighting and alignment with the GM. Warn about missing walls. Do not propose tracing walls from artwork.
- Offer a GM-only `preview_scene_map` for a specific level. It shows the current grid where supported, including hidden tokens. Never share this preview with players. It accepts proposed positions for existing pins and tokens only. Offer alignment review for visible grids or suspected drift. No automatic grid detection or preview of transformed walls, lighting or other geometry. If an adjustment could displace elements, show its impact and permit edits and exclusions. Defer to manual review if placement cannot be verified.
- Offer GM-only linked pins for keyed locations. Match existing `Note` documents by entry, page and location before proposing additions. Flag possible misplacements. Show the map and a keyed placement list. For new pins the list is only a proposal, without an overlay. Allow moves, exclusions and bulk approval. Check effective journal and page access first. If a private pin cannot be guaranteed, pause. Do not silently move pins or broaden access.
- For repairs, use `preview_document_updates` and `use_update_preview` on supported fields. Re-read after applying. Changes to existing scene elements always require approval.

## Verify the scene

- For scene expectations use `check_scene_readiness` on the GM’s viewed level. Only preview privately with `switch_scene` operation `view` when authorized. Pair the exact `fromTokenUuid` with `to` (target token UUID) and `kind: "visibility"` expecting `visible` or `obscured`. Check `sight` or `movement` separately with `expected` set to `clear` or `blocked`. These also accept a canvas point. Treat unknown or missing predictions as unresolved. Check `targetHidden` for GM-only tokens. Use a player view to confirm the result.

For coordinated placement confirm the roster and arrival point. Reuse existing placements. For missing tokens use `place_actor_token` with stable keys. Check each owner’s control and vision before activation. Keep players on their current scene if readiness is unresolved.
