# Credits and further reading

The packaged companion and module include their software libraries. For normal play, you supply [Foundry Virtual Tabletop](https://foundryvtt.com/), your world’s game system and a compatible AI client. You can skip everything under [Tests and showcases](#tests-and-showcases).

## License scope

The [MIT license](LICENSE) covers the project’s source and original artwork, including the icons and showcase portraits, to the extent the contributors hold rights in them. Outside works remain subject to their own terms. References to installed assets do not grant redistribution rights.

## Concordium companion and Foundry module

| Component | Outside software | Where to find the credits |
| --- | --- | --- |
| macOS companion | The installer includes Node.js and the local server’s libraries, including the Model Context Protocol SDK. | The [macOS packager](scripts/package-macos.mjs) writes `Node-LICENSE.txt` and `Third-party notices.txt` to the app’s `Contents/Resources` folder. |
| Foundry module | Zod by Colin McDonnell validates data. The tssrp6a library by Benjamin Grosse, Dmitry Bufistov and Denis Kruschinski supports browser pairing. | The [module build](scripts/build.mjs) includes `zod-LICENSE` and `tssrp6a-LICENSE` in the ZIP. |

Concordium includes adapters for D&D 5e, Call of Cthulhu 7th Edition and Dungeon Crawler Carl. Foundry loads the game system installed for your world. The adapters use that system’s rules and data. The game systems and rulebooks are distributed separately.

The D&D adapter and its guide adapt the rules for checks, damage, concentration and spell targets.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>.

The Carl adapter’s vehicle calculations, damage review and GM guidance also draw on Renegade Game Studios’ [Dungeon Crawler Carl RPG Core Rulebook](https://dungeoncrawlercarl.renegadegamestudios.com/dungeon-crawler-carl-rpg-core-rulebook/).

## Build tools

The [adapter builder](scripts/adapter-sources.mjs) uses [yaml](https://github.com/eemeli/yaml) by Eemeli Aro (ISC) to read skill metadata. This dependency runs only during development and packaging.

## Tests and showcases

These tools and assets stay outside the companion and module packages.

### Test harness

- The [live Foundry harness](tests/live/harness.mjs) uses Playwright and Chromium to operate GM and player clients.
- The [source tests](docs/desktop-checks.md#build-and-test) use rclone to simulate S3 storage locally. [Repository privacy checks](docs/desktop-checks.md#local-privacy-checks) use Gitleaks.
- The [system switching tests](agents/system-adapters/milestone-d.md) use ALIEN to check how Concordium works without a dedicated adapter.

### Showcase artwork, audio and add-ons

- **Artwork** — The [Watchtower showcase](tests/live/showcase.mjs) references Foundry’s lit iron lantern, steel lantern and exit icons by path. Other test scenes also use token and item icons from the local Foundry installation.
- **Audio** — Foundry’s Epic combat theme supplies turn cues on the Watchtower GM client.
- **Initiative display** — [Carousel Combat Tracker](https://github.com/theripper93/combat-tracker-dock) by theripper93 displays turn order in the Watchtower showcase. The [presentation helper](tests/live/presentation.mjs) installs a pinned release in the isolated test environment.

## Further reading

These sources inform development and GM guidance. They require no installation.

- The [system study](agents/system-adapters/study.md#evidence-and-scope) cites the Foundry implementations and rulebook passages consulted for the three adapters and the ALIEN comparison. The [Keeper procedures](agents/system-adapters/milestone-c.md) document additional Call of Cthulhu references.
- Foundry Virtual Tabletop’s [Backups and Snapshots](https://foundryvtt.com/article/backups/) explains the world backup and recovery options used in the [campaign backup skill](skills/concordium-storage-backups/SKILL.md#backups-and-recovery).
- [How to run Skill Challenges in Dungeons & Dragons 5.5e](https://www.gamesradar.com/tabletop-gaming/how-to-run-skill-challenges-in-dungeons-and-dragons-5-5e/) by Joel Franey, GamesRadar+, 25 December 2026. The [D&D 5e skill challenges guide](systems/dnd5e/skills/skill-challenges/SKILL.md) adapts his best-of-five format and combines the party’s checks against a shared DC each round.

<!-- For roleplaying articles, credit the original source alongside the affected skill.
- [Article title](canonical URL) by Author, publication and date. How the idea informs [skill or section](relative link).
-->
