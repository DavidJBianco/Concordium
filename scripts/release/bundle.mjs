import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { releaseURLs, repo } from "./policy.mjs";
import { run } from "./github.mjs";

export const digest = bytes => createHash("sha256").update(bytes).digest("hex");
export const fileNames = info => [
  "Concordium-" + info.version + "-" + info.buildNumber + "-macos-arm64.dmg",
  "concordium.zip", "module.json", "SHA256SUMS.txt", "RELEASE.md"
];

export function verifyBundle(dir, info) {
  const names = fileNames(info);
  assert.deepEqual(readdirSync(dir).sort(), [...names].sort(), "Unexpected candidate contents");
  const hashes = {};
  for (const name of names) {
    const file = join(dir, name);
    assert.ok(lstatSync(file).isFile());
    hashes[name] = digest(readFileSync(file));
  }
  const sums = names.filter(n => n !== "SHA256SUMS.txt").map(n => hashes[n] + "  " + n + "\n").join("");
  assert.equal(readFileSync(join(dir, "SHA256SUMS.txt"), "utf8"), sums);
  const zip = join(dir, "concordium.zip");
  const entries = run("unzip", "-Z1", zip).split("\n");
  assert.ok(entries.every(n => /^[a-z0-9-]+\.js$|^(LICENSE|setup\.html|control\.css|module\.json|zod-LICENSE|tssrp6a-LICENSE)$/i.test(n)));
  assert.equal(new Set(entries).size, entries.length);
  for (const name of ["bridge.js", "LICENSE", "zod-LICENSE", "tssrp6a-LICENSE", "control.css", "installed.js"])
    assert.ok(entries.includes(name), "Missing " + name);
  const raw = readFileSync(join(dir, "module.json"), "utf8");
  assert.equal(execFileSync("unzip", ["-p", zip, "module.json"], { encoding: "utf8" }), raw);
  const manifest = JSON.parse(raw);
  const urls = releaseURLs(info);
  assert.equal(manifest.id, "concordium");
  assert.equal(manifest.version, info.moduleVersion);
  assert.equal(manifest.manifest, urls.manifest);
  assert.equal(manifest.download, urls.download);
  return hashes;
}

// Verify the Actions archive itself before extracting any executable files.
export function download(artifact, dir) {
  assert.match(String(artifact.id), /^\d+$/);
  const bytes = execFileSync("gh", ["api", "repos/" + repo + "/actions/artifacts/" + artifact.id + "/zip"],
    { maxBuffer: 200 * 1024 * 1024 });
  assert.equal("sha256:" + digest(bytes), artifact.digest, "Candidate archive changed");
  const file = dir + ".zip";
  writeFileSync(file, bytes, { flag: "wx" });
  const files = run("unzip", "-Z1", file).split("\n");
  assert.ok(files.every(n => /^[A-Za-z0-9][A-Za-z0-9.-]+$/.test(n)));
  assert.equal(files.length, new Set(files).size);
  mkdirSync(dir);
  run("unzip", "-q", file, "-d", dir);
}
