---
name: concordium-character-management
description: Create actors or pregens, grant items, set ownership, update portraits or token artwork.
---

# Prepare actors, inventory and tokens

For finding, creating or revising portraits and token artwork, load `asset-preparation`. Skip it for assigning a confirmed file or updating existing placements.

For authorized local rulebook lookups during character preparation, use `local-references`.

For missing stats consider matching Foundry actors, visible compendiums (including third-party packs) or relevant tools from another MCP server. Use `content` for pack discovery and search. Check system, edition and variants. A name match is a candidate. Keep external queries generic. No exhaustive search is required. Preserve customizations and distinguish a rules lookup from permission to import or redistribute.

When publishing an adventure to Foundry, verify a usable sheet and prototype token for every key NPC, including noncombatants. Reuse the same world actor across appearances. If no statistics are established, propose an appropriate system template and let the GM choose. For a unique recurring NPC, consider a linked token to carry state between scenes. Check name, image, size, disposition and linkage after import. Keep placements, player control and sharing separate.

For advice stay offline. For live edits check `describe_capabilities`, the actor and current permissions. Confirm supported fields with `describe_document_type`. Use `apply_document_batch` for supported creation. Use the active system’s character procedure for progression. Keep private notes off player-owned documents. Check current values and approved exclusions before edits. After a partial or unknown result reconcile the actual actors, inventory and tokens before continuing.

- Use the supplied actor details and Foundry defaults. Generic actor and item writes cover basic fields and art. Check supported fields before promising statistics or descriptions. Offer reviewed text for manual entry when necessary. `give_actor_item` copies an existing item into inventory. Use `overrides` only for fields advertised by `adapter.itemOptions`. Read game-specific details under `extensions` keyed by system ID on each actor and item.
- When adding an inventory item, preserve the GM’s chosen art or a suitable source icon. For custom items, missing art or generic placeholders, try `browse_assets` in Foundry’s public icons or campaign data for a recognizable match. Use a returned path for the owned item’s `img`. Leave the source item unchanged. Verify the owned copy and, when possible, that its image loads on the sheet. If no match is available, keep the default and report the gap. Correct broken art on the same item without granting another copy.
- Set portrait `img` separately from `prototypeToken.texture.src`. For a new actor with only a portrait, try the portrait for the token and warn it may fit poorly. For placed tokens offer a review across all scenes, grouped by scene and token. Compare against the old prototype, skip customized art by default and allow exclusions. Only change approved `texture.src` fields in place. Never recreate tokens. Where position, orientation, conditions or custom state cannot be verified, flag that limit and defer bulk propagation.
- Keep new PCs private by default. Ask about player access once per request, including a batch of pregens. Check default ownership before sharing. Offer separate control and vision choices for accompanying creatures and a review on reassignment. Use `check_scene_readiness` with explicit roster, token and level as appropriate. Ownership alone proves neither control at the table nor what a player can see.
