---
name: concordium-storage-provisioning
description: Create a Spaces bucket or explicitly provision cloud storage or rotate credentials.
---

# Set up cloud storage

For advice stay offline. For live work verify the campaign, world, provider and actual library with `describe_capabilities` and `asset_library` capabilities. Keep credentials out of chat. Never switch providers to work around a failed connection.

For ordinary file operations use MCP. For authorized CLI work use this registration's absolute Node and CLI paths in place of `node dist/server/cli.js` and retain its `--profile` and `--environment` arguments. Avoid global launchers and other checkouts. Prefer limited credentials and no anonymous writes or listings. Confirm the audience before uploading. Keep confidential material out of publicly readable libraries. Anyone with a public URL may read the asset even if its journal is private.

For a new Spaces bucket use the guided steps. For administrative provisioning require a separate explicit request. When connecting a library or auditing the result use `storage-setup`.

## Guided DigitalOcean Spaces setup

Use this path first for a GM setting up Spaces. Walk through one step at a time, waiting for the GM at each dashboard decision. The GM operates DigitalOcean and enters the key in the companion. **Never ask for keys, a token, a screenshot of credentials or the contents of the profile in chat.** No all-buckets key or API token is needed.

1. Ask which campaign folder and Foundry site to use. Start with a separate test campaign and empty bucket for a rehearsal. Open the intended world as GM, approve pairing if prompted, then confirm the connected world in Concordium and check **Storage**. For an existing connection, choose **Test Bucket** on its summary. Keys are never shown there. For a new bucket, open **Help & Troubleshooting → Set up DigitalOcean Spaces**.
2. Guide the GM to [create a bucket](https://cloud.digitalocean.com/spaces/new) under the intended team and project. Choose Standard Storage, a nearby region and a unique name without private details. Leave the CDN off and file listing restricted. Have the GM review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it. Only the bucket name and region code are needed in conversation.
3. For browser delivery, open the bucket’s **Settings → CORS Configurations → Add**. Paste the **Origin** copied from **Help & Troubleshooting → Set up DigitalOcean Spaces** and select GET and HEAD. Save the rule. This allows the Foundry site to request files in a browser. It does not grant permission to read a private file.
4. In **Spaces → Access Keys → Create Access Key**, choose **Limited access**, only this bucket and **Read/Write/Delete**. Use a dedicated key for Foundry and separate keys for each GM. Follow the shared library steps in `storage-setup` with the regional service address such as `https://nyc3.digitaloceanspaces.com` and signing region `us-east-1`. The first companion connection shows the world details automatically. For another campaign select **Add Campaign Storage**. Have the GM select a campaign and enter their own key privately.
5. Have the GM select **Test Bucket**. Any edits require a new test. After success, finish pending work. Saving can restart the server and disconnect clients. Choose **Save** to recheck and return to the summary. The companion uses `storage test-bucket` and `storage connect-bucket` over a private pipe. Saved connections use `storage test CAMPAIGN` without stopping the server. The check lists with the key, checks that anonymous listing is denied and tries to read one existing asset anonymously. An empty folder leaves delivery unverified. It cannot confirm the key’s full scope, write access, CORS, versioning or player visibility. It does not change cloud settings.
6. Reconnect the AI client or use **Start Server** at the top of any panel. In Foundry, a solid green anvil means connected. An orange ring means the GM tab is trying to reconnect. If the anvil is outlined without a ring, click once to try again. Verify the intended world with `describe_capabilities`. Call `asset_library` with `operation: "capabilities"` and the explicit campaign. Confirm the provider and bucket. With approval, upload a disposable, non-sensitive image, check the listing and test the URL in a player browser if sharing was selected. Report direct access and Foundry picker results separately. Use the audit in `storage-setup` when available.

If the client cannot run local commands, guide the GM through the companion and use the MCP tools for verification. Do not switch to administrative provisioning to fix an access error. [Versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) is a separate API operation. Do not assume it is enabled.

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
