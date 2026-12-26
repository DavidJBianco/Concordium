import { strict as assert } from "node:assert";
import { releaseInfo, nextRelease } from "../release.mjs";

export const repo = "DavidJBianco/Concordium";
export const url = "https://github.com/" + repo;
export const bootstrap = "f111020a818311988737e77fca6e4eb3bb3f5d60";
export const stableURL = url + "/releases/latest/download/module.json";

export function releaseURLs(info) {
  const root = url + "/releases/download/v" + info.version + "/";
  return {
    manifest: info.version === info.base ? stableURL : root + "module.json",
    download: root + "concordium.zip"
  };
}

export function checkBranch(info, branch) {
  const stage = info.version.split("-")[1]?.split(".")[0];
  const valid = stage === "alpha" ? branch === "dev"
    : stage !== "dev" && (branch === "release/" + info.base || (!stage && branch === "hotfix/" + info.base));
  assert.ok(valid, "Wrong release branch or development version");
}

export function prepare(current, choice, from) {
  const { version, base } = releaseInfo({ version: current });
  const [major, minor, patch] = base.split(".").map(Number);
  let target;
  let branch = from;
  if (choice === "hotfix") {
    assert.ok(from === "main" && version === base, "Hotfix from stable main only");
    target = [major, minor, patch + 1].join(".");
    branch = "hotfix/" + target;
  } else if (["major", "minor", "patch"].includes(choice)) {
    assert.equal(from, "dev");
    const next = { major: [major + 1, 0, 0], minor: [major, minor + 1, 0], patch: [major, minor, patch + 1] };
    target = next[choice].join(".") + "-alpha.1";
  } else if (choice === "stable") {
    assert.equal(from, "release/" + base);
    target = base;
  } else {
    assert.ok(["alpha", "beta", "rc"].includes(choice));
    const [stage, number] = version.split("-")[1]?.split(".") ?? [];
    if (from === "dev" && choice === "beta") branch = "release/" + base;
    if (choice === "rc") assert.equal(from, "release/" + base);
    target = base + "-" + choice + "." + (stage === choice ? Number(number) + 1 : 1);
  }
  const info = nextRelease(releaseInfo({ version }), { version: target });
  checkBranch(info, branch);
  return { branch, info };
}

export function sourceOnly({ number, branch, before, files }) {
  if (number === 2 && branch === "dev" && before === bootstrap) return true;
  return files.length > 0 && files.every(path =>
    /^(?:docs\/.+\.md|README\.md|CONTRIBUTING\.md|SECURITY\.md|AGENTS\.md|CREDITS\.md)$/.test(path));
}

export function verifyCandidate({ run, artifact, approval, head, branch, owner }) {
  assert.equal(approval?.state, "success", "The trusted Mac must approve this commit first");
  assert.equal(approval.creator.login, owner);
  assert.equal(approval.target_url, url + "/actions/runs/" + run.id);
  assert.equal(run.path, ".github/workflows/qualify.yml");
  assert.equal(run.event, "workflow_dispatch");
  assert.equal(run.conclusion, "success");
  assert.equal(run.head_sha, head);
  assert.equal(run.head_branch, branch);
  assert.equal(run.head_repository.full_name, repo);
  assert.equal(artifact.name, artifactName(run));
  assert.equal(artifact.expired, false);
  assert.equal(artifact.workflow_run.id, run.id);
  assert.match(artifact.digest, /^sha256:[a-f0-9]{64}$/);
  assert.equal(approval.description, artifact.id + " " + artifact.digest);
}

export const artifactName = run => "candidate-" + run.head_sha + "-" + run.run_attempt;
export const reviewContext = "Concordium / local qualification";
