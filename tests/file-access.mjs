import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { S3Client } from "@aws-sdk/client-s3";
import { checkFiles, publishFile, fixFiles } from "../dist/server/file-access.js";
import { preferences } from "../dist/server/workspace-admin.js";

async function fixture(t) {
  const profile = await mkdtemp(path.join(tmpdir(), "concordium-permissions-"));
  t.after(() => rm(profile, { recursive:true, force:true }));
  const config = {provider:"s3",bucket:"test-assets",region:"us-east-1",prefix:"campaign",
    endpoint:"https://nyc3.digitaloceanspaces.com",accessKeyId:"id",secretAccessKey:"secret",objectPublicRead:true};
  const save = () => writeFile(path.join(profile,"config.json"),JSON.stringify({
    campaignRoot: profile+"-campaigns", storage:{ Harbor:config }
  }), {mode:0o600});
  await save();
  const { revision } = (await preferences(profile)).libraries[0];
  const request = { campaign:"Harbor", revision };
  const state = { writes:[], etag:"original", calls:[], visible:false };
  t.mock.method(globalThis,"fetch", async (url,options) => {
    assert.equal(options.redirect,"manual");
    const {pathname,search} = new URL(url);
    if (search) return new Response(null,{status:403});
    assert.deepEqual(options.headers,{Range:"bytes=0-0"});
    state.calls.push(pathname);
    const status = pathname.endsWith("public.png") || state.visible ? 206 :
      pathname.endsWith("error.png") ? 503 : 403;
    return new Response(null,{status});
  });
  t.mock.method(S3Client.prototype,"send", async cmd => {
    const { Bucket, Key, MaxKeys, Prefix, ContinuationToken } = cmd.input;
    assert.equal(Bucket,config.bucket);
    switch (cmd.constructor.name) {
      case "ListObjectsV2Command":
        assert.equal(Prefix,state.scope ?? "campaign/");
        if (MaxKeys === 1 || ContinuationToken === "next") return {};
        return { IsTruncated:true, NextContinuationToken:"next", Contents:[
          "campaign/","campaign/map #1.jpg","campaign/public.png","campaign/custom.webp","campaign/error.png",
          "other/file.png","campaign/../escape.png","campaign/notes/recordings/private.wav","campaign/backup.zip"
        ].map(Key=>({Key})) };
      case "HeadObjectCommand":
        return {ETag:state.etag, LastModified:new Date(0), VersionId:"v1", ContentLength:150};
      case "GetObjectAclCommand": {
        assert.equal(cmd.input.VersionId,"v1");
        const owner = {Grantee:{Type:"CanonicalUser",ID:"owner"},Permission:"FULL_CONTROL"};
        return {Owner:{ID:"owner"},Grants:Key.endsWith("custom.webp") || state.custom ? [owner,{}] : [owner]};
      }
      case "PutObjectAclCommand":
        state.writes.push(cmd.input);
        if (state.failure) throw Error("timed out");
        state.visible = true;
        return {};
      default: assert.fail(cmd.constructor.name);
    }
  });
  return { profile, request, state, config, save };
}

test("file review checks the campaign prefix and changes only the approved private object version",async t=>{
  const { profile, request, state } = await fixture(t);
  const page = await checkFiles(profile,request);
  assert.deepEqual(page.files.map(f=>f.access),["private","readable","manual","unknown"]);
  assert.equal(page.skipped,4);
  assert.equal(state.calls.length,4);
  assert.equal(page.next,"next");
  assert.equal((await checkFiles(profile,{...request,cursor:page.next})).files.length,0);
  assert.equal(state.writes.length,0);
  const { path, review } = page.files[0];
  assert.equal(path,"map #1.jpg");
  assert.equal(state.calls[0],"/campaign/map%20%231.jpg");
  const approval = {...request,path,review};
  assert.deepEqual(await publishFile(profile,approval),{outcome:"readable"});
  assert.deepEqual(state.writes,[{Bucket:"test-assets",Key:"campaign/map #1.jpg",VersionId:"v1",ACL:"public-read"}]);
  assert.deepEqual(await publishFile(profile,approval),{outcome:"changed"});
  assert.equal(state.writes.length,1);
});

test("changed content, permissions, paths and connection revisions invalidate file approval",async t=>{
  const { profile, request, state, config, save } = await fixture(t);
  const { path, review } = (await checkFiles(profile,request)).files[0];
  const approval = {...request,path,review};
  await assert.rejects(publishFile(profile,{...approval,path:"../elsewhere.png"}));
  assert.equal((await publishFile(profile,{...approval,path:"other.png"})).outcome,"changed");
  state.etag = "replaced";
  assert.equal((await publishFile(profile,approval)).outcome,"changed");
  state.etag = "original";
  state.custom = true;
  assert.equal((await publishFile(profile,approval)).outcome,"changed");
  config.prefix = "other";
  await save();
  await assert.rejects(publishFile(profile,approval),/Settings changed/);
  assert.equal(state.writes.length,0);
});

test("an unconfirmed ACL write is reported as unknown without retrying",async t=>{
  const { profile, request, state } = await fixture(t);
  const { path, review } = (await checkFiles(profile,request)).files[0];
  state.failure = true;
  assert.deepEqual(await publishFile(profile,{...request,path,review}),{outcome:"unknown"});
  assert.equal(state.writes.length,1);
});

test("batch repair requires explicit scope, confirmation and the current bucket", async t => {
  const {profile,request,state,config} = await fixture(t);
  const approved = {...request,bucket:config.bucket,scope:"folder",confirmPublicRead:true};
  for (const invalid of [{confirmPublicRead:false},{confirmPublicRead:undefined},{scope:undefined},
    {scope:"all"},{bucket:"different"},{revision:"0".repeat(64)}])
    await assert.rejects(fixFiles(profile,{...approved,...invalid}));
  assert.equal(state.calls.length,0);
  assert.equal(state.writes.length,0);
  const first = await fixFiles(profile,approved);
  assert.equal(first.stopped,false);
  assert.equal(first.next,"next");
  assert.deepEqual(first.results.map(f=>f.outcome),["readable","alreadyPublic","manual","unreadable"]);
  assert.equal(first.skipped,4);
  assert.deepEqual(state.writes.map(cmd=>cmd.Key),["campaign/map #1.jpg"]);
  const last = await fixFiles(profile,{...approved,cursor:first.next});
  assert.equal(last.next,undefined);
  assert.equal(last.results.length,0);
});

test("explicit whole-bucket repair covers sibling folders and leaves the configured prefix intact",async t=>{
  const {profile,request,state,config} = await fixture(t);
  state.scope = "";
  const batch = await fixFiles(profile,{...request,bucket:config.bucket,scope:"bucket",confirmPublicRead:true});
  assert.equal(batch.stopped,false);
  assert.deepEqual(state.writes.map(cmd=>cmd.Key).sort(),["campaign/map #1.jpg","other/file.png"]);
  assert.equal(batch.skipped,3);
  assert.equal((await preferences(profile)).libraries[0].prefix,"campaign");
});

test("uncertain batch writes stop pagination with their filenames and completed results",async t=>{
  const {profile,request,state,config} = await fixture(t);
  state.failure = true;
  const batch = await fixFiles(profile,{...request,bucket:config.bucket,scope:"folder",confirmPublicRead:true});
  assert.equal(batch.stopped,true);
  assert.equal(batch.next,undefined);
  assert.deepEqual(batch.results[0],{path:"map #1.jpg",outcome:"unknown"});
  assert.equal(batch.results[1].outcome,"alreadyPublic");
  assert.equal(state.writes.length,1);
});
