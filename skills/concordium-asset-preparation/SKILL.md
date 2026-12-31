---
name: concordium-asset-preparation
description: Find, select, create or revise art, portraits, tokens and props. Manage style, asset inventories, dependencies and credits.
---

# Asset Preparation

Use independently for a single asset or a campaign inventory, or from a preparation checklist. For advice use supplied information only. Skip for assigning known art, showing a handout, staging an approved file, installing a prepared map or playing audio. Those tasks use `character-management`, `delivery` or `scene-preparation` as applicable. An inventory request authorizes no artwork, asset replacement or player reveal.

## Resume and agree on scope

For authorized local work call `campaign_context` on selection or switch. Before substantive work read the applicable private `notes/authoring.md` and `notes/assets.json` under `campaign/`, then under `adventures/<adventure>/` when relevant. Follow existing layouts. Respect prior decisions, approvals, exclusions and outstanding work across clients. Check actual files before relying on saved state. Compare the saved version or digest when available. Start only the records needed for this task. Never require an adventure to inventory campaign assets.

Proactively suggest useful assets and explain their purpose. Obtain permission before creating or adapting them. A direct request or standing delegation covers its stated subject, category and scope. Record limits and duration. Keep creation, selection, approval of a specific version, installation, publication and sharing separate. A scene approval or an approved character description does not approve its artwork.

## Find and confirm existing material

1. Honor a specified source first, including a named Foundry actor. Reuse an unchanged, confirmed selection for the same subject and purpose. Otherwise search **current adventure → current campaign → shared Assets**, stopping at the first promising set. Use targeted `list_campaign_files` directory and query filters. Include campaign collections and relevant earlier adventures. Leave other campaigns alone.
2. The optional workspace `Assets/` folder accepts any organization. Use `asset_library` with `operation: "list_shared"`, campaign and an optional path or query. Follow `nextOffset` as needed. These shared operations work offline. An absent folder needs no setup. If nothing suitable turns up or the GM rejects the candidates, offer a broader search, creation or deferral. Search Foundry, other campaigns or outside collections only when requested or delegated. Keep separate checks for the intended play environment.
3. Before live work call `describe_capabilities` and confirm the intended world and system. Use `content` for actors, embedded documents and packs, and `storage` for libraries. Record verified references. Treat inaccessible sources as unchecked.
4. Check identity, continuity, composition, technical quality, spoiler risk and known rights. Show a short visual selection where possible, even for one exact filename match or a specified source. Identify anything judged only by metadata. **Wait for GM confirmation of every newly discovered selection** before use. Allow batch approvals with exclusions. An explicit choice of a presented candidate counts. Recheck changed sources.
5. Reference recurring characters and locations at campaign scope. Keep unique assets with the adventure. Copy selected shared files locally where permitted and needed. For `asset_library` operation `copy_shared`, pass campaign, shared-relative path and a new campaign-relative destination. Obtain the review before confirmation, then repeat with the unchanged inputs and returned `review`. Check the copied path and SHA-256 against the review. If the source changes, show it again. Preserve Foundry references and arrange authorized standalone copies separately. Keep originals intact.

## Direct and review the artwork

Establish **Art direction** when art first matters. Use existing preferences, approved examples, mood and genre. Offer a short proposal for missing direction and let the GM accept, change or skip it. Record campaign defaults, adventure overrides, category preferences and individual exceptions in the appropriate notes. Keep the approved reference paths and a brief description of established features for recurring subjects. Distinguish incidental details from canon. Flag noticeable mismatches and let the GM keep, adapt or replace the asset. Reuse actual signatures, seals, templates and frames when consistency or clues depend on them.

Once authorized, draft familiar portraits, illustrations and framed tokens directly. First settle unresolved character or creature designs, handout wording and presentation, geography or tactical layout when these matter. Use `journal-authoring` for handout content. Preserve the author's voice and exact clues. Compare in-world text and symbols with the approved source. Keep GM annotations off player copies.

| Purpose | Suggested starting point |
| --- | --- |
| Portrait or item | 1024 × 1024, recognizable subject, room for cropping or clear silhouette |
| Location illustration or backdrop | 1920 × 1080 or larger, compose for the target display |
| Token | 512 × 512, framed circular portrait, transparent exterior, consistent frame |
| Map | Use `battlemap-design` for tactical layouts and preparing supplied maps for play. Skip for an asset search or scenic backdrop alone. |
| Handout | Fit the document and intended print or display size. Check legibility and reveal timing. |

For framed tokens prefer a repeatable crop, mask, frame and resize of approved art. Choose the focal point visually, including horns, wings or a faceless subject. Offer bespoke, top-down or other styles when appropriate. Preview at full and tabletop size. Preserve the portrait. Approve the token separately before assignment. For now use GM-supplied audio and keep playlist setup and playback in `delivery`.

Show each new or revised result and ask for approval or changes unless review was explicitly waived. A verified draft still awaits approval. Save the approved asset itself and its source persistently. A chat attachment ID alone cannot support another client. Record any unsaved work honestly.

## Files, versions and dependencies

Respect existing names and layout. Prefer descriptive lowercase hyphenated filenames, stable approved names and a `source/` folder for originals. Keep editable masters. For Foundry use suitable WebP derivatives for art, transparent tokens and map backgrounds, retaining map data alongside them. Prefer lossless PNG for fine text and PDF for print. Preserve compatible supplied audio. Only prepare derivatives the GM needs.

For adventures keep approved deliverables under stable names in `art/`, `characters/<name>/`, `handouts/`, `maps/<location>/` or `audio/`. Keep reusable masters and prompts in `notes/sources/`, comparisons and previews in `notes/drafts/`. Preserve dependent file sets together. Store versions in the inventory. After an authorized move verify hashes and repair local paths, including history and derivatives. Retain installed Foundry references unchanged.

Maintain a private `notes/assets.json` in each relevant scope. Use stable IDs within a scope and campaign-relative file paths. Qualify cross-scope dependencies with `campaign:` or `adventures/<name>:` and pin source versions. Reference campaign records instead of copying them into every adventure. Example adventure inventory:

```json
{
  "schemaVersion": 1,
  "assets": [
    {
      "id": "quay-token",
      "kind": "token",
      "subject": "Quay guard",
      "purpose": "Encounter token",
      "file": "adventures/port/characters/quay-guard/token.webp",
      "version": 1,
      "approval": "pending",
      "origin": {"type": "derived", "changes": "Circular crop and brass frame"},
      "sources": [{"id": "campaign:quay-portrait", "version": 2}, {"id": "campaign:brass-frame", "version": 1}],
      "usedBy": ["adventures/port:gate-encounter"],
      "rights": {"redistribution": "unknown"},
      "history": []
    }
  ]
}
```

- Track actual source paths, version-specific approval or waiver, audience, dependencies and uses including verified Foundry references. Use a source digest where available. Record how and when each version was approved or superseded. Keep proposed uses distinct from installed ones. Check for duplicates and unresolved references when inventorying. Link checklist entries by ID. A found file starts as a candidate.
- Before replacing an approved version, show the impact on derivatives, documents and placements. Keep the current version in use while reviewing its successor. Archive the previous approved file and its record in history before replacement. Mark affected uses for review. Update only authorized dependents and verify them individually. Keep requested alternatives. Retain rejected drafts through authoring. Offer cleanup after final publication and require explicit approval for deletion.
- Record decisions and open items in the appropriate notes at each handoff. Use `read_campaign_text` and `write_campaign_text` for UTF-8 notes, inventory and credits. Create without expectedText. For edits supply the exact prior `expectedText`. Preserve unrelated records and manual edits. On conflict reread and reconcile. Reopen, parse JSON and verify links and saved results. Never send binary files through text tools.

## Provenance and credits

Use contextual collection by default. Record what is known at selection or creation. Ask about missing details when they affect intended use. Distinguish GM-created, supplied, purchased, Foundry or pack, freely available, AI-generated and derived sources. Preserve creator, product, provider, source link or pack reference, applicable terms, required credit wording and restrictions. For AI work privately record known involvement, service, model, date, prompt or prompt file, settings and reference assets. Distinguish generation, AI edits and ordinary processing. Follow each component of a composite. Never guess a creator, license or grant from access.

Default to private GM use. Track gaming group, public noncommercial and commercial distribution separately from play environment and output format. Before distribution review permissions for the selected versions and every source. Flag unknowns with options to verify, replace or omit. Continue unaffected work. Do not represent unresolved material as cleared.

When preparing credits or publication, generate or update a human-readable `CREDITS.md` at the appropriate scope root from the inventory. Include applicable contributions, authorship, third-party game material, asset credits, exact notices and license links. Preserve manual acknowledgments and consolidate repeated credits. For distribution default to a general disclosure of actual AI involvement, for example “Some illustrations were created with AI assistance” when accurate. Respect the GM's wording, detail preferences and applicable requirements. Recheck the approved scope on revision and include required credits in each selected edition. Keep prompts, private paths, purchase details, private notes and inventories out of published files. Check player-facing credits for spoilers.
