import { context } from "./helpers/adapter.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { createServer } from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { discoverStorage, selectedBucket, verifyFolder, uploadDefault } from "../dist/module/native-storage.js";
import { startNative, connectGM, control, origin, cli } from "./helpers/native.mjs";

test("new buckets use provider defaults and reopening preserves earlier choices", () => {
  const spaces = "https://nyc3.digitaloceanspaces.com", aws = "https://s3.us-east-1.amazonaws.com";
  assert.equal(uploadDefault(spaces), true);
  assert.equal(uploadDefault("https://storage.example"), true);
  assert.equal(uploadDefault(aws), false);
  assert.equal(uploadDefault(spaces, {objectPublicRead:false}), false);
  assert.equal(uploadDefault(spaces, {}), false);
  assert.equal(uploadDefault(aws, {objectPublicRead:true}), true);
});

test("a unique target suggests a campaign without granting storage access", async t => {
  const profile = await mkdtemp(path.join(tmpdir(), "concordium-target-folder-"));
  t.after(() => rm(profile, {recursive:true,force:true}));
  const campaignRoot = profile + "-campaigns";
  await mkdir(campaignRoot);
  t.after(() => rm(campaignRoot, {recursive:true,force:true}));
  const targets = {
    play: { origin, world: "test-world", campaign: "Harbor" },
    other: { origin: "https://elsewhere.example", world: "test-world", campaign: "Other" }
  };
  await writeFile(path.join(profile, "config.json"), JSON.stringify({ campaignRoot, targets }), {mode:0o600});
  const local = await startNative(t, {profile,http:false});
  const peer = await connectGM(local.address, {}, {provider:"s3",bucket:"harbor",region:"us-east-1"});
  t.after(() => peer.terminate());
  const { bridge } = await control(local.address,"status");
  assert.equal(bridge.campaignHint, "Harbor");
  assert.equal(bridge.campaign, undefined);
  assert.equal(bridge.storageState, "missing");
});

const files = {storages: ["data","public","s3"], s3: {
  endpoint: {protocol:"https:", host:"objects.example:8443", href:"do not copy"},
  buckets:["harbor-b","harbor-a"], credentials:{secretAccessKey:"never copy"}
}};
test("native discovery keeps the endpoint and available bucket names in the settings panel", async () => {
  const found = await discoverStorage(files, { async browse(...args) {
    assert.deepEqual(args, ["s3",""]);
    return {dirs:["harbor-b","unrelated","harbor-b","harbor-a"],files:["private"]};
  }});
  assert.deepEqual(found,{endpoint:"https://objects.example:8443",buckets:["harbor-a","harbor-b"]});
  assert.equal(selectedBucket(found.buckets), "");
  assert.equal(selectedBucket(found.buckets,"harbor-b"), "harbor-b");
  assert.equal(selectedBucket(["foo"]), "foo");
  assert.equal(selectedBucket(["foo"],"harbor-a"), "");
  await verifyFolder({async browse(...args) {
    assert.deepEqual(args, ["s3","one/two",{bucket:"harbor-b"}]);
    return {bucket:"harbor-b", target:"one/two/", files:[],dirs:[]};
  }}, "harbor-b", "one/two");
  const automatic = await discoverStorage({...files,s3:{endpoint:files.s3.endpoint}},
    {async browse(){return {dirs:["foo","../bad","foo","<html>"]}}});
  assert.deepEqual(automatic.buckets,["foo"]);
});
test("missing, invalid or inaccessible native storage cannot silently substitute a bucket", async () => {
  const denied = {async browse(){throw Error("secret")}};
  await assert.rejects(discoverStorage({storages:["data"]},denied),/Set up S3/);
  for (const host of ["example.com@other.example","example.org/prefix","example.org?access=secret","example.org#test"])
    await assert.rejects(discoverStorage({...files,s3:{endpoint:{protocol:"https:",host}}},denied),/service address/);
  await assert.rejects(discoverStorage(files,denied),/^Error: Can’t list buckets.*again\.$/);
  await assert.rejects(discoverStorage(files,{async browse(){return {dirs:["unknown"]}}}),/No buckets/);
  for (const picker of [denied,{async browse(){return {dirs:[],files:[],bucket:"other"}}}])
    await assert.rejects(verifyFolder(picker,"harbor-a",""),/^Error: Foundry can’t open this folder.*access\.$/);
  await assert.rejects(verifyFolder({async browse(){return {bucket:"harbor-a",target:"",dirs:[],files:[]}}},
    "harbor-a","maps"),/can’t open/);
});

test("two paired GM servers share one S3 folder through stdio with independent keys and local archives",
  {timeout:60000}, async t => {
  const root = await mkdtemp(path.join(tmpdir(),"concordium-shared-"));
  t.after(() => rm(root, {recursive:true, force:true}));
  const bucket = "test-library", prefix = "shared";
  await mkdir(path.join(root,"store",bucket,prefix),{recursive:true});
  const listener = createServer().listen(0,"127.0.0.1");
  await once(listener,"listening");
  const {port} = listener.address();
  await new Promise(resolve => listener.close(resolve));
  const address = "127.0.0.1:"+port;
  const server = spawn("rclone",["serve","s3",path.join(root,"store"),"--addr",address,
    "--config",path.join(root,"fixture.conf"),"--auth-key","first,secret-one","--auth-key","second,secret-two"]);
  const done = once(server,"close");
  t.after(async()=>{server.kill(); await done});
  await new Promise((resolve,reject)=>{
    server.once("error",reject);
    server.stderr.on("data",s=>{if(String(s).includes(address)) resolve()});
    server.once("exit",()=>reject(Error("S3 fixture stopped")));
  });
  const library = {provider:"s3",bucket,prefix,region:"us-east-1",forcePathStyle:true,endpoint:"http://"+address};
  async function gm(campaign, accessKeyId, secretAccessKey) {
    const profile = path.join(root,accessKeyId), campaignRoot = profile+"-files";
    await mkdir(profile,{mode:0o700});
    await mkdir(path.join(campaignRoot,campaign),{recursive:true});
    const storage = {[campaign]:{...library,accessKeyId,secretAccessKey,objectPublicRead:accessKeyId === "first"}};
    await writeFile(path.join(profile,"config.json"),JSON.stringify({campaignRoot,storage}),{mode:0o600});
    const local = await startNative(t,{profile,http:false});
    const peer = await connectGM(local.address,{user:accessKeyId},library);
    t.after(()=>peer.terminate());
    peer.on("message",raw=>{
      const {action,id} = JSON.parse(raw);
      const data = action === "describe_capabilities" ?
        {world:"test-world",isGM:true,assetProtocol:1,assetInventory:false} : {};
      peer.send(JSON.stringify({id,result:{data}}));
    });
    const client = await local.connect(campaign);
    if (accessKeyId === "first") {
      const before = await control(local.address,"status");
      assert.equal(before.bridge.storageState,"missing");
      const { libraries } = await control(local.address,"settings");
      const input = {device:before.bridge.id, campaign, revision:libraries[0].revision, publicUploads:false};
      const match = (payload) => spawnSync(process.execPath,[cli,"storage","match-uploads","--profile",profile],
        {env:local.env,input:JSON.stringify(payload),encoding:"utf8",timeout:10000});
      for (const invalid of [{revision:"a".repeat(64)},{device:crypto.randomUUID()},{publicUploads:true}])
        assert.equal(match({...input,...invalid}).status,1);
      const result = match(input);
      assert.equal(result.status,0,result.stderr);
      const after = await control(local.address,"status");
      assert.equal(after.pid,before.pid);
      assert.equal(after.bridge.id,before.bridge.id);
      assert.equal(after.bridge.storageState,"ready");
      const persisted = JSON.parse(await readFile(path.join(profile,"config.json")));
      assert.deepEqual(persisted.storage[campaign],{...storage[campaign],objectPublicRead:false});
      assert.equal(match(input).status,1);
    }
    for (let attempt=0;attempt<20;attempt++) {
      const status = await control(local.address,"status");
      assert(!JSON.stringify(status).includes(secretAccessKey));
      if (status.bridge.storageState === "checking") { await delay(100); continue; }
      assert.equal(status.bridge.campaign,campaign);
      assert.equal(status.bridge.storageState,"ready");
      break;
    }
    const worldContext = await context(client);
    return async (name, input) => {
      const result = await client.callTool({name,arguments:{worldContext,...input}});
      assert(!result.isError, result.content[0]?.text);
      return result.structuredContent;
    };
  }
  const first = await gm("Harbor","first","secret-one");
  const second = await gm("Port","second","secret-two");
  const source = path.join(root,"first-files","Harbor","map.png");
  const upload = {localPath:"map.png"};
  await writeFile(source,"original");
  assert.equal((await first("upload_campaign_asset",upload)).status,"uploaded");
  assert.deepEqual((await second("asset_library",{operation:"list"})).files,["map.png"]);
  const backup = await first("asset_backup",{operation:"create"});
  assert((await first("asset_backup",{operation:"verify",archive:backup.archive})).verified);
  assert.deepEqual((await second("asset_backup",{operation:"list"})).archives,[]);
  await writeFile(source,"revised");
  const review = await first("upload_campaign_asset",upload);
  assert.equal(review.status,"review");
  await first("upload_campaign_asset",{...upload,review:review.review});
  const restore = {archive:backup.archive,file:"map.png"};
  const preview = await first("restore_assets",restore);
  assert.equal(preview.steps[0].status,"rename");
  const restored = await first("restore_assets",{...restore,review:preview.review});
  for (const [key,expected] of [["map.png","revised"],[restored.results[0].dest,"original"]]) {
    const destination = expected+".png";
    await second("asset_library",{operation:"download",path:key,destination});
    assert.equal(await readFile(path.join(root,"second-files","Port",destination),"utf8"),expected);
  }
});
