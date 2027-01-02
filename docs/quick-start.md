# Concordium Quick Start

Concordium lets your chat app work with your open Foundry game. You’ll download the Mac companion and copy the Foundry module’s installation link from the **same GitHub release**. Then you’ll pair your GM browser tab with the companion.

**You’ll need** a Mac with an Apple M-series chip running macOS 15 or later, ChatGPT or Claude Desktop, and GM access to a Foundry VTT v14 world. The examples below include D&D 5e. See the [usage guide](usage.md#game-systems-and-switching-worlds) for other game systems and supported versions.

**Start in a test world and keep current backups.** Your AI client can use your GM permissions and access local campaign files. Assistant GMs need a GM’s permission to connect. Players and Trusted Players cannot connect.

See the [current release status](../README.md#quickstart) before downloading.

## Step 1. Install the Mac companion

1. Open [Concordium releases](https://github.com/DavidJBianco/Concordium/releases) on GitHub. Expand **Assets** under the latest release and download the file ending in `-macos-arm64.dmg`. Keep the release page open for Step 3.
2. Open the disk image, drag **Concordium** into **Applications**, then eject the disk image. Open Concordium from Applications.
3. If the app opens, look for **Running** and **Waiting for a world** in Overview. Continue to Step 2. If macOS blocks the app, see the first-launch instructions below.

### If macOS blocks the first launch

This prerelease hasn’t been notarized by Apple. If Apple says it **could not verify that Concordium is free of malware**, follow these steps only if you trust the source. **Stop** if macOS says the app is damaged, contains malware or will damage your computer. See [Apple’s guide to these warnings](https://support.apple.com/en-us/102445).

1. Click **Done**. Confirm you downloaded the disk image from [Concordium’s GitHub releases](https://github.com/DavidJBianco/Concordium/releases). Download `SHA256SUMS.txt` from the same release.
2. In Terminal, type `shasum -a 256` followed by a space. Drag the downloaded DMG from Finder into Terminal and press **Return**. Compare the result with the long string beside the DMG’s filename in `SHA256SUMS.txt`. Stop if they differ.
3. Open **Apple menu → System Settings → Privacy & Security**. Scroll down to **Security** and click **Open Anyway** beside the message about Concordium.
4. Confirm that you want to open Concordium and authenticate if prompted. When the app shows **Running** and **Waiting for a world** in Overview, continue to [Step 2](#step-2-connect-your-chat-app).

Closing the window leaves the companion running. Click the anvil in the Mac menu bar and choose **Show Concordium** to reopen the window or **Quit Concordium** to stop the app and its server.

## Step 2. Connect your chat app

1. In the Concordium sidebar, select **AI Clients** and choose **Codex** (also used by ChatGPT desktop by default) or **Claude Desktop**. For project setup in Claude Code, see [AI apps](usage.md#ai-apps).
2. For a new entry, click **Configure Automatically…**, check the destination and command, then confirm **Configure**. If you see **Needs updating**, choose **Review Changes…** and check the proposed replacement before choosing **Replace Existing Entry**. This replaces that entry including custom options. Other servers keep their settings. Look for **Configured**.
3. Quit your chat app with **⌘Q** and reopen it. Start a fresh conversation in **Codex** mode in ChatGPT desktop or **Chats** in Claude Desktop.

Try this prompt to check the MCP connection. It works even before you connect Foundry.

> Use Concordium’s `get_skill` tool to retrieve its setup guide. Confirm that you can access it and briefly summarize what Concordium can do.

## Step 3. Install the Foundry module

1. Return to the GitHub release you used for the companion. Under **Assets**, Control-click `module.json` and choose **Copy Link** or **Copy Link Address**. The link should end in `/module.json`.
2. In [Foundry Setup](https://foundryvtt.com/article/modules/), open **Add-on Modules → Install Module**. If someone else manages the server, send them the link and ask them to install the module.
3. Paste the link into **Manifest URL** at the bottom of the window and click **Install**. Foundry downloads and installs the matching module automatically.

**Enable the module.** On your Mac, open the world in your browser and log in as GM. In **Settings → Manage Modules**, enable **Concordium**, save, and allow the world to reload.

## Step 4. Pair your GM tab

The module in your GM browser tab automatically contacts the companion on your Mac. **Allow local network access if your browser asks.** When a new pairing is needed, the companion opens the pairing window even if you’ve closed its main window.

1. Foundry shows a six-digit code. Check the **site**, **world**, and **GM** in the Mac pairing window against your game.
2. Enter the code **only in Concordium** and click **Pair & Connect**. The code expires after five minutes or one attempt. Keep it out of chat.
3. In Overview, look for **Connected** beside Foundry. Keep the GM tab open. This browser remembers the pairing for this world and GM.

### Connect or disconnect from Foundry

With a scene open, look for the **Concordium anvil** at the bottom of Foundry’s leftmost toolbar. Scroll down if needed.

| Anvil | What it means | Click to |
| --- | --- | --- |
| Outline | Disconnected | Connect or retry pairing |
| Orange ring | Waiting for the companion or Foundry | Stop trying |
| Solid green | Connected | Disconnect this GM tab |

Turning the anvil off pauses automatic connection for this GM, world, and browser until you click it again. It keeps any existing pairing. Your chat app can still access local campaign files through the companion. To stop that access too, choose **Quit Concordium** from the Mac menu bar.

---

## Test the Foundry connection

Start with this prompt in your chat app.

> Use Concordium to call `describe_capabilities`. Report my world, GM status, Foundry version, game system and version, and Concordium module version.

Confirm **your world** and **GM access**. Check the reported module version against the `version` in the same release’s `module.json`. If the world is wrong, switch GM tabs and repeat the check before continuing.

### Explore without making changes

Replace the bracketed names with ones from your world.

**Find a forgotten clue**

> Search my Foundry journals for [Blackwater Mill]. Summarize the clues, cite the journal pages, and list any linked map pins. Keep GM secrets separate. Don’t change or share anything.

**Rehearse a scene**

> Check [Old Watchtower] for broken journal pins, missing teleport destinations, and encounter links that need attention. Prioritize the fixes. Leave the scene unchanged.

**Get a combat briefing**

> Inspect the current D&D 5e encounter. Who acts next, who’s concentrating, and who is below half HP? Include relevant conditions. Don’t advance the turn or post to chat.

### Optional · Save an editable handout

Create an empty, GM-only journal entry named **Concordium Test** in your test world. Then ask your chat app to draft a clue.

> Write three dated entries from a ferryman’s log. Hide a clue about a boat that returned empty. Show me the draft here and wait for approval.

If you like it, send this follow-up.

> Save the approved draft as one editable Markdown page titled “The Empty Boat” in the existing “Concordium Test” journal. Keep it GM-only. Read it back to verify the save.

Open the page in Foundry’s journal editor to check the result.

## If you get stuck

- **Module installation failed?** Copy the link directly from the `module.json` asset. The release page address and ZIP download link won’t work in **Manifest URL**.
- **No code?** If you see **Foundry connected**, you’re already paired. Otherwise, check **Server running**, close other connected GM tabs, and click the outlined anvil in Foundry’s left toolbar.
- **Pairing failed?** A mistyped or expired code can’t be reused. If Foundry shows **Connection help**, click **Pair this browser**. To start pairing manually, open **Game Settings → Configure Settings → Concordium → Setup and connection help → Pair this browser** in Foundry. Enter the new code in the Mac companion and click **Pair & Connect**.
- **No Concordium tools?** Check for **Configured** in **AI Clients**. Quit and reopen your chat app while Concordium is running, then retry in a new conversation.
- **Reporting a problem?** Include the step, expected result, actual result, and versions. Omit pairing codes, credentials, and private campaign details. For suspected vulnerabilities, follow the [private reporting instructions](../SECURITY.md#send-a-private-report).
