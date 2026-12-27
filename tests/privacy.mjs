import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

function repository(t) {
  const cwd = mkdtempSync(join(tmpdir(), "privacy-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) delete env[key];
  const run = (...args) => spawnSync("git", args, { cwd, env, encoding: "utf8" });
  const git = (...args) => {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const write = (name, text) => writeFileSync(join(cwd, name), text);
  const blocked = (pattern, sensitive, msg = "Review") => {
    const { status, stderr, stdout } = run("commit", "-m", msg);
    assert.notEqual(status, 0);
    assert.match(stderr, pattern);
    assert.ok(!(stdout + stderr).includes(sensitive), "Sensitive content in hook output");
  };
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "test@example.org");
  for (const path of [".githooks", ".gitignore", "scripts/privacy.mjs"])
    cpSync(new URL("../" + path, import.meta.url), join(cwd, path), { recursive: true });
  git("config", "core.hooksPath", ".githooks");
  return { cwd, env, git, run, write, blocked };
}

test("The installer preserves existing hooks and can be run twice", t => {
  const { cwd, env, git, write } = repository(t);
  git("config", "--unset", "core.hooksPath");
  const install = () => spawnSync(process.execPath, ["scripts/privacy.mjs", "install"], { cwd, env });
  write(".git/hooks/pre-push", "# existing hook");
  assert.notEqual(install().status, 0);
  rmSync(join(cwd, ".git/hooks/pre-push"));
  assert.equal(install().status, 0);
  assert.equal(install().status, 0);
  assert.equal(git("config", "--local", "--get", "core.hooksPath").trim(), ".githooks");
});

test("Privacy checks read the index, redact local terms and keep commit messages private", t => {
  const { git, write, blocked } = repository(t);
  const term = "Private Fixture";
  write(".concordium-private", term + "\n");
  git("check-ignore", ".concordium-private");
  write("notes with spaces", term.toUpperCase());
  git("add", "notes with spaces");
  write("notes with spaces", "Safe copy");
  blocked(/private local identifier/, term.toUpperCase());
  git("add", "notes with spaces");
  write("notes with spaces", term);
  blocked(/commit message/, term, "Mention " + term);
  git("commit", "-qm", "Safe change");
  assert.equal(git("show", "HEAD:notes with spaces"), "Safe copy");
});

test("Private playtest scenarios, intermediate results and final reports stay local", t => {
  const { cwd, git, write, blocked } = repository(t);
  const root = "adapter-playtesting/CoC7";
  const files = [
    "adapter-playtesting.md",
    `${root}/scenarios/brief.md`,
    `${root}/iterations/1/checkpoint.json`,
    `${root}/results/final.md`,
  ];
  for (const file of files) {
    mkdirSync(join(cwd, dirname(file)), { recursive: true });
    write(file, "private playtest fixture");
    git("check-ignore", file);
  }
  git("add", "-f", ...files);
  blocked(/local-only file/, "private playtest fixture");
});

test("Forced local files, encoded paths, private hosts and credentials block a commit", t => {
  const { cwd, git, write, blocked } = repository(t);
  for (const [value, pattern] of [
    [encodeURIComponent("/" + "Users/" + "fixture/notes"), /home path/],
    [["C:", "Users", "fixture", "notes"].join("\\"), /home path/],
    ["https://" + "table.local/world", /private host/],
    ["https://" + "reader:pass@table.example", /URL credentials/],
    ["?X-Amz-" + "Signature=" + "a".repeat(48), /signed URL/],
    ["pairingSecret=" + "p".repeat(40), /credential/],
  ]) {
    write("notes", value);
    git("add", "notes");
    blocked(pattern, value);
  }
  write("notes", "clean");
  git("add", "notes");
  mkdirSync(join(cwd, "system-rules"));
  write("system-rules/book.pdf", "private fixture content");
  git("add", "-f", "system-rules/book.pdf");
  blocked(/local-only file/, "private fixture content");
});

test("Gitleaks rejects a synthetic token in staged content and commit messages without disclosing it", t => {
  const { git, write, blocked } = repository(t);
  const fake = "ghp_" + "q4cV5yhWaE6H".repeat(3);
  write("notes", "credential " + fake);
  git("add", "notes");
  blocked(/Gitleaks finding/, fake);
  write("notes", "clean");
  git("add", "notes");
  blocked(/Gitleaks finding/, fake, "Mistake " + fake);
});

test("Private names in file paths and binary metadata stay out of commits and reports", t => {
  const { write, git, blocked } = repository(t);
  const term = "PersonalFixture";
  write(".concordium-private", term);
  write(term + ".txt", "clean");
  write("image.png", Buffer.from("\0" + term));
  git("add", term + ".txt", "image.png");
  blocked(/private or unsafe filename/, term);
  blocked(/private local identifier/, term);
});
