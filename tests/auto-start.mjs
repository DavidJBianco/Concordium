import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { connectGM, origin } from "./helpers/native.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const run = promisify(execFile);
const setupSkill = "skills/concordium-setup/SKILL.md";

async function fixture(t) {
  const home = await realpath(await mkdtemp(path.join(tmpdir(), "concordium-clients-")));
  const env = { HOME: home, PATH: process.env.PATH };
  const clients = [];
  const trees = [];
  t.after(async () => {
    await Promise.allSettled(clients.map(client => client.close()));
    for (const tree of trees) {
      await tree.call("stop").catch(() => {});
      await tree.call("stop", "--profile", path.join(home, "shared")).catch(() => {});
    }
    await rm(home, { recursive: true, force: true });
  });

  async function tree(label) {
    const directory = path.join(home, label);
    for (const sub of ["dist/server", "dist/shared", "skills"])
      await cp(path.join(root, sub), path.join(directory, sub), { recursive: true });
    await cp(path.join(root, "package.json"), path.join(directory, "package.json"));
    await symlink(path.join(root, "node_modules"), path.join(directory, "node_modules"));
    await writeFile(path.join(directory, ".env"), "FOUNDRY_ORIGIN=" + origin + "\n");
    const cli = path.join(directory, "dist/server/cli.js");
    const call = async (...args) => (await run(process.execPath, [cli, ...args],
      { cwd: home, env, timeout: 8000 })).stdout;
    const config = async (...args) => JSON.parse(await call("client-config", "--port", "0", ...args)).mcpServers.concordium;
    async function start(...args) {
      const owner = spawn(process.execPath, [cli, "companion-server", "--owner-pid", String(process.pid), "--port", "0", ...args], { cwd: home, env });
      const closed = once(owner, "close");
      t.after(() => owner.stdin.end());
      let log = "";
      owner.stderr.on("data", chunk => { log += chunk; });
      for (let i = 0; i < 150 && owner.exitCode === null; i++) {
        if (log.includes("Concordium ready")) return { owner, closed };
        await wait(40);
      }
      throw new Error(log || "Companion startup timed out");
    }
    const item = { directory, cli, call, config, start };
    trees.push(item);
    return item;
  }

  async function connect(registration) {
    const client = new Client({ name: "checkout-test", version: "1" });
    clients.push(client);
    await client.connect(new StdioClientTransport({ ...registration, env, cwd: home }));
    return client;
  }

  return { home, tree, connect };
}

test("simultaneous stdio connections share a persistent GM session and bind each named target", { timeout: 30000 }, async t => {
  const { tree, connect, home } = await fixture(t);
  const a = await tree("checkout A");
  const profile = JSON.parse(await a.call("status")).profile;
  await a.call("setup");
  const settings = JSON.parse(await readFile(path.join(profile, "config.json")));
  settings.targets = {
    live: { origin, world: "live", campaign: "Harbor" },
    rehearsal: { origin, world: "sandbox", campaign: "Practice" }
  };
  await writeFile(path.join(profile, "config.json"), JSON.stringify(settings));
  await mkdir(path.join(settings.campaignRoot, "Harbor"), { recursive: true });
  const privateNote = "Only the admiral knows the password.";
  await writeFile(path.join(settings.campaignRoot, "Harbor", "AGENTS.md"), privateNote);
  // An unreadable campaign context must not prevent discovery or built-in help.
  await mkdir(path.join(settings.campaignRoot, "Practice", "AGENTS.md"), { recursive: true });
  const config = await a.config("--target", "live");
  const practice = await a.config("--target", "rehearsal");
  await a.start();
  const [first, second, other] = await Promise.all([connect(config), connect(config), connect(practice)]);
  const { port, pid, http, bridge } = JSON.parse(await a.call("status"));
  assert.equal(http, false);
  assert.equal((await stat(path.join(profile, "server.log"))).mode & 0o777, 0o600);
  assert.match(first.getInstructions(), /Selected campaign: Harbor/);
  assert.match(other.getInstructions(), /Selected campaign: Practice/);
  assert.match(first.getInstructions(), /concordium:\/\/skills\/concordium-setup\/SKILL.md/);
  const context = client => client.callTool({ name: "campaign_context", arguments: { campaign: "Harbor" } });
  assert.ok(!first.getInstructions().includes(privateNote));
  const setup = await first.callTool({ name: "get_skill", arguments: { skill: "setup" } });
  assert.equal(setup.content[0].text, await readFile(path.join(a.directory, setupSkill), "utf8"));
  const selected = (await context(first)).structuredContent;
  assert.equal(selected.campaign, "Harbor");
  assert.equal(selected.instructions, privateNote);
  assert.equal((await context(other)).isError, true);
  assert.equal((await other.callTool({ name: "campaign_context", arguments: { campaign: "Practice" } })).isError, true);
  assert.equal((await other.callTool({ name: "get_skill", arguments: { skill: "setup" } })).content[0].text, setup.content[0].text);
  (await import("./helpers/native.mjs")).registerCLI("127.0.0.1:" + port, a.cli, profile, { HOME: home, PATH: process.env.PATH });
  const gm = await connectGM("127.0.0.1:" + port, { environment: bridge.environment, world: "live" });
  t.after(() => gm.terminate());
  gm.on("message", raw => {
    const { id, action } = JSON.parse(raw);
    assert.equal(action, "describe_capabilities");
    gm.send(JSON.stringify({ id, result: { data: { world: "live" } } }));
  });
  const world = client => client.callTool({ name: "describe_capabilities", arguments: {} });
  assert.equal((await world(first)).structuredContent.world, "live");
  assert.match((await world(other)).content[0].text, /different world/);
  await first.close();
  assert.equal((await world(second)).structuredContent.world, "live");
  await Promise.all([second.close(), other.close()]);
  const reconnected = await connect(config);
  assert.equal((await world(reconnected)).structuredContent.world, "live");
  assert.equal(JSON.parse(await a.call("status")).pid, pid);
  await assert.rejects(a.call("stdio", "--target", "unknown"), /Unknown target/);
  await assert.rejects(a.call("stdio", "--http"), /options differ/);
  await assert.rejects(a.call("stdio", "--origin", "https://other.example"), /options differ/);
  await assert.rejects(a.call("stdio", "--storage-only"), /retired/);
  const legacy = await connect({ ...config, args: [...config.args, "--idle-timeout", "1h"] });
  await legacy.close();
  await a.call("stop");
  assert.equal(JSON.parse(await a.call("status")).running, false);
});

test("MCP instructions route to readable guides before a GM connects, without embedding their contents", async t => {
  const { tree, connect } = await fixture(t);
  const checkout = await tree("guides");
  await checkout.start();
  const client = await connect(await checkout.config());
  const instructions = client.getInstructions();
  assert.match(instructions, /^Concordium .*game masters.*Foundry VTT/);
  assert.match(instructions, /get_skill for each relevant guide.*advice-only/);
  assert.match(instructions, /resources\/read/);
  assert.match(instructions, /campaign_context/);
  const tool = (await client.listTools()).tools.find(t => t.name === "get_skill");
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.openWorldHint, false);
  const getSkill = args => client.callTool({ name: "get_skill", arguments: args });
  const { resources } = await client.listResources();
  const guides = (await readdir("skills")).filter(s => s.startsWith("concordium-"))
    .map(s => s.slice("concordium-".length)).sort();
  for (const id of ["setup", "content", "adventure-authoring", "journal-authoring", "journal-diagrams", "delivery", "combat", "storage", "review", "recovery"]) assert.ok(guides.includes(id));
  const systemFiles = new Map();
  for (const id of ["CoC7", "dnd5e", "dungeon-crawler-carl"]) {
    systemFiles.set(id, "systems/"+id+"/guide.md");
    const dir = "systems/"+id+"/skills";
    const entries = await readdir(dir, {withFileTypes:true}).catch(e => {
      if (e.code !== "ENOENT") throw e;
      return [];
    });
    for (const name of entries.filter(e => e.isDirectory()).map(e => e.name).sort())
      systemFiles.set(id+"."+name, dir+"/"+name+"/SKILL.md");
  }
  guides.push(...systemFiles.keys());
  assert.deepEqual(tool.inputSchema.properties.skill.enum, guides);
  assert.deepEqual(resources.map(r => r.uri).sort(),
    guides.map(id => `concordium://skills/concordium-${id}/SKILL.md`).sort());
  for (const skill of guides) {
    const name = `concordium-${skill}/SKILL.md`;
    const uri = "concordium://skills/" + name;
    const resource = resources.find(r => r.uri === uri);
    assert.ok(resource.description);
    const summary = `${skill} — ${resource.description}`;
    assert.ok(instructions.includes(summary));
    assert.ok(instructions.includes(uri.replace("concordium-" + skill + "/", "concordium-<skill>/")));
    assert.ok(tool.description.includes(summary));
    const text = await readFile(systemFiles.get(skill) ?? path.join(checkout.directory, "skills", name), "utf8");
    if (skill === "review") {
      assert.deepEqual([...text.matchAll(/^## (Plan|Review|Apply|Verify)$/gm)].map(m => m[1]),
        ["Plan", "Review", "Apply", "Verify"]);
      for (const term of ["worldContext", "eligible: false", "execution.status", "pending", "unknown", "unverified"])
        assert.ok(text.includes(term), term);
      assert.doesNotMatch(text, /dnd5e|D&D|advance_character|configure_character|invoke_plan/i);
    }
    if (skill === "combat") {
      for (const term of ["inspect_token_selection", "set_token_selection", "combat.end", "operationId", "Never poll", "Skip history"]) assert.ok(text.includes(term));
      assert.doesNotMatch(text, /dnd5e|D&D|use_activity|roll_actor_check/i);
    }
    if (skill === "CoC7") {
      for (const term of ["check_coc7_skill", "inspect_coc7_card", "Keeper", "Sanity", "Luck", "existingMessageUuid", "CoC7.chases", "CoC7.tomes-and-magic"]) assert.ok(text.includes(term));
      assert.doesNotMatch(text, /dnd5e|D&D|use_activity/i);
    }
    if (skill === "dnd5e") {
      for (const term of ["dnd5e.characters", "dnd5e.area-templates", "use_activity", "manual fallback", "inspect_activity_card", "confirmedUnused",
        "Do not request both", "save.abilities", "save.dcAbility", "save.damageOnSuccess", "rollBonus"])
        assert.ok(text.includes(term), term);
    }
    if (skill === "delivery") assert.ok(text.includes("scene-preparation") && text.includes("`recovery`"));
    if (skill === "storage") {
      for (const id of ["storage-setup", "storage-migration", "storage-provisioning"]) assert.ok(text.includes(id));
      assert.doesNotMatch(text, /storage plan|TEMPORARY_ADMIN_ID|migrate_assets/);
    }
    if (skill === "storage-provisioning") assert.match(text, /storage plan[\s\S]*explicit approval/);
    if (skill === "storage-setup") assert.match(text, /storage check/);
    if (skill === "storage-migration") assert.match(text, /migrate_assets/);
    if (skill === "recovery") {
      for (const term of ["Never poll", "Stop when", "messageUuids", "read_chat_history", "internal"])
        assert.ok(text.includes(term), term);
    }
    if (skill === "dungeon-crawler-carl") {
      for (const term of ["inspect_carl_card", "dungeon-crawler-carl.vehicles", "dungeon-crawler-carl.advancement", "replacementUuid"]) assert.ok(text.includes(term));
    }
    if (skill === "dnd5e.characters") assert.match(text, /review_character[\s\S]*advance_character/);
    if (skill === "dnd5e.area-templates") assert.match(text, /preview_template.*cast_template/);
    if (skill === "CoC7.chases") assert.match(text, /priorObstaclePageUuid/);
    if (skill === "CoC7.tomes-and-magic") assert.match(text, /inspect_coc7_preflight/);
    if (skill === "dungeon-crawler-carl.vehicles") assert.match(text, /ramMessageUuid/);
    if (skill === "dungeon-crawler-carl.advancement") assert.match(text, /advance_carl_actor/);
    if (skill === "CoC7.development") assert.match(text, /Luck recovery/);
    if (skill === "dnd5e.spell-follow-up") assert.match(text, /result.expected/);
    if (skill === "scene-preparation") assert.match(text, /clone_scene[\s\S]*check_scene_readiness/);
    if (skill === "character-management") assert.match(text, /prototypeToken.texture.src/);
    if (skill === "storage-backups") assert.match(text, /asset_backup[\s\S]*restore_assets/);
    if (skill === "content") {
      for (const cue of ["inspect_actor", "get_document_ownership", "expectedMarkdown", "expectedSource", "update_journal_page"])
        assert.ok(text.includes(cue), cue);
      assert.match(text, /`journal-authoring`[^\n]*Skip it[^\n]*typo fix/);
      assert.doesNotMatch(text, /Key NPCs|Passive Perception|## Secrets and clues/);
    }
    if (skill === "journal-authoring") {
      assert.match(text, /\*\*Classic\*\* by default/);
      for (const cue of ["`content`", "Key NPCs", "campaign journal", "Secrets and clues"])
        assert.ok(text.includes(cue), cue);
      assert.match(text, /> \*\*Read aloud\*\*[\s\S]*## What the party notices[\s\S]*Passive Perception[\s\S]*## Key information[\s\S]*### .+/);
      assert.doesNotMatch(text, /update_journal_page|apply_document_batch/);
      assert.doesNotMatch(instructions + tool.description, /What the party notices/);
    }
    assert.ok(!instructions.includes(text));
    assert.equal((await client.readResource({ uri })).contents[0].text, text);
    assert.deepEqual((await getSkill({ skill })).content, [{ type: "text", text }]);
  }
  for (const args of [{}, { skill: "session" }, { skill: "../.env" }, { skill: "storage", path: ".env" }]) {
    assert.equal((await getSkill(args)).isError, true);
  }
});

test("independent trees cannot attach, stop, reuse registrations or mix skills even with a shared profile", { timeout: 30000 }, async t => {
  const { home, tree, connect } = await fixture(t);
  const a = await tree("checkout A");
  const b = await tree("checkout B");
  await writeFile(path.join(a.directory, setupSkill), "Skill for checkout A");
  await writeFile(path.join(b.directory, setupSkill), "Skill for checkout B");
  const profile = ["--profile", path.join(home, "shared")];
  const aConfig = await a.config(...profile, "--http");
  await a.start(...profile, "--http");
  const client = await connect(aConfig);
  const skill = async client => {
    const text = (await client.readResource({ uri: "concordium://" + setupSkill })).contents[0].text;
    const result = await client.callTool({ name: "get_skill", arguments: { skill: "setup" } });
    assert.equal(result.content[0].text, text);
    return text;
  };
  assert.equal(await skill(client), "Skill for checkout A");
  const status = JSON.parse(await a.call("status", ...profile));
  const token = (await readFile(status.tokenFile, "utf8")).trim();
  await assert.rejects(b.call("stdio", "--port", "0"), /Another checkout/);
  await assert.rejects(b.call("stdio", ...profile), /Another checkout/);
  await assert.rejects(a.call("stdio"), /Another checkout/);
  await assert.rejects(b.call("stop", ...profile), /Another checkout/);
  await assert.rejects(b.start(), /Another Concordium server/);
  await assert.rejects(b.call(...aConfig.args.slice(1)), /Stale registration/);
  assert.equal(JSON.parse(await a.call("status", ...profile)).pid, status.pid);
  assert.equal(await skill(client), "Skill for checkout A");
  await writeFile(path.join(a.directory, setupSkill), "changed");
  await assert.rejects(a.call("stdio", ...profile), /skills have changed/);
  assert.equal(await skill(client), "Skill for checkout A");
  await a.call("stop", ...profile);
  await assert.rejects(b.call(...aConfig.args.slice(1)), /Stale registration/);
  await b.start(...profile, "--http");
  const second = await connect(await b.config(...profile, "--http"));
  assert.equal(await skill(second), "Skill for checkout B");
  const { port } = JSON.parse(await b.call("status", ...profile));
  const response = await fetch("http://127.0.0.1:" + port + "/mcp", { headers: { Authorization: "Bearer " + token } });
  assert.equal(response.status, 401);
  await b.call("stop", ...profile);
  await rename(path.join(a.directory, "skills"), path.join(a.directory, "previous"));
  await symlink(path.join(b.directory, "skills"), path.join(a.directory, "skills"));
  await assert.rejects(a.call("stdio"), /regular file in this checkout/);
});

test("only a new companion recovers a crashed server’s stale socket", { timeout: 20000 }, async t => {
  const { tree, connect } = await fixture(t);
  const a = await tree("crash recovery");
  const config = await a.config();
  const { closed } = await a.start();
  const client = await connect(config);
  const { pid } = JSON.parse(await a.call("status"));
  await client.close();
  process.kill(pid, "SIGKILL");
  await closed;
  await assert.rejects(a.call(...config.args.slice(1)), /Start Server/);
  assert.equal(JSON.parse(await a.call("status")).running, false);
  await a.start();
  const replacement = await connect(config);
  assert.notEqual(JSON.parse(await a.call("status")).pid, pid);
  assert.ok((await replacement.listTools()).tools.length);
});

test("startup errors leave stdout clean and replacing a checkout invalidates the saved registration", async t => {
  const { tree, connect } = await fixture(t);
  const original = await tree("replacement");
  const saved = await original.config();
  await writeFile(path.join(original.directory, ".env"), "");
  await assert.rejects(original.call(...saved.args.slice(1)), error => {
    assert.equal(error.stdout, "");
    assert.match(error.stderr, /Start Server/);
    return true;
  });
  const first = await original.start();
  assert.equal(JSON.parse(await original.call("status")).running, true);
  first.owner.stdin.end();
  await first.closed;
  assert.equal(JSON.parse(await original.call("status")).running, false);
  await rename(original.directory, original.directory + "-old");
  const replacement = await tree("replacement");
  await assert.rejects(replacement.call(...saved.args.slice(1)), /Stale registration/);
  await replacement.start();
  const client = await connect(await replacement.config());
  assert.ok((await client.listResources()).resources.some(r => r.uri === "concordium://" + setupSkill));
});

test("AI clients cannot start or restart a stopped companion, even with legacy settings", { timeout: 20000 }, async t => {
  const { tree, connect } = await fixture(t);
  const a = await tree("owner");
  const status = async () => JSON.parse(await a.call("status"));
  const config = await a.config();
  const refused = () => assert.rejects(a.call(...config.args.slice(1)), error =>
    error.stdout === "" && /companion.*Start Server/.test(error.stderr));
  await Promise.all([refused(), refused(), refused()]);
  await assert.rejects(a.call("serve"), /Start Server/);
  await assert.rejects(a.call("keep-alive"), /Start Server/);
  await assert.rejects(a.call("companion-server"), /Use the Concordium companion/);
  await assert.rejects(a.call("companion-server", "--owner-pid", "0"), /Use the Concordium companion/);
  assert.equal((await status()).running, false);
  await a.call("setup");
  const file = path.join((await status()).profile, "config.json");
  await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file)), idleTimeout: "1s" }));
  const { owner, closed } = await a.start();
  const initial = await status();
  assert.equal(initial.pid, owner.pid);
  await assert.rejects(a.call("workspace", "reset"), /Stop the active/);
  const first = await connect(config);
  const note = { campaign: "Test", path: "hello.md", text: "Test workspace" };
  const result = await first.callTool({ name: "write_campaign_text", arguments: note });
  assert.ok(!result.isError);
  assert.equal(await readFile(path.join(initial.campaignRoot, "Test/hello.md"), "utf8"), note.text);
  await first.close();
  await wait(1200);
  assert.equal((await status()).pid, initial.pid);
  const client = await connect(config);
  assert.equal((await status()).activity.stdio, 1);
  owner.stdin.end();
  assert.deepEqual(await closed, [0, null]);
  await client.close();
  await refused();
  assert.equal((await status()).running, false);
  await a.start();
  await a.call("stop");
  await refused();
  assert.equal((await status()).running, false);
});

test("a custom campaign folder belongs to the selecting checkout across launches", { timeout: 15000 }, async t => {
  const { tree, connect, home } = await fixture(t);
  const a = await tree("source A");
  const b = await tree("source B");
  const standard = path.join(home, "Documents", "Concordium", "Campaigns");
  const custom = path.join(home, "My test campaigns");
  await mkdir(custom);
  const registration = await a.config();
  await a.call("workspace", "use", custom);
  await a.start();
  const first = await connect(registration);
  const aStatus = JSON.parse(await a.call("status"));
  assert.equal(aStatus.campaignRoot, custom);
  await first.close();
  await a.call("stop");
  await b.start();
  const second = await connect(await b.config());
  const bStatus = JSON.parse(await b.call("status"));
  assert.equal(bStatus.campaignRoot, standard);
  assert.notEqual(aStatus.profile, bStatus.profile);
  await second.close();
  await b.call("stop");
  await a.start();
  const again = await connect(registration);
  assert.equal(JSON.parse(await a.call("status")).campaignRoot, custom);
  await again.close();
});

test("owned startup failures use stable exit codes without disclosing paths or settings", async t => {
  const { startNative, cli } = await import("./helpers/native.mjs");
  const { createServer } = await import("node:net");
  const { env, stop } = await startNative(t);
  const profile = path.join(env.HOME, "private-placeholder");
  async function failure(expected, ...args) {
    const child = spawn(process.execPath, [cli, "companion-server", "--profile", profile,
      "--owner-pid", String(process.pid), ...args], { env });
    let text = "", stdout = "";
    child.stdout.on("data", bytes => stdout += bytes);
    child.stderr.on("data", bytes => text += bytes);
    assert.equal((await once(child, "close"))[0], expected, text);
    assert.equal(stdout, "");
    assert.match(text, /^Concordium: /);
    assert.doesNotMatch(text, /private-placeholder|fixture-private|\//);
  }
  await failure(21, "--port", "0");
  await stop();
  await failure(22, "--environment", "other");
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  await failure(23, "--port", String(server.address().port));
  await writeFile(path.join(profile, "config.json"), '{"fixture-private":', { mode: 0o600 });
  await failure(27, "--port", "0");
});
