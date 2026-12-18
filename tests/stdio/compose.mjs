import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { WebSocket } from "ws";

test("concurrent Claude sessions share the GM connection and close independently", { timeout: 30000 }, async t => {
  assert.ok(process.env.COMPOSE_PROJECT_NAME && process.env.COMPOSE_PROJECT_NAME !== "concordium",
    "Run against a disposable Compose project (see README).");
  const origin = process.env.FOUNDRY_ORIGIN ?? "https://foundry.example";
  const launcher = fileURLToPath(new URL("../../scripts/claude-stdio.sh", import.meta.url));
  const errors = [];
  async function openSession(name) {
    const client = new Client({ name, version: "1" });
    client.onerror = error => errors.push(error.message);
    t.after(() => client.close());
    await client.connect(new StdioClientTransport({
      command: "/bin/sh",
      args: [launcher],
      cwd: "/tmp",
      env: { ...process.env }
    }));
    return client;
  }
  const [chat, cowork, code] = await Promise.all(["chat", "cowork", "code"].map(openSession));
  const address = execFileSync("docker", ["compose", "port", "concordium", "8765"], { encoding: "utf8" }).trim();
  const http = new Client({ name: "http-test", version: "1" });
  t.after(() => http.close());
  await http.connect(new StreamableHTTPClientTransport(new URL(`http://${address}/mcp`)));
  const { tools } = await http.listTools();
  assert.ok(tools.some(tool => tool.name === "describe_capabilities"));
  for (const client of [chat, cowork, code]) assert.deepEqual((await client.listTools()).tools, tools);

  const gm = new WebSocket(`ws://${address}/bridge`, { origin, headers: { Host: "127.0.0.1:8765" } });
  t.after(() => gm.terminate());
  const capabilities = { world: "stdio-test", system: "test-system" };
  gm.on("message", raw => {
    const { id, action } = JSON.parse(raw.toString());
    assert.equal(action, "describe_capabilities");
    gm.send(JSON.stringify({ id, result: { data: capabilities } }));
  });
  await once(gm, "open");
  async function checkWorld(client) {
    const reply = await client.callTool({ name: "describe_capabilities", arguments: {} });
    assert.deepEqual(reply.structuredContent, capabilities);
  }
  await Promise.all([chat, cowork, code, http].map(checkWorld));
  await chat.close();
  await Promise.all([cowork, code, http].map(checkWorld));
  await Promise.all([cowork.close(), code.close()]);
  await checkWorld(http);
  assert.deepEqual(errors, []);
});
