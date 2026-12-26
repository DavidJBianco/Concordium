import { context } from "./helpers/adapter.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile, stat } from "node:fs/promises";
import { WebSocket } from "ws";
import { startNative, control, connectGM, origin } from "./helpers/native.mjs";
import { sceneControls } from "./helpers/scene-controls.mjs";
import { matchesLibrary, sharedLibrary } from "../dist/server/storage-config.js";

test("one-time pairing, restart, world and GM binding, redaction and local revocation", { timeout: 20000 }, async t => {
  const a = await startNative(t);
  await assert.rejects(connectGM(a.address, {}, undefined, "987654"), /reject/);
  const after = (await control(a.address, "status")).bridge;
  assert.equal(after.connected, false);
  assert.equal(after.pending, undefined);
  assert.deepEqual(after.paired, []);
  const gm = await connectGM(a.address);
  const file = a.profile + "/paired-worlds.json";
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  const [{secret}] = JSON.parse(await readFile(file));
  assert.equal(secret, gm.secret);
  const status = (await control(a.address, "status")).bridge;
  assert.equal(status.id, gm.hello.id);
  assert(!JSON.stringify(status).includes(secret));
  await a.stop();
  const b = await startNative(t, {profile:a.profile});
  const hello = {...gm.hello,mode:"resume"};
  for (const overrides of [{world:"other"},{user:"other"},{environment:"a".repeat(32)}]) {
    const s = new WebSocket("ws://" + b.address + "/concordium/bridge", {origin});
    await once(s,"open");
    s.send(JSON.stringify({...hello,...overrides}));
    assert.equal(JSON.parse((await once(s,"message"))[0]).issue,"pairing");
  }
  const reconnected = await connectGM(b.address, hello, undefined, secret);
  const closed = once(reconnected,"close");
  await control(b.address,"forget",{id:hello.id});
  await closed;
  assert.deepEqual((await control(b.address,"status")).bridge.paired, []);
  await assert.rejects(connectGM(b.address,hello,undefined,secret), /reject/);
});

test("only the authenticated returning GM can reclaim a stale connection, without restarting the server", { timeout: 15000 }, async t => {
  const local = await startNative(t);
  const client = await local.connect("reconnect");
  const old = await connectGM(local.address);
  t.after(() => old.terminate());
  const resume = { ...old.hello, mode: "resume", version: "0.7.6" };
  const login = (options = {}, password = old.secret) =>
    connectGM(local.address, { ...resume, ...options }, undefined, password);
  let probes = 0;
  let answer = true;
  old.on("message", raw => {
    const { id, action } = JSON.parse(raw);
    assert.equal(action, "describe_capabilities");
    probes++;
    if (answer) old.send(JSON.stringify({ id, result: { data: { world: "test-world", isGM: true } } }));
  });
  await assert.rejects(login({ world: "other" }), /reject/);
  await assert.rejects(login({ user: "other" }), /reject/);
  await assert.rejects(login({ protocol: 6 }), /reject/);
  await assert.rejects(login({}, "invalid"), /reject/);
  assert.equal(probes, 0);
  await assert.rejects(login(), /reject/);
  assert.equal(probes, 1);
  assert.equal((await control(local.address, "status")).bridge.moduleVersion, old.hello.version);

  // The browser still answers transport pings but the GM page no longer runs.
  answer = false;
  const closed = once(old, "close");
  const next = await login();
  t.after(() => next.terminate());
  await closed;
  assert.equal(probes, 2);
  const status = await control(local.address, "status");
  assert.equal(status.bridge.moduleVersion, resume.version);
  assert.equal(status.activity.gm, 1);
  const worldContext = await context(client, next);
  const request = once(next, "message");
  const call = client.callTool({ name: "read_journal_title", arguments: {worldContext} });
  const { id, action } = JSON.parse((await request)[0]);
  assert.equal(action, "read_journal_title");
  await assert.rejects(login(), /reject/);
  await next.send(JSON.stringify({ id, result: { world: "test-world", foundryVersion: "14", journal: null } }));
  assert.equal((await call).structuredContent.world, "test-world");
});

test("a lost game interrupts a pending write and lets the same paired browser log back in", { timeout: 15000 }, async t => {
  const local = await startNative(t);
  const client = await local.connect("game-disconnect");
  const old = await connectGM(local.address, { features: ["game_status"] });
  t.after(() => old.terminate());
  const worldContext = await context(client, old);
  const first = once(old, "message");
  const batch = client.callTool({ name: "apply_document_batch", arguments: {
    worldContext, operations: ["A", "B"].map(name => ({ op: "create", type: "Scene", data: { name } })),
  } });
  const request = JSON.parse((await first)[0]);
  assert.equal(request.gameEpoch, 0);
  await old.send(JSON.stringify({ type: "game_status", connected: false }));
  assert.deepEqual((await batch).structuredContent.results.map(r => r.status), ["unknown", "not_started"]);
  const status = await control(local.address, "status");
  assert.equal(status.bridge.connected, false);
  assert.equal(status.bridge.id, undefined);
  assert.equal(status.activity.gm, 1);
  const read = () => client.callTool({ name: "describe_capabilities", arguments: {} });
  const offline = await read();
  assert.match(offline.content[0].text, /Foundry disconnected/);
  assert.equal(offline.structuredContent.status, "not_started");
  const closed = once(old, "close");
  const next = await connectGM(local.address, { ...old.hello, mode: "resume" }, undefined, old.secret);
  t.after(() => next.terminate());
  await closed;
  const nextRequest = once(next, "message");
  const result = read();
  const { action, id } = JSON.parse((await nextRequest)[0]);
  assert.equal(action, "describe_capabilities");
  await next.send(JSON.stringify({ id, result: { data: { world: "test-world", isGM: true } } }));
  assert.equal((await result).structuredContent.world, "test-world");
});

test("a shared S3 library cannot fall back to Foundry, while journal reads still work", async t => {
  const local = await startNative(t);
  const library = {provider:"s3",bucket:"my-assets",prefix:"party",region:"local-1",endpoint:"https://storage.example"};
  const gm = await connectGM(local.address, {}, library);
  t.after(() => gm.terminate());
  assert.equal((await control(local.address,"status")).bridge.storageState, "missing");
  const client = await local.connect("shared-library");
  const worldContext = await context(client, gm);
  gm.on("message", raw => {
    const {action,id} = JSON.parse(raw);
    assert.equal(action,"read_journal_title");
    gm.send(JSON.stringify({id,result:{world:"test-world",foundryVersion:"14",journal:null}}));
  });
  for (const [name,args] of [["asset_library",{operation:"list",campaign:"Other"}],["browse_assets",{source:"data"}],["create_asset_folder",{directory:"assets"}]]) {
    const result = await client.callTool({name,arguments:{worldContext,...args}});
    assert(result.isError);
    assert.match(result.content[0].text,/shared bucket/);
  }
  const result = await client.callTool({name:"read_journal_title",arguments:{worldContext}});
  assert.equal(result.structuredContent.world,"test-world");
  const required = sharedLibrary.parse(library);
  const config = {...required,accessKeyId:"a",secretAccessKey:"b"};
  assert(matchesLibrary(required,config));
  assert(!sharedLibrary.safeParse(config).success);
  for (const different of [{endpoint:"https://other.example"},{region:"different"},{bucket:"new-bucket"},
    {prefix:"party2"},{forcePathStyle:true},{objectPublicRead:true},{publicBaseUrl:"https://cdn.example"}])
    assert(!matchesLibrary(required,{...config,...different}));
});

test("only full GMs and explicitly approved assistants may connect, and revocation stops a live attempt", async () => {
  globalThis.game = {user:{id:"gm",isGM:true},system:{id:"dnd5e"},world:{id:"test"}};
  const controls = await sceneControls();
  const {permitted, pairKey, saved} = await import("../dist/module/world.js");
  assert(permitted());
  game.user.role = 3;
  assert(!permitted());
  game.settings.set("concordium","access",{enabled:{gm:true}});
  assert(permitted());
  const id = crypto.randomUUID();
  controls.secrets.set(pairKey(),JSON.stringify({id,secret:"private"}));
  let closed = false;
  globalThis.WebSocket = class { close() { closed = true; } };
  controls.render().click();
  game.settings.set("concordium","access",{enabled:{gm:true},revoked:[id]});
  assert(closed);
  assert.equal(saved(), undefined);
  assert.equal(controls.render(), undefined);
  globalThis.WebSocket = class { constructor() { assert.fail("Revoked browser tried to pair again"); } };
  controls.ready();
  for (const role of [1,2]) {
    game.user.role = role;
    controls.events.updateUser();
    assert(!permitted());
    assert.equal(controls.render(),undefined);
  }
});
