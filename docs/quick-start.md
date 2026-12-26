# Concordium Quick Start

**Private test · 0.8.0-dev build 4 · Foundry module 0.8.0.4**

Concordium lets your chat app work with your open Foundry game. You’ll install two pieces, then pair once for each combination of Foundry site, world, GM account, and browser.

- **The Mac companion (.dmg)** runs a local MCP server that gives your chat app Foundry tools.
- **The Foundry module (.zip)** connects your Foundry browser tab to the companion running on your computer.

**NOTE: Concordium requires Game Master (GM) access to Foundry. Assistant GMs can use it if a GM grants them permission. Players and Trusted Players cannot connect to Concordium.**

**You’ll need** a Mac with an Apple M-series chip running macOS 15 or later, ChatGPT or Claude Desktop, and GM access to a Foundry VTT v14 world. The examples below include D&D 5e. See the [usage guide](usage.md#game-systems-and-switching-worlds) for other game systems and supported versions.

🚨 **This is a prerelease build of Concordium. Both Concordium and your AI assistant can make mistakes, potentially causing unintended changes to your Foundry world or campaign files. Use a test world and keep current backups of anything important.** 🚨

## Step 1. Install the Mac companion

1. Open `Concordium-0.8.0-dev-4-macos-arm64.dmg`. Drag the **Concordium** icon into **Applications**, eject the disk image, then open the app from Applications.
2. This build has no Developer ID signature and hasn’t been notarized by Apple. If macOS blocks it on first launch, verify the source before following [Apple’s instructions](https://support.apple.com/en-us/102445) to open it.
3. In the Concordium window, look for **Server running** and **Waiting for Foundry**. Closing the window leaves the companion running. Click the anvil in the Mac menu bar and choose **Show Concordium** to reopen the window or **Quit Concordium** to stop the app and its server.

## Step 2. Connect your chat app

1. In Concordium, open the **AI Apps** tab and choose **ChatGPT** or **Claude Desktop**.
2. Click **Configure** to register Concordium as a local MCP server. This replaces any previous Concordium entry but will not disrupt any other MCP servers you may have configured. Look for the Concordium window to show the **Configured** status for your chat app.
3. Quit your chat app with **⌘Q** and reopen it. Start a fresh conversation in **Codex** mode in ChatGPT desktop or **Chats** in Claude Desktop.

Try this prompt to check the MCP connection. It works even before you connect Foundry.

> Use Concordium’s `get_skill` tool to retrieve its setup guide. Confirm that you can access it and briefly summarize what Concordium can do.

## Step 3. Install the Foundry module

**Host already installed the module from this DMG’s matching ZIP?** Skip to “Enable the module” below. This system-adapter build uses bridge protocol 5. Another development build can show the same module version and use a different protocol. Confirm the package source with the host before connecting.

1. Close the world. Extract `concordium.zip` into `Data/modules/concordium/` in Foundry’s [User Data directory](https://foundryvtt.com/article/configuration/). For hosted Foundry servers, use the hosting provider’s file manager or ask your administrator.
2. Check that `module.json` and `bridge.js` sit directly inside `Data/modules/concordium/`. Restart the Foundry server so it discovers the [new module](https://foundryvtt.com/article/modules/).

**Enable the module.** On your Mac, open the world in your browser and log in as GM. In **Settings → Manage Modules**, enable **Concordium**, save, and allow the world to reload.

## Step 4. Pair your GM tab

The module in your GM browser tab automatically contacts the companion on your Mac. **Allow local network access if your browser asks.** When a new pairing is needed, the companion opens the pairing window even if you’ve closed its main window.

1. Foundry shows a six-digit code. Check the **site**, **world**, and **GM** in the Mac pairing window against your game.
2. Enter the code **only in Concordium** and click **Pair & Connect**. The code expires after five minutes or one attempt. Keep it out of chat.
3. Look for **Foundry connected**. Keep the GM tab open. This browser remembers the pairing for this world and GM.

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

Check for **your world**, **GM access**, and module **0.8.0.4**. If the world is wrong, switch GM tabs and repeat the check before continuing.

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

- **No code?** If you see **Foundry connected**, you’re already paired. Otherwise, check **Server running**, close other connected GM tabs, and click the outlined anvil in Foundry’s left toolbar.
- **Pairing failed?** A mistyped or expired code can’t be reused. If Foundry shows **Connection help**, click **Pair this browser**. To start pairing manually, open **Game Settings → Configure Settings → Concordium → Setup and connection help → Pair this browser** in Foundry. Enter the new code in the Mac companion and click **Pair & Connect**.
- **No Concordium tools?** Check for **Configured** in **AI Apps**. Quit and reopen your chat app while Concordium is running, then retry in a new conversation.
- **Reporting a problem?** Include the step, expected result, actual result, and versions. Omit pairing codes, credentials, and private campaign details.
