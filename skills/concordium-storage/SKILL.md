---
name: concordium-storage
description: Manage Foundry campaign files, uploads, duplicates, references, moves, migrations, backups and recovery. Set up or troubleshoot native storage, S3-compatible buckets, shared GM access, credentials and player delivery.
---

# Campaign storage

For advice only, use bundled help without reading files, connecting to services or running commands. For live work confirm the world with `describe_capabilities`. Use `asset_library` with `operation: "capabilities"` to check the provider, actual root, picker access, limits and deletion support. Keep the GM's local materials, the shared library and Foundry world data distinct. Never upload recordings or transcripts. Never fall back to another library when a shared connection fails.

## File changes

- Follow existing organization. Offer an appropriate subdirectory for approval when needed. Use library-relative paths. Page through `asset_library` listings. Compare candidate files with `stat` hashes. Offer reuse or a separate copy for identical files under different names. Exclude known backups from ordinary suggestions. Do not infer identity or backup status from names alone.
- Use `upload_campaign_asset` with an approved workspace path or omit it for GM file selection and poll with the request ID. Check size limits first. For oversized files suggest the GM's approved storage interface and verify the resulting path. Inspect an unknown result before retrying.
- **Different content at the same path.** Recommend a new name. Offer cancellation. FilePicker cannot replace a managed file. Before an S3 overwrite, scan the exact saved reference via `asset_references`. Show confirmed uses, possible wildcard hits, unchecked packs, scan errors and limits such as other worlds. Explain the risks and get explicit approval.
- Before an approved replacement, use `asset_library` copy to preserve the original beside it, e.g. `Maps/2026-12-18T142337Z-tavern.png`. Check for wildcards that could select the copy, warn and offer an alternative name. Never overwrite a backup. Verify its hash against the reviewed original and recheck the source. Stop on mismatch, changed review or failed backup. Use the matching upload review only. Provider versioning is additional protection. Never expire these copies automatically. For recovery of a previous version, offer to back up the current version first and wait for the GM's choice.
- **Move or rename.** Preview and confirm the operation, then verify the copy. Show the returned reference review before applying. `asset_references` supports scan, preview, apply and conditional undo. A review applies as a whole. If individual repairs are excluded, do not apply a broader review. Offer supported individual edits or manual repair. On exclusions or failures retain the original, explain that both copies remain and report affected references and causes. A successful move still leaves the source. Remove it only with explicit approval covering verified copying and all repairs, using a fresh deletion review. Reconfirm if the scope changes.
- **Deletion and cleanup.** Identify potentially unused files only on request. Unreferenced files may be reserved for later or used elsewhere. Show candidates, exclusions and risks. Disclose unchecked packs and other worlds before seeking approval. Offer a backup, or a ZIP for bulk cleanup. Require explicit confirmation of the final list. The current delete operation requires a scan even if asked to skip, blocks known or possible uses and scan errors, and is unavailable on FilePicker. Explain limits. Never bypass a block or continue after a requested backup fails.

## Migration requests

Wait for a request. Strongly recommend a verified complete server backup first. A world snapshot or a ZIP of one library alone may omit assets.

**Whole-library migration with exclusive access, online archiving and complete rollback is unavailable.** Do not substitute a partial transfer silently. For planning, inventory campaign-owned directories including unused files. Confirm boundaries, shared files, exclusions, size and a separate empty destination prefix, usually the world ID. Keep packages, world databases and excluded assets in place. Explain that other worlds, dynamic links and unscanned packs may be missed.

For an explicitly accepted limited transfer, `migrate_assets` copies a scene's discovered assets or named Foundry Data paths to configured S3 only. Check the source backup covers the actual files and verify the intended library first. Arrange exclusive use with the GM. The tool cannot enforce it. Do not disconnect users. Pause if anyone joins or the session changes. Review skipped paths, conflicts and destination before authorizing copying. Reinspect and preview again after interruption, with GM direction. Identical verified copies may be reused. Review and approve reference changes separately. Verify links and advise testing representative scenes, artwork, sounds and player access. Leave originals intact. Reference undo cannot roll back an entire migration.

## Storage setup and administration

For ordinary file operations use MCP. For authorized CLI work use this registration's absolute Node and CLI paths in place of `node dist/server/cli.js` and retain its `--profile` and `--environment` arguments. Avoid global launchers and other checkouts. Prefer limited credentials and no anonymous writes or listings. Keep uploads private unless the GM requests public delivery. Anyone with a public URL may read the asset even if its journal is private.

## Shared library

Confirm the world with `describe_capabilities` when connected. Keep setup provider-neutral until the GM identifies a provider. Work one step at a time. Let the GM make configuration changes and enter credentials privately. Never request keys, pairing codes, screenshots of credentials or complete configuration files.

1. **Check native storage first.** Ask the GM to open the File Browser → Amazon S3. If the intended bucket opens, skip server setup. Otherwise confirm the host supports [Foundry’s native S3 configuration](https://foundryvtt.com/article/aws-s3/). Ask only for non-secret details such as the service address, signing region and bucket name.
2. **Configure the server once.** Give Foundry a dedicated limited key. Back up the configuration. Guide the GM through creating or updating **Config/aws.json**. Never replace **options.json**. Preserve any existing configuration. Use a `buckets` array of allowed names, `region`, a service `endpoint` for a custom provider, and a `credentials` object with `accessKeyId` and `secretAccessKey`. In Foundry Setup, set **AWS Configuration Path** to `aws.json`. Save and restart the server when the table is ready. Have the GM rejoin and verify the bucket in the native picker before continuing.
3. **Choose the world library.** A full GM selects **Game Settings → Concordium → Campaign Storage → S3 in Foundry**. Check the discovered address and select the intended bucket. Supply the provider’s signing region, optional folder and, only if needed, advanced path style or public address. Confirm the intended audience. Leave public links off by default. Saving checks folder access and reconnects GMs. It does not migrate files.
4. **Connect each GM.** Use a different limited key per GM. In **Storage**, check the inherited details or choose **Use World Details**. Verify the address independently before entering keys. Enter the local campaign folder name and personal key. Test, save and reconnect. For a working connection use **Replace My Keys** to change the credentials. Never redirect an existing key to another service. Workspaces and backups remain local.
5. **Verify.** Check the paired world again. Use `asset_library` with `operation: "capabilities"`. Confirm the shared bucket and folder and report `pickerAccess` separately. With permission, upload a disposable image, check its native listing and, if intended, verify the scene as a player. Restore test state. If access fails, keep unrelated work available and do not switch libraries.

If the S3 tab is absent, check the filename, server restart and server log. For a missing bucket, verify the explicit bucket list and Foundry’s read access. A signature error can result from mismatched credentials or the wrong signing region. Have the GM recheck the correct key pair privately before suggesting replacement. Distinguish Foundry’s key from each companion key. Never broaden access to troubleshoot. If a native folder is readable but an image fails for players, check its URL, read policy and CORS separately.

## Guided DigitalOcean Spaces setup

Use this path first for a GM setting up Spaces. Walk through one step at a time, waiting for the GM at each dashboard decision. The GM operates DigitalOcean and enters the key in the companion. **Never ask for keys, a token, a screenshot of credentials or the contents of the profile in chat.** No all-buckets key or API token is needed.

1. Ask which campaign folder and Foundry site to use. Start with a separate test campaign and empty bucket for a rehearsal. In Concordium, save the Foundry address under **General Settings** and check **Storage**. For an existing connection, choose **Test Bucket** on its summary. Keys are never shown there. For a new bucket, open **Help & Troubleshooting → Set up DigitalOcean Spaces**.
2. Guide the GM to [create a bucket](https://cloud.digitalocean.com/spaces/new) under the intended team and project. Choose Standard Storage, a nearby region and a unique name without private details. Leave the CDN off and file listing restricted. Have the GM review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it. Only the bucket name and region code are needed in conversation.
3. For browser delivery, open the bucket’s **Settings → CORS Configurations → Add**. Paste the **Origin** copied from **Help & Troubleshooting → Set up DigitalOcean Spaces** and select GET and HEAD. Save the rule. This allows the Foundry site to request files in a browser. It does not grant permission to read a private file.
4. In **Spaces → Access Keys → Create Access Key**, choose **Limited access**, only this bucket and **Read/Write/Delete**. Use a dedicated key for Foundry and separate keys for each GM. Follow the shared library steps above with the regional service address such as `https://nyc3.digitaloceanspaces.com` and signing region `us-east-1`. The first companion connection shows the world details automatically. For another campaign select **Use World Details**. Have the GM enter the local folder name and their own key privately.
5. Have the GM select **Test Bucket**. Any edits require a new test. After success, finish pending work. Saving can restart the server and disconnect clients. Choose **Save** to recheck and return to the summary. The companion uses `storage test-bucket` and `storage connect-bucket` over a private pipe. Saved connections use `storage test CAMPAIGN` without stopping the server. The check lists with the key and checks that listing without it is denied. It cannot confirm the key’s full scope, write access, CORS, versioning or player visibility. It does not change cloud settings.
6. Reconnect the AI client or use **Help & Troubleshooting → Start Server**. In Foundry, a solid green anvil means connected. An orange ring means the GM tab is trying to reconnect. If the anvil is outlined without a ring, click once to try again. Verify the intended world with `describe_capabilities`. Call `asset_library` with `operation: "capabilities"` and the explicit campaign. Confirm the provider and bucket. With approval, upload a disposable, non-sensitive image, check the listing and test the URL in a player browser if sharing was selected. Report direct access and Foundry picker results separately. Use the audit below when available.

If the client cannot run local commands, guide the GM through the companion and use the MCP tools for verification. Do not switch to administrative provisioning to fix an access error. [Versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) is a separate API operation. Do not assume it is enabled.

## Connect or audit

1. Identify the campaign and intended Foundry origin. Use `asset_library` with `operation: "capabilities"` and the campaign name. FilePicker works without any S3 setup. For S3, report `pickerAccess` separately. A readable result confirms a native listing of this bucket and prefix. A failed or unverified listing does not disable direct access.
2. For an existing configuration run `node dist/server/cli.js storage check Harbor`. Report `differences`, `unverified`, the sample URL read, origin read and listing results separately. Compare effective policy and ACLs with the intended audience. Set `expectedPublicRead` and `expectedVersioning` if the campaign has specific expectations. Only after approval to attempt an anonymous write, run `node dist/server/cli.js storage check-write Harbor` on the approved test scope. It attempts a unique empty object and conditionally cleans up a verified write. Check `writeProbe.cleanup`. Report a manual inspection requirement or retained versions, and never delete an object with a mismatched identity.
3. For manual setup outside the guided Spaces path, use the existing owner-only config from `node dist/server/cli.js setup`. Use the same checkout and profile as the running server. Keep temporary administrative credentials in a private file outside the repository, campaign workspace and active server profile. Never print or request keys in chat.

## Administrative provisioning by explicit request

For Spaces this requires an all-buckets key and a separate API token to issue limited keys. Explain that scope before proceeding. Keep the guided path available.

Use this shape for a temporary request file with mode 0600. Have the GM populate the credential fields locally. For AWS use `aws`, an AWS region and omit `token`. For Spaces use the location code and an API token with permission to create limited Spaces keys. Set `create` only for an approved new bucket. The optional `prefix` is relative to the bucket.

```json
{
  "campaign": "Harbor", "provider": "spaces", "region": "nyc3",
  "bucket": "example-harbor", "prefix": "", "origins": ["https://game.example.com"],
  "create": true, "makePublic": true, "versioning": true,
  "accessKeyId": "TEMPORARY_ADMIN_ID", "secretAccessKey": "TEMPORARY_ADMIN_SECRET",
  "token": "TEMPORARY_SPACES_API_TOKEN"
}
```

1. Run `node dist/server/cli.js storage plan /absolute/path/request.json`. Explain the proposed account, region, bucket, prefix, credential scope, public reads, bucket-wide CORS and versioning, and possible storage and transfer costs. Review existing policies before changes. Never weaken account-wide access blocks or expose backup contents. Spaces keys are bucket-wide. Use separate buckets if credentials must isolate campaigns.
2. With explicit approval of those changes, use `apply` instead of `plan`. Use `rotate` only when a replacement key is requested. Setup can partially succeed. Inspect existing buckets, users, policies and keys after an interruption before retrying. If an existing policy conflicts, preserve it and show the GM what needs review. Spaces uses public object ACLs for new uploads and AWS uses a scoped read policy. Existing private objects may still be inaccessible.
3. Stop the server with `node dist/server/cli.js stop` and reconnect the client using its pinned registration. The campaign workspace and storage settings load together. Reconnect the GM, rerun the audit and check a disposable upload through MCP. Test loading its URL in an ordinary player browser when available. For a rotation, retire the prior key only after verification and approval. Remove temporary setup secrets when finished. Never give Concordium or Foundry permanent administration privileges.
4. Recheck `asset_library` capabilities with the GM online. Keep direct S3 if discovery fails. Avoid broadening credential scope just to make the picker work.

## Backups and recovery

When asked to back up a campaign, explain that an asset ZIP omits world documents and offer a native world backup too. Backups are on demand.

1. Confirm scope and pause edits. `asset_backup` captures the managed library, including unused files and previous versions within its root. Keep workspace inclusion opt-in and private. Identify outside dependencies and ask about separate coverage. The tool cannot select an arbitrary subset, fetch external assets or include archives on another provider. If exclusions or additions are required, agree on a separate backup plan before proceeding.
2. Verify the ZIP. Report `verified`, `complete` and dependency coverage separately. Review manifest omissions, changed or unreadable files, external paths, affected documents, unchecked packs and truncation. Preserve partial archives and clearly label them incomplete in the report. Explain known causes. Targeted ZIP retries are unavailable. Offer to retry a full capture after corrections. Recommend a private off-server copy.
3. Preview `restore_assets` for a file, directory or library. Show missing, identical and conflicting files. Extra files stay untouched. Conflicts restore under new names. For exclusions use narrower reviews. Never substitute an overwrite. Require approval for the actual plan before passing its review value.
4. Check restored hashes. Inspect changed-path repair proposals and check for other broken references within available scope, even when paths stayed the same. Flag incomplete checks. Follow the repair review rules above. Do not claim a full world scan from a list of changed paths.

For world state, guide the GM through [Foundry Setup](https://foundryvtt.com/article/backups/). Right-click the world and choose **Take Backup**. When file access permits, copy the completed backup to private storage. Download controls vary. Use **Restore Latest** or **Manage Backups** to roll back the world after confirming the intended world and preserving current state. Reconnect and check `describe_capabilities` before reviewing asset repairs. Do not copy a running world database or automate provider-specific consoles.
