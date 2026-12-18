import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { connectGM, startNative, origin } from "./helpers/native.mjs";

test("concurrent stdio sessions share the GM connection and close independently", { timeout: 30000 }, async t => {
  const { address, connect } = await startNative(t);
  const errors = [];
  const [chat, cowork, code, http] = await Promise.all([
    connect("chat"), connect("cowork"), connect("code"), connect("http-test", "/mcp")
  ]);
  for (const client of [chat, cowork, code]) client.onerror = error => errors.push(error.message);
  const { tools } = await http.listTools();
  assert.ok(tools.some(tool => tool.name === "describe_capabilities"));
  for (const client of [chat, cowork, code]) assert.deepEqual((await client.listTools()).tools, tools);

  const gm = await connectGM(address);
  t.after(() => gm.terminate());
  const capabilities = { world: "stdio-test", system: "test-system" };
  gm.on("message", raw => {
    const { id, action } = JSON.parse(raw.toString());
    assert.equal(action, "describe_capabilities");
    gm.send(JSON.stringify({ id, result: { data: capabilities } }));
  });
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
