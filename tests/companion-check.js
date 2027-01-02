import assert from "node:assert/strict";
import { parse } from "@decimalturn/toml-patch";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { connectGM, registerCLI } from "./helpers/native.mjs";
import { context } from "./helpers/adapter.mjs";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, realpathSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { version, buildNumber } from "../dist/shared/build-info.js";

const info = JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", "dist/Concordium.app/Contents/Info.plist"]));
assert.equal(info.CFBundleShortVersionString, version.split("-")[0]);
assert.equal(info.CFBundleVersion, String(buildNumber));
assert.equal(info.ConcordiumProductVersion, version);

const home = realpathSync(mkdtempSync(path.join(tmpdir(), "concordium-mac-Café 島-")));
const env = { ...process.env, HOME: home, FOUNDRY_ORIGIN: "" };
delete env.CODEX_HOME;
const cli = args => execFileSync(process.execPath, ["dist/server/cli.js", ...args], { env, encoding: "utf8" });
try {
  const registration = cli(["client-config"]);
  execFileSync("dist/companion-check", [registration], { env, stdio: "inherit", timeout: env.COMPANION_PREVIEW ? 60000 : 30000 });
  const copy = JSON.parse(execFileSync("dist/companion-check", [registration, "--client-settings"], { env }));
  const expected = JSON.parse(registration).mcpServers.concordium;
  for (const name of ["chatgpt", "claude", "claude-code"]) {
    const scope = name === "claude-code" ? ["--project", path.join(home, "Test project")] : [];
    const settings = (action, ...flags) => JSON.parse(cli(["client-config", action, name, ...scope, ...flags]));
    const saved = settings("configure", "--revision", settings("status").revision);
    const read = text => name === "chatgpt" ? parse(text).mcp_servers.concordium : JSON.parse(text).mcpServers.concordium;
    const copied = read(copy[name]);
    assert.deepEqual({ ...copied }, name === "claude-code" ? { ...expected, type: "stdio" } : expected);
    assert.deepEqual(read(readFileSync(saved.file, "utf8")), copied);
    assert.equal(settings("remove", "--revision", saved.revision).state, "missing");
  }
  await shutdown(registration);
  const mock = new URL("./helpers/spaces-connection.mjs", import.meta.url);
  execFileSync("dist/companion-check", [registration, "--storage"], {
    env: { ...env, NODE_OPTIONS: "--import=" + mock.href, SCENARIO: "batch" }, stdio: "inherit", timeout: 30000
  });
} finally {
  try { cli(["stop"]); }
  finally { rmSync(home, { recursive: true, force: true }); }
}

// Exercise the real menu model and the owned server with an outstanding GM
// operation. The fixture controls completion, independent of scheduler timing.
async function shutdown(registration) {
  const child = spawn("dist/companion-check", [registration, "--shutdown"], {
    env, stdio: ["pipe", "pipe", "inherit"], timeout: 60000
  });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const entry = JSON.parse(registration).mcpServers.concordium;
  let gm;
  try {
    for (const reason of ["write", "external-write"]) {
      const client = new Client({ name: "pending", version: "1" });
      try {
        await pendingWrite(reason, client);
      } finally {
        gm?.terminate();
        await client.close();
      }
    }
    child.stdin.end();
    assert.deepEqual(await closed, [0, null]);
    console.log("Verified external stop, unexpected exits, stale receipts, delayed GM writes and restart.");
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  }

  async function pendingWrite(reason, client) {
    assert.equal((await lines.next()).value, reason);
    const status = JSON.parse(cli(["status"]));
    const address = "127.0.0.1:" + status.port;
    registerCLI(address, entry.args[0], entry.args[3], env);
    gm = gm ? await connectGM(address, { ...gm.hello, mode: "resume" }, undefined, gm.secret)
      : await connectGM(address);
    await client.connect(new StdioClientTransport({ ...entry, env }));
    const worldContext = await context(client, gm);
    const commands = [];
    gm.on("message", raw => commands.push(JSON.parse(raw).action));
    const sent = once(gm, "message");
    const reply = client.callTool({ name: "upload_asset", arguments: {
      worldContext, expectedWorld: "test", directory: "music", filename: "once.mp3", base64: "YWJj"
    } }).catch(error => error);
    const { id } = JSON.parse((await sent)[0]);
    if (reason === "external-write") {
      assert.deepEqual(JSON.parse(cli(["stop"])), { running: true, stopping: true });
    }
    child.stdin.write("stop\n");
    assert.equal((await lines.next()).value, "delayed");
    assert.equal(JSON.parse(cli(["status"])).pid, status.pid);
    assert.throws(() => cli(["workspace", "reset"]), /Stop the active/);
    await gm.send(JSON.stringify({ id, result: { data: { path: "once.mp3", bytes: 3 } } }));
    const result = await reply;
    assert.equal(result.structuredContent?.path, "once.mp3", result.message);
    assert.deepEqual(commands, ["upload_asset"]);
  }
}
