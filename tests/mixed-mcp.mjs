import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { cli, connectGM, control, origin, startNative } from "./helpers/native.mjs";
import { context } from "./helpers/adapter.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";

const legacy = "2025-11-25", modern = "2026-07-28";
const setupGuide = await readFile(new URL("../skills/concordium-setup/SKILL.md", import.meta.url), "utf8");
function checkGuide(reply) {
  assert.ok(!reply.isError);
  assert.equal(reply.structuredContent, undefined);
  assert.deepEqual(reply.content, [{ type: "text", text: setupGuide }]);
}
const call = (client, name, args = {}) => client.callTool({ name, arguments: args });

test("stateless HTTP authenticates every exchange and rejects ambiguous routing", async t => {
  const { address, headers } = await startNative(t);
  const url = "http://" + address + "/mcp";
  const post = async extra => {
    const response = await fetch(url, { method: "POST", headers: { ...headers,
      "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...extra },
      body: JSON.stringify({ jsonrpc: "2.0", method: "tools/list", id: 1 }) });
    await response.text();
    return response;
  };
  assert.equal((await post({ Origin: "http://" + address })).status, 200);
  const denied = await post({ Authorization: "" });
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get("www-authenticate"), "Bearer");
  assert.equal((await post({ Origin: "https://unrelated.example" })).status, 403);
  assert.equal((await post({ "Mcp-Session-Id": "obsolete" })).status, 400);
  assert.equal((await post({ "Mcp-Protocol-Version": "2099-01-01" })).status, 400);
  assert.equal((await post({})).status, 200);
});

test("mixed MCP generations keep the GM and campaign scoped across default and named routes", { timeout: 45000 }, async t => {
  const root = await mkdtemp(join(tmpdir(), "mixed-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const profile = join(root, "profile"), campaignRoot = join(root, "campaigns");
  await mkdir(profile, { mode: 0o700 });
  await mkdir(campaignRoot);
  const targets = {
    harbor: { origin, campaign: "Port", world: "test-world" },
    hills: { origin, campaign: "Hills", world: "another" }
  };
  await writeFile(join(profile, "config.json"), JSON.stringify({ campaignRoot, targets }), { mode: 0o600 });
  for (const { campaign } of Object.values(targets)) {
    await mkdir(join(campaignRoot, campaign));
    await writeFile(join(campaignRoot, campaign, "AGENTS.md"), campaign);
  }
  const { address, headers, env } = await startNative(t, { profile, pinned: false });
  async function exchange(path, method, params, extra) {
    const response = await fetch("http://" + address + path, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json",
        Accept: "application/json, text/event-stream", ...extra },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
    });
    assert.equal(response.headers.get("mcp-session-id"), null);
    const body = await response.text();
    assert.equal(response.status, 200);
    // The SDK can return ordinary JSON or one SSE message for a short call.
    const data = body.split("\n").find(line => line.startsWith("data:"));
    return JSON.parse(data ? data.slice(5) : body).result;
  }
  async function connect(target, stdio, mode) {
    const client = new Client({ name: "mixed", version: "1" }, mode && { versionNegotiation: { mode } });
    t.after(() => client.close());
    const transport = stdio
      ? new StdioClientTransport({ command: process.execPath, env: { HOME: env.HOME },
        args: [cli, "stdio", "--profile", profile, ...(target ? ["--target", target] : [])] })
      : new StreamableHTTPClientTransport(new URL("http://" + address + "/mcp" + (target ? "/" + target : "")),
        { requestInit: { headers } });
    await client.connect(transport);
    const { tools } = await client.listTools();
    for (const tool of tools) {
      assert.equal(tool.inputSchema.additionalProperties, false, tool.name);
      if (tool.name === "get_skill") assert.equal(tool.outputSchema, undefined);
      else assert.equal(tool.outputSchema?.type, "object", tool.name);
    }
    assert.equal(client.getNegotiatedProtocolVersion(), mode === "auto" || mode?.pin ? modern : legacy);
    if (!stdio) assert.equal(transport.sessionId, undefined);
    return { client, target, stdio };
  }
  const clients = await Promise.all(["", "harbor", "hills"].flatMap(target =>
    [true, false].flatMap(stdio => [undefined, "auto", { pin: modern }].map(mode => connect(target, stdio, mode)))));
  assert.equal((await control(address, "status")).activity.stdio, 9);
  // Pin older revisions on the wire. The SDK's default negotiation alone
  // cannot prove that a particular older revision survived the migration.
  for (const path of ["/mcp", "/mcp/harbor"]) {
    for (const protocolVersion of ["2025-03-26", "2025-06-18", legacy]) {
      const init = await exchange(path, "initialize", {
        protocolVersion, capabilities: {}, clientInfo: { name: "older", version: "1" }
      });
      assert.equal(init.protocolVersion, protocolVersion);
      const result = await exchange(path, "tools/call", { name: "get_skill", arguments: { skill: "setup" } },
        { "mcp-protocol-version": protocolVersion });
      checkGuide(result);
    }
  }
  await Promise.all(clients.map(async ({ client, target }) => {
    const guide = await call(client, "get_skill", { skill: "setup" });
    const read = await client.readResource({ uri: "concordium://skills/concordium-setup/SKILL.md" });
    assert.equal(guide.content[0].text, read.contents[0].text);
    checkGuide(guide);
    assert.equal((await call(client, "get_skill", { skill: "setup", typo: true })).isError, true);
    const note = await call(client, "campaign_context", { campaign: "Port" });
    if (target === "hills") assert.equal(note.isError, true);
    else assert.equal(note.structuredContent.instructions, "Port");
  }));
  const tab = await openGMTab(t, address);
  const scopes = await Promise.all(clients.map(async ({ client, target }) => {
    assert.equal((await call(client, "describe_capabilities", { worldContext: "stale" })).isError, true);
    const result = await client.callTool({ name: "describe_capabilities" });
    if (target === "hills") return assert.equal(result.isError, true);
    assert.equal(result.structuredContent.world, "test-world");
    const { worldContext } = result.structuredContent;
    const guide = await call(client, "get_skill", { skill: "setup" });
    checkGuide(guide);
    const read = await call(client, "read_journal_title", { worldContext });
    assert.equal(read.structuredContent.journal.uuid, tab.entry.uuid);
    return worldContext;
  }));
  // Each stdio stream is private. Both HTTP generations share only the same authorized route.
  const streams = scopes.filter((scope, i) => scope && clients[i].stdio);
  assert.equal(new Set(streams).size, 6);
  for (const route of ["", "harbor"]) {
    const shared = scopes.filter((_, i) => !clients[i].stdio && clients[i].target === route);
    assert.equal(new Set(shared).size, 1);
    assert.ok(shared[0] && !streams.includes(shared[0]));
  }
  const http = target => clients.findIndex(c => !c.stdio && c.target === target);
  const named = clients[http("harbor")].client;
  const denied = await call(named, "read_journal_title", { worldContext: scopes[http("")] });
  assert.equal(denied.structuredContent.status, "not_started");
  await clients[0].client.close();
  await tab.loseGame();
  await tab.restoreGame();
  assert.equal((await call(named, "read_journal_title", { worldContext: scopes[http("harbor")] })).structuredContent.status, "not_started");
  assert.equal((await call(named, "describe_capabilities")).structuredContent.world, "test-world");
  await tab.disconnect();
});

test("synthetic HTTP variable references reach only the opted-in listener and protect transport edits", async t => {
  const { inspectClient, applyClient } = await import("artificium-clients");
  const { parse } = await import("@decimalturn/toml-patch");
  const { address, headers, env } = await startNative(t);
  const variable = "SYNTHETIC_MCP_AUTH";
  const variables = { [variable]: headers.Authorization.slice(7) };
  const home = await realpath(env.HOME);
  const project = join(home, "test project");
  await mkdir(project);
  const recovery = join(home, "recovery");
  for (const target of [{ client: "codex", home }, { client: "claude-code", project }]) {
    const setup = { ...target, name: "concordium", connection: {
      transport: "http", port: Number(address.split(":")[1]), bearerTokenEnvVar: variable } };
    const saved = applyClient(setup, inspectClient(setup).revision, "configure", recovery);
    const source = await readFile(saved.file, "utf8");
    assert.ok(!source.includes(variables[variable]));
    const code = target.client === "claude-code";
    const entry = code ? JSON.parse(source).mcpServers.concordium : parse(source).mcp_servers.concordium;
    assert.equal(entry.url, "http://" + address + "/mcp");
    const Authorization = code ? entry.headers.Authorization.replace(/\$\{(\w+)\}/g, (_, key) => variables[key])
      : "Bearer " + variables[entry.bearer_token_env_var];
    const client = new Client({ name: "fixture", version: "1" });
    try {
      await client.connect(new StreamableHTTPClientTransport(new URL(entry.url), { requestInit: { headers: { Authorization } } }));
      checkGuide(await call(client, "get_skill", { skill: "setup" }));
    } finally { await client.close(); }
    const stdio = { ...setup, connection: { transport: "stdio", command: process.execPath, args: [cli, "stdio"] } };
    assert.throws(() => applyClient(stdio, inspectClient(stdio).revision, "remove", recovery));
    const changed = applyClient(stdio, inspectClient(stdio).revision, "replace", recovery);
    assert.throws(() => applyClient(setup, saved.revision, "remove", recovery));
    assert.equal(applyClient(stdio, changed.revision, "remove", recovery).state, "missing");
  }
});

test("concurrent GM writes stay bound to their callers after cancellation and disconnect", { timeout: 20000 }, async t => {
  const { address, connect } = await startNative(t);
  const gm = await connectGM(address);
  t.after(() => gm.terminate());
  const [old, current, stream] = await Promise.all([
    connect("legacy", "/mcp", "legacy"), connect("modern", "/mcp", { pin: modern }), connect("private")
  ]);
  assert.equal(old.getNegotiatedProtocolVersion(), legacy);
  assert.equal(current.getNegotiatedProtocolVersion(), modern);
  const route = await context(old, gm);
  assert.equal(await context(current, gm), route);
  const privateScope = await context(stream, gm);
  assert.notEqual(privateScope, route);
  const upload = (client, worldContext, filename, signal) => client.callTool({
    name: "upload_asset", arguments: { worldContext, expectedWorld: "test", directory: "music", filename, base64: "YWJj" }
  }, { signal });
  const requests = [];
  const dispatched = new Promise(resolve => gm.on("message", raw => {
    requests.push(JSON.parse(raw));
    if (requests.length === 3) resolve();
  }));
  const stale = await upload(current, privateScope, "forbidden.mp3");
  assert.equal(stale.structuredContent.status, "not_started");
  assert.equal(requests.length, 0);

  // Wait for dispatch on all transports before interrupting either caller.
  const controller = new AbortController();
  const replies = Promise.allSettled([
    upload(old, route, "keep.mp3"), upload(current, route, "cancel.mp3", controller.signal),
    upload(stream, privateScope, "disconnect.mp3")
  ]);
  await dispatched;
  assert.equal(new Set(requests.map(r => r.id)).size, 3);
  controller.abort();
  await stream.close();
  assert.equal((await control(address, "status")).activity.operations, 3);
  for (const filename of ["disconnect.mp3", "cancel.mp3", "keep.mp3"]) {
    const request = requests.find(r => r.filename === filename);
    assert.equal(request.action, "upload_asset");
    await gm.send(JSON.stringify({ id: request.id, result: { data: { path: filename, bytes: 3 } } }));
  }
  const [kept, cancelled, disconnected] = await replies;
  assert.equal(kept.value?.structuredContent?.path, "keep.mp3");
  assert.equal(cancelled.status, "rejected");
  assert.equal(disconnected.status, "rejected");
  assert.equal((await control(address, "status")).activity.operations, 0);
  checkGuide(await call(current, "get_skill", { skill: "setup" }));
  assert.deepEqual(requests.map(r => r.filename).sort(), ["cancel.mp3", "disconnect.mp3", "keep.mp3"]);
});

test("an upload-saturated listener refuses cancellation without replaying a dispatched write", { timeout: 20000 }, async t => {
  const { request } = await import("node:http");
  const { address, headers, connect } = await startNative(t);
  const client = await connect("upload-pressure", "/mcp");
  const gm = await connectGM(address);
  t.after(() => gm.terminate());
  const worldContext = await context(client, gm);
  let writes = 0;
  gm.on("message", () => writes++);
  const url = "http://" + address + "/mcp";
  const auth = { ...headers, "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  const post = body => fetch(url, { method: "POST", headers: auth, body: JSON.stringify(body) });
  const sent = once(gm, "message");
  const result = post({ jsonrpc: "2.0", method: "tools/call", id: 79, params: { name: "upload_asset",
    arguments: { worldContext, expectedWorld: "test", directory: "music", filename: "one.mp3", base64: "YWJj" } } });
  const { id } = JSON.parse((await sent)[0]);
  const cancel = { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 79 } };
  const uploads = Array.from({ length: 32 }, () => {
    const req = request(url, { method: "POST", headers: auth });
    req.on("error", () => {});
    return req;
  });
  try {
    await Promise.all(uploads.map(req => new Promise((resolve, reject) => req.write("{", e => e ? reject(e) : resolve()))));
    // A write callback only confirms local buffering. Wait until the server
    // has admitted all uploads alongside the outstanding tool request.
    let admitted;
    for (let i = 0; i < 20; i++) {
      admitted = (await control(address, "status")).activity.http;
      if (admitted === uploads.length + 1) break;
    }
    assert.equal(admitted, uploads.length + 1);
    const refused = await post(cancel);
    await refused.text();
    assert.equal(refused.status, 503);
    assert.equal(refused.headers.get("retry-after"), "3");
    const other = await connect("independent-reader");
    assert.ok(!(await call(other, "get_skill", { skill: "setup" })).isError);
    assert.equal((await control(address, "status")).activity.operations, 1);
    await Promise.all(uploads.map(async req => {
      const response = once(req, "response");
      req.end("}");
      const [res] = await response;
      res.resume();
      assert.equal(res.statusCode, 400);
    }));
    assert.equal((await post(cancel)).status, 202);
    assert.equal((await control(address, "status")).activity.operations, 1);
  } finally {
    for (const req of uploads) req.destroy();
    gm.send(JSON.stringify({ id, result: { data: { path: "one.mp3", bytes: 3 } } }));
  }
  const reply = await result;
  assert.equal(reply.status, 200);
  assert.match(await reply.text(), /one\.mp3/);
  assert.equal(writes, 1);
  assert.ok(!(await call(client, "get_skill", { skill: "setup" })).isError);
});
