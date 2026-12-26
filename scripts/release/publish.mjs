import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { buildRelease } from "../release.mjs";
import { repo, url, stableURL } from "./policy.mjs";
import { api, gh, git } from "./github.mjs";
import { download, verifyBundle, digest } from "./bundle.mjs";

function publicHash(link) {
  return digest(execFileSync("curl", ["--fail", "--silent", "--show-error", "--location",
    "--proto", "=https", "--retry", "3", "--retry-all-errors", "--max-time", "180", link],
    { maxBuffer: 200 * 1024 * 1024 }));
}

// Never replace a tag or asset. A retry can fill a partial draft, or verify a published release.
export function publish({ info, commit, branch, dir, hashes }, github = api, upload = gh, hash = publicHash) {
  const tag = "v" + info.version;
  const prerelease = info.version !== info.base;
  const matches = github("releases?per_page=100").filter(r => r.tag_name === tag);
  assert.equal(matches.length, 1, "Expected one reviewed GitHub release draft or published release for " + tag);
  let [release] = matches;
  const path = "releases/" + release.id;
  const { target_commitish: target, name, body } = release;
  assert.ok(target === commit || (release.draft && branch && target === branch), "Wrong release target");
  assert.equal(release.prerelease, prerelease);
  assert.ok(body?.trim(), "Add reviewed notes to the GitHub release draft");
  function verifyAssets(partial) {
    for (const asset of release.assets) {
      assert.ok(Object.hasOwn(hashes, asset.name), "Unexpected release asset");
      assert.equal(asset.digest, "sha256:" + hashes[asset.name], "Existing asset differs");
    }
    if (!partial) assert.deepEqual(release.assets.map(a => a.name).sort(), Object.keys(hashes).sort());
  }
  verifyAssets(release.draft);
  if (release.draft) {
    for (const name of Object.keys(hashes)) {
      if (!release.assets.some(a => a.name === name)) upload("release", "upload", tag, join(dir, name), "--repo", repo);
    }
    release = github(path);
    assert.ok(release.draft && release.tag_name === tag && release.prerelease === prerelease &&
      release.target_commitish === target && release.name === name && release.body === body,
      "Release draft changed during upload. Review it before retrying.");
    verifyAssets(false);
    // Pin a branch-targeted draft to the tested commit. Leave the reviewed title and notes in GitHub.
    release = github(path, { method: "PATCH", target_commitish: commit, draft: false, make_latest: "false" });
    assert.ok(release.body === body && release.name === name, "Published notes differ from the draft");
  }
  assert.equal(release.draft, false);
  assert.equal(github("git/ref/tags/" + tag).object.sha, commit);
  for (const [name, expected] of Object.entries(hashes))
    assert.equal(hash(url + "/releases/download/" + tag + "/" + name), expected);
  if (!prerelease) {
    github(path, { method: "PATCH", make_latest: "true" });
    assert.equal(github("releases/latest").tag_name, tag);
    assert.equal(hash(stableURL), hashes["module.json"]);
  }
}

if (import.meta.main) {
  const env = process.env;
  assert.equal(env.GITHUB_REPOSITORY, repo);
  assert.ok(!env.CONCORDIUM_RELEASE_FILE);
  const info = await buildRelease();
  const commit = git("rev-parse", "HEAD");
  assert.equal(commit, env.GITHUB_SHA);
  assert.equal(api("git/ref/heads/" + env.GITHUB_REF_NAME).object.sha, commit, "Branch moved");
  if (info.version === info.base) {
    assert.equal(env.GITHUB_EVENT_NAME, "push");
    assert.equal(env.GITHUB_REF, "refs/heads/main");
  } else assert.equal(env.GITHUB_EVENT_NAME, "workflow_dispatch");
  const work = mkdtempSync(join(tmpdir(), "release-"));
  try {
    const dir = join(work, "verified");
    download({ id: env.ARTIFACT_ID, digest: "sha256:" + env.ARTIFACT_DIGEST }, dir);
    const hashes = verifyBundle(dir, info);
    publish({ info, dir, hashes, commit, branch: env.GITHUB_REF_NAME });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
