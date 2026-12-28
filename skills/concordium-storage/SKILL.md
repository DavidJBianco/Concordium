---
name: concordium-storage
description: Manage campaign files, uploads, collisions, reference repairs, moves and deletion.
---

# Campaign storage

For advice only, use bundled help without reading files, connecting to services or running commands. For live work confirm the world with `describe_capabilities`. Use `asset_library` with `operation: "capabilities"` to check the provider, actual root, picker access, limits and deletion support. Keep the GM's local materials, the shared library and Foundry world data distinct. Never upload recordings or transcripts. Never fall back to another library when a shared connection fails.

Use the `review` guide for dependent repairs or an interrupted transfer. Keep the specific backup, overwrite and removal requirements below.

## File changes

- Follow existing organization. Offer an appropriate subdirectory for approval when needed. Use library-relative paths. Page through `asset_library` listings. Compare candidate files with `stat` hashes. Offer reuse or a separate copy for identical files under different names. Exclude known backups from ordinary suggestions. Do not infer identity or backup status from names alone.
- Use `upload_campaign_asset` with an approved workspace path or omit it for GM file selection and poll with the request ID. Check size limits first. For oversized files suggest the GM's approved storage interface and verify the resulting path. Inspect an unknown result before retrying.
- **Different content at the same path.** Recommend a new name. Offer cancellation. FilePicker cannot replace a managed file. Before an S3 overwrite, scan the exact saved reference via `asset_references`. Show confirmed uses, possible wildcard hits, unchecked packs, scan errors and limits such as other worlds. Explain the risks and get explicit approval.
- Before an approved replacement, use `asset_library` copy to preserve the original beside it, e.g. `Maps/2026-12-18T142337Z-tavern.png`. Check for wildcards that could select the copy, warn and offer an alternative name. Never overwrite a backup. Verify its hash against the reviewed original and recheck the source. Stop on mismatch, changed review or failed backup. Use the matching upload review only. Provider versioning is additional protection. Never expire these copies automatically. For recovery of a previous version, offer to back up the current version first and wait for the GM's choice.
- **Move or rename.** Preview and confirm the operation, then verify the copy. Show the returned reference review before applying. `asset_references` supports scan, preview, apply and conditional undo. A review applies as a whole. If individual repairs are excluded, do not apply a broader review. Offer supported individual edits or manual repair. On exclusions or failures retain the original, explain that both copies remain and report affected references and causes. A successful move still leaves the source. Remove it only with explicit approval covering verified copying and all repairs, using a fresh deletion review. Reconfirm if the scope changes.
- **Deletion and cleanup.** Identify potentially unused files only on request. Unreferenced files may be reserved for later or used elsewhere. Show candidates, exclusions and risks. Disclose unchecked packs and other worlds before seeking approval. Offer a backup, or a ZIP for bulk cleanup. Require explicit confirmation of the final list. The current delete operation requires a scan even if asked to skip, blocks known or possible uses and scan errors, and is unavailable on FilePicker. Explain limits. Never bypass a block or continue after a requested backup fails.

## Specialized storage requests

Keep credentials private. Never ask for keys or complete configuration files. Never broaden permissions to troubleshoot. Confirm the audience before uploading. Anyone with a public URL may read the asset even if its journal is private.

- For an existing shared library, S3 setup, access problems or an audit load `storage-setup`.
- For new DigitalOcean Spaces buckets or explicit administrative provisioning or key rotation load `storage-provisioning`. Prefer guided setup with limited keys.
- For a transfer between libraries load `storage-migration` before planning or copying. Recommend a verified full server backup. Never promise complete migration or rollback.

## Backups and recovery

When asked to back up a campaign, explain that an asset ZIP omits world documents and offer a native world backup too. Backups are on demand.

1. Confirm scope and pause edits. `asset_backup` captures the managed library, including unused files and previous versions within its root. Keep workspace inclusion opt-in and private. Identify outside dependencies and ask about separate coverage. The tool cannot select an arbitrary subset, fetch external assets or include archives on another provider. If exclusions or additions are required, agree on a separate backup plan before proceeding.
2. Verify the ZIP. Report `verified`, `complete` and dependency coverage separately. Review manifest omissions, changed or unreadable files, external paths, affected documents, unchecked packs and truncation. Preserve partial archives and clearly label them incomplete in the report. Explain known causes. Targeted ZIP retries are unavailable. Offer to retry a full capture after corrections. Recommend a private off-server copy.
3. Preview `restore_assets` for a file, directory or library. Show missing, identical and conflicting files. Extra files stay untouched. Conflicts restore under new names. For exclusions use narrower reviews. Never substitute an overwrite. Require approval for the actual plan before passing its review value.
4. Check restored hashes. Inspect changed-path repair proposals and check for other broken references within available scope, even when paths stayed the same. Flag incomplete checks. Follow the repair review rules above. Do not claim a full world scan from a list of changed paths.

For world state, guide the GM through [Foundry Setup](https://foundryvtt.com/article/backups/). Right-click the world and choose **Take Backup**. When file access permits, copy the completed backup to private storage. Download controls vary. Use **Restore Latest** or **Manage Backups** to roll back the world after confirming the intended world and preserving current state. Reconnect and check `describe_capabilities` before reviewing asset repairs. Do not copy a running world database or automate provider-specific consoles.
