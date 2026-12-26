import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { context } from "./helpers/adapter.mjs";
import { connectGM, greeting, startNative } from "./helpers/native.mjs";

for (const transport of ["stdio", "/mcp"]) {
  test("An outage invalidates writes and discards late replies over " + transport, { timeout: 20000 }, async (t) => {
    const { address, connect } = await startNative(t);
    const client = await connect("outage", transport);
    const { features } = await greeting();
    const gm = await connectGM(address, { features: [...features, "game_status"] });
    t.after(() => gm.terminate());
    const prior = await context(client, gm);
    const write = (worldContext) =>
      client.callTool({
        name: "apply_document_batch",
        arguments: {
          worldContext,
          operations: [{ op: "create", type: "Scene", data: { name: "Test" } }],
        },
      });
    const received = once(gm, "message");
    const pending = write(prior);
    const [raw] = await received;
    const { id } = JSON.parse(raw);
    await gm.send(JSON.stringify({ type: "game_status", connected: false }));
    const result = await pending;
    assert.equal(result.structuredContent.results[0].status, "unknown");
    assert.equal((await write(prior)).structuredContent.status, "not_started");
    await gm.send(JSON.stringify({ type: "game_status", connected: true }));
    let fresh;
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 30));
      gm.once("message", async (raw) => {
        const request = JSON.parse(raw);
        assert.equal(request.action, "describe_capabilities");
        await gm.send(JSON.stringify({ id, result: { data: { uuid: "Scene.late" } } }));
        await gm.send(JSON.stringify({ id: request.id, result: { data: { world: "test-world" } } }));
      });
      const reply = await client.callTool({ name: "describe_capabilities", arguments: {} });
      gm.removeAllListeners("message");
      if (reply.structuredContent?.worldContext) {
        assert.equal(reply.structuredContent.world, "test-world");
        fresh = reply.structuredContent.worldContext;
        break;
      }
    }
    assert.ok(fresh && fresh !== prior);
    assert.equal((await write(prior)).structuredContent.status, "not_started");
  });
}
