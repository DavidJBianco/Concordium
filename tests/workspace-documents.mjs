import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { cli, startNative } from "./helpers/native.mjs";

const app = process.env.CONCORDIUM_TEST_APP;

async function setup(t) {
  const home = await realpath(await mkdtemp(join(tmpdir(), "companion-docs-")));
  t.after(() => rm(home, { recursive: true, force: true }));
  const root = join(home, "Adventure Library"), profile = join(home, "Profile");
  const rules = join(root, "System Rules"), campaigns = join(root, "Campaigns");
  await mkdir(root);
  const node = app ? join(app, "Contents/MacOS/node") : process.execPath;
  const entry = app ? join(app, "Contents/Resources/dist/server/cli.mjs") : cli;
  const change = async (...args) => JSON.parse((await promisify(execFile)(node,
    [entry, "workspace", ...args, "--profile", profile], { env: { ...process.env, HOME: home } })).stdout);
  return { home, root, profile, rules, campaigns, change };
}

test("a workspace moves only verified managed folders and keeps campaign paths", async t => {
  const { home, root, rules, campaigns, change } = await setup(t);
  const selected = await change("select", root);
  assert.equal(selected.workspaceRoot, root);
  assert.equal(selected.campaignRoot, campaigns);
  await mkdir(join(campaigns, "Port"));
  await mkdir(rules);
  await mkdir(join(root,"Assets","Ink"), {recursive:true});
  await writeFile(join(root,"Assets","Ink","crest.svg"), "<svg/>");
  await writeFile(join(rules,"Supplement.md"), "Weather");
  await writeFile(join(campaigns,"Port","scene.md"), "Harbor");
  await writeFile(join(root, "unrelated.md"), "Keep");
  const next = join(home, "Relocated");
  await symlink(home, join(rules, "bad"));
  await assert.rejects(change("relocate",next), /links or special/);
  assert.equal((await change("show")).workspaceRoot, root);
  await rm(join(rules,"bad"));
  await assert.rejects(change("relocate",join(root,"nested")), /outside/);
  const moved = await change("relocate",next);
  assert.equal(moved.campaignRoot, join(next,"Campaigns"));
  assert.equal(await readFile(join(moved.campaignRoot,"Port","scene.md"),"utf8"),"Harbor");
  assert.equal(await readFile(join(next,"System Rules","Supplement.md"),"utf8"),"Weather");
  assert.equal(await readFile(join(next,"Assets","Ink","crest.svg"),"utf8"),"<svg/>");
  await assert.rejects(stat(join(root,"Assets")), {code:"ENOENT"});
  assert.equal(await readFile(join(root,"unrelated.md"),"utf8"),"Keep");
  await assert.rejects(stat(join(next,"unrelated.md")), {code:"ENOENT"});
  await assert.rejects(stat(rules), {code:"ENOENT"});
  await assert.rejects(stat(campaigns), {code:"ENOENT"});
});

test("custom campaign paths do not silently authorize their parent, assets or sibling rules", async t => {
  const { home, root, profile, rules, campaigns, change } = await setup(t);
  await mkdir(campaigns);
  await mkdir(rules);
  await writeFile(join(rules,"private.md"), "Keep");
  const old = await change("use", campaigns);
  assert.equal(old.workspaceRoot, undefined);
  await mkdir(join(root, "Assets"));
  await writeFile(join(root, "Assets", "crest.svg"), "<svg/>");
  const native = await startNative(t, { profile, app });
  const client = await native.connect("legacy");
  const result = await client.callTool({name:"asset_library", arguments:{campaign:"Port", operation:"list_shared"}});
  assert.equal(result.structuredContent.available, false);
  await client.close();
  await native.stop();
  const moved = await change("relocate", join(home, "Workspace"));
  assert.equal(moved.campaignRoot, join(home,"Workspace","Campaigns"));
  assert.equal(await readFile(join(root,"System Rules","private.md"), "utf8"),"Keep");
  assert.equal(await readFile(join(root,"Assets","crest.svg"), "utf8"),"<svg/>");
});

function book() {
  const stream = "BT /F1 12 Tf 20 80 Td (Wind and weather) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 300 300] >>",
    "<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Page /Parent 2 0 R /Resources << >> >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Title (Weather Rules) >>"
  ];
  let pdf = "%PDF-1.4\n", index = "0000000000 65535 f \n";
  for (const [i,obj] of objects.entries()) {
    index += String(pdf.length).padStart(10,"0") + " 00000 n \n";
    pdf += `${i+1} 0 obj\n${obj}\nendobj\n`;
  }
  return pdf + `xref\n0 8\n${index}trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}

for (const transport of ["stdio", "/mcp"]) test("read-only campaign and shared reference discovery via "+transport, async t => {
  const { root, rules, campaigns, profile, change } = await setup(t);
  const { configFile } = await change("select",root);
  const settings = JSON.parse(await readFile(configFile, "utf8"));
  settings.targets.port = {campaign:"Port",origin:"https://foundry.example",world:"port"};
  await writeFile(configFile, JSON.stringify(settings));
  const { connect } = await startNative(t, { profile, app });
  const client = await connect("documents",transport);
  async function read(args, fail = false) {
    const result = await client.callTool({ name:"read_campaign_document", arguments:{source:"rules", ...args} });
    assert.equal(!!result.isError,fail,result.content[0].text);
    return fail ? result.content[0].text : result.structuredContent;
  }
  assert.equal((await read({action:"list"})).available,false);
  await mkdir(join(rules,"Editions"),{recursive:true});
  await mkdir(join(campaigns,"Port"));
  await writeFile(join(root,"private.md"),"Keep");
  await writeFile(join(campaigns,"Port","scene.pdf"),book());
  await writeFile(join(rules,"book.pdf"),book());
  await writeFile(join(rules,"Editions","100% Other Edition.PDF"),book());
  await writeFile(join(rules,"AGENTS.md"),"Use the current edition");
  await symlink(root,join(rules,"link"));
  assert.deepEqual((await read({action:"list"})).files,["AGENTS.md","Editions/100% Other Edition.PDF","book.pdf"]);
  assert.equal((await read({action:"text",path:"AGENTS.md"})).text,"Use the current edition");
  for (const path of ["../private.md","link/private.md","/private.md","../../profile/config.md"]) await read({action:"text",path},true);
  const campaign = {source:"campaign",campaign:"Port"};
  await read({...campaign,action:"text",path:"../../System Rules/AGENTS.md"},true);
  await read({action:"list",campaign:"Port"},true);
  assert.deepEqual((await read({...campaign,action:"list"})).files,["scene.pdf"]);
  const targeted = await connect("port-only","/mcp/port");
  const check = args => targeted.callTool({name:"read_campaign_document", arguments:{action:"list",...args}});
  assert.equal((await check({source:"rules"})).structuredContent.available,true);
  assert.deepEqual((await check(campaign)).structuredContent.files,["scene.pdf"]);
  assert.equal((await check({...campaign,campaign:"Other"})).isError,true);
  if (process.platform === "darwin") {
    const meta = await read({action:"metadata",path:"Editions/100% Other Edition.PDF"});
    assert.equal(meta.pageCount,2);
    assert.equal(meta.title,"Weather Rules");
    const search = await read({action:"search",path:"book.pdf",query:"WEATHER"});
    assert.match(search.pages[0].excerpt,/Wind and weather/);
    assert.deepEqual(search.pagesWithoutText,[2]);
    assert.match(search.notice,/OCR/);
    const result = await read({...campaign,action:"pages",path:"scene.pdf",pages:[1]});
    assert.equal(result.pages[0].text,"Wind and weather");
    await read({action:"pages",path:"book.pdf",pages:[3]},true);
  }
});

test("offline asset selection, reviewed copy and scoped notes resume from stdio to named HTTP", async t => {
  const { root, campaigns, profile, change } = await setup(t);
  const { configFile } = await change("select",root);
  const config = JSON.parse(await readFile(configFile,"utf8"));
  config.targets.port = {campaign:"Port",origin:"https://foundry.example",world:"port"};
  await writeFile(configFile,JSON.stringify(config));
  const { connect } = await startNative(t, { profile, app });
  const campaign = "Port";
  async function open(name, transport) {
    const c = await connect(name, transport);
    assert.match(c.getInstructions(), /Before starting or resuming.*authoring.md.*assets.json/);
    const skill = await c.callTool({name:"get_skill",arguments:{skill:"asset-preparation"}});
    assert.match(skill.content[0].text, /Wait for GM confirmation/);
    await c.callTool({name:"campaign_context",arguments:{campaign}});
    return async (name, args, fail = false) => {
      const r = await c.callTool({name,arguments:{campaign,...args}});
      assert.equal(!!r.isError, fail, r.content[0].text);
      return r.structuredContent;
    };
  }
  const prepare = await open("prepare","stdio");
  const list = {operation:"list_shared"};
  assert.equal((await prepare("asset_library",list)).available,false);
  const assets = join(root,"Assets");
  await symlink(root,assets);
  await prepare("asset_library",list,true);
  await rm(assets);
  await mkdir(join(assets,"Art 100%"),{recursive:true});
  await mkdir(join(assets,"Recordings"));
  await writeFile(join(assets,"Recordings","a.wav"),"private");
  await writeFile(join(assets,".hidden.svg"),"private");
  await symlink(campaigns,join(assets,"link"));
  const path = "Art 100%/Guard.svg", file = join(assets,path);
  await writeFile(file,"<svg/>");
  await writeFile(join(assets,"quay.svg"),"<svg/>");
  const first = await prepare("asset_library",{...list, limit:1});
  assert.deepEqual(first.files,[path]);
  assert.equal(first.nextOffset,1);
  const end = await prepare("asset_library",{...list,offset:first.nextOffset});
  assert.deepEqual(end.files,["quay.svg"]);
  assert.equal(end.nextOffset,null);
  assert.deepEqual((await prepare("asset_library",{...list,query:"guard",path:"Art 100%"})).files,[path]);
  for (const folder of ["link","../Campaigns","/","Recordings"])
    await prepare("asset_library",{...list,path:folder},true);

  const destination = "campaign/characters/guard/portrait.svg";
  const copy = {operation:"copy_shared",path,destination};
  const target = join(campaigns,campaign,destination);
  const initial = await prepare("asset_library",copy);
  assert.equal(initial.status,"review");
  await assert.rejects(stat(target),{code:"ENOENT"});
  const changed = '<svg width="15"/>';
  await writeFile(file,changed);
  await prepare("asset_library",{...copy,review:initial.review},true);
  const {review} = await prepare("asset_library",copy);
  await prepare("asset_library",{...copy,destination:"other.svg",review},true);
  await prepare("asset_library",{...copy,destination:"../other.svg"},true);
  await prepare("asset_library",{...copy,path:"link/secret.svg"},true);
  await prepare("asset_library",{...copy,path:"Recordings/a.wav",destination:"sound.wav"},true);
  await prepare("asset_library",{...copy,destination:"wrong.webp"},true);
  const saved = await prepare("asset_library",{...copy,review});
  assert.equal(saved.status,"copied");
  assert.equal(await readFile(target,"utf8"),changed);
  assert.equal(await readFile(file,"utf8"),changed);
  await prepare("asset_library",{...copy,review},true);

  const portrait = {id:"guard",file:destination,version:1,approval:"approved",sha256:saved.sha256};
  const token = {id:"guard-token",sources:[{id:"campaign:guard",version:1}],approval:"pending"};
  const inventory = assets => JSON.stringify({schemaVersion:1,assets});
  const notes = {kind:"note",filename:"assets.json"};
  const campaignIndex = await prepare("write_campaign_text",{...notes,text:inventory([portrait])});
  const adventureIndex = await prepare("write_campaign_text",{...notes,adventure:"pier",text:inventory([token])});
  assert.equal(campaignIndex.path,"campaign/notes/assets.json");
  assert.equal(adventureIndex.path,"adventures/pier/notes/assets.json");
  const direction = await prepare("write_campaign_text",{kind:"note",filename:"authoring.md",text:"Keep the brass frame."});
  const resume = await open("resume","/mcp/port");
  await resume("read_campaign_text",direction,true); // hostPath is output only
  assert.equal((await resume("read_campaign_text",{path:direction.path})).text,"Keep the brass frame.");
  assert.deepEqual(JSON.parse((await resume("read_campaign_text",{path:campaignIndex.path})).text).assets,[portrait]);
  assert.deepEqual(JSON.parse((await resume("read_campaign_text",{path:adventureIndex.path})).text).assets,[token]);
  assert.deepEqual((await resume("asset_library",{...list,query:"guard"})).files,[path]);
  await resume("asset_library",{...copy,campaign:"Other"},true);
  await resume("read_campaign_text",{path:campaignIndex.path,campaign:"Other"},true);
});
