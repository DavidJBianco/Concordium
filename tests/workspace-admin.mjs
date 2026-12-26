import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { cli } from "./helpers/native.mjs";

const run = promisify(execFile);
async function fixture(t) {
  const home = await realpath(await mkdtemp(path.join(tmpdir(), "workspace-admin-")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const call = async (...args) => {
    const { stdout } = await run(process.execPath, [cli, "workspace", ...args],
      { cwd: home, env: { HOME: home, PATH: process.env.PATH } });
    return JSON.parse(stdout);
  };
  return { home, call };
}

test("the standard folder keeps all campaigns together and custom test profiles are isolated", async t => {
  const { home, call } = await fixture(t);
  const initial = await call("show");
  const chosen = path.join(home, "Custom workspace");
  assert.equal(initial.defaultRoot, path.join(home, "Documents", "Concordium", "Campaigns"));
  assert.equal(initial.configured, false);
  assert.equal(initial.campaignRoot, initial.defaultRoot);
  const disposable = await call("reset", "--profile", path.join(home, "disposable"));
  assert.equal(disposable.campaignRoot, path.join(home, "disposable-campaigns"));
  await assert.rejects(stat(initial.defaultRoot), { code: "ENOENT" });
  await mkdir(chosen, { recursive: true });
  await writeFile(path.join(chosen, "draft.md"), "draft");
  assert.equal((await call("use", path.relative(home, chosen))).campaignRoot, chosen);
  const settings = JSON.parse(await readFile(initial.configFile));
  settings.idleTimeout = "15m";
  settings.targets.live = { campaign: "Harbor", world: "harbor", origin: "https://example.test" };
  settings.storage = { Harbor: { provider: "s3", region: "us-east-1", bucket: "test-bucket",
    accessKeyId: "dummy", secretAccessKey: "private-value" } };
  await writeFile(initial.configFile, JSON.stringify(settings));
  const reset = await call("reset");
  assert.equal(reset.campaignRoot, initial.defaultRoot);
  assert.deepEqual(await readdir(initial.defaultRoot), []);
  assert.equal(await readFile(path.join(chosen, "draft.md"), "utf8"), "draft");
  assert(!JSON.stringify(reset).includes("private-value"));
  assert.deepEqual(JSON.parse(await readFile(initial.configFile)), { ...settings, campaignRoot: initial.defaultRoot });
  assert.equal((await stat(initial.configFile)).mode & 0o777, 0o600);
  await assert.rejects(stat(path.join(home, "Documents/Concordium/Development")), { code: "ENOENT" });
});

test("move verifies files and empty directories and refuses overlap, existing destinations and links", async t => {
  const { home, call } = await fixture(t);
  const { campaignRoot, configFile } = await call("reset");
  const destination = path.join(home, "Game files");
  const data = Buffer.from([1, 2, 0, 255, 8]);
  await mkdir(path.join(campaignRoot, "Harbor", "empty"), { recursive: true });
  await writeFile(path.join(campaignRoot, "Harbor", "map.png"), data);
  await writeFile(path.join(campaignRoot, ".notes"), "original");
  const original = await readFile(configFile, "utf8");
  await assert.rejects(call("use", path.dirname(configFile)), /separate/);
  await assert.rejects(call("move", path.join(campaignRoot, "nested")), /outside/);
  await mkdir(destination);
  await assert.rejects(call("move", destination), /EEXIST/);
  await symlink(home, path.join(campaignRoot, "outside"));
  const moved = path.join(destination, "Campaigns");
  await assert.rejects(call("move", moved), /links or special files/);
  assert.equal(await readFile(configFile, "utf8"), original);
  assert.deepEqual(await readFile(path.join(campaignRoot, "Harbor", "map.png")), data);
  await rm(path.join(campaignRoot, "outside"));
  assert.equal((await call("move", moved)).campaignRoot, moved);
  assert.equal((await call("show")).campaignRoot, moved);
  assert.deepEqual(await readFile(path.join(moved, "Harbor", "map.png")), data);
  assert.deepEqual(await readdir(path.join(moved, "Harbor", "empty")), []);
  assert.equal(await readFile(path.join(moved, ".notes"), "utf8"), "original");
  await assert.rejects(stat(campaignRoot), { code: "ENOENT" });
  await rm(moved, { recursive: true });
  assert.equal((await call("use", destination)).campaignRoot, destination);
});

test("companion settings preserve storage and targets, omit credentials and preserve legacy profiles", async t => {
  const { home, call } = await fixture(t);
  const env = { HOME: home, PATH: process.env.PATH, FOUNDRY_ORIGIN: "https://ignored.example" };
  const invoke = async (...args) => (await run(process.execPath, [cli, ...args], { env })).stdout;
  const url = "http://127.0.0.1:30001";
  await assert.rejects(invoke("configure", "--origin", url + "/game"), /origin/);
  const { configFile } = await call("reset");
  const config = JSON.parse(await readFile(configFile));
  config.idleTimeout = "15m";
  config.targets.test = { campaign: "Demo", world: "world", origin: url };
  config.storage = { Demo: { provider: "s3", region: "us-east-1", bucket: "test-bucket",
    accessKeyId: "dummy", secretAccessKey: "private-value" } };
  await writeFile(configFile, JSON.stringify(config));
  await invoke("configure", "--origin", url, "--http");
  const output = await invoke("settings");
  assert(!output.includes("private-value"));
  const prefs = JSON.parse(output);
  assert.equal(prefs.origin, url);
  assert.equal(prefs.http, true);
  assert.equal(prefs.cli, cli);
  assert.equal(prefs.idleTimeout, undefined);
  assert.deepEqual(JSON.parse(await readFile(configFile)), { ...config, origin: url, http: true, idleTimeout: "15m" });
  const { spawn } = await import("node:child_process");
  const { setTimeout: wait } = await import("node:timers/promises");
  const hold = spawn(process.execPath, [cli, "companion-server", "--owner-pid", String(process.pid), "--port", "0"], { env });
  try {
    let state;
    for (let i = 0; i < 35; i++) {
      state = JSON.parse(await invoke("status"));
      if (state.activity?.companion) break;
      await wait(60);
    }
    assert.equal(state.origin, url);
    assert.equal(state.http, true);
    assert.equal(state.pid, hold.pid);
    assert.equal(state.activity.companion, 1);
    await assert.rejects(invoke("configure", "--no-http"), /Stop the active/);
  } finally {
    hold.stdin.end();
    if (hold.exitCode === null) await new Promise(resolve => hold.once("close", resolve));
  }
  await invoke("configure", "--no-http");
  assert.equal(JSON.parse(await invoke("settings")).http, false);
});
