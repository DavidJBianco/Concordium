// Optional macOS integration test. Run the desktop apps' local runtimes with
// temporary, isolated homes. No external model or live Foundry data.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { parse as parseToml } from "@decimalturn/toml-patch";
import { setTimeout as wait } from "node:timers/promises";
import { cli, origin, registerCLI } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import { claudeMessages } from "./helpers/claude-messages.mjs";

async function until(check, reason) {
  for (let n = 0; n < 60; n++) {
    const value = await check();
    if (value) return value;
    await wait(150);
  }
  throw new Error(reason);
}

// Each client uses a different JSON-lines protocol. Issue one request at a
// time and ignore asynchronous progress notifications.
function runtime(command, args, options) {
  const child = spawn(command, args, { ...options, stdio: ["pipe", "pipe", "inherit"] });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  function send(message) { child.stdin.write(JSON.stringify(message) + "\n"); }
  async function receive(matches) {
    while (true) {
      const { value, done } = await lines.next();
      if (done) throw new Error(path.basename(command) + " stopped before replying");
      const message = JSON.parse(value);
      if (matches(message)) return message;
    }
  }
  let sequence = 0;
  return {
    send,
    receive,
    async rpc(method, params) {
      const id = ++sequence;
      send({ id, method, params });
      const reply = await receive(m => m.id === id);
      if (reply.error) throw new Error(method + ": " + reply.error.message);
      return reply.result;
    },
    async control(subtype) {
      const request_id = String(++sequence);
      send({ type: "control_request", request_id, request: { subtype } });
      const reply = await receive(m => m.type === "control_response" && m.response.request_id === request_id);
      assert.equal(reply.response.subtype, "success", reply.response.error);
      return reply.response.response;
    },
    async close() {
      child.stdin.end();
      const timer = setTimeout(() => child.kill(), 2000);
      try { await closed; } finally { clearTimeout(timer); }
    }
  };
}

test("desktop coding runtimes share the companion's GM session", { timeout: 45000 }, async t => {
  const [codex, claude] = [process.env.CHATGPT_CODEX, process.env.CLAUDE_CODE];
  assert.ok(codex && claude && path.isAbsolute(codex) && path.isAbsolute(claude),
    "Set CHATGPT_CODEX and CLAUDE_CODE to the absolute paths of the desktop runtimes.");
  const home = await realpath(await mkdtemp(path.join(tmpdir(), "concordium-desktop-")));
  const env = { PATH: "/usr/bin:/bin:/usr/sbin:/sbin", HOME: home,
    CODEX_HOME: path.join(home, ".codex"), CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1" };
  const opts = { env, cwd: home };
  const run = (...args) => execFileSync(process.execPath, [cli, ...args], { ...opts, encoding: "utf8", timeout: 5000 });
  const status = () => JSON.parse(run("status"));
  const clients = new Set();
  t.after(async () => {
    await Promise.allSettled([...clients].map(c => c.close()));
    try { run("stop"); } finally { await rm(home, { recursive: true, force: true }); }
  });
  await mkdir(env.CODEX_HOME);
  await mkdir(env.CLAUDE_CONFIG_DIR);
  run("configure", "--origin", origin);
  const settings = JSON.parse(execFileSync(path.resolve("dist/companion-check"),
    [run("client-config"), "--client-settings"], opts));
  // Keep any model preconnect attempted during thread startup on loopback.
  await writeFile(path.join(env.CODEX_HOME, "config.toml"), `model_provider = "offline"
[model_providers.offline]
name = "Offline"
base_url = "http://127.0.0.1:1"
wire_api = "responses"
`);
  const configure = client => JSON.parse(run("client-config", "configure", client)).file;
  const toml = configure("chatgpt");
  const config = configure("claude");
  assert.deepEqual(parseToml(await readFile(toml, "utf8")).mcp_servers, parseToml(settings.chatgpt).mcp_servers);
  assert.deepEqual(JSON.parse(await readFile(config, "utf8")), JSON.parse(settings.claude));
  // Use a free port so this check can run while the GM uses the normal one.
  const hold = spawn(process.execPath, [cli, "companion-server", "--owner-pid", String(process.pid), "--port", "0"], opts);
  const released = once(hold, "close");
  t.after(() => hold.stdin.end());
  const server = await until(() => { const s = status(); return s.running && s; }, "Server did not start");
  assert.equal(server.http, false);
  registerCLI("127.0.0.1:" + server.port, cli, server.profile, env);
  const gm = await openGMTab(t, "127.0.0.1:" + server.port);

  const chat = runtime(codex, ["app-server"], opts);
  clients.add(chat);
  await chat.rpc("initialize", { clientInfo: { name: "concordium-check", version: "1" },
    capabilities: { experimentalApi: true } });
  chat.send({ method: "initialized" });
  const { thread } = await chat.rpc("thread/start", { ephemeral: true, cwd: home, sandbox: "read-only" });
  const threadId = thread.id;
  const call = (tool, args = {}) => chat.rpc("mcpServer/tool/call", {
    threadId, server: "concordium", tool, arguments: args
  });
  const list = await chat.rpc("mcpServerStatus/list", { threadId, serverName: "concordium" });
  assert.equal(list.data.length, 1);
  assert.ok(list.data[0].tools.describe_capabilities);
  const world = (await call("describe_capabilities")).structuredContent;
  assert.equal(world.world, "test-world");
  assert.equal(world.system, "dnd5e");
  assert.equal(world.bridgeProtocol, server.bridge.protocol);
  const skills = ["setup", "content", "delivery", "combat", "storage", "review", "dnd5e"];
  for (const skill of skills) {
    const name = `concordium-${skill}/SKILL.md`;
    const resource = await chat.rpc("mcpServer/resource/read", {
      threadId, server: "concordium", uri: "concordium://skills/" + name
    });
    assert.equal(resource.contents[0].text, await readFile(skill === "dnd5e" ? "systems/dnd5e/guide.md" : path.join("skills", name), "utf8"));
    assert.equal((await call("get_skill", { skill })).content[0].text, resource.contents[0].text);
  }

  async function connectClaude(guides = []) {
    const local = await claudeMessages(t, [
      { tool: "describe_capabilities", input: {} },
      ...guides.map(skill => ({ tool: "get_skill", input: { skill } }))
    ]);
    const code = runtime(claude, ["--bare", "-p", "--verbose", "--input-format", "stream-json",
      "--output-format", "stream-json", "--strict-mcp-config", "--mcp-config", config,
      "--no-session-persistence", "--tools", "", "--allowedTools", "mcp__concordium__describe_capabilities,mcp__concordium__get_skill"],
      { ...opts, env: { ...env, ANTHROPIC_BASE_URL: local.url, ANTHROPIC_API_KEY: "test-only" } });
    clients.add(code);
    await code.control("initialize");
    await until(async () => {
      const { mcpServers } = await code.control("mcp_status");
      const matches = mcpServers.filter(s => s.name === "concordium");
      assert.equal(matches.length, 1);
      return matches[0].status === "connected" &&
        ["describe_capabilities", "get_skill"].every(name => matches[0].tools?.some(t => t.name === name));
    }, "Claude Code did not discover Concordium");
    return async () => {
      code.send({ type: "user", session_id: "", parent_tool_use_id: null,
        message: { role: "user", content: "Check the test world." } });
      const turn = await code.receive(m => m.type === "result");
      assert.equal(turn.is_error, false, turn.result);
      assert.equal(local.results.length, guides.length + 1);
      const results = local.results.map(reply => {
        assert.ok(!reply.is_error, "Claude Code did not return a successful tool result");
        return typeof reply.content === "string" ? reply.content : reply.content[0].text;
      });
      const capabilities = JSON.parse(results[0]);
      assert.equal(capabilities.world, world.world);
      assert.equal(capabilities.system, world.system);
      assert.equal(capabilities.bridgeProtocol, world.bridgeProtocol);
      for (const [index, skill] of guides.entries()) {
        assert.equal(results[index + 1], await readFile(skill === "dnd5e" ? "systems/dnd5e/guide.md" : `skills/concordium-${skill}/SKILL.md`, "utf8"));
      }
      await code.close();
      clients.delete(code);
    };
  }

  const checkClaude = await connectClaude(skills);
  const shared = status();
  assert.equal(shared.pid, server.pid);
  assert.equal(shared.activity.stdio, 2);
  assert.equal(shared.activity.gm, 1);
  assert.deepEqual((await call("describe_capabilities")).structuredContent, world);
  await checkClaude();
  await until(() => status().activity.stdio === 1, "Claude did not release its session");
  assert.equal((await call("read_journal_title", { worldContext: world.worldContext })).structuredContent.journal.title, gm.entry.name);
  await gm.disconnect();
  assert.equal((await call("describe_capabilities")).isError, true);
  assert.equal((await call("campaign_context", { campaign: "Harbor" })).structuredContent.campaign, "Harbor");
  hold.stdin.end();
  await released;
  assert.equal(status().running, false);
  await chat.close();
  clients.delete(chat);
  const refused = spawn(process.execPath, [cli, "stdio"], opts);
  assert.equal((await once(refused, "close"))[0], 1);
  assert.equal(status().running, false);
  const next = spawn(process.execPath, [cli, "companion-server", "--owner-pid", String(process.pid), "--port", "0"], opts);
  t.after(() => next.stdin.end());
  const restarted = await until(() => { const s = status(); return s.running && s; }, "Companion did not restart");
  const checkRestart = await connectClaude();
  assert.notEqual(restarted.pid, server.pid);
  assert.equal(restarted.activity.gm, 0);
  registerCLI("127.0.0.1:" + restarted.port, cli, restarted.profile, env);
  await gm.connect("127.0.0.1:" + restarted.port);
  await checkRestart();
  await gm.disconnect();
});
