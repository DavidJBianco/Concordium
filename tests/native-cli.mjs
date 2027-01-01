import { context as worldToken } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { chmod, readFile, readdir, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { connectGM, cli, origin, startNative } from "./helpers/native.mjs";

const run = promisify(execFile);
const mode = async file => (await stat(file)).mode & 0o777;

test("offline Adapt can resume across MCP clients with separate source, drafts, notes and earlier assets", async t => {
  const { connect } = await startNative(t);
  const campaign = "Harbor";
  const open = async (name, transport) => {
    const client = await connect(name, transport);
    const guide = await client.callTool({ name: "get_skill", arguments: { skill: "adventure-authoring" } });
    assert.ok(!guide.isError);
    const call = async (name, args = {}, conflict = false) => {
      const reply = await client.callTool({ name, arguments: { campaign, ...args } });
      assert.equal(Boolean(reply.isError), conflict, reply.content[0].text);
      return reply.structuredContent;
    };
    await call("campaign_context");
    return call;
  };
  const draft = await open("draft", "stdio");
  const original = { path: "adventures/bell/source/bell.md", text: "A stamped receipt lies under the boards." };
  const notes = { adventure: "bell", kind: "note", filename: "authoring.md" };
  const progress = [
    "Plan approved. Sample awaiting review.",
    "- [ ] Optional quay map. Local candidate in Tide. Foundry unchecked. GM deferred.",
    "- [ ] Receipt. Reveal at the quay when found under the boards.",
  ].join("\n");
  const page = { path: "adventures/bell/journals/quay.md", text: "## Key information\n\n" + original.text };
  const map = "adventures/tide/maps/quay/scene.json";
  await draft("write_campaign_text", { path: map, text: '{"name":"Quay"}' });
  await draft("write_campaign_text", original);
  await draft("write_campaign_text", page);
  const { path: notePath } = await draft("write_campaign_text", { ...notes, text: progress });
  assert.equal(notePath, "adventures/bell/notes/authoring.md");

  const resume = await open("resume", "/mcp");
  assert.deepEqual((await resume("list_campaign_files", { query: "authoring.md" })).files, [notePath]);
  assert.deepEqual((await resume("list_campaign_files", { query: "quay" })).files, [page.path, map]);
  const saved = await resume("read_campaign_text", { path: notePath });
  assert.equal(saved.text, progress);
  const revision = progress.replace("awaiting review", "approved by GM") + " Compare the stamp at the mill.";
  await draft("write_campaign_text", { ...notes, text: revision, expectedText: progress });
  await resume("write_campaign_text", { ...notes, text: "Stale update", expectedText: saved.text }, true);
  for (const { path, text } of [original, page, { path: notePath, text: revision }])
    assert.equal((await resume("read_campaign_text", { path })).text, text);
});

test("native setup, stdio campaign work, media preview and private backup survive a restart", { timeout: 30000 }, async t => {
  const initial = await startNative(t, { http: false });
  const { profile } = initial;
  const home = path.dirname(profile);
  const root = profile + "-campaigns";
  const config = path.join(profile, "config.json");
  const invoke = (...args) => run(process.execPath, [cli, ...args, "--profile", profile], { cwd: home });

  assert.equal((await fetch("http://" + initial.address + "/mcp")).status, 404);
  assert.ok(!(await readdir(profile)).some(file => file.endsWith(".token")));
  const defaultClient = await initial.connect("default");
  const note = { campaign: "Harbor", path: "notes/secret.md" };
  const read = client => client.callTool({ name: "read_campaign_text", arguments: note });
  const context = await defaultClient.callTool({ name: "campaign_context", arguments: { campaign: note.campaign } });
  assert.equal(context.structuredContent.campaign, note.campaign);
  assert.equal(await mode(root), 0o700);
  assert.equal(JSON.parse(await readFile(config, "utf8")).idleTimeout, undefined);
  await defaultClient.close();
  await initial.stop();

  const alias = path.join(home, "profile-alias");
  await symlink(profile, alias);
  await assert.rejects(invoke("setup", "--root", alias), /already exists/);
  await invoke("setup", "--root", root);
  assert.equal(await mode(profile), 0o700);
  assert.equal(await mode(config), 0o600);
  const settings = JSON.parse(await readFile(config, "utf8"));
  settings.targets.live = { origin, campaign: "Harbor", world: "test" };
  settings.campaignRoot = alias;
  await writeFile(config, JSON.stringify(settings));
  await assert.rejects(invoke("setup"), /separate/);
  settings.campaignRoot = root;
  await writeFile(config, JSON.stringify(settings));
  const server = await startNative(t, { profile, http: false });
  const client = await server.connect("workspace");
  const text = "The captain is missing.";
  const result = await client.callTool({ name: "write_campaign_text", arguments: { ...note, text } });
  assert.equal(result.isError, undefined, result.content[0].text);
  assert.equal(await readFile(path.join(root, note.campaign, note.path), "utf8"), text);
  assert.equal((await read(client)).structuredContent.text, text);

  const gm = await connectGM(server.address);
  t.after(() => gm.terminate());
  gm.on("message", raw => {
    const { action, id, op } = JSON.parse(raw);
    const data = action === "describe_capabilities" ? { isGM: true, world: "test", assetProtocol: 1 }
      : action === "browse_assets" ? { directory: "", source: "data", entries: [], total: 0, nextOffset: null }
      : action === "asset_io" && op === "list" ? { files: [], dirs: [] } : null;
    assert.ok(data, action);
    gm.send(JSON.stringify({ id, result: { data } }));
  });
  const stage = fileURLToPath(new URL("../scripts/stage-media.mjs", import.meta.url));
  await writeFile(path.join(home, "art.png"), "test");
  const { stdout } = await run(process.execPath, [stage, "--profile", profile, "--world", "test", "--target", "live", "art.png"], { cwd: home, env: server.env });
  assert.equal(JSON.parse(stdout).status, "would_upload");

  const call = async (session, operation, extra) => {
    const reply = await session.callTool({ name: "asset_backup", arguments: { ...(operation === "create" && {worldContext: await worldToken(session)}), operation, campaign: "Harbor", ...extra } });
    assert.ok(!reply.isError, reply.content[0].text);
    return reply.structuredContent;
  };
  const backup = await call(client, "create", { includeWorkspace: true });
  assert.equal(backup.complete, true);
  assert.equal(await mode(path.join(profile, "backups", "Harbor", backup.archive)), 0o600);
  await client.close();
  await server.stop();

  const restarted = await startNative(t, { profile });
  const session = await restarted.connect("storage");
  assert.equal((await read(session)).structuredContent.text, text);
  const verified = await call(session, "verify", { archive: backup.archive });
  assert.equal(verified.verified, true);
  assert.equal(verified.sha256, backup.sha256);
  assert.deepEqual(verified.manifest.files.map(f => [f.scope, f.path]), [["workspace", note.path]]);
  await session.close();
  await restarted.stop();
});

test("HTTP requires the profile secret and storage administration rejects readable request files", async t => {
  const { address, profile, headers, tokenFile } = await startNative(t);
  assert.equal(await mode(tokenFile), 0o600);
  for (const auth of [{}, { Authorization: "Bearer invalid" }]) {
    const res = await fetch("http://" + address + "/mcp", { method: "POST", headers: auth });
    assert.equal(res.status, 401);
  }
  const forbidden = await fetch("http://" + address + "/mcp", { headers: { ...headers, Origin: "https://other.example" } });
  assert.equal(forbidden.status, 403);
  await run(process.execPath, [cli, "setup", "--profile", profile]);
  const request = path.join(path.dirname(profile), "request.json");
  await writeFile(request, '{"secretAccessKey":"example-secret"}');
  await chmod(request, 0o644);
  const plan = () => run(process.execPath, [cli, "storage", "plan", request, "--profile", profile]);
  await assert.rejects(plan(), /0600/);
  await chmod(request, 0o600);
  await assert.rejects(plan(), error => {
    assert.match(error.stderr, /campaign/);
    assert.doesNotMatch(error.stderr, /example-secret/);
    return true;
  });
});
