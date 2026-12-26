import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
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
export function publish({ info, commit, dir, hashes, notes }, github = api, upload = gh, hash = publicHash) {
  const tag = "v" + info.version;
  const prerelease = info.version !== info.base;
  const releases = github("releases?per_page=100");
  let release = releases.find(r => r.tag_name === tag);
  const target = { tag_name: tag, target_commitish: commit, name: "Concordium " + info.version, body: notes, prerelease };
  if (!release) release = github("releases", { ...target, draft: true });
  const path = "releases/" + release.id;
  assert.equal(release.target_commitish, commit);
  assert.equal(release.prerelease, prerelease);
  assert.equal(release.body.replaceAll("\r\n", "\n").trim(), notes.trim());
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
    verifyAssets(false);
    release = github(path, { method: "PATCH", draft: false, make_latest: "false" });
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
    publish({ info, dir, hashes, commit, notes: readFileSync(join(dir, "RELEASE.md"), "utf8") });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
