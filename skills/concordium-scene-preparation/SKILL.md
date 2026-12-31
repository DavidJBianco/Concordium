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

## Mark level transitions

Set these defaults for new transitions unless the GM specifies otherwise. Decide by how travel works in the adventure, even when several routes use the same Foundry behavior.

| Transition | Player marker | Confirmation by the mover |
| --- | --- | --- |
| Ordinary stairs, ladders and voluntary portals | Visible | Yes, in each direction |
| Secret passage before discovery | Hidden | No prompt. Keep voluntary travel disabled until discovery |
| Revealed walkable passage | Ordinary door controls once public | Walk normally, no teleport prompt |
| Discovered secret transition between disconnected areas | Visible once public | Yes, before using the shortcut |
| Teleport trap, fall or other forced movement | Hidden | No, apply automatically |

Mark only the space that triggers travel on each floor. Leave arrival-only landings unmarked. A hidden region can still trigger. For an undiscovered voluntary route, disable its travel behavior until the GM authorizes discovery. If only part of the party knows the route, keep the public marker hidden and coordinate the reveal with the GM.

- Default to a walkable secret passage with closed secret doors and a player background that omits the tunnel. Reserve confirmed teleport transitions for separate maps, different levels or otherwise disconnected areas unless the GM requests a shortcut. A shortcut can bypass closed doors or hazards.
- Before discovery, test both approaches for door controls, sight, movement and accidental prompts. For a GM-approved public reveal, expose only the discovered entrance and corresponding artwork. Keep any undiscovered exit secret. Opening the door changes sight and movement for everyone in a position to notice.
- For a private discovery, keep the door closed and secret, the reveal tile hidden and any shortcut disabled. Offer a whisper via `delivery` to the discovering character's player. For an approved personal marker, place a non-global Note just inside the visible side of the entrance. Link it to a dedicated player-safe JournalEntry with default None and grant Limited only to the intended users for the pin and label. Never use an unlinked pin or grant access to GM notes. Check permissions for everyone and verify both player views when available. The player may need Journal Notes or Toggle Notes Display. Permissions follow users, not individual characters. If the character opens the passage, check with the GM who can witness it before changing the shared map.
- For a reveal tile, check its anchor and displayed bounds against the wall openings. With Foundry v14's default centered anchor, add half the image width and height to a top-left offset at native size. Verify both ends in player view. Hiding the tile again does not clear explored fog.
- Test an automatic trap by stopping on the trigger and by dragging across it. Check that neither client gets a prompt and that the token lands on the intended square.
- Check `describe_document_type` for Region. In Foundry v14 use **Always for Anyone** (`visibility: 2`) on each public trigger. On a grid use **Covered Grid Spaces** (`highlightMode: "coverage"`), or use the true shape on a gridless map. Choose a consistent, contrasting color that keeps the stair art legible. Leave measurements off.
- For an existing map, inspect the exact regions, levels and behaviors first. Change only the requested markers. Preserve geometry, destinations, automatic travel or confirmation settings and destination secrecy. A visibility change never authorizes a scene activation.
- Before testing a cloned scene, resolve every destination from the copied behavior. A copied link can still lead into the original scene. Check the intended scene, level and landing, including relative references. Recheck the resolved destination before retrying an uncertain write.
- For Teleport Token, enable **Allow Choice** (`system.choice: true`) on voluntary routes and set it to false for forced movement. The user moving the token gets the prompt, including when the GM moves a player's token. Keep destination disclosure (`system.revealed`) separate. Test accepting and declining. Declining can leave the token inside the trigger on the original floor. Move out and re-enter to try again.
- Verify the saved settings and, when a player client is available, check both approaches in the normal token view before stepping onto the trigger. Confirm that the intended square stands out and no other floor or arrival-only marker is shown. Report which views were verified.

## Verify the scene

- For scene expectations use `check_scene_readiness` on the GM’s viewed level. Only preview privately with `switch_scene` operation `view` when authorized. Pair the exact `fromTokenUuid` with `to` (target token UUID) and `kind: "visibility"` expecting `visible` or `obscured`. Check `sight` or `movement` separately with `expected` set to `clear` or `blocked`. These also accept a canvas point. Treat unknown or missing predictions as unresolved. Check `targetHidden` for GM-only tokens. Use a player view to confirm the result.

For coordinated placement confirm the roster and arrival point. Reuse existing placements. For missing tokens use `place_actor_token` with stable keys. Check each owner’s control and vision before activation. Keep players on their current scene if readiness is unresolved.
