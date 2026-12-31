---
name: concordium-delivery
description: Stage media, show handouts, reveal scenes, whisper clues or control playlists and audio.
---

# Maps, media and handouts

For advice only, leave the game and personal files untouched. Before live work use `describe_capabilities` and confirm the intended world. Separate staging from player delivery. Importing a file never authorizes a reveal, activation or playback.

Use `asset-preparation` for sourcing or producing artwork and props. Skip it for staging, showing or playing approved media.

For a coordinated set of repairs or placement changes, use the `review` guide. Keep staging and delivery approvals separate.

## Stage approved files

Match selected files to their intended library paths, scenes or documents. Follow existing conventions, offer subfolders only as needed and honor overrides. Check `asset_library` capabilities, list and stat before using `upload_campaign_asset` with an approved local path or GM file selection. Reuse verified paths when the GM agrees. A filename alone cannot establish equality. Use the returned reference. Never upload recordings, transcripts, excerpts or copies. Read `storage` for shared libraries, collisions, replacements or oversized files.

For portraits, prototype art and placed token changes, use `character-management`. For handouts, check the audience before creating any page.

For tactical map design or preparing supplied maps for play use `battlemap-design`. Skip for staging or showing an approved image. For Foundry installation, cloning, alignment, pins and scene readiness checks load `scene-preparation`. Preparation never authorizes player activation.

## Deliver to the intended audience

1. Resolve ambiguous requests. “Show this scene to the players” requests activation. “Show this map” may mean just an image. For a private GM view use `switch_scene` with `view`. Use `activate` only when the GM requests a table transition. For party placement read `combat` first.
2. Inspect the actual content, title, caption and links for spoilers. Suggest a safe player-facing scene name while leaving the GM name intact. Guide setting it manually if unavailable through the bridge. Look for an existing player-safe version of annotated maps and let the GM choose. Leave annotations intact.
3. Default handouts to **lasting access for all campaign players**, including offline players, unless narrowed. Display only the selected image. Check `get_document_ownership` on parent and page and inspect what else recipients could open. For mixed or private journals, use a dedicated safe entry with `create_image_page`. Follow existing folders or propose **Handouts** for approval. Check the inherited audience, saved path and caption. An existing public file URL may be readable outside Foundry.
4. Confirm required permission changes with the GM. Preserve higher permissions. Use `set_document_ownership` only for the necessary readers and levels. Recheck parent and page, including offline readers. Never grant access to the surrounding private journal. Before revising an already shared handout, identify who will see the change and offer a separate version. Wait for the GM's choice.
5. Use `list_handout_recipients` for connected readers and `show_handout` with the exact page UUID and explicit connected user IDs. For an explicitly temporary reveal, use `temporaryReveal: true` when required and leave permissions untouched. Offline players cannot receive a live display. Report granted access separately from display requests. Dispatch does not establish what a player noticed. If interrupted, inspect and ask before repeating.

For a private text cue, confirm the exact words and audience. `post_chat` with an explicit whisper can reach offline users. Do not accompany a private reveal with table-wide audio unless authorized.

With `chat_recovery`, privately retain a fresh random UUID v4 as `operationId` before a recoverable post. Keep confirmed receipts without rereading. If delivery is uncertain read `recovery` before searching. Never resend on missing evidence or infer receipt. For images, access, scenes and audio use the native checks above.

## Music and ambience

Suggest playlists from the supplied organization. Preview names, order, track assignments, exclusions and proposed settings such as shuffle or repeat. Let the GM revise before import. Create approved `Playlist` and `PlaylistSound` documents silently. Suggest scene links individually and explain that activating the scene will start playback. Guide each approved association in Foundry when scene audio fields are unavailable.

For explicit playback requests, inspect what is playing. Use `control_playlist` on the exact sound or playlist. Replace only the identified music. Preserve ambience and other sounds. Ask if their roles are unclear. Check playback state after interruptions.
