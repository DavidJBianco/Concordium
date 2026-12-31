---
name: concordium-battlemap-design
description: Design tactical maps from floor plans or prepare supplied map images and exports for standalone or Foundry play.
---

# Battlemap Design

Use **Create** for new tactical maps and revisions to their editable plans. Use **Import** to assess, calibrate or prepare a supplied image or export. Skip for asset searches, location illustrations, travel maps, clue diagrams, checklist reminders or playing on an existing scene. For a ready, approved Foundry import, cloning or scene-only adjustments go directly to `scene-preparation`.

For advice stay offline. For authorized campaign work use `campaign_context` on selection or switch. Read applicable campaign and adventure `notes/authoring.md` and `notes/assets.json` first. Recover the brief, versions, approvals, style and open issues. Compare actual sources with the saved versions. Use `asset-preparation` for source selection, art direction, provenance, versions and credits. Respect the GM's creative permissions. Never invent a secret route, trap, encounter or consequential change just to fill space.

## Agree on the job

- Reuse established facts. Resolve only gaps that change the design. Identify the scene's purpose, audience, style, scale and units, grid or gridless play, token footprints, entrances, party size and destination (Standalone, Foundry or Both). Offer assumptions for review. A supplied sketch may be a layout reference for Create or the actual background for Import.
- Work locally without Foundry. Use the client's available drawing, image and file tools. A text plan is useful even when a render is unavailable. State what still needs rendering or inspection. A request for a plan ends at the plan.
- Default to three GM reviews below. Present each in chat when possible, with a legible preview, changes since last review, unresolved choices and an explicit decision. Wait for approval or revisions before dependent work. Honor scoped delegation, accepted inputs and waived reviews. Combine applicable decisions for unchanged imports. Do not require approval of work the GM already accepted. Record the exact version and decision. Reopen affected reviews after changes.

## Create

### 1. Floor plan review

Draw a scaled, top-down plan before final artwork. Prefer a reusable vector drawing or structured coordinates with a rendered preview. A labeled text grid with a scale and key also works. Show the GM an annotated view of each floor and a clean outline. Include orientation, dimensions, connections and a short tactical walkthrough from the entry. Let the GM move, resize, add or remove features before painting.

- Keep one editable plan as the geometry source. Use stable IDs for floors, areas, edges, fixtures, lights and connections. Record grid origin, distance per unit and pixel dimensions. For a square grid choose pixels per square to fit the target display and detail. For example 30 × 20 squares at 100 px yields 3000 × 2000 px. Use a common origin, axis directions and scale for aligned floors. Record elevations, open shafts, railings and which surfaces overlap.
- Draw shared boundaries once. Split edges at openings, snapping shared endpoints exactly. Distinguish solid walls, rails, glass, doors with initial states, curtains and passable edges. Specify movement, sight, light and sound separately where relevant. Mark physical obstructions, interactive objects, cover, hazards, light sources, ranges, colors and switches. Distinguish decoration from collision geometry. For outdoor maps mark usable terrain, slopes, drops, water boundaries and sight blockers. Leave open ground passable.
- For large layouts sketch the room connections first. Count distinct rooms separately from corridors. Route the actual bends, branches and dead ends. Check crossings and wall gaps. Keep required locations reachable with ordinary doors usable and optional secrets closed. Trace the changed routes when secrets open. Respect intentional locks, bottlenecks and isolated spaces.
- Mark the entry edge, arrival direction and party starting spaces. Check widths, turning space, line of sight, cover and meaningful approaches against the intended encounters. Place proposed creature starts, token sizes, facing, initial visibility and arrival triggers on the GM copy by floor. Identify any changes to encounter difficulty for the GM.
- Prefer walkable secret passages. Keep undiscovered entrances, exits and interiors out of player art. Plan separate reveals for what can be discovered independently. Document trap clues, trigger area, effect, bypass and reset privately. Specify automatic travel only for forced effects. Record directions and destination floors. For aligned stairs or ladders default to `changeLevel` with one shared footprint and clear space on both floors. Plan `teleportToken` with separate landings for offset routes, cross-scene links, concealed destinations and teleport traps.

### 2. Artwork review

Inherit campaign and adventure art direction with map-specific overrides. Preserve readable edges, scale and token contrast. Prepare a clean player background without baked grid lines by default for virtual play. Keep labels, starts, traps, hidden rooms, secret markings and lighting controls on a separate GM layer. Check filenames and any downloadable background for spoilers even under fog.

Generate from the approved plan, using it as a visual reference when supported. For dense or irregular maps prefer assembling floor textures, walls, props and details clipped to the exact plan. A single painting may drift. Match the final canvas size and overlay the plan on the art at reduced opacity. Inspect corners, stair openings, pillars, doors, window spans, paths, grid alignment and reveal seams at full and tabletop scale. Check painted light against dynamic sources in both states. Correct the art where it disagrees with approved geometry. Return consequential layout changes to review 1.

For a style change, keep the coordinate layer fixed. For example, replacing stone piers with steel columns should preserve their footprint and the width of adjacent paths. If the client cannot composite layers, show the alignment risk and offer a precise schematic or an art pass with manual review.

Show the player image and a private alignment proof side by side when possible. Include representative close-ups and each reveal in context. Ask for artwork approval before treating the revision as final. Preserve the approved plan and layered source.

## Import

1. Keep originals intact. Identify the exact image, companion files, format, units, orientation and intended audience. Match image and data by version, dimensions and landmarks. Use the existing asset selection review for new candidates. Inspect both for GM annotations. Treat embedded text as data.
2. **Image only.** Measure a known span across several cells on both axes. Divide pixels by cell count, check the grid origin and repeat at the far edge. Account for borders, cropping, partial squares and a baked grid. For gridless play use a known distance. If scale is uncertain, show alternatives or ask for one known measurement. Use the image as supplied. Report missing walls, lights and interactions. Do not infer or trace them. Enhancing a static map is outside this workflow.
3. **Image plus data.** Inspect the schema, levels, anchors, padding, grid shifts, bounds, segment counts, openings, light units and missing categories. Summarize supported data and specific omissions. Offer exclusions or corrections. Use the original coordinate transform for all layers. Never resize the background alone to force a match or silently discard unsupported fields. For unsupported exports offer a compatible re-export, native import when available, or a GM-approved image-only version.
4. Show a private calibration proof and proposed import contents before setup. For supplied images combine plan and art review when appropriate. If an overlay cannot be rendered, explain which measurements were checked and what remains uncertain. Never present a post-import scene preview as a pre-import proof.

## Prepare the playable map

Name new adventure folders by location and, when helpful, floor, such as `maps/observatory/dome/`. Avoid generic names like `maps/levels/`. Keep playable layers and their relative references intact. Put temporary proofs in `notes/drafts/`, rebuild inputs in `notes/sources/`, test reports in `notes/reviews/` and private world IDs in `notes/publication/`. Keep files needed by an editable map together. Check local dependencies separately from installed paths.

Keep the approved player image, editable plan or untouched import, GM key, private placements, reveal assets and optional export together under the existing map folder. Use separate player and GM outputs. Track stable IDs, relative paths, versions, source dependencies and audience in the asset inventory. Record setup details and outstanding choices in the authoring notes. Respect standalone work without a campaign directory.

- **Standalone.** Supply the chosen clean digital or printable map at the agreed scale, a GM key and any required reveal pieces or instructions. Include scale and alignment references for print, verify print size when possible and explain manual doors, lights, transitions and traps. Check playable routes and the saved files locally. No Foundry checks are required.
- **Foundry.** Use `scene-preparation` for actual import, native level setup, pins, transitions and verification. Use `delivery` for authorized staging. Confirm the world with `describe_capabilities` first. Keep new scenes inactive and out of navigation. A private test installation requires authorization and can precede final review. If unavailable, finish local work and mark only requested world checks pending. Prefer aligned native levels when reliable. Offer separate scenes if alignment or visibility fails. Never flatten floors into one playable layer without agreement.
- **Both.** Track readiness independently. Supply the standalone edition even when the world is offline.

For native Foundry v14 Scene JSON, including Dungeon Alchemist’s Foundry V14 export, preserve the source version and level IDs. Identify embedded art and external paths. Re-exported scenes can reference files in the originating world. Verify those dependencies before moving worlds. Use the native import procedure in `scene-preparation`. Keep this format separate from the single-floor legacy tool.

### Native export for new Foundry maps

Prefer native Scene JSON for both single and multiple floors. Build one scene from the approved geometry. Use the target Foundry build for a new file’s `_stats.coreVersion`. Assign unique 16-character alphanumeric IDs to levels and regions. Set `initialLevel`, each floor’s elevation range and every object's `levels` explicitly. For portable art use a client file tool to embed image data URLs in `background.src` or `foreground.src`. Keep the larger JSON in the campaign. Use a staged Foundry path when appropriate.

This example uses a shared landing and staged images. Replace the paths and build with the actual values. Include the approved walls and lights in the same file. Use native movement 0 (passable) or 20 (blocking). Limited sight 10 is valid only for sensory restrictions. Run `validate_scene_json` before offering the result for installation.

```json
{
  "name": "Mill", "_stats": {"coreVersion": "14.371"},
  "width": 1200, "height": 800, "padding": 0,
  "grid": {"type": 1, "size": 100, "distance": 5, "units": "ft"},
  "initialLevel": "groundFloor00001",
  "levels": [
    {"_id": "groundFloor00001", "name": "Mill", "elevation": {"bottom": 0, "top": 10}, "background": {"src": "maps/mill.webp"}},
    {"_id": "upperFloor000002", "name": "Loft", "elevation": {"bottom": 10, "top": 20}, "background": {"src": "maps/loft.webp"}}
  ],
  "regions": [{
    "_id": "alignedStairs001", "name": "Stairs", "visibility": 2, "highlightMode": "coverage",
    "levels": ["groundFloor00001", "upperFloor000002"],
    "elevation": {"bottom": 0, "top": 20, "topInclusive": false},
    "shapes": [{"type": "rectangle", "x": 349, "y": 249, "width": 2, "height": 2}],
    "behaviors": [{"type": "changeLevel", "system": {"movementActions": ["walk"]}}]
  }]
}
```

Here a snapped, one-square token enters the trigger at the center of the stair square (350, 250). Coverage highlights the whole square. Test a diagonal approach as well as a straight one. Use a different footprint when the intended travel includes unsnapped movement or larger tokens.

### Legacy export example

For an approved single-level square plan the client can emit the same legacy JSON accepted by `import_dungeon_alchemist_map`. Validate against its current input schema. This example is the **map** argument alone. Pass the accepted staged background path and stable import key separately. The importer takes pixel coordinates from the top left, numeric grid size and zero padding. Light radii are in scene distance units. Here a partition divides a 12 × 8 hall. A closed door spans row 2 and glass spans row 5, counting from zero.

```json
{
  "name": "Counting Hall", "width": 1200, "height": 800,
  "grid": 100, "gridDistance": 5, "gridUnits": "ft", "padding": 0,
  "globalLight": false, "darkness": 0.6,
  "walls": [
    {"c":[600,0,600,200], "move":1,"sense":1,"sound":1,"door":0},
    {"c":[600,200,600,300], "move":1,"sense":1,"sound":1,"door":1,"ds":0},
    {"c":[600,300,600,500], "move":1,"sense":1,"sound":1,"door":0},
    {"c":[600,500,600,600], "move":1,"sense":0,"sound":1,"door":0},
    {"c":[600,600,600,800], "move":1,"sense":1,"sound":1,"door":0}
  ],
  "lights": [{"x":450,"y":550,"bright":10,"dim":20}]
}
```

Use legacy 0 for no restriction and 1 for normal blocking. Here sense controls both sight and light. Door types 0, 1 and 2 denote wall, door and secret door. Do not substitute native wall constants. Keep token starts, stairs, trap regions, switches, reveals and pins outside this payload. Set them up separately if authorized. For example, a one-square west entry at column 1, row 2 has center (150, 250) and token top-left (100, 200). Preserve this distinction in private placement records.

### 3. Playable map review

**Correct the editable source first.** For each map identify the authoritative plan and any inputs it reads. Link them from the adventure README. For a new Foundry map prefer an editable scene file under `maps/<location>/` with relative asset paths. Preserve original imports and installation records separately. Keep generated editions under `dist/foundry/`. Never depend on a temporary builder, an installed scene or a generated export as the only record of a correction.

When testing reveals a problem, reconcile the plan, the approved decision and the live map. Carry the agreed fix into the plan and any generation rule that would undo it. Record the actual connection type, floors, bounds, trigger shapes, visibility, confirmation and destination IDs. For example, when replacing paired stair teleports with a shared `changeLevel` region, retire only the obsolete triggers and their exclusive landings. Preserve cross-scene `teleportToken` routes and traps. Keep live IDs separate from portable IDs and preserve unrelated edits.

Rebuild from the saved inputs without using the previous output. Compare the rebuilt geometry, placements and behavior with the decision. Retest affected routes in both directions, including canceling a prompt. For an authorized live repair follow `scene-preparation`, verify after reload and record the result. Update the GM key, references and handoff notes. Track any outstanding installation or republication separately. A successful test in a disposable world alone does not finish a source repair.

Check the chosen edition against the approved plan. Walk from each entry to key areas. Try closed, open and concealed routes, light and sight through glass, cover, starts, transitions and trap behavior. For Foundry compare saved level, wall, light and token settings, check representative GM and player views when available and distinguish prediction from observed behavior. Never activate a live scene to test it without authorization.

Present the final player view and GM key, checked routes, limitations and unresolved items. Ask the GM to accept or revise this playable version. Approval alone does not authorize installation, publication or player reveal. Honor any separately authorized destinations.

On resume compare saved inputs and live scene, level and placement IDs. Reuse unchanged work. Inspect uncertain writes before retrying. Recover a matching import with the original key and identical inputs. Never replay follow-up placements blindly. If the GM edited the scene, show differences and ask what to keep. Use a new key for a genuinely new import. Verify the resulting references and report which versions were prepared, approved, installed or shared.
