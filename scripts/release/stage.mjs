import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { buildRelease } from "../release.mjs";
import { digest, verifyBundle } from "./bundle.mjs";
import { git } from "./github.mjs";
import { url } from "./policy.mjs";

const info = await buildRelease();
const dir = join("dist/macos", info.version + "-" + info.buildNumber);
const tag = "v" + info.version;
const previous = git("describe", "--tags", "--match", "v[0-9]*", "--always", "--abbrev=0");
const changes = git("log", "--no-merges", "--format=- %s", previous.startsWith("v") ? previous + "..HEAD" : "HEAD");
const notes = [
  "# Concordium " + info.version,
  "Build " + info.buildNumber + " · Foundry module " + info.moduleVersion,
  "Use the matching module.json and Apple Silicon disk image. Back up your world before upgrading.",
  "[Installation and pairing](" + url + "/blob/" + tag + "/docs/quick-start.md)",
  "## Changes", changes
].join("\n\n") + "\n";
const file = join(dir, "RELEASE.md");
writeFileSync(file, notes);
appendFileSync(join(dir, "SHA256SUMS.txt"), digest(readFileSync(file)) + "  RELEASE.md\n");
verifyBundle(dir, info);
