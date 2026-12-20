import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs, { chmod, link, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, unlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual, promisify } from "node:util";
import { parse } from "@decimalturn/toml-patch";
import { clientFile, clientSettings } from "../dist/server/client-settings.js";
import { cli } from "./helpers/native.mjs";

async function fixture(t, client) {
  const home = await mkdtemp(path.join(tmpdir(), "concordium clients "));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { HOME: home, CODEX_HOME: path.join(home, "Custom Codex"), PATH: process.env.PATH };
  const file = clientFile(client, env, home);
  const profile = path.join(home, 'GM "one"');
  const backups = path.join(profile, "client-backups");
  const run = async (...args) => JSON.parse((await promisify(execFile)(process.execPath,
    [cli, "client-config", ...args, "--profile", profile], { env, cwd: home })).stdout);
  const action = name => run(name, client);
  const read = () => readFile(file, "utf8");
  return { file, home, profile, backups, run, action, read };
}

for (const client of ["chatgpt", "claude"]) {
  const toml = client === "chatgpt";
  const key = toml ? "mcp_servers" : "mcpServers";
  const decode = toml ? parse : JSON.parse;
  test(client + " installs the pinned registration, updates a different environment and removes only Concordium", async t => {
    const { file, backups, run, action, read } = await fixture(t, client);
    const registration = (await run()).mcpServers.concordium;
    assert.deepEqual(await action("status"), { file, state: "missing", changed: false });
    await assert.rejects(stat(file), { code: "ENOENT" });
    assert.deepEqual(await action("configure"), { file, state: "configured", changed: true });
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
    assert.equal((await action("configure")).changed, true);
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
      : ['{"secret":', '{"mcpServers":{},"mcpServers":{"secret":1}}', '{"mcpServers":["secret"]}', 'null'];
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
  await clientSettings("chatgpt", "configure", reg, profile);
  const result = parse(await read());
  assert.equal(result.mcp_servers.second.url, "keep");
  assert.equal(result.mcp_servers.concordium.command, reg.command);
  const newer = 'model = "updated elsewhere"\n';
  const write = fs.writeFile;
  t.mock.method(fs, "writeFile", async (...args) => {
    await write(...args);
    await write(file, newer);
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(clientSettings("chatgpt", "remove", reg, profile), /settings changed/);
    assert.equal(await read(), newer);
    assert.deepEqual(await readdir(path.dirname(file)), ["config.toml"]);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});

test("desktop settings use per-user paths and platform overrides", () => {
  assert.equal(clientFile("claude", {}, "/user", "darwin"), "/user/Library/Application Support/Claude/claude_desktop_config.json");
  assert.equal(clientFile("chatgpt", {}, "/user", "darwin"), "/user/.codex/config.toml");
  assert.equal(clientFile("claude", {APPDATA:"D:\\Roaming"}, "C:\\User", "win32"), "D:\\Roaming\\Claude\\claude_desktop_config.json");
  assert.equal(clientFile("chatgpt", {CODEX_HOME:"D:\\Codex"}, "C:\\User", "win32"), "D:\\Codex\\config.toml");
  assert.equal(clientFile("claude", {XDG_CONFIG_HOME:"/prefs"}, "/home/user", "linux"), "/prefs/Claude/claude_desktop_config.json");
  assert.throws(() => clientFile("chatgpt", {CODEX_HOME:"relative"}), /full folder path/);
});
