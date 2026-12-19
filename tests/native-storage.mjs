import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { discoverStorage, selectedBucket, verifyFolder } from "../dist/module/native-storage.js";
import { startNative, connectGM, control } from "./helpers/native.mjs";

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
    const storage = {[campaign]:{...library,accessKeyId,secretAccessKey}};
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
    for (let attempt=0;attempt<20;attempt++) {
      const status = await control(local.address,"status");
      assert(!JSON.stringify(status).includes(secretAccessKey));
      if (status.bridge.storageState === "checking") { await delay(100); continue; }
      assert.equal(status.bridge.campaign,campaign);
      assert.equal(status.bridge.storageState,"ready");
      break;
    }
    return async (name, input) => {
      const result = await client.callTool({name,arguments:input});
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
