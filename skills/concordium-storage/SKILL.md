---
name: concordium-storage
description: Configure, audit or rotate Concordium campaign storage on DigitalOcean Spaces or AWS S3. Guide GMs through independent asset and Foundry world recovery.
---

# Campaign storage

For ordinary file operations use the MCP tools directly. Use the CLI from this MCP registration. In the examples below, replace `node dist/server/cli.js` with its absolute Node and CLI paths and keep the registered `--profile` and `--environment` arguments. Avoid global launchers and other checkouts. Prefer one bucket per campaign, limited runtime credentials for that bucket, anonymous object reads and no anonymous writes or listings. A known URL is readable even for an image used only in a GM journal.

## Guided DigitalOcean Spaces setup

Use this path first for a GM setting up Spaces. Walk through one step at a time, waiting for the GM at each dashboard decision. The GM operates DigitalOcean and enters the key in the companion. **Never ask for keys, a token, a screenshot of credentials or the contents of the profile in chat.** No all-buckets key or API token is needed.

1. Ask which campaign folder and Foundry site to use. Start with a separate test campaign and empty bucket for a rehearsal. In Concordium, save the Foundry address under **General Settings** and check **Storage**. For an existing connection, choose **Test Bucket** on its summary. Keys are never shown there. For a new bucket, open **Help & Troubleshooting → Set up DigitalOcean Spaces**.
2. Guide the GM to [create a bucket](https://cloud.digitalocean.com/spaces/new) under the intended team and project. Choose Standard Storage, a nearby region and a unique name without private details. Leave the CDN off and file listing restricted. Have the GM review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it. Only the bucket name and region code are needed in conversation.
3. For browser delivery, open the bucket’s **Settings → CORS Configurations → Add**. Paste the **Origin** copied from **Help & Troubleshooting → Set up DigitalOcean Spaces** and select GET and HEAD. Save the rule. This allows the Foundry site to request files in a browser. It does not grant permission to read a private file.
4. In **Spaces → Access Keys → Create Access Key**, choose **Limited access**, only this bucket and **Read/Write/Delete**. Have the GM keep the key page open and paste both parts directly into **Storage**. The first bucket opens the form automatically. For another campaign, select **Enter Bucket Details**. Use the campaign folder name, bucket name and short region code. Confirm whether anyone with a link should be able to read new uploads. Leave sharing off unless the GM wants public delivery. Never upload private session sources or backups.
5. Have the GM select **Test Bucket**. Any edits require a new test. After success, finish pending work and stop the server if running. This disconnects clients. Choose **Save** to recheck and return to the summary. The companion uses `storage test-spaces` and `storage connect-spaces` over a private pipe. Saved connections use `storage test CAMPAIGN` without stopping the server. The check lists with the key and checks that listing without it is denied. It cannot confirm the key’s full scope, write access, CORS, versioning or player visibility. It does not change cloud settings.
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

Use `asset_backup` to create and verify a private ZIP. Check omissions, consistency changes and dependency findings even when hashes pass. Explain skipped packs, unknown coverage, missing files and assets outside the library. Pause edits before retrying an incomplete capture. Preview `restore_assets` for a file, directory or full library. Review conflicts and confirm the returned review value. Show the GM any link changes before applying `asset_references`. Keep original files through cleanup review. Keep workspace archives and session sources local.

For world state, guide the GM through [Foundry Setup](https://foundryvtt.com/article/backups/). Right-click the world and choose **Take Backup**. When file access permits, copy the completed backup to private storage. Download controls vary. Use **Restore Latest** or **Manage Backups** to roll back the world after confirming the intended world and preserving current state. Reconnect and check `describe_capabilities` before reviewing asset repairs. Do not copy a running world database or automate provider-specific consoles.
