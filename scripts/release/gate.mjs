import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRelease, nextRelease, releaseInfo } from "../release.mjs";
import { api, git, output } from "./github.mjs";
import { checkBranch, repo, reviewContext, sourceOnly, verifyCandidate } from "./policy.mjs";

const env = process.env;
assert.equal(env.GITHUB_REPOSITORY, repo);
assert.ok(!env.CONCORDIUM_RELEASE_FILE);
const mode = process.argv[2];
const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH));
const info = await buildRelease();
const commit = git("rev-parse", "HEAD");
assert.equal(commit, env.GITHUB_SHA);
const tag = "v" + info.version;
const stable = info.version === info.base;

function validateHistory(allowRetry) {
  const tags = git("tag", "-l", "v*").split("\n").filter(Boolean);
  for (const existing of tags) {
    if (allowRetry && existing === tag) {
      assert.equal(git("rev-parse", existing + "^{commit}"), commit, "Tag already used");
      continue;
    }
    const previous = releaseInfo({ version: existing.slice(1) });
    if (previous.base === info.base || previous.version === previous.base)
      nextRelease(previous, { version: info.version });
  }
}

function checkPromotion() {
  const pr = mode === "pr" ? event.pull_request :
    api("commits/" + commit + "/pulls").find(p => p.merged_at && p.base.ref === "main" && p.merge_commit_sha === commit);
  const before = mode === "pr" ? pr.base.sha : event.before;
  assert.match(before, /^[a-f0-9]{40}$/);
  const files = git("diff", "--name-only", "-z", before, commit).split("\0").filter(Boolean);
  if (sourceOnly({ number: pr?.number, branch: pr?.head.ref, before, files })) {
    console.log("Source-only change. No publication.");
    return;
  }
  assert.ok(pr && pr.head.repo.full_name === repo && pr.base.ref === "main", "Expected a release PR");
  assert.ok(stable, "Only stable releases may promote software to main");
  const { sha: head, ref: branch } = pr.head;
  assert.equal(git("rev-parse", "HEAD^{tree}"), api("git/commits/" + head).tree.sha,
    "Merge changes the candidate. Reconcile the branches and qualify again.");
  const previous = releaseInfo(JSON.parse(git("show", before + ":package.json")));
  nextRelease(previous, { version: info.version });
  if (previous.base === previous.version) {
    const latest = api("releases/latest");
    assert.ok(latest.tag_name === "v" + previous.version || (mode === "push" && latest.tag_name === tag),
      "Finish the previous stable publication first");
  }
  return { head, branch };
}

function approved({ head, branch }) {
  checkBranch(info, branch);
  validateHistory(mode !== "pr");
  const approval = api("commits/" + head + "/statuses?per_page=100").find(s => s.context === reviewContext);
  assert.ok(approval, "Run the trusted Mac qualification for this head, then rerun this check");
  const id = approval.description?.split(" ")[0];
  assert.match(id, /^\d+$/);
  const artifact = api("actions/artifacts/" + id);
  const run = api("actions/runs/" + artifact.workflow_run.id);
  verifyCandidate({ run, artifact, approval, head, branch, owner: repo.split("/")[0] });
  output({ publish: true, artifact: id, digest: artifact.digest.slice(7), head });
}

if (mode === "pr" || mode === "push") {
  const target = checkPromotion();
  if (target) approved(target);
} else {
  assert.ok(["qualify", "prerelease"].includes(mode) && env.GITHUB_REF_TYPE === "branch");
  const branch = env.GITHUB_REF_NAME;
  checkBranch(info, branch);
  assert.equal(api("git/ref/heads/" + branch).object.sha, commit, "Stale branch head");
  if (mode === "qualify") {
    validateHistory(false);
    output({ folder: "dist/macos/" + info.version + "-" + info.buildNumber });
  } else {
    assert.ok(!stable && event.inputs.version === info.version, "Confirm the exact prerelease version");
    approved({ head: commit, branch });
  }
}
