import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildRelease, releaseInfo } from "../release.mjs";
import { api, gh, git } from "./github.mjs";
import { download, verifyBundle } from "./bundle.mjs";
import { artifactName, checkBranch, repo, reviewContext, url, verifyCandidate } from "./policy.mjs";

const [mode, id] = process.argv.slice(2);
assert.ok(["hosted", "local"].includes(mode));
assert.match(id, /^\d+$/);
assert.ok(!process.env.CONCORDIUM_RELEASE_FILE);
const local = mode === "local";
const info = await buildRelease();
const head = git("rev-parse", "HEAD");
const run = api("actions/runs/" + id);
assert.equal(run.head_sha, head);
assert.equal(run.path, ".github/workflows/qualify.yml");
checkBranch(info, run.head_branch);
const { artifacts } = api("actions/runs/" + id + "/artifacts");
const artifact = artifacts.find(a => a.name === artifactName(run));
assert.ok(artifact && !artifact.expired, "Missing candidate. Repeat qualification.");
const status = {
  context: reviewContext, state: "success", target_url: url + "/actions/runs/" + id,
  description: artifact.id + " " + artifact.digest
};
if (local) {
  assert.equal(process.env.GITHUB_ACTIONS, undefined);
  assert.equal(git("status", "--porcelain"), "", "Use a clean checkout of the reviewed head");
  const creator = JSON.parse(gh("api", "user"));
  verifyCandidate({ run, artifact, approval: { ...status, creator }, head, branch: run.head_branch, owner: repo.split("/")[0] });
} else {
  assert.equal(process.env.GITHUB_RUN_ID, id);
}

const work = mkdtempSync(join(tmpdir(), "concordium-qualification-"));
try {
  const dir = join(work, "candidate");
  download(artifact, dir);
  verifyBundle(dir, info);
  const env = { ...process.env, CONCORDIUM_CANDIDATE_DIR: dir };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  delete env.CONCORDIUM_PREVIOUS_DIR;
  delete env.CONCORDIUM_LIVE_RELEASE;
  const previous = api("releases?per_page=100").find(r => !r.draft && r.tag_name !== "v" + info.version);
  if (previous) {
    const prior = releaseInfo({ version: previous.tag_name.slice(1) });
    const target = join(work, "previous");
    gh("release", "download", previous.tag_name, "--repo", repo, "--dir", target);
    const hashes = verifyBundle(target, prior);
    for (const [name, hash] of Object.entries(hashes))
      assert.equal(previous.assets.find(a => a.name === name)?.digest, "sha256:" + hash);
    env.CONCORDIUM_PREVIOUS_DIR = target;
  }
  if (local) env.CONCORDIUM_LIVE_RELEASE = "1";
  execFileSync(process.execPath, ["--test", "tests/installer.js"], { env, stdio: "inherit" });
  if (local) {
    console.log("Passed local qualification for " + info.version + " at " + head);
    if (process.argv[4] === "--approve") {
      assert.equal(git("status", "--porcelain"), "");
      assert.equal(git("rev-parse", "HEAD"), head);
      api("statuses/" + head, status);
      console.log("Recorded approval for " + status.description);
    }
  }
} finally {
  rmSync(work, { force: true, recursive: true });
}
