import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gh, git, output } from "./github.mjs";
import { prepare, repo } from "./policy.mjs";

// Run from the default branch. Never execute package scripts from the target branch.
const [from, choice] = process.argv.slice(2);
assert.equal(process.env.GITHUB_REF, "refs/heads/main");
assert.equal(process.env.GITHUB_REPOSITORY, repo);
assert.match(from, /^(?:dev|main|release\/\d+\.\d+\.\d+)$/);
const source = "origin/" + from;
const current = JSON.parse(git("show", source + ":package.json")).version;
const { branch, info } = prepare(current, choice, from);
const tag = "v" + info.version;
assert.ok(!git("tag", "-l", tag), "Existing release tag");
if (branch !== from) assert.ok(!git("branch", "-r", "--list", "origin/" + branch), "Branch exists");
git("switch", "-c", branch, source);
const read = file => JSON.parse(readFileSync(file, "utf8"));
const pkg = read("package.json");
const lock = read("package-lock.json");
assert.equal(lock.packages[""].version, current);
pkg.version = lock.version = lock.packages[""].version = info.version;
for (const [path, data] of [["package.json", pkg], ["package-lock.json", lock]])
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
git("add", "--", "package.json", "package-lock.json");
git("-c", "user.name=github-actions[bot]", "-c", "user.email=github-actions[bot]@users.noreply.github.com",
  "commit", "-m", "Prepare Concordium " + tag);
git("push", "origin", "HEAD:refs/heads/" + branch);
output({ sha: git("rev-parse", "HEAD") });
if (info.version === info.base) {
  const existing = gh("pr", "list", "--repo", repo, "--base", "main", "--head", branch, "--json", "url", "--jq", ".[0].url // empty");
  console.log(existing || gh("pr", "create", "--repo", repo, "--base", "main", "--head", branch,
    "--draft", "--title", "Release Concordium " + tag, "--body",
    "Qualify this exact head, review the downloads and rerun the promotion check. " +
    "Save and review the GitHub release draft for " + tag + " targeting main before merging. Merge authorizes publication."));
}
console.log("Review " + branch + " and dispatch Qualify release for " + tag);
