---
name: concordium-storage-migration
description: Plan or run a transfer between libraries and reconcile interrupted copies.
---

# Migrate campaign assets

For advice stay offline. For live work verify the campaign, world, provider and actual library with `describe_capabilities` and `asset_library` capabilities. Keep credentials out of chat. Never switch providers to work around a failed connection.

## Migration requests

Wait for a request. Strongly recommend a verified complete server backup first. A world snapshot or a ZIP of one library alone may omit assets.

**Whole-library migration with exclusive access, online archiving and complete rollback is unavailable.** Do not substitute a partial transfer silently. For planning, inventory campaign-owned directories including unused files. Confirm boundaries, shared files, exclusions, size and a separate empty destination prefix, usually the world ID. Keep packages, world databases and excluded assets in place. Explain that other worlds, dynamic links and unscanned packs may be missed.

Run `asset_references` with `operation: "readiness"` before planning a transfer. Include requested compendiums in `packs`. Report supported references, unresolved uses, intentional exclusions and unscanned areas separately. A reference count can include multiple uses of one file. This does not check file existence or delivery. Check the actor prototype and placed tokens separately, including ring subject textures and turn markers. Preserve empty overrides. Call out global and actor-type turn marker changes explicitly. Direct the GM to Setup → Edit World for the background. Keep wildcard paths, custom fonts, unknown fields, module settings, scripts, flags and history for manual review.

Use the underlying Foundry Data path for each file. Concordium recognizes local cache tags such as `?v=3`, `?version=2`, `?cb=42`, bare timestamps and combinations of recognized cache parameters. Review all matched variants together. Repairs drop cache tags, preserve recognized viewer fragments and support undo to the exact original. Leave signed, transformed and unfamiliar queries for manual review. Do not strip arbitrary queries or force a possible match through a document update.

For an explicitly accepted limited transfer, `migrate_assets` copies a scene's discovered assets or named Foundry Data paths to configured S3 only. Check the source backup covers the actual files and verify the intended library first. Arrange exclusive use with the GM. The tool cannot enforce it. Do not disconnect users. Pause if anyone joins or the session changes. Review skipped paths, conflicts and destination before authorizing copying. Reinspect and preview again after interruption, with GM direction. Identical verified copies may be reused. Report `fileSummary` separately from `referenceSummary`. Review and approve reference changes separately. After applying or undoing, inspect remaining uses, conflicts and unscanned areas. If a write is unknown, inspect the saved state before retrying. Verify links and advise testing representative scenes, artwork, sounds and player access. Leave originals intact. Reference undo cannot roll back an entire migration.
