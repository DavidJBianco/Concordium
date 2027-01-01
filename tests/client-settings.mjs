import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { realpath, chmod, link, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual, promisify } from "node:util";
import { parse } from "@decimalturn/toml-patch";
import { clientFile, clientSettings } from "../dist/server/client-settings.js";
import { cli } from "./helpers/native.mjs";

async function fixture(t, client) {
  const home = await realpath(await mkdtemp(path.join(tmpdir(), "concordium clients ")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { HOME: home, CODEX_HOME: path.join(home, "Custom Codex"), PATH: process.env.PATH };
  const file = client === "claude-code" ? path.join(home, "Example", ".mcp.json") : clientFile(client, env, home);
  const profile = path.join(home, 'GM "one"');
  const backups = path.join(profile, "client-backups");
  const run = async (...args) => JSON.parse((await promisify(execFile)(process.execPath,
    [cli, "client-config", ...args, "--profile", profile], { env, cwd: home })).stdout);
  const action = name => run(name, client);
  const read = () => readFile(file, "utf8");
  return { file, home, profile, backups, run, action, read };
}

for (const client of ["chatgpt", "claude", "claude-code"]) {
  test(client + " preserves the original file when the CLI cannot create a private backup", async t => {
    const { file, backups, run } = await fixture(t, client);
    const scope = client === "claude-code" ? ["--project", path.dirname(file)] : [];
    const original = client === "chatgpt" ? "# keep\r\nmodel = 'original'\r\n" : '{ "keep": "original" }\r\n';
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, original);
    const { revision } = await run("status", client, ...scope);
    await mkdir(path.dirname(backups), { recursive: true });
    await writeFile(backups, "occupied");
    const configure = () => run("configure", client, ...scope, "--revision", revision);
    await assert.rejects(configure(), e => /Could not apply settings/.test(e.stderr) && !e.stderr.includes("original"));
    assert.deepEqual(await readFile(file), Buffer.from(original));
    assert.equal(await readFile(backups, "utf8"), "occupied");
    await unlink(backups);
    assert.equal((await configure()).state, "configured");
    const [copy] = await readdir(backups);
    assert.deepEqual(await readFile(path.join(backups, copy)), Buffer.from(original));
  });
}

for (const client of ["chatgpt", "claude"]) {
  const toml = client === "chatgpt";
  const key = toml ? "mcp_servers" : "mcpServers";
  const decode = toml ? parse : JSON.parse;
  test(client + " installs the pinned registration, updates a different environment and removes only Concordium", async t => {
    const { file, backups, run, action, read } = await fixture(t, client);
    const registration = (await run()).mcpServers.concordium;
    const { revision, ...initial } = await action("status");
    assert.match(revision, /^[a-f0-9]{64}$/);
    assert.deepEqual(initial, { file, state: "missing", changed: false });
    await assert.rejects(stat(file), { code: "ENOENT" });
    const { revision: savedRevision, ...configured } = await run("configure", client, "--revision", revision);
    assert.notEqual(revision, savedRevision);
    assert.deepEqual(configured, { file, state: "configured", changed: true });
    assert.ok(isDeepStrictEqual(decode(await read())[key].concordium, registration, { skipPrototype: true }));
    await assert.rejects(stat(backups), { code: "ENOENT" });
    const original = toml ? `# personal settings
model = 'unchanged' # also keep this
[mcp_servers.concordium]
command = "another checkout"
args = ["--environment", "other"]
[mcp_servers.concordium.env]
OLD = "secret"

# unrelated service
[mcp_servers."keep.me"]
command = "other"
args = ["--name", "concordium"]
[projects."/a b"]
trust_level = "trusted"
`.replaceAll("\n", "\r\n") : `{
  "large": 9007199254740993,
  "mcpServers": {
    "concordium": {"command":"another checkout","args":["--environment","other"],"env":{"OLD":"secret"}},
    "keep.me": { "command" : "other", "args":["--name","concordium"] }
  },
  "preferences":{"color":"blue"}
}`;
    await writeFile(file, original);
    assert.equal((await action("status")).state, "different");
    await assert.rejects(action("configure"), /Review/);
    await assert.rejects(action("remove"), /Review/);
    await assert.rejects(action("replace"), /Review/);
    assert.equal(await read(), original);
    assert.equal((await run("replace", client, "--revision", (await action("status")).revision)).changed, true);
    const output = await read();
    assert.ok(output.includes(toml ? "# unrelated service\r\n" : '"large": 9007199254740993'));
    assert.ok(output.includes(toml ? "model = 'unchanged' # also keep this" : '"command" : "other"'));
    const expected = decode(original);
    expected[key].concordium = registration;
    assert.ok(isDeepStrictEqual(decode(output), expected, { skipPrototype: true }));
    const [saved] = await readdir(backups);
    assert.equal(await readFile(path.join(backups, saved), "utf8"), original);
    assert.equal((await stat(path.join(backups, saved))).mode & 0o777, 0o600);
    const before = await stat(file);
    assert.equal((await action("configure")).changed, false);
    assert.equal((await stat(file)).ino, before.ino);
    assert.equal((await readdir(backups)).length, 1);
    assert.equal((await action("remove")).changed, true);
    delete expected[key].concordium;
    assert.deepEqual(decode(await read()), expected);
    assert.equal((await action("remove")).changed, false);
    assert.equal((await readdir(backups)).length, 2);
  });

  test(client + " refuses malformed settings, ambiguous keys and unsafe files without quoting their contents", async t => {
    const { file, backups, action, read, home } = await fixture(t, client);
    await mkdir(path.dirname(file), { recursive: true });
    const bad = toml ? ['token = "secret', 'token="secret"\ntoken="other"', 'mcp_servers=["secret"]']
      : ["", "  \n", '{"secret":', '{"mcpServers":{},"mcpServers":{"secret":1}}', '{"mcpServers":["secret"]}', 'null'];
    for (const invalid of bad) {
      await writeFile(file, invalid);
      await assert.rejects(action("configure"), e => e.stderr.includes("Nothing was changed") && !e.stderr.includes("secret"));
      assert.equal(await read(), invalid);
    }
    await writeFile(file, "");
    await chmod(file, 0o400);
    await assert.rejects(action("configure"), /read-only/);
    await chmod(file, 0o600);
    const target = path.join(home, "unrelated");
    await link(file, target);
    await assert.rejects(action("configure"), /Linked files/);
    await unlink(file);
    await symlink(target, file);
    await assert.rejects(action("configure"), /Linked files/);
    assert.equal(await read(), "");
    await assert.rejects(stat(backups), { code: "ENOENT" });
  });
}

test("TOML inline registration updates preserve unrelated values and a concurrent edit cancels the write", async t => {
  const { file, profile, read } = await fixture(t, "chatgpt");
  const old = process.env.CODEX_HOME;
  process.env.CODEX_HOME = path.dirname(file);
  t.after(() => {
    if (old === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = old;
  });
  await mkdir(path.dirname(file));
  await writeFile(file, 'mcp_servers = {concordium = {url="old"}, second={url="keep"}}\n');
  const reg = { command: "/new", args: ["a", "b"] };
  const review = await clientSettings("chatgpt", "status", reg, profile);
  await clientSettings("chatgpt", "replace", reg, profile, review.revision);
  const result = parse(await read());
  assert.equal(result.mcp_servers.second.url, "keep");
  assert.equal(result.mcp_servers.concordium.command, reg.command);
  const newer = 'model = "updated elsewhere"\n';
  const remove = await clientSettings("chatgpt", "status", reg, profile);
  await writeFile(file, newer + await read());
  await assert.rejects(clientSettings("chatgpt", "remove", reg, profile, remove.revision), /changed/);
  assert.ok((await read()).startsWith(newer));
  assert.deepEqual(await readdir(path.dirname(file)), ["config.toml"]);
});

test("desktop settings use per-user paths and platform overrides", () => {
  assert.equal(clientFile("claude", {}, "/user", "darwin"), "/user/Library/Application Support/Claude/claude_desktop_config.json");
  assert.equal(clientFile("chatgpt", {}, "/user", "darwin"), "/user/.codex/config.toml");
  assert.equal(clientFile("claude", {APPDATA:"D:\\Roaming"}, "C:\\User", "win32"), "D:\\Roaming\\Claude\\claude_desktop_config.json");
  assert.equal(clientFile("chatgpt", {CODEX_HOME:"D:\\Codex"}, "C:\\User", "win32"), "D:\\Codex\\config.toml");
  assert.equal(clientFile("claude", {XDG_CONFIG_HOME:"/prefs"}, "/home/user", "linux"), "/prefs/Claude/claude_desktop_config.json");
  assert.throws(() => clientFile("chatgpt", {CODEX_HOME:"relative"}), /full folder path/);
});

test("project setup requires a selected folder, backs up privately and refuses a stale or edited entry", async t => {
  const { home, run, backups } = await fixture(t, "chatgpt");
  const project = path.join(home, "Fictional project");
  const file = path.join(project, ".mcp.json");
  const review = () => run("status", "claude-code", "--project", project);
  const apply = (action, revision) => run(action, "claude-code", "--project", project, "--revision", revision);
  await assert.rejects(run("status", "claude-code"), /Select a Claude Code project/);
  await assert.rejects(review());
  await mkdir(project);
  await writeFile(file, '{"mcpServers":{"keep":{"command":"other"}}}');
  const first = await review();
  assert.equal(first.file, file);
  const newer = '{"mcpServers":{"keep":{"command":"changed"}}}';
  await writeFile(file, newer);
  await assert.rejects(apply("configure", first.revision), /changed/);
  const current = await review();
  await writeFile(backups, "blocked");
  await assert.rejects(apply("configure", current.revision), /Could not apply/);
  assert.equal(await readFile(file, "utf8"), newer);
  await unlink(backups);
  const configured = await apply("configure", current.revision);
  const document = JSON.parse(await readFile(file, "utf8"));
  assert.deepEqual(document.mcpServers.concordium, { type: "stdio", ...(await run()).mcpServers.concordium });
  assert.equal(await readFile(path.join(backups, (await readdir(backups))[0]), "utf8"), newer);
  document.mcpServers.concordium = { type: "http", url: "http://127.0.0.1:8123/mcp" };
  await writeFile(file, JSON.stringify(document));
  await assert.rejects(apply("remove", configured.revision));
  assert.equal((await review()).state, "different");
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), document);
  const replaced = await apply("replace", (await review()).revision);
  assert.equal((await apply("remove", replaced.revision)).state, "missing");
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), JSON.parse(newer));
});
