## Stage media

Inventory the GM-selected files and match each to an intended Foundry destination, document and audience. Group existing confirmed paths, files to upload, ambiguous matches, files over 16 MiB and assets still missing from the scene or journal. Use browse_assets to reuse confirmed paths, including large media already on the host. For a new file, upload_asset returns the exact stored path. Use the host file picker for oversized files. A filename match alone cannot establish that two revisions are identical.

Set the actor portrait with img and the prototype artwork with prototypeToken.texture.src. Preview updates first. A placed token can keep its own texture.src. For an image handout, create_image_page takes the existing parent journal, title, src and caption. Check get_document_ownership on the parent before creating anything unrevealed. Keep independently timed reveals in separate entries where granting entry access could expose siblings.

For a legacy zero-padding Dungeon Alchemist Foundry export, supply its JSON, staged background path and stable job key to import_dungeon_alchemist_map. Inspect the returned scene and level, then preview_scene_map and test a door, wall and light on the canvas. A changed export is a distinct import decision. After an unknown result inspect the scene first; the same import arguments recover its UUID. An existing imported scene may contain later GM edits.

## Prepare and deliver a cue

Draft one cue with its fictional trigger, exact content or artifact UUID, audience, delivery mode and any audio. Preview the actual image and caption or read the page source. For a whole journal enumerate its pages first. Use a GM map preview only in private. A selected-user handout and table-wide playlist have different audiences; leave audio out of a private cue unless table playback is also intended. A live performance can just be a reminder. Preparing a cue ends with it staged until the GM signals delivery.

- **Show once.** Resolve connected user IDs with list_handout_recipients and show the exact page with show_handout. Select temporaryReveal for a private page. Existing reader permissions still apply after it closes.
- **Keep for later.** Use a dedicated player-safe entry. Inspect effective ownership on entry and page for each intended reader, preserve higher access and add Observer access only where necessary. Check both again. Show to connected recipients; offline readers can revisit the entry when they return.
- **Tell privately.** Preview the literal words. Use post_chat with a whisper and explicit user IDs. A saved whisper remains available to offline recipients.

At delivery time recheck the audience and trigger. Activate a scene or play sound only when the GM intends the whole table to receive it. A show acknowledgement confirms dispatch; record a clue as noticed only with evidence from play. If one step is interrupted, inspect ownership, playback or scene state before continuing. Ask the GM what arrived if delivery cannot be observed; avoid replaying a reveal automatically.
