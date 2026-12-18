---
name: concordium-storage
description: Configure, audit or rotate Concordium campaign storage on DigitalOcean Spaces or AWS S3. Guide GMs through independent asset and Foundry world recovery.
---

# Campaign storage

For ordinary file operations use the MCP tools directly. Use the CLI from this MCP registration. In the examples below, replace `node dist/server/cli.js` with its absolute Node and CLI paths and keep the registered `--profile` and `--environment` arguments. Avoid global launchers and other checkouts. Prefer one bucket per campaign, limited runtime credentials for that bucket, anonymous object reads and no anonymous writes or listings. A known URL is readable even for an image used only in a GM journal.

## Connect or audit

1. Identify the campaign and intended Foundry origin. Use `asset_library` with `operation: "capabilities"` and the campaign name. FilePicker works without any S3 setup. For S3, report `pickerAccess` separately. A readable result confirms a native listing of this bucket and prefix. A failed or unverified listing does not disable direct access.
2. For an existing configuration run `node dist/server/cli.js storage check Harbor`. Report `differences`, `unverified`, the sample URL read, origin read and listing results separately. Compare effective policy and ACLs with the intended audience. Set `expectedPublicRead` and `expectedVersioning` if the campaign has specific expectations. Only after approval to attempt an anonymous write, run `node dist/server/cli.js storage check-write Harbor` on the approved test scope. It attempts a unique empty object and conditionally cleans up a verified write. Check `writeProbe.cleanup`. Report a manual inspection requirement or retained versions, and never delete an object with a mismatched identity.
3. If the GM wants a new connection, use the existing owner-only config from `node dist/server/cli.js setup`. Use the same checkout and profile as the running server. Keep temporary administrative credentials in a private file outside the repository, campaign workspace and active server profile. Never print or request keys in chat.

## Provision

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

Use `asset_backup` to create and verify a private ZIP. Check omissions, consistency changes and dependency findings even when hashes pass. Explain skipped packs, unknown coverage, missing files and assets outside the library. Pause edits before retrying an incomplete capture. Preview `restore_assets` for a file, directory or full library. Review conflicts and confirm the returned review value. Show the GM any link changes before applying `asset_references`. Keep original files through cleanup review. Keep workspace archives and session sources local.

For world state, guide the GM through [Foundry Setup](https://foundryvtt.com/article/backups/). Right-click the world and choose **Take Backup**. When file access permits, copy the completed backup to private storage. Download controls vary. Use **Restore Latest** or **Manage Backups** to roll back the world after confirming the intended world and preserving current state. Reconnect and check `describe_capabilities` before reviewing asset repairs. Do not copy a running world database or automate provider-specific consoles.
