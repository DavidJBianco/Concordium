import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { releaseInfo } from "../scripts/release.mjs";
import { artifactName, bootstrap, checkBranch, prepare, releaseURLs, repo, sourceOnly, stableURL, url,
  verifyCandidate } from "../scripts/release/policy.mjs";
import { digest, fileNames, verifyBundle } from "../scripts/release/bundle.mjs";
import { publish } from "../scripts/release/publish.mjs";

const alpha = releaseInfo({ version: "0.8.0-alpha.1" });
const stable = releaseInfo({ version: "0.8.0" });

test("stage choices freeze a release line and keep hotfixes separate", () => {
  for (const [from, current, stage, branch, version] of [
    ["dev", alpha.version, "alpha", "dev", "0.8.0-alpha.2"],
    ["dev", alpha.version, "beta", "release/0.8.0", "0.8.0-beta.1"],
    ["release/0.8.0", "0.8.0-beta.1", "beta", "release/0.8.0", "0.8.0-beta.2"],
    ["release/0.8.0", "0.8.0-beta.2", "rc", "release/0.8.0", "0.8.0-rc.1"],
    ["release/0.8.0", "0.8.0-rc.1", "stable", "release/0.8.0", "0.8.0"],
    ["main", "0.8.0", "hotfix", "hotfix/0.8.1", "0.8.1"],
    ["dev", "0.8.0", "minor", "dev", "0.9.0-alpha.1"],
    ["dev", "0.8.0", "major", "dev", "1.0.0-alpha.1"],
    ["dev", "0.8.0", "patch", "dev", "0.8.1-alpha.1"]
  ]) assert.deepEqual(prepare(current, stage, from), { branch, info: releaseInfo({ version }) });
  for (const branch of ["main", "dev", "release/0.9.0", "feature/other"]) assert.throws(() => checkBranch(stable, branch));
  assert.throws(() => prepare("0.8.0-alpha.99", "alpha", "dev"));
  assert.throws(() => prepare(alpha.version, "stable", "dev"));
  assert.throws(() => prepare("0.8.0-rc.1", "beta", "release/0.8.0"));
  assert.throws(() => checkBranch(alpha, "release/0.8.0"));
  assert.throws(() => checkBranch(releaseInfo({ version: "0.8.0-dev.1" }), "release/0.8.0"));
});

test("preparation reports the pushed commit even when opening its draft fails", t => {
  const dir = mkdtempSync(join(tmpdir(), "concordium-prepare-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "output");
  const env = {
    PATH: dir + ":" + process.env.PATH, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GITHUB_REPOSITORY: repo, GITHUB_REF: "refs/heads/main", GITHUB_OUTPUT: output
  };
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, env, encoding: "utf8", stdio: "pipe" }).trim();
  const git = (...args) => run("git", ...args);
  const script = fileURLToPath(new URL("../scripts/release/prepare.mjs", import.meta.url));
  const bump = (...args) => run(process.execPath, script, ...args);
  git("init", "--initial-branch=main");
  git("init", "--bare", "remote.git");
  git("remote", "add", "origin", join(dir, "remote.git"));
  const pkg = { version: alpha.version };
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
  writeFileSync(join(dir, "package-lock.json"), JSON.stringify({ ...pkg, packages: { "": pkg } }));
  git("add", "package.json", "package-lock.json");
  git("-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-m", "Fixture");
  git("push", "origin", "main:dev");
  writeFileSync(join(dir, "gh"), '#!/bin/sh\necho "$@" >> calls\ntest "$1 $2" = "pr list"\n', { mode: 0o755 });

  bump("dev", "beta");
  const branch = "release/0.8.0";
  const remoteHead = () => git("--git-dir=remote.git", "rev-parse", "refs/heads/" + branch);
  const beta = remoteHead();
  assert.equal(readFileSync(output, "utf8"), "sha=" + beta + "\n");
  git("switch", "main");
  git("branch", "-D", branch);
  assert.throws(() => bump(branch, "stable"), /gh pr create/);
  assert.match(readFileSync(join(dir, "calls"), "utf8"), /^pr list .*\npr create .*--base main .*--draft .*\n$/);
  assert.notEqual(remoteHead(), beta);
  assert.equal(readFileSync(output, "utf8"), "sha=" + beta + "\nsha=" + remoteHead() + "\n");
});

test("only the bootstrap PR and a narrow documentation list bypass publication", () => {
  const input = { number: 2, branch: "dev", before: bootstrap, files: ["package.json"] };
  assert.ok(sourceOnly(input));
  for (const change of [{ number: 3 }, { branch: "x" }, { before: "later" }])
    assert.ok(!sourceOnly({ ...input, ...change }));
  assert.ok(sourceOnly({ files: ["README.md", "docs/usage.md"] }));
  for (const file of ["systems/test/guide.md", "docs/file.js", "LICENSE", "package.json", ".github/workflows/source.yml"])
    assert.ok(!sourceOnly({ files: ["README.md", file] }));
});

test("promotion requires the approved run, branch, head and original unexpired archive", () => {
  const head = "d".repeat(40);
  const run = { id: 1, head_branch: "dev", head_sha: head, head_repository: { full_name: repo }, run_attempt: 1,
    event: "workflow_dispatch", conclusion: "success", path: ".github/workflows/qualify.yml" };
  const artifact = { id: 2, workflow_run: { id: 1 }, name: artifactName(run), expired: false, digest: "sha256:" + "a".repeat(64) };
  const approval = { creator: { login: "owner" }, state: "success", target_url: url + "/actions/runs/1",
    description: "2 " + artifact.digest };
  const valid = { owner: "owner", branch: "dev", head, artifact, approval, run };
  verifyCandidate(valid);
  for (const change of [{ head: "later" }, { owner: "fork" }, { branch: "other" },
    { run: { ...run, conclusion: "failure" } }, { run: { ...run, event: "push" } }, { run: { ...run, run_attempt: 2 } },
    { artifact: { ...artifact, expired: true } }, { artifact: { ...artifact, id: 3 } },
    { artifact: { ...artifact, digest: "sha256:" + "b".repeat(64) } }, { approval: undefined }])
    assert.throws(() => verifyCandidate({ ...valid, ...change }));
});

test("candidate binds the standalone manifest, ZIP, notes and installer to one version", t => {
  const dir = mkdtempSync(join(tmpdir(), "concordium-bundle-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [image, zip, manifest, sums, notes] = fileNames(alpha);
  const inputs = join(dir, "inputs");
  mkdirSync(inputs);
  const entries = ["bridge.js", "installed.js", "LICENSE", "zod-LICENSE", "tssrp6a-LICENSE", "control.css"];
  for (const name of entries) writeFileSync(join(inputs, name), name);
  const urls = releaseURLs(alpha);
  assert.ok(urls.manifest.endsWith("/v0.8.0-alpha.1/module.json"));
  assert.equal(releaseURLs(stable).manifest, stableURL);
  assert.ok(releaseURLs(stable).download.endsWith("/v0.8.0/concordium.zip"));
  writeFileSync(join(dir, manifest), JSON.stringify({ id: "concordium", version: alpha.moduleVersion, ...urls }));
  writeFileSync(join(dir, image), "test");
  writeFileSync(join(dir, notes), "release");
  execFileSync("zip", ["-qj", zip, manifest, ...entries.map(n => join(inputs, n))], { cwd: dir });
  rmSync(inputs, { recursive: true });
  const sign = () => writeFileSync(join(dir, sums), [image, zip, manifest, notes]
    .map(n => digest(readFileSync(join(dir, n))) + "  " + n + "\n").join(""));
  sign();
  verifyBundle(dir, alpha);
  assert.throws(() => verifyBundle(dir, stable));
  writeFileSync(join(dir, notes), "changed");
  assert.throws(() => verifyBundle(dir, alpha));
  sign();
  writeFileSync(join(dir, manifest), "{}");
  sign();
  assert.throws(() => verifyBundle(dir, alpha));
});

test("interrupted drafts resume without overwrites, prereleases never move latest and stable moves last", () => {
  for (const info of [alpha, stable]) {
    const hashes = { "module.json": "abc", "concordium.zip": "xyz" };
    const data = { info, hashes, dir: "files", commit: "tested", notes: "reviewed" };
    let current, fail = true, uploads = 0, latest = 0;
    const github = (path, body) => {
      if (path.startsWith("releases?")) return current ? [current] : [];
      if (path === "releases") current = { ...body, id: 5, assets: [] };
      else if (path === "releases/5" && body) {
        if (body.make_latest === "true") latest++;
        Object.assign(current, body);
      } else if (path.startsWith("git/ref/")) return { object: { sha: "tested" } };
      return current;
    };
    const upload = (action, op, tag, path) => {
      assert.equal(op, "upload");
      const name = path.split("/").pop();
      if (fail && uploads === 1) throw Error("interrupted");
      current.assets.push({ name, digest: "sha256:" + hashes[name] });
      uploads++;
    };
    const send = (input = data, get = link => hashes[link.split("/").pop()]) => publish(input, github, upload, get);
    assert.throws(() => send(), /interrupted/);
    assert.ok(current.draft);
    fail = false;
    assert.throws(() => send({ ...data, commit: "other" }));
    assert.throws(() => send({ ...data, hashes: { ...hashes, "module.json": "wrong" } }));
    assert.throws(() => send(data, () => "bad download"));
    assert.equal(latest, 0);
    send();
    assert.equal(latest, info === stable ? 1 : 0);
    assert.equal(current.prerelease, info === alpha);
    assert.equal(current.draft, false);
    assert.equal(uploads, 2);
  }
});
