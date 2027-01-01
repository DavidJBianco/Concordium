import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { tmpdir } from "node:os";
import { installed } from "../dist/shared/installed.js";
import { activate, deactivate, invokeSystem, probe, validSession } from "../dist/module/adapters.js";
import { installed as browser } from "../dist/module/installed.js";
import { control, startNative } from "./helpers/native.mjs";
import { openGMTab } from "./helpers/gm-tab.mjs";
import { context } from "./helpers/adapter.mjs";
import { adapter as coc7, inspect as inspectCard } from "../dist/systems/CoC7/adapter.js";

test("CoC7 keeps concealed attacks private and waits for confirmation of No Response", async (t) => {
  const prior = globalThis.game;
  t.after(() => { globalThis.game = prior; });
  const pair = { as: "CoC7ChatCombatMelee", attackerUuid: "Actor.A", targetUuid: "Actor.B", responded: false };
  const card = (id, fields) => ({
    id, uuid: "ChatMessage." + id, whisper: [], blind: false,
    flags: { CoC7: { load: { ...pair, ...fields } } },
  });
  const attack = card("attack", {
    actorUuid: "Actor.A", participant: 0, targetMessageId: "defense", checkRevealed: false, isNoResponse: false,
  });
  const defense = card("defense", {
    actorUuid: "Actor.B", participant: 1, attackerMessageId: "attack", checkRevealed: true, isNoResponse: true,
  });
  const contents = [attack, defense];
  globalThis.game = {
    messages: { contents, get: id => contents.find(m => m.id === id) },
    CoC7: { messageResults(m) {
      assert.equal(m, attack);
      return [{ actorUuid: "Actor.A", isRolled: true, total: 24, isSuccess: true, isHardSuccess: true }];
    } },
  };
  const references = () => coc7.actor("CoC7", { uuid: "Actor.B", system: { attribs: {} } }).recentCards;
  const hidden = await inspectCard(attack.uuid);
  assert.equal(hidden.melee.checkRevealed, false);
  assert.equal(hidden.melee.counterpartUuid, defense.uuid);
  assert.equal(references().find(r => r.messageUuid === attack.uuid).private, true);
  const choice = await inspectCard(defense.uuid);
  assert.equal(choice.pending, true);
  assert.equal(choice.melee.counterpartUuid, attack.uuid);
  defense.flags.CoC7.load.responded = true;
  const confirmed = await inspectCard(defense.uuid);
  assert.notEqual(confirmed.revision, choice.revision);
  assert.equal(confirmed.pending, false);
  assert.equal(confirmed.melee.noResponse, true);
  assert.equal(confirmed.participants[0].rolled, false);
  assert.equal(confirmed.participants[0].passed, null);
  attack.flags.CoC7.load.checkRevealed = true;
  assert.notEqual((await inspectCard(attack.uuid)).revision, hidden.revision);
  assert.equal(references().find(r => r.messageUuid === attack.uuid).private, false);
  attack.flags.CoC7.load.targetMessageId = "different";
  assert.equal((await inspectCard(defense.uuid)).melee.counterpartUuid, null);
  defense.flags.CoC7.load.dicePool = { rolledDice: [{ rolled: true }] };
  await assert.rejects(inspectCard(defense.uuid), /Review the melee participants/);
});

test("exact version probes, partial support, hook cleanup and core fallback", async () => {
  const dnd = browser.find(a => a.contract.id === "dnd5e");
  globalThis.game = { world: { id: "shared" }, version: "14.371", system: { id: "DND5E", version: "6.1.2" },
    user: { isGM: true }, settings: { get: () => "legacy" } };
  assert.equal(probe(), undefined);
  game.system.id = "dnd5e";
  assert.equal(probe().profile.edition, "2014");
  game.system.version = "6.0.6";
  assert.ok(probe());
  for (const version of ["6.1.2-beta", "7.0.0", ""]) {
    game.system.version = version;
    assert.equal(probe(), undefined);
  }
  game.system.version = "6.1.2";
  let count = 0;
  const partial = { ...dnd, available(op) { if (op.tool === "use_activity") throw Error(); return true; },
    start(dispose) { count++; dispose(() => count--); } };
  const selection = probe([partial]);
  assert.ok(!selection.operations.includes("dnd5e.use_activity"));
  activate(selection, [partial]);
  activate(selection, [partial]);
  assert.equal(count, 1);
  await assert.rejects(invokeSystem({ operation: "dnd5e.use_activity" }), /unavailable/);
  assert.throws(() => activate(selection, [{ ...partial, start(dispose) { partial.start(dispose); throw Error("start"); } }]), /start/);
  assert.equal(count, 0);
  deactivate();
});

test("CoC7 gates exact systems, native readers, writers and future versions independently", () => {
  const adapter = browser.find(a => a.contract.id === "CoC7");
  const {compatibility} = adapter.contract;
  assert.equal(compatibility("9.2","14.371"), "verified");
  assert.equal(compatibility("8.18","14.372"), "compatible");
  assert.equal(compatibility("9.2","13.352"), undefined);
  for (const version of ["9.2-beta", "10.0", "9.2.1.preview", "8", ""]) assert.equal(compatibility(version,"14.371"), undefined);
  globalThis.game = { system:{id:"coc7",version:"9.2"},version:"14.371",settings:{ get:()=>false } };
  globalThis.CONFIG = { Actor:{documentClass:{prototype:{skillCheck(){}}}} };
  assert.equal(probe(), undefined);
  game.system.id="CoC7";
  assert.deepEqual(probe().operations, []);
  game.CoC7={messageResults(){}};
  assert.deepEqual(probe().operations, ["CoC7.inspect_coc7_card","CoC7.check_coc7_skill"]);
  CONFIG.Actor.documentClass.prototype.setHp=()=>{};
  CONFIG.CoC7Link={documentClass:{_onLinkActorClick(){}}};
  assert.deepEqual(probe().operations, ["CoC7.inspect_coc7_card","CoC7.check_coc7_skill","CoC7.start_coc7_opposed","CoC7.apply_coc7_first_aid"]);
  delete game.CoC7.messageResults;
  assert.deepEqual(probe().operations, []);
  game.CoC7.messageResults=()=>{};
  game.system.version="9.3";
  // A provisional build keeps sheet inspection but disables all native checks.
  assert.deepEqual(probe().operations, []);
  game.system.version="9.2";
  delete CONFIG.CoC7Link;
  delete CONFIG.Actor.documentClass.prototype.setHp;
  delete CONFIG.Actor.documentClass.prototype.skillCheck;
  assert.deepEqual(probe().operations, ["CoC7.inspect_coc7_card"]);
});

test("one companion follows D&D, CoC7 and D&D again without reusing authority", async t => {
  const {address,connect}=await startNative(t);
  const client=await connect("keeper");
  const call=(name,args={})=>client.callTool({name,arguments:args});
  const discover=async()=> (await call("describe_capabilities")).structuredContent;
  const tools=async()=> (await client.listTools()).tools.map(x=>x.name);
  const first=await openGMTab(t,address);
  const dnd=await discover();
  const checkDesign = (caps, system) => assert.deepEqual(
    caps.adapter.skills.filter(s => s.id.endsWith(".mechanics-design")).map(s => s.id),
    [system + ".mechanics-design"],
  );
  checkDesign(dnd, "dnd5e");
  assert.ok(dnd.adapter.skills.some(s => s.id === "dnd5e.simulated-playthrough"));
  const skill = "dnd5e.skill-challenges";
  const challenge = dnd.adapter.skills.find(s => s.id === skill);
  assert.match(challenge.description, /skill challenge/i);
  const source = await readFile("systems/dnd5e/skills/skill-challenges/SKILL.md", "utf8");
  assert.equal((await call("get_skill", { skill })).content[0].text, source);
  assert.ok(!(await tools()).includes("check_coc7_skill"));
  await first.disconnect();
  const second=await openGMTab(t,address,{system:{id:"CoC7",version:"9.2"},world:"broadcast"},config=>{
    const get=game.settings.get.bind(game.settings);
    game.settings.get=(scope,key)=>scope==="CoC7"?false:get(scope,key);
    game.CoC7={messageResults(){}};
    config.Actor.documentClass.prototype.skillCheck=()=>{};
  });
  const keeper=await discover();
  checkDesign(keeper, "CoC7");
  assert.ok(!keeper.adapter.skills.some(s => s.id === "dnd5e.simulated-playthrough"));
  assert.equal(keeper.adapter.guide,"CoC7");
  assert.ok(!keeper.adapter.skills.some(s => s.id === skill));
  assert.equal((await call("get_skill", { skill })).content[0].text, source);
  assert.ok((await tools()).includes("check_coc7_skill"));
  assert.ok(!(await tools()).includes("use_activity"));
  assert.equal(second.events.preCreateChatMessage,undefined);
  assert.equal((await call("read_journal_title",{worldContext:dnd.worldContext})).structuredContent.status,"not_started");
  assert.match((await call("get_skill",{skill:"CoC7"})).content[0].text,/check_coc7_skill/);
  await second.disconnect();
  await openGMTab(t,address);
  const back=await discover();
  checkDesign(back, "dnd5e");
  assert.equal(back.adapter.id,"dnd5e");
  assert.deepEqual(back.adapter.skills.find(s => s.id === skill), challenge);
  assert.ok((await tools()).includes("use_activity"));
  assert.ok(!(await tools()).includes("inspect_coc7_card"));
  for (const {worldContext} of [dnd,keeper])
    assert.equal((await call("read_journal_title",{worldContext})).structuredContent.status,"not_started");
});

test("same clients across systems reject expired, cross-client, read-channel and malformed operations", async t => {
  const {address, connect} = await startNative(t);
  const client = await connect("one");
  const other = await connect("two");
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const tab = await openGMTab(t, address);
  const {worldContext, adapter} = (await call("describe_capabilities")).structuredContent;
  assert.equal(adapter.id, "dnd5e");
  assert.equal(adapter.profile.edition, "2024");
  assert.ok(adapter.operations.every(op =>
    (op.id === "dnd5e.inspect_activity_card" ? op.input.properties.messageUuid : op.input.properties.subjectUuid)
    && op.output.type === "object"));
  const listsActivity = async () => (await client.listTools()).tools.some(t => t.name === "use_activity");
  assert.ok(await listsActivity());
  assert.ok(tab.events.preCreateChatMessage);
  assert.ok((await other.callTool({ name: "read_journal_title", arguments: {worldContext} })).isError);
  const cmd = { worldContext, operation: "dnd5e.set_actor_hp", revision: 1,
    input: { subjectUuid: "Actor.same", expectedHP: 2, hp: 0 } };
  for (const [name, change] of [["query_system", {}], ["invoke_system", {revision:2}],
    ["invoke_system", { operation:"dnd5e.unlisted" }], ["invoke_system", {input:{ ...cmd.input, extra: true }}]]) {
    assert.ok((await call(name, {...cmd, ...change})).isError);
  }
  await tab.disconnect();
  assert.equal(tab.events.preCreateChatMessage, undefined);
  const next = await openGMTab(t, address, { system: {id:"unknown",version:"one"}, world: "another" });
  const caps = (await call("describe_capabilities")).structuredContent;
  assert.equal(caps.adapter.support, "core_only");
  assert.ok(!caps.actions.includes("set_actor_hp"));
  assert.ok(!caps.bridgeFeatures.includes("structured_saves"));
  assert.equal(next.events.preCreateChatMessage, undefined);
  assert.ok(!await listsActivity());
  assert.equal((await call("read_journal_title", {worldContext})).structuredContent.status, "not_started");
  await assert.rejects(call("set_actor_hp", {worldContext:caps.worldContext,...cmd.input}), /disabled/);
  assert.equal((await call("read_journal_title", {worldContext:caps.worldContext})).structuredContent.journal.uuid, tab.entry.uuid);
  const actor = { name:"Tower", uuid:"Actor.same", documentName:"Actor", type:"bell", system:{}, items:{contents:[]} };
  game.collections = new Map([["Actor",new Map([["same",actor]])]]);
  const basic = await call("inspect_actor", {worldContext:caps.worldContext, subjectUuid:actor.uuid});
  assert.deepEqual(basic.structuredContent, {subjectUuid:actor.uuid, actorUuid:actor.uuid,name:"Tower",type:"bell",inventory:[]});
});

test("Bellkeepers loads as a peer through the normal build, MCP and compiled GM tab only in a fixture checkout", async t => {
  assert.ok(!installed.some(c => c.id === "bellkeepers"));
  assert.doesNotMatch(await readFile("dist/module/installed.js", "utf8"), /bellkeepers/);
  const dir = await mkdtemp(path.join(tmpdir(), "adapter-test-"));
  const file = p => path.join(dir, p);
  t.after(() => rm(dir, {recursive:true, force:true}));
  for (const name of ["dist/server","dist/module","dist/shared","dist/systems","module","systems","skills",
    "package.json","LICENSE","companion/document-reader.swift","scripts/build.mjs","scripts/adapter-sources.mjs","scripts/release.mjs","scripts/release/policy.mjs","tests/helpers"])
    await cp(name, file(name), {recursive:true});
  await symlink(path.resolve("node_modules"),file("node_modules"),"dir");
  for (const root of ["systems","dist/systems"])
    await cp("tests/fixtures/bellkeepers", file(root + "/bellkeepers"), {recursive:true});
  const sharedText = "---\nname: concordium-draw-counter\ndescription: Count shared tokens.\n---\nShared counter instructions.";
  await mkdir(file("skills/concordium-draw-counter"));
  await writeFile(file("skills/concordium-draw-counter/SKILL.md"), sharedText);
  // The same local name in a different system must remain independent.
  await cp("tests/fixtures/bellkeepers/skills/draw-counter", file("systems/dnd5e/skills/draw-counter"), {recursive:true});
  await promisify(execFile)(process.execPath, ["scripts/build.mjs"], {cwd:dir});
  assert.doesNotMatch(await readFile(file("dist/module/installed.js"), "utf8"), /Transfer a private offer/);
  const helpers = await import(file("tests/helpers/native.mjs"));
  const tabs = await import(file("tests/helpers/gm-tab.mjs"));
  const { address, connect } = await helpers.startNative(t);
  const one = await connect("one"), two = await connect("two", "/mcp");
  const discover = async client => (await client.callTool({name:"describe_capabilities",arguments:{}})).structuredContent;
  const readSkill = (client, skill) => client.callTool({name:"get_skill",arguments:{skill}});
  const checkAuthoringGuides = async client => {
    for (const id of ["adventure-authoring", "adventure-proposal", "asset-preparation", "battlemap-design", "journal-authoring", "journal-diagrams", "mechanics-design",
      "local-references", "simulated-playthrough", "dnd5e.simulated-playthrough",
      "dnd5e.mechanics-design", "CoC7.mechanics-design", "dungeon-crawler-carl.mechanics-design"]) {
      const guide = "skills/concordium-" + id + "/SKILL.md";
      const source = id.includes(".") ? "systems/" + id.replace(".", "/skills/") + "/SKILL.md" : guide;
      const text = await readFile(file(source), "utf8");
      assert.equal((await readSkill(client, id)).content[0].text, text);
      const resource = await client.readResource({uri: "concordium://" + guide});
      assert.equal(resource.contents[0].text, text);
    }
  };
  const skills = [
    {id:"bellkeepers.draw-counter",description:"Draw a tower counter and check who can see its color."},
    {id:"bellkeepers.private-offer",description:"Transfer a private offer between keepers."},
  ];
  const modern = { pin: "2026-07-28" };
  const primaryText = await readFile(file("systems/bellkeepers/guide.md"), "utf8");
  for (const client of [one, two, await connect("three", "stdio", modern), await connect("four", "/mcp", modern)]) {
    assert.equal(client.getNegotiatedProtocolVersion(), [one, two].includes(client) ? "2025-11-25" : modern.pin);
    await checkAuthoringGuides(client);
    const tool = (await client.listTools()).tools.find(tool => tool.name === "get_skill");
    const primary = (await client.listResources()).resources.find(r => r.name === "concordium-bellkeepers/SKILL.md");
    assert.equal(primary.description, "");
    assert.equal((await client.readResource({ uri: primary.uri })).contents[0].text, primaryText);
    assert.equal((await readSkill(client, "bellkeepers")).content[0].text, primaryText);
    assert.deepEqual((await readSkill(client, "bellkeepers")).structuredContent, { skill: "bellkeepers" });
    assert.ok(tool.description.includes("Count shared tokens."));
    assert.equal((await readSkill(client, "draw-counter")).content[0].text, sharedText);
    const sharedUri = "concordium://skills/concordium-draw-counter/SKILL.md";
    assert.equal((await client.readResource({ uri: sharedUri })).contents[0].text, sharedText);
    for (const {id,description} of skills) {
      const body = await readFile(file("systems/bellkeepers/skills/"+id.split(".")[1]+"/SKILL.md"),"utf8");
      const uri = "concordium://skills/concordium-"+id+"/SKILL.md";
      assert.ok(tool.inputSchema.properties.skill.enum.includes(id));
      assert.ok(tool.description.includes(description));
      assert.ok(client.getInstructions().includes(`${id} — ${description}`));
      assert.ok(!client.getInstructions().includes(body));
      assert.equal((await readSkill(client,id)).content[0].text,body);
      assert.equal((await client.readResource({uri})).contents[0].text,body);
    }
    assert.ok((await readSkill(client,"private-offer")).isError);
  }
  const system = {id:"bellkeepers",version:"one"};
  const gm = await tabs.openGMTab(t, address, { system });
  const tower = bag => ({ revision:0, bag, spent:new Set() });
  game.tower = tower(["blue","amber"]);
  assert.ok(gm.events.towerChange);
  assert.equal(gm.events.preCreateChatMessage, undefined);
  const caps = await discover(one);
  assert.equal(caps.adapter.guide,"bellkeepers");
  assert.deepEqual(caps.adapter.skills,skills);
  assert.deepEqual((await discover(two)).adapter.skills,skills);
  const listed = (await one.listTools()).tools.map(tool => tool.name);
  for (const id of ["set_initiative","set_condition","combat.roll_initiative"]) {
    assert.ok(!caps.actions.includes(id));
    assert.ok(!listed.includes(id));
  }
  assert.ok(caps.actions.includes("combat.end") && listed.includes("invoke_action"));
  const blocked = await one.callTool({name:"invoke_action",arguments:{worldContext:caps.worldContext,
    name:"combat.roll_initiative",combatUuid:"Combat.x"}});
  assert.equal(blocked.structuredContent.status,"not_started");
  assert.match(blocked.content[0].text,/keepers draw/);
  assert.match((await one.callTool({ name:"get_skill", arguments:{skill:"bellkeepers"} })).content[0].text,/Read the tower/);
  const token = caps.worldContext, other = await context(two);
  const operation = (client, worldContext) => (op, input, read = op === "inspect") =>
    client.callTool({ name:read ? "query_system" : "invoke_system",
      arguments:{worldContext,operation:"bellkeepers."+op,revision:1,input} });
  const send = operation(one,token);
  const success = async (op, input) => {
    const reply = await send(op, input);
    assert.ok(!reply.isError, reply.content[0].text);
    assert.equal(reply.structuredContent.execution.status, "complete");
    return reply.structuredContent.result;
  };
  const initial = await success("inspect", {keeper:"Ada"});
  assert.deepEqual(initial, {revision:0, remaining:2, actions:["draw"]});
  const request = {keeper:"Ada",revision:initial.revision};
  const draw = await success("draw", request);
  assert.equal(draw.remaining, 1);
  const offer = await success("offer",{keeper:"Ada",revision:1,ticket:draw.ticket,to:"Bo"});
  for (const keeper of ["Ada","Bo","Cy"]) {
    const view = await success("inspect",{keeper});
    assert.equal(view.color,keeper === "Cy" ? undefined : "blue");
    assert.equal(view.ticket,keeper === "Cy" ? undefined : offer.ticket);
  }
  const choice = {keeper:"Bo",revision:2,ticket:offer.ticket};
  assert.ok((await success("accept",choice)).actions.includes("ring"));
  assert.ok((await send("accept",choice)).isError);
  assert.deepEqual((await success("inspect",{keeper:"Ada"})).actions,[]);
  game.tower = tower(["blue"]);
  const race = await Promise.all([send("draw",request),operation(two,other)("draw",{...request,keeper:"Bo"})]);
  assert.equal(race.filter(r => !r.isError).length,1);
  assert.equal(game.tower.revision,1);
  game.tower = {...tower(["blue"]),interrupt:true};
  assert.match((await send("draw",request)).content[0].text,/Unknown outcome/);
  assert.ok((await send("draw",request)).isError);
  assert.equal((await success("inspect",{keeper:"Ada"})).remaining,0);
  await gm.disconnect();
  assert.equal(gm.events.towerChange, undefined);
  const replacement = await tabs.openGMTab(t, address, { system, world: "replacement" });
  game.tower = {...tower(["blue"]),revision:2,draw:{from:"Ada",to:"Bo",color:"blue"}};
  const fresh = operation(one,await context(one));
  for (const r of [await send("accept",choice),await fresh("accept",choice),await fresh("bogus",{}),
    await fresh("offer",{revision:2}),await fresh("draw",request,true)]) assert.ok(r.isError);
  assert.equal(game.tower.revision,2);
  await replacement.disconnect();
  const dnd = await tabs.openGMTab(t, address, { world:"different" });
  for (const client of [one,two]) {
    const {adapter} = await discover(client);
    assert.equal(adapter.guide,"dnd5e");
    assert.ok(adapter.skills.some(s => s.id === "dnd5e.draw-counter"));
    assert.ok(adapter.skills.every(s => s.id.startsWith("dnd5e.")));
    assert.match((await readSkill(client,"bellkeepers.private-offer")).content[0].text,/Transfer an offer/);
    assert.deepEqual((await discover(client)).adapter,adapter);
  }
  await dnd.disconnect();
  await tabs.openGMTab(t, address, { system:{id:"bellkeepers",version:"unsupported"}, world:"fallback" });
  const fallback = (await discover(one)).adapter;
  assert.equal(fallback.support,"core_only");
  assert.deepEqual(fallback.skills,[]);
  for (const client of [one,two]) await checkAuthoringGuides(client);
});

test("stable family boundaries separate real evidence, previews, unsupported cores and provisional releases", () => {
  const dnd = installed.find(a => a.id === "dnd5e");
  for (const system of ["5.3.3", "6.0.6", "6.1.0", "6.1.2"]) {
    assert.equal(dnd.compatibility(system, "14.371"), "verified");
    assert.equal(dnd.compatibility(system, "14.367"), "compatible");
    assert.equal(dnd.compatibility(system, "14.400"), "compatible");
  }
  for (const core of ["13.351", "14.366", "15.1", "14.test", "14.371-beta", "14.0371"])
    assert.equal(dnd.compatibility("6.1.2", core), undefined);
  for (const system of ["5.2.9", "5.4.0", "6.1", "6.01.1", "6.0.0-alpha", "6.1.2+dev", "7.0.0", "6.1.9007199254740992"])
    assert.equal(dnd.compatibility(system, "14.371"), undefined);
  assert.equal(dnd.compatibility("6.1.20", "14.371"), "compatible");
  assert.equal(dnd.compatibility("6.2.0", "14.371"), "provisional");
});

test("failed checks disable only dependent paths and expire the session on API drift", async t => {
  const {address, connect} = await startNative(t);
  const client = await connect("checks");
  const tab = await openGMTab(t, address, { system: {id:"dnd5e",version:"6.1.9"}, world: "never-share-world" }, config => {
    delete config.Actor.documentClass.prototype.rollSkill;
    delete config.ChatMessage.documentClass.prototype.getAssociatedRolls;
    delete config.Item.documentClass.schema.getField;
  });
  const call = (name, args={}) => client.callTool({name, arguments:args});
  const {worldContext, adapter, compatibilityReport, bridgeFeatures} = (await call("describe_capabilities")).structuredContent;
  assert.equal(adapter.support,"partial");
  assert.equal(adapter.tier,"compatible");
  assert.equal(adapter.itemOptions, undefined);
  assert.equal(tab.events.preCreateChatMessage,undefined);
  assert.ok(!bridgeFeatures.includes("linked_damage"));
  assert.ok(!bridgeFeatures.includes("attack_details"));
  assert.equal(adapter.operations.length,4);
  assert.match(compatibilityReport,/Skill checks unavailable/);
  assert.doesNotMatch(compatibilityReport,/never-share-world|https|127\.0\.0\.1|\/Users|Private profile/);
  assert.ok(!compatibilityReport.includes(worldContext));
  assert.equal((await control(address, "compatibility")).bridge.compatibilityReport, compatibilityReport);
  const invalid = await call("give_actor_item",{worldContext,actorUuid:"Actor.x",itemUuid:"Item.x",overrides:{quantity:1}});
  assert.equal(invalid.structuredContent.status,"not_started");
  const input={subjectUuid:"Actor.x",key:"arc",kind:"skill"};
  const denied=await call("invoke_system",{worldContext,operation:"dnd5e.roll_actor_check",revision:2,input});
  assert.equal(denied.structuredContent.execution.status,"not_started");
  assert.equal(validSession(),true);
  CONFIG.Actor.documentClass.prototype.rollSkill=()=>{};
  assert.equal(validSession(),false);
});

test("provisional sessions keep core tools and inspection but offer no adapter hooks, overrides or writes", async t => {
  const {address,connect}=await startNative(t);
  const client=await connect("limited");
  const call=(name,args={})=>client.callTool({name,arguments:args});
  const tab=await openGMTab(t, address, { system: {id:"dnd5e",version:"6.2.4"} });
  const caps=(await call("describe_capabilities")).structuredContent;
  assert.equal(caps.adapter.support,"provisional");
  assert.ok(caps.adapter.checks.every(c=>!c.available && /inspection only/.test(c.reason)));
  assert.doesNotMatch(caps.compatibilityReport,/· OK/);
  assert.deepEqual(caps.adapter.operations,[]);
  assert.equal(caps.adapter.itemOptions,undefined);
  assert.ok(!caps.actions.includes("use_activity"));
  assert.ok(!caps.bridgeFeatures.includes("linked_damage"));
  assert.equal(tab.events.preCreateChatMessage,undefined);
  assert.match(caps.compatibilityReport,/inspection only/);
  const {worldContext}=caps;
  assert.equal((await call("read_journal_title",{worldContext})).structuredContent.journal.uuid,tab.entry.uuid);
  const denied=await call("invoke_system",{worldContext,operation:"dnd5e.set_actor_hp",revision:1,input:{subjectUuid:"Actor.x",hp:1,expectedHP:10}});
  assert.equal(denied.structuredContent.status,"not_started");
  await tab.disconnect();
  await openGMTab(t, address, { system: {id:"private-custom",version:"local-secret"}, world: "private-world" });
  const unknown=(await call("describe_capabilities")).structuredContent;
  assert.equal(unknown.adapter.support,"core_only");
  assert.doesNotMatch(unknown.compatibilityReport,/private|secret/);
});
