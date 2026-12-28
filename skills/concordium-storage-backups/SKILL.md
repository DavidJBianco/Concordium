---
name: concordium-storage-backups
description: Back up or restore assets and worlds, or check archive coverage.
---

# Back up and restore campaign data

For advice stay offline. For live work confirm the world, provider and library root using `describe_capabilities` and `asset_library` capabilities. Distinguish the workspace, library and world documents. Never request credentials. After interruption verify what was saved or restored before resuming.

## Backups and recovery

When asked to back up a campaign, explain that an asset ZIP omits world documents and offer a native world backup too. Backups are on demand.

1. Confirm scope and pause edits. `asset_backup` captures the managed library, including unused files and previous versions within its root. Keep workspace inclusion opt-in and private. Identify outside dependencies and ask about separate coverage. The tool cannot select an arbitrary subset, fetch external assets or include archives on another provider. If exclusions or additions are required, agree on a separate backup plan before proceeding.
2. Verify the ZIP. Report `verified`, `complete` and dependency coverage separately. Review manifest omissions, changed or unreadable files, external paths, affected documents, unchecked packs and truncation. Preserve partial archives and clearly label them incomplete in the report. Explain known causes. Targeted ZIP retries are unavailable. Offer to retry a full capture after corrections. Recommend a private off-server copy.
3. Preview `restore_assets` for a file, directory or library. Show missing, identical and conflicting files. Extra files stay untouched. Conflicts restore under new names. For exclusions use narrower reviews. Never substitute an overwrite. Require approval for the actual plan before passing its review value.
4. Check restored hashes. Inspect changed-path repair proposals and check for other broken references within available scope, even when paths stayed the same. Flag incomplete checks. For reference repairs follow `storage` and review the scope with the GM. Do not claim a full world scan from a list of changed paths.

For world state, guide the GM through [Foundry Setup](https://foundryvtt.com/article/backups/). Right-click the world and choose **Take Backup**. When file access permits, copy the completed backup to private storage. Download controls vary. Use **Restore Latest** or **Manage Backups** to roll back the world after confirming the intended world and preserving current state. Reconnect and check `describe_capabilities` before reviewing asset repairs. Do not copy a running world database or automate provider-specific consoles.
