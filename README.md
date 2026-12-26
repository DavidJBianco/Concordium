<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/concordium-app.svg">
    <img src="assets/concordium.svg" alt="" width="64" height="64" align="center">
  </picture>
  Concordium
</h1>

Concordium lets a game master prepare and run a Foundry VTT game from a conversation with an AI assistant. Ask it to turn your notes into editable journals, check what each player can see, or help resolve a turn using the rules of your world.

> The party is about to reach the watchtower. Check whether both players can control their characters and see the courtyard. Is the prisoner visible through the closed door? Report what you can verify. Leave the scene unchanged.

You can follow up with a specific change, inspect it in Foundry, and decide when to bring the players into the scene.

## What you can do

| At the table | Try asking |
| --- | --- |
| Prepare clues | “Make a player handout from the letter. Keep my notes about the author in a separate GM-only entry. Show me the plan first.” |
| Rehearse a scene | “Make a private copy of the courtyard and stage the encounter there. Keep the players on their current map.” |
| Run a session | “Show the letter only to the investigator who found it. Then tell me whose turn it is.” |
| Manage a campaign | “Check which scenes still reference the old map folder. List the proposed repairs before changing any links.” |

The companion includes guides for common GM tasks and adapters for **D&D 5e**, **Call of Cthulhu 7th Edition** and **Dungeon Crawler Carl**. Available actions depend on the installed versions and your world. Other systems can still use supported core features such as journals, scenes and ordinary dice. See [game systems and compatibility](docs/usage.md#game-systems-and-switching-worlds).

## Quickstart

This prerelease targets **Foundry VTT v14** and **Apple Silicon Macs running macOS 15 or later**. You need GM access to a world and an AI client that supports the Model Context Protocol (MCP), such as ChatGPT or Claude Desktop.

1. **Install the matching pair.** If you have a DMG and module ZIP, follow the [Quick Start](docs/quick-start.md). To run a development build, follow the [source checkout instructions](docs/usage.md#development-checkout).
2. **Connect your AI app** in the Mac companion. Open the world as GM, enable the module and [pair the browser](docs/usage.md#4-connect-the-gm-tab). Keep the companion running and the GM tab open.
3. **Try a read-only request.** “Which world and game system are connected? Tell me what you can do without changing anything.”

The companion runs the MCP server on your Mac. The module acts through your GM browser tab, even if Foundry is hosted elsewhere. **Connected clients can use your GM permissions.** Use a trusted client, keep pairing codes out of chat, and start with a backed-up test world. Your AI provider may receive material the assistant reads.

The [usage guide](docs/usage.md) has worked examples, storage options, player access checks and recovery steps.

## Bridge updates

Use the companion and module from the same build. If the connection fails after an update, follow [Bridge updates](docs/usage.md#bridge-updates) and [connection troubleshooting](docs/usage.md#troubleshoot-the-connection).

## For Developers

- [Architecture](docs/architecture.md) follows a request from the AI client to the GM tab.
- [How to create a game system adapter](docs/system-adapters/create-an-adapter.md) walks through a tested example.
- [Contributing](CONTRIBUTING.md) covers development on `dev`, [builds and tests](docs/desktop-checks.md#build-and-test) and the [roadmap](docs/roadmap.md).
- [Security](SECURITY.md) explains how to report a vulnerability privately.

## License and credits

Concordium is available under the [MIT License](LICENSE). See [Credits and further reading](CREDITS.md) for external software, assets and sources behind the guides.
