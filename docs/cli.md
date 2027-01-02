# Concordium CLI reference

Use the [Quick Start](quick-start.md) for normal installation and the [usage guide](usage.md) for GM workflows. The CLI lets you inspect the local setup, manage client registrations and work with campaign folders and storage. The companion owns the running server.

[Profiles](#profiles-and-settings) · [Server and pairing](#server-and-pairing) · [Clients](#client-registration) · [Targets](#named-targets) · [Folders](#campaign-folders) · [Storage](#storage) · [Media](#stage-media)

## Run a command

Examples use the root of a [built checkout](desktop-checks.md#run-from-a-checkout). For an installed app, substitute the absolute Node and CLI paths from **AI Clients → Manual setup → Settings**. Keep the generated `--profile` and `--environment` arguments for that copy. Omit the registration’s `stdio` command when running a different command. Never mix installed and checkout paths.

```sh
node dist/server/cli.js --help
node dist/server/cli.js settings
node dist/server/cli.js workspace show
```

The [command parser](../server/cli.ts) defines accepted options. Treat status, settings and client registrations as private. They can identify your computer, campaign, active world and browser. Keep credentials and pairing codes out of commands, chat and version control.

## Profiles and settings

Use the same `--profile PATH` for every command and the companion. A custom profile keeps settings, private backups, credentials and logs separate. Its default campaign folder is a sibling named `<profile>-campaigns`. Keep the profile outside your campaign folder and Git. Restrict the directory to your account (0700) and sensitive files to 0600.

Try a disposable profile without connecting to Foundry or registering any client.

```sh
sandbox=$(mktemp -d)
node dist/server/cli.js setup --profile "$sandbox/profile"
node dist/server/cli.js settings --profile "$sandbox/profile"
node dist/server/cli.js workspace show --profile "$sandbox/profile"
```

| Command | Effect |
| --- | --- |
| `setup [--root PATH]` | Initialize the private configuration and campaign directory. Print their locations. Use `workspace use` for a later switch. |
| `settings` | Inspect the selected profile, workspace, preferences, build, bridge protocol and guides. |
| `configure --origin URL` | Save the Foundry site preference. Normal browser pairing discovers the site automatically. |
| `configure --http` or `configure --no-http` | Enable or disable the local Streamable HTTP endpoint. |

Stop the server before `configure`, then restart it from the companion. HTTP is off by default. Use `http://127.0.0.1:8765/mcp` with the `Authorization: Bearer <token>` header. Read the credential locally from the file identified by `tokenFile` in `status`. To rotate it, stop the server, remove only that credential file, start the server again with HTTP enabled and update the client. Older clients using `http.token` need the new credential.

Send the bearer credential on every request and omit `Mcp-Session-Id` for both protocol generations. Use `127.0.0.1` or `localhost` with the actual listener port in the Host header. If the client sends an Origin, it must use HTTP and one of those same loopback addresses and port. The request body limit is 23 MiB.

## Server and pairing

| Command | Purpose |
| --- | --- |
| `status` | Check the current server, profile, connections, operation count and pending or saved pairings. |
| `compatibility` | Refresh the compatibility report from the connected GM tab. Review identifying details before sharing. |
| `stop` | Stop this environment’s server. Finish pending work first. Restart from the companion. |
| `pair` | Read a JSON object from standard input with the pending request’s `id` and six-digit `code` as a string. |
| `forget` | Read a JSON object containing only the saved pairing’s `id` from standard input. |

Use **Paired Worlds** for interactive pairing. For automation, check `bridge.pending` or `bridge.paired` in `status`, verify the site, world and GM, and supply the request privately over a pipe. Check status again afterward. Neither operation is an MCP tool. See [browser revocation and permissions](usage.md#connect-the-gm-tab).

## Client registration

```sh
node dist/server/cli.js client-config
node dist/server/cli.js client-config status chatgpt
node dist/server/cli.js client-config status claude
```

- `client-config` prints a pinned stdio registration. Preserve the absolute command and all arguments. Use `--target NAME` to generate a named registration for manual setup.
- `client-config status|configure|replace|remove chatgpt|claude|claude-code` manages the default stdio entry. Choose one action and one client without connection overrides. Use the same absolute `CODEX_HOME` for custom ChatGPT settings. Claude Code requires `--project PATH` with an absolute path to an existing project. Its `.mcp.json` can be shared through version control.
- Run `status`, review the destination and pass the returned `revision` as `--revision ID` when changing settings. `configure` adds a missing entry. A different registration requires explicit `replace` with the reviewed revision, which discards custom options on that entry. `remove` only removes an exact match. Refresh after intervening edits and restart the client after saving.
- `stdio` connects the MCP client to the running companion. Reserve standard output for MCP traffic. Only the companion starts the server. The old `serve` and `keep-alive` commands no longer start it.
- `stdio` and plain `client-config` accept `--origin URL`, `--port NUMBER`, `--http` and `--target NAME`. Match the running environment. Use `configure` to change saved preferences.

Older `--workspace` registrations keep working. Old `--storage-only` registrations stop with a migration message. Review the folder first, then regenerate the registration with `client-config`. Use an empty campaign folder if you want to keep existing local files separate.

## Named targets

Named targets are optional. For a live world, add a target to the config, preserving your actual campaign root and any storage settings.

```json
{
  "campaignRoot": "/absolute/path/to/Campaigns",
  "targets": {
    "harbor-live": {
      "campaign": "Harbor",
      "origin": "https://game.example.com",
      "world": "harbor"
    }
  }
}
```

Generate a separate registration with `node dist/server/cli.js client-config --target harbor-live`. Give each registration a distinct name in the client. Named stdio sessions share one server while keeping their campaign instructions and target checks separate. With optional HTTP enabled, use `http://127.0.0.1:8765/mcp/harbor-live` with the same environment’s bearer credential. Named endpoints
verify the GM tab's server origin and world before dispatch. One GM tab can
connect to each local server at a time. Disconnect it before connecting a different server or world. The default
`/mcp` endpoint follows the active paired GM tab.

## Campaign folders

From a development checkout, close clients that might reconnect, then run `node dist/server/cli.js stop`. Choose one of the following commands and reconnect afterwards. Your registration, credentials, targets, logs and private backups stay with the profile.

| Goal | Command |
|---|---|
| Select a workspace containing Campaigns and optional System Rules and Assets | `node dist/server/cli.js workspace select "$HOME/Documents/Concordium"` |
| Move the managed folders into a new workspace | `node dist/server/cli.js workspace relocate "/Volumes/Games/Concordium"` |
| Use a legacy campaign collection in place | `node dist/server/cli.js workspace use "/Volumes/Games/Campaigns"` |
| Move just a legacy campaign collection | `node dist/server/cli.js workspace move "/Volumes/Games/Other Campaigns"` |
| Switch back to the profile default | `node dist/server/cli.js workspace reset` |

`select`, `use` and `reset` leave the original files in place. Select an existing workspace directory. The companion creates `Campaigns` there if missing. The development build saves `workspaceRoot` for explicit workspace selections and still reads `campaignRoot` for older configurations. Keep whichever key is already present when editing other settings. A custom legacy collection has no shared library until you choose a workspace. For a legacy collection, `relocate` moves only that collection into the new workspace’s `Campaigns` directory.

See [campaign folder safeguards](usage.md#change-the-campaign-folder) before moving files. To use an existing collection from another profile, select its folder with `workspace use` and configure any storage credentials separately.

## Storage

Use the companion’s [Storage panel](usage.md#use-s3-for-a-campaign) for interactive setup. For CLI operations, replace `CAMPAIGN` with a configured campaign name and `FILE` with a private request file. The table lists arguments after `node dist/server/cli.js storage`.

| Arguments | Purpose |
| --- | --- |
| `campaigns [NAME]` | List campaign folders. Supplying a name creates that campaign folder if necessary. |
| `test CAMPAIGN` | Check a saved connection and anonymous listing restrictions. |
| `check CAMPAIGN` | Audit read access and optional versioning expectations. |
| `check-write CAMPAIGN` | Include a temporary anonymous write probe. Requires explicit approval. |
| `plan FILE` | Review a provisioning request before making any changes. |
| `apply FILE` | Provision the reviewed resources and save the connection. May change remote access and incur charges. |
| `rotate FILE` | Issue replacement credentials for an existing mapping. Verify access before retiring old keys. |

For administrative requests, see the [request format and permissions](../skills/concordium-storage-provisioning/SKILL.md#administrative-provisioning-by-explicit-request). Keep the file owner-only outside the campaign and repository. Review the provider, bucket, public access, origins and requested changes before authorizing any write.

### Companion storage operations

These subcommands take one JSON request over non-interactive standard input. Use the companion to prepare and review requests. The [storage configuration](../server/storage-admin.ts) and [file access checks](../server/file-access.ts) define their validation rules.

| Arguments | Purpose |
| --- | --- |
| `test-bucket`, `test-spaces` | Test unsaved connection details. |
| `connect-bucket`, `connect-spaces` | Recheck and save the selected mapping. |
| `remove-bucket` | Remove the reviewed local mapping. The remote bucket remains. |
| `match-uploads` | Match new uploads to the connected world’s setting. |
| `check-files` | Review a page of existing objects. |
| `publish-file`, `fix-files` | Change access for one reviewed asset or a confirmed batch. Verify the result before retrying. |

### Manual S3 configuration

Run `node dist/server/cli.js setup` and add a top-level `storage` entry to the `config.json` at the printed path. Preserve the existing folder setting and `targets`. Keep this file owner-only (0600) outside the workspace. For example, the following entry uses DigitalOcean Spaces.

```json
{
  "storage": {
    "Harbor": {
      "provider": "s3",
      "region": "us-east-1",
      "endpoint": "https://nyc3.digitaloceanspaces.com",
      "bucket": "example-harbor",
      "objectPublicRead": true,
      "accessKeyId": "BUCKET_SCOPED_ID",
      "secretAccessKey": "BUCKET_SCOPED_SECRET"
    }
  }
}
```

For Spaces, the endpoint selects the datacenter. The [JavaScript SDK](https://docs.digitalocean.com/products/spaces/how-to/use-aws-sdks/) uses `us-east-1` for signing in this example. For AWS, use the service address shown in Campaign Storage or omit `endpoint` for the matching regional default. Use a scoped read policy only for assets intended to be public. Prefer one bucket per campaign. A shared bucket requires disjoint `prefix` values. Optional `publicBaseUrl` is the bucket URL before that prefix. Strongly restrict each application's credentials to its required bucket or prefix. Deny anonymous listing and writing. **Anyone who knows or guesses an asset URL can read it**, even when its Foundry document is GM-only. Keep confidential files and backups elsewhere.

Every startup loads the profile’s storage configuration alongside its campaign workspace. Restart after config changes. Specify `campaign` on calls when using multiple libraries. Direct S3 requires a paired GM and the matching world library. If the picker can access the same location, both see current objects on the next listing. There is no resync step.

The [built-in storage guide](usage.md#built-in-foundry-guides) covers provisioning, checking access and rotating keys with the native CLI. Run `node dist/server/cli.js storage check Harbor` to audit a configured library. Neither cloud CLI is required.

With the GM connected, `asset_library` checks whether Foundry’s File Browser can list the configured S3 bucket and prefix. `pickerAccess` reports `readable` for a successful listing, `unavailable` for a failed listing, or `unverified` without a compatible GM connection. This checks browsing only. The paired server can use its own matching S3 key even if Foundry’s picker cannot browse that bucket.

The read-only audit compares anonymous listing, a sample asset read and optional versioning expectations. Review `differences` and `unverified` separately. Set an explicit read expectation when the bucket’s policy differs from the audit default of anonymous reads. Set `expectedPublicRead` or `expectedVersioning` in the campaign storage settings to customize the audit. The audit tests the configured delivery URL and reports a separate origin read when using a custom hostname. Results cover only the tested requests and sample object.

Only with approval to test writes, run `node dist/server/cli.js storage check-write Harbor`. This also attempts an unsigned, create-only PUT of a unique empty object at the bucket endpoint. If accepted, it checks the object's identity before conditional cleanup. Check `writeProbe.cleanup` for any object requiring inspection. A versioned bucket may retain the probe version. The default `check` never attempts a write.

## Stage media

The [media staging helper](../scripts/stage-media.mjs) is a separate script in the source checkout.

Preview the media inventory from the repository root with the GM tab connected. The helper uses stdio. Pass `--target harbor-live` to select a configured target and the same `--profile` if you chose a custom profile. Create the destination in the world's campaign asset root first. Supply the world ID from `describe_capabilities`.

```sh
node scripts/stage-media.mjs --world my-world --directory props seal.png "Inn at Night.mp3"
```

Add `--upload` to stage missing files. The helper prints their Foundry paths, reuses files previously staged by content in that directory, and flags unsupported files or files above 16 MiB. Inspect the destination after an interrupted upload. For media already on the host, use its path from `browse_assets`.
