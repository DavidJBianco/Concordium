import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { cli, control, startNative } from "./helpers/native.mjs";

test("a slow CLI reader can resume, while a stalled reader expires independently", { timeout: 60000 }, async t => {
  const { address, connect, profile, env } = await startNative(t);
  const other = await connect("responsive");
  const status = () => control(address, "status");
  const dir = join((await status()).campaignRoot, "Sample");
  const text = "q".repeat(800000);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "fixture.md"), text);

  async function checkOther() {
    const guide = await other.callTool({ name: "get_skill", arguments: { skill: "setup" } });
    assert.equal(guide.content[0].text, await readFile("skills/concordium-setup/SKILL.md", "utf8"));
  }
  for (const resume of [true, false]) {
    const relay = spawn(process.execPath, [cli, "stdio", "--profile", profile], { env });
    const closed = once(relay, "close");
    const send = (method, id, params) =>
      relay.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, id, params }) + "\n");
    try {
      send("initialize", 1, { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "slow", version: "1" } });
      send("notifications/initialized", undefined, {});
      // Fill both the child's stdout pipe and its socket to the companion.
      for (let id = 2; id <= 4; id++) send("tools/call", id, {
        name: "read_campaign_text", arguments: { campaign: "Sample", path: "fixture.md" }
      });
      await once(relay.stdout, "readable", { signal: t.signal });
      await wait(750);
      assert.equal((await status()).activity.stdio, 2);
      await checkOther();
      if (resume) {
        const lines = createInterface({ input: relay.stdout });
        const ids = [];
        for await (const line of lines) {
          const { id, result } = JSON.parse(line);
          ids.push(id);
          if (id !== 1) assert.ok(result.structuredContent.text === text);
          if (ids.length === 4) break;
        }
        assert.deepEqual(ids.sort(), [1, 2, 3, 4]);
      } else {
        // No input, EOF or additional write to trigger cleanup. Exercise
        // the real 30-second write deadline rather than a mock timer.
        await wait(25000, undefined, { signal: t.signal });
        assert.equal((await status()).activity.stdio, 2);
        for (let i = 0; i < 20 && (await status()).activity.stdio === 2; i++) {
          await wait(500, undefined, { signal: t.signal });
        }
        assert.equal((await status()).activity.stdio, 1);
        await checkOther();
      }
    } finally {
      relay.kill();
      await closed;
    }
  }
});
