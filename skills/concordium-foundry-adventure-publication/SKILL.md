---
name: concordium-foundry-adventure-publication
description: Review, build or republish a personal installable Foundry Adventure module ZIP offline. Skip live world publication, ordinary compendium imports and other editions alone.
---

# Foundry Adventure Publication

Use for an existing adventure or the requested module target of `adventure-authoring`. For advice only explain the workflow from supplied information. Personal use only. Do not host, distribute, install, change the live world or grant player access as part of a build.

## Resume and reconcile

1. For authorized local work use `campaign_context` on selection or switch. Read campaign and adventure `notes/authoring.md`, applicable `notes/assets.json`, the preparation checklist and previous publication records first. Use `adventures/<adventure>/` in the selected campaign. Keep one edition per adventure directory. Preserve the original when making a conversion.
2. Verify approved Markdown first with `journal-authoring`. Reopen the root edition and compare it with the editable pages, handouts and diagrams. Use that exact revision. Keep source text, art, geometry, placements, approved mechanics and naming decisions outside `dist/`. The build recipe records selections and target mappings. Generated Foundry documents are disposable. Never promote generated edits over the sources.
3. Check for divergence on every subsequent edition. When an authorized source world is available, call `describe_capabilities` first and confirm the intended world, system and versions. Use `content` and `review` to compare current editable pages, sheets, items, assets, map settings and placements with the previous build and recorded live UUIDs. Separate local changes, world changes and conflicts. Ignore transient play state, including HP, door positions and revealed secrets, unless the GM wants it retained. Show meaningful differences, explain consequences and ask which to keep. Apply only approved edits to editable inputs, recheck both sides and regenerate. Preserve working world data. With no source world, work offline. If a known relevant world could not be checked, flag that limitation. Never infer equality from timestamps.
4. Use `asset-preparation` for rights, approved versions and credits. Prefer self-contained media where permitted. Respect restrictions on premium and other external content. A reference to **any** separately installed module, free or premium, is a readiness warning. Confirm availability and access on each destination. Keep required attribution separate from optional author and copyright.

## Prepare a reproducible selection

Read only the chosen system’s `dnd5e.adventure-publication`, `CoC7.adventure-publication` or `dungeon-crawler-carl.adventure-publication` when preparing system documents. Match actual system and rules versions. Use native source fields, never derived live objects. Unknown shapes need a verified reference or review. Do not silently invent mechanics.

Compare the selection against the full approved scope. Include the GM overview first, all approved journal pages and handouts, folders, every key NPC’s sheet and prototype token, monsters, pregens, items, maps, scenes, gameplay placements, supplied audio and playlists. Check hidden, linked and independent tokens. Use `battlemap-design` for map geometry and `scene-preparation` for level and transition guidance. Exclude testers, unused scenes, prior editions, drafts, private notes, unapproved and retired assets. Leave originals intact. Never package an entire directory by default.

Create or update `notes/publication/foundry.json` using `write_campaign_text` and exact `expectedText` for edits. The GM need not write JSON. This example illustrates a small approved scope.

```json
{
  "title": "The Last Ferry", "system": "dnd5e", "markdown": "The Last Ferry.md",
  "synopsis": "Find the missing ferryman before the crossing closes.",
  "party": "Four investigators", "duration": "One evening", "cover": "art/ferry.webp",
  "changes": "First personal edition.",
  "documents": {
    "journal": [
      {"name":"The Last Ferry","pages":[{"name":"Overview","sourceFile":"journals/overview.md"}]},
      {"name":"Ticket","folder":"{{id:props}}","pages":[{"name":"Ticket","type":"image","src":"handouts/ticket.png"}]}
    ],
    "folders":[{"_id":"{{id:props}}","type":"JournalEntry","name":"Player Handouts","sorting":"m"}],
    "actors":["characters/ferryman/sheet.json"]
  }
}
```

- `title`, `system` and the verified root `markdown` filename are required. Optional fields include `id` for the first build, `author`, `copyright`, `credits`, `requires` (external module IDs), `warnings` (optional omissions, unresolved nonessential issues or unchecked dependencies) and the descriptive fields above. List essential local UUIDs in `required`, for example `["Actor.{{id:pilot}}"]`, so accidental omissions block the build. Use exact approved wording. No invented byline or license.
- Under `documents` supply arrays of native document objects or adventure-relative JSON filenames holding one object each. Supported collections are `actors`, `items`, `journal`, `folders`, `scenes`, `tables`, `cards`, `playlists` and chat `macros`. Use the correct native folder type. Keep campaign and adventure notes out. Without a journal list the root Markdown becomes one page. Use explicit pages for linked or multipart guides. Use `sourceFile` for each editable Markdown or HTML page. Use relative links between included page files or explicit UUIDs. Transform artwork and other links for the destination without editing original prose.
- Prefer stable explicit `_id` values for renamed, repeated and linked documents, including nested ones. Use a 16-character alphanumeric ID or a unique symbolic expression such as `{{id:pilot}}` and refer to it with `@UUID[Actor.{{id:pilot}}]{Pilot}` or `actorId` set to `{{id:pilot}}`. Preserve symbols across versions. Otherwise IDs derive from scope and name or position. Use explicit keys for objects that might move. Review additions and removals.
- Give local media paths relative to the adventure in `img`, `src` and sound `path`. Use `{{asset:art/pier.webp}}` inside rich text or other string fields. Keep Foundry icons and matching system paths intact. Use explicit `requires` for dependencies hidden in third-party fields. Never embed executable scripts, accounts, access credentials, player ownership or world-specific paths.
- Include native v14 levels, initial level, walls, lights, tiles, fog, regions, door states, elevation and confirmed travel choices. Use stable IDs for every destination. Stop audio and keep scenes inactive. Include installation dependencies and optional autoplay choices in the briefing.

## Readiness and approval

For editable maps, point `documents.scenes` directly at the approved scene files under `maps/` instead of maintaining a second inline copy. Resolve discrepancies with `battlemap-design` before packaging. Check that a clean rebuild reproduces the approved routes and that the new pack uses the current map sources. Keep world-specific imports in private records under `notes/publication/`. Do not create a second root-level `foundry/` directory.

Call `publish_foundry_adventure` with `campaign`, the single `adventure` folder name and `operation: "review"`. No world connection is required. Review is read-only. Inspect the approved source files and the tool result together. Offline checks cannot establish completeness, licensing, every custom reference or system-specific validity.

- Block on missing essentials, invalid documents, broken links or disputed required material. Continue independent preparation and group findings. Never remove requirements to get a passing build.
- Present the title, edition, inventory, exclusions, dependencies, rights, changes, unresolved issues, installation instructions and test plan. Explain why each warning matters. Allow the GM to accept warnings or resolve them. Native play testing is optional. Distinguish untested from failed.
- Start at 1.0.0. Recommend a patch for corrections, minor for additions, major for incompatible changes. Repeat review with `version` for a GM override. Preserve identity across updates. Obtain approval of the exact inventory, version and warnings before building. Respect explicit standing instructions.
- Only for an explicitly requested same-version personal rebuild, set `rebuildCurrent: true` and the exact current `version` on review and build. The manifest, Adventure and media must match the previous edition. Record the new ZIP hash and test results separately. Changed content requires a new version.
- Call the same tool with `operation: "build"`, identical selection and version, returned `reviewDigest`, `approved: true` and `acceptWarnings: true` only for accepted warnings. Changed inputs require a fresh review. Inspect uncertain results before retrying. Keep the last good edition until validation succeeds.

## Deliver and optionally test

Verify the ZIP link in the adventure README and give the GM the location under `dist/foundry/`. Mention the generated manifest, assets, documents, packs and installation instructions. Review `notes/publication/CHANGELOG.md` and `foundry-history.json`. Record GM decisions, source-world differences, optional tests, outstanding risks and package hash in the private publication notes. Preserve prior records.

Default to a fresh world for each table. Warn that importing into an existing world can overwrite matching IDs. Before any such import, compare all included IDs with the destination, report collisions, confirm a backup and get explicit approval. Never assume setup or administrator access. The module must stay installed for its media.

Offer a separate test of the exact ZIP in an authorized disposable world with the correct system. Use a fresh installation without Concordium to check independence when possible. If native access is unavailable, give the GM `INSTALL.txt` and report only offline verification. A built ZIP completes offline publication. Record a requested but unavailable installation test separately.

Check pack visibility as a player before import. Record any existing scene IDs, including starter scenes. Use Foundry’s native Adventure importer and compare the added IDs with the reviewed inventory. After reload, open the GM overview, confirm readable text and links, reopen Markdown editing, check folders, actor sheets, item rolls, tokens, map levels, lights, doors, roofs, travel and audio references. Inspect player privacy, prompts and hidden placements. Never play audio, share or activate in a real world for a test. Identify the system, versions, sides checked and any limitations. Report Foundry-tested only for the specific hash and checks performed.
