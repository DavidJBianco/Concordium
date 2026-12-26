// Read blobs from Git's index so an unstaged edit cannot hide staged content.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const [mode, messageFile] = process.argv.slice(2);
const options = { maxBuffer: 64 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] };
const git = (...args) => execFileSync("git", args, options);
const list = (...args) => git(...args).toString().split("\0").filter(Boolean);
const localFile = ".concordium-private";
let terms = [];

function stop(reason) {
  console.error("Privacy check stopped. " + reason);
  process.exit(1);
}

function install() {
  if (spawnSync("gitleaks", ["version"], options).status !== 0) stop("Install Gitleaks 8 first.");
  const current = spawnSync("git", ["config", "--get", "core.hooksPath"], options);
  if (current.status === 0 && current.stdout.toString().trim() === ".githooks") return;
  if (current.status !== 1) stop("Review the existing core.hooksPath before installing.");
  const hooks = git("rev-parse", "--git-path", "hooks").toString().trim();
  if (existsSync(hooks) && readdirSync(hooks).some(name => !name.endsWith(".sample")))
    stop("An existing Git hook needs manual integration.");
  git("config", "--local", "core.hooksPath", ".githooks");
}

function normalize(text) {
  // Handle URL-encoded paths as well as Windows paths copied from JSON logs.
  return text.replace(/(?:%[0-9a-f]{2})+/gi, part => {
    try { return decodeURIComponent(part); } catch { return part; }
  }).replace(/\\+/g, "/").toLowerCase();
}

function reasonFor(value) {
  const text = normalize(value);
  if (terms.some(term => text.includes(term))) return "private local identifier";
  for (const [path] of text.matchAll(/\/(?:users|home)\/[\p{L}\p{N}_.-]+/gu)) {
    if (path !== "/users/gm" && path !== "/home/user") return "personal home path";
  }
  if (/(?:[?&#]|&amp;)(?:x-amz-signature|x-goog-signature|signature|access_token|token|sig)=(?!(?:private|testsecret|secret)\b)[\w+./=-]+/.test(text)) return "signed URL or embedded token";
  if (/:\/\/(?!user:secret@example\.com\b|account:password@example\.net\b)[^\s/:@]+:[^\s/@]+@/.test(text)) return "embedded URL credentials";
  if (/\b(?:pairing[_-]?(?:secret|key|code|token)|shared[_-]?secret|secret|access[_-]?token|api[_-]?key)["']?\s*[:=]\s*["']?[\w+/-]{16,}/.test(text)) return "possible credential";
  if (/\bpairing[_-]?code["']?\s*[:=]\s*["']?\d{4,}/.test(text)) return "pairing code";
  if (/\b(?:https?|wss?):\/\/(?:[\w.-]+\.(?:local|lan|internal)|10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\b/.test(text)) return "private host";
}

function report(reason, location, block = true) {
  console.error((block ? "Blocked" : "Review") + " — " + reason + " (" + location + ")");
  if (block) process.exitCode = 1;
}

function inspect(value, location) {
  const reason = reasonFor(value);
  if (reason) report(reason, location);
  if (/[\w.+-]{1,64}@(?![\w.-]*\.example\b|(?:users\.)?noreply\.github\.com\b|example\.(?:com|org|net)\b)[\w.-]+\.[a-z]{2,}\b/i.test(value))
    report("check email address", location, false);
  if (/\b\d{12}\b/.test(value)) report("check possible account ID", location, false);
}

function scanSecrets(args, input) {
  // Never forward scanner output. Even a redacted report may contain private context.
  const result = spawnSync("gitleaks", [...args, "--redact", "--no-banner", "--exit-code", "12",
    "--report-format", "json", "--report-path", "-", "--ignore-gitleaks-allow"], { ...options, input });
  if (result.status === 0) return;
  if (result.status !== 12) stop("Gitleaks failed or is missing. Check the installation before retrying.");
  for (const finding of JSON.parse(result.stdout)) {
    const file = finding.File || "commit message";
    report("Gitleaks finding", (reasonFor(file) ? "private filename" : JSON.stringify(file)) + " line " + finding.StartLine);
  }
  stop("Remove the flagged material before committing.");
}

function checkIndex(ci) {
  const files = ci ? list("ls-files", "-z")
    : list("diff", "--cached", "--no-renames", "--name-only", "--diff-filter=ACMT", "-z");
  const ignored = new Set(list("ls-files", "-ci", "--exclude-per-directory=.gitignore", "-z"));
  for (const file of files) {
    if (reasonFor(file) || /[\r\n]/.test(file)) {
      report("private or unsafe filename", "review staged names locally");
      continue;
    }
    const name = JSON.stringify(file);
    if (ignored.has(file) || /^(?:system-rules|Data|Config|Logs|Backups|concordium)\//i.test(file) ||
        /(?:^|\/)\.(?:aws|ssh)\//i.test(file) ||
        /(?:^|\/)(?:\.concordium-private|\.env(?!\.example$)(?:\..*)?|\.git-credentials|\.netrc|\.npmrc|.*\.(?:key|pem|p12|pfx|log))$/i.test(file)) {
      report("local-only file", name);
      continue;
    }
    const blob = git("cat-file", "blob", ":" + file);
    const binary = blob.includes(0);
    if (binary || /\.(?:svg|pdf|zip|tar|gz|png|jpe?g|webp|mp[34]|mov)$/i.test(file))
      report("inspect asset, metadata and any external credits", name, false);
    // Also check readable metadata in binary blobs for paths and private terms.
    inspect(blob.toString(), name);
  }
  if (!ci) {
    for (const who of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) inspect(git("var", who).toString(), who);
  }
  scanSecrets(ci ? ["git", "--log-opts=HEAD"] : ["git", "--pre-commit", "--staged"]);
}

try {
  if (mode !== "ci" && existsSync(localFile)) {
    terms = readFileSync(localFile, "utf8").split(/\r?\n/).map(line => normalize(line.trim())).filter(Boolean);
  }
  if (mode === "install") install();
  else if (mode === "message") {
    const message = readFileSync(messageFile, "utf8");
    inspect(message, "commit message");
    scanSecrets(["stdin"], message);
  } else if (mode === "ci" || mode === "staged") checkIndex(mode === "ci");
  else stop("Expected install, staged, message or ci.");
} catch {
  stop("Could not read the Git snapshot, local settings or scanner report. Check the files and retry.");
}
