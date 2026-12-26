import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { cli } from "./helpers/native.mjs";
import { connectSpaces } from "../dist/server/storage-admin.js";
import { S3Client } from "@aws-sdk/client-s3";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";

const request = { campaign: "Harbor", bucket: "test-harbor", region: "nyc3",
  accessKeyId: "limited-id", secretAccessKey: "hidden-secret", publicUploads: false };

async function fixture(t) {
  const home = await mkdtemp(path.join(tmpdir(), "concordium-spaces-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const profile = path.join(home, "profile");
  function run(args, data = {}, scenario = "") {
    const mock = new URL("./helpers/spaces-connection.mjs", import.meta.url);
    const result = spawnSync(process.execPath, ["--import", mock.href, cli, ...args, "--profile", profile], {
      env: { HOME: home, SCENARIO: scenario }, encoding: "utf8", input: JSON.stringify(data), timeout: 10000
    });
    assert.ifError(result.error);
    assert.doesNotMatch(result.stderr + result.stdout, /limited-id|hidden-secret|other-secret/);
    return result;
  }
  const connect = (data, scenario) => run(["storage", "connect-spaces"], data, scenario);
  const settings = () => JSON.parse(run(["settings"]).stdout);
  const file = path.join(profile, "config.json");
  return { connect, settings, profile, file, run };
}

test("draft and saved bucket tests are read-only, and Save rechecks access", async t => {
  const { run, file, connect } = await fixture(t);
  const testDraft = () => run(["storage", "test-spaces"], request);
  assert.equal(testDraft().status, 0);
  await assert.rejects(stat(file), { code: "ENOENT" });
  assert.equal(connect(request, "denied").status, 1);
  await assert.rejects(stat(file), { code: "ENOENT" });
  assert.equal(connect(request).status, 0);
  const saved = await readFile(file, "utf8");
  const check = ["storage", "test", "Harbor"];
  assert.deepEqual(JSON.parse(run(check).stdout), { authenticatedList: true, anonymousListDenied: true, delivery: "not tested" });
  assert.equal(run(check, {}, "public").status, 1);
  assert.equal(run(check, {}, "denied").status, 1);
  assert.match(testDraft().stderr, /already has storage/);
  assert.equal(await readFile(file, "utf8"), saved);
});

test("guided Spaces connection checks listing without a write and saves only in the selected profile", async t => {
  const { connect, settings, file } = await fixture(t);
  const result = connect({ ...request, region: " NYC3 " });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { campaign: "Harbor", bucket: "test-harbor",
    authenticatedList: true, anonymousListDenied: true });
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  const saved = JSON.parse(await readFile(file));
  const lib = saved.storage.Harbor;
  assert.equal(lib.endpoint, "https://nyc3.digitaloceanspaces.com");
  assert.equal(lib.region, "us-east-1");
  assert.equal(lib.secretAccessKey, request.secretAccessKey);
  assert.equal(lib.objectPublicRead, false);
  assert.equal(lib.expectedPublicRead, false);
  const [summary] = settings().libraries;
  assert.match(summary.revision, /^[a-f0-9]{64}$/);
  assert.deepEqual(summary, { campaign: "Harbor", bucket: "test-harbor", revision: summary.revision,
    signingRegion: "us-east-1", endpoint: lib.endpoint, forcePathStyle: false,
    region: "nyc3", provider: "spaces", prefix: "", publicUploads: false });
  assert.match(connect(request).stderr, /already has storage/);
  assert.match(connect({ ...request, campaign: "Other" }).stderr, /separate buckets/);
  assert.deepEqual(JSON.parse(await readFile(file)), saved);
});

test("guided connection preserves other campaigns and fails closed on unsafe or unverified access", async t => {
  const { connect, run, file } = await fixture(t);
  assert.equal(run(["configure", "--origin", "https://game.example"]).status, 0);
  const saved = JSON.parse(await readFile(file));
  saved.storage = { Other: { provider: "s3", bucket: "sibling", region: "us-east-1",
    accessKeyId: "other", secretAccessKey: "other-secret" } };
  saved.targets.test = { campaign: "Other", origin: saved.origin, world: "test" };
  const original = JSON.stringify(saved);
  await writeFile(file, original);
  for (const scenario of ["denied", "public", "unknown"]) {
    const result = connect(request, scenario);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Cannot list|Public listing|verify restricted/);
  }
  for (const invalid of [{ campaign: "../x" }, { campaign: "__proto__" }, { bucket: "a.b" },
    { region: "attacker.example" }, { endpoint: "https://attacker.example" }, { token: "unexpected" },
    { publicUploads: undefined }, { secretAccessKey: "" }]) {
    assert.equal(connect({ ...request, ...invalid }).status, 1);
  }
  assert.equal(await readFile(file, "utf8"), original);
  const result = connect({ ...request, publicUploads: true });
  assert.equal(result.status, 0, result.stderr);
  const updated = JSON.parse(await readFile(file));
  assert.equal(updated.storage.Harbor.objectPublicRead, true);
  delete updated.storage.Harbor;
  assert.deepEqual(updated, saved);
});

test("invalid key pairs and service errors give specific, redacted guidance", async t => {
  const { connect, file } = await fixture(t);
  assert.match(connect({ ...request, accessKeyId: " hidden-secret " }).stderr, /Duplicate accessKey/);
  for (const [code, message] of [
    ["InvalidAccessKeyId", /Unknown accessKey ID/], ["SignatureDoesNotMatch", /Signature mismatch/],
    ["AccessDenied", /Access denied/], ["NoSuchBucket", /Bucket not found/],
    ["AbortError", /timed out/], ["hidden-secret", /Cannot list/],
  ]) {
    const result = connect(request, "error:" + code);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
  await assert.rejects(stat(file), { code: "ENOENT" });
});

test("guided connection preserves changes made during the check", async t => {
  const { run, file, profile } = await fixture(t);
  assert.equal(run(["setup"]).status, 0);
  const edited = { ...JSON.parse(await readFile(file)), idleTimeout: "9m" };
  t.mock.method(S3Client.prototype, "send", async () => {
    await writeFile(file, JSON.stringify(edited));
    return {};
  });
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  await assert.rejects(connectSpaces(profile, request), /Settings changed/);
  assert.deepEqual(JSON.parse(await readFile(file)), edited);
});

test("a second profile cannot add storage while another server owns the local connection", async t => {
  const { connect, run, file, profile } = await fixture(t);
  const second = profile + "-other";
  const hold = spawn(process.execPath, [cli, "companion-server", "--owner-pid", String(process.pid), "--profile", second,
    "--origin", "https://game.example", "--port", "0"], { env: { HOME: path.dirname(profile) } });
  const closed = once(hold, "close");
  try {
    for (let i = 0; i < 35; i++) {
      if (run(["status"]).status !== 0) break;
      await wait(100);
    }
    assert.equal(run(["storage", "test-spaces"], request).status, 0);
    assert.match(connect(request).stderr, /Stop the active/);
    await assert.rejects(stat(file), { code: "ENOENT" });
  } finally {
    hold.stdin.end();
    await closed;
    spawnSync(process.execPath, [cli, "stop", "--profile", second], { env: { HOME: path.dirname(profile) } });
  }
});

test("generic S3 details support custom services and recheck before rotating keys", async t => {
  const { run, file } = await fixture(t);
  const input = {...request,endpoint:"https://nyc3.digitaloceanspaces.com",region:"us-east-1",prefix:""};
  const test = () => run(["storage","test-bucket"],input);
  const save = (scenario="") => run(["storage","connect-bucket"],input,scenario);
  assert.equal(test().status,0);
  await assert.rejects(stat(file), {code:"ENOENT"});
  assert.equal(save().status,0);
  const original = await readFile(file,"utf8");
  input.secretAccessKey = "replacement-key";
  const denied = save("error:InvalidAccessKeyId");
  assert.equal(denied.status,1);
  assert.doesNotMatch(denied.stderr,/digitalocean|replacement-key/i);
  assert.equal(await readFile(file,"utf8"),original);
  assert.equal(save().status,0);
  assert.equal(JSON.parse(await readFile(file)).storage.Harbor.secretAccessKey,input.secretAccessKey);
  input.endpoint = "https://different.example";
  assert.match(save().stderr,/already has storage/);
});

test("chooser discovers only valid campaign directories, creates new ones and refreshes", async t => {
  const { run, settings } = await fixture(t);
  const list = (...names) => run(["storage", "campaigns", ...names]);
  assert.deepEqual(JSON.parse(list().stdout), []);
  assert.deepEqual(JSON.parse(list("The Harbor").stdout), ["The Harbor"]);
  const {campaignRoot} = settings();
  await mkdir(path.join(campaignRoot, "New"));
  await mkdir(path.join(campaignRoot, ".hidden"));
  await symlink(path.join(campaignRoot, "New"), path.join(campaignRoot, "Link"));
  await writeFile(path.join(campaignRoot, "Readme"), "hello");
  assert.deepEqual(JSON.parse(list().stdout), ["New", "The Harbor"]);
  for (const name of ["New", "../outside", "constructor", ".hidden"]) assert.equal(list(name).status, 1);
});

test("reviewed storage edits keep keys, guard endpoint changes and remove only one mapping", async t => {
  const { run, file, connect, settings } = await fixture(t);
  assert.equal(connect(request).status, 0);
  const original = JSON.parse(await readFile(file));
  original.storage.Other = { provider: "s3", bucket: "sibling", region: "us-east-1",
    accessKeyId: "other", secretAccessKey: "other-secret" };
  Object.assign(original.storage.Harbor, { maxBytes: 8000, expectedVersioning: true });
  await writeFile(file, JSON.stringify(original));
  const revision = () => settings().libraries.find(l => l.campaign === "Harbor").revision;
  const edit = { ...request, revision: revision(), region: "us-east-1", endpoint: "https://nyc3.digitaloceanspaces.com",
    accessKeyId: "", secretAccessKey: "", publicUploads: true, publicBaseUrl: "https://cdn.example/content" };
  const test = data => run(["storage","test-bucket"],data);
  const save = (data,scenario) => run(["storage","connect-bucket"],data,scenario);
  const remove = revision => run(["storage","remove-bucket"],{campaign:"Harbor",revision});
  assert.match(test({...edit,endpoint:"https://new.example"}).stderr,/Confirm the new service/);
  assert.match(test({...edit,endpoint:undefined,confirmedEndpoint:"https://new.example"}).stderr,/Confirm the new service/);
  assert.equal(test({...edit,revision:undefined}).status,1);
  assert.equal(test(edit).status,0);
  assert.equal(save(edit,"denied").status,1);
  assert.deepEqual(JSON.parse(await readFile(file)),original);
  const result = save(edit);
  assert.equal(result.status,0,result.stderr);
  const edited = JSON.parse(await readFile(file)).storage.Harbor;
  assert.deepEqual(edited,{...original.storage.Harbor,publicBaseUrl:edit.publicBaseUrl,objectPublicRead:true,expectedPublicRead:true});
  assert.match(remove(edit.revision).stderr,/Settings changed/);
  assert.match(save(edit).stderr,/Settings changed/);
  assert.equal(save({...edit,revision:revision(),secretAccessKey:"new-secret"}).status,0);
  const rotated = JSON.parse(await readFile(file)).storage.Harbor;
  assert.deepEqual(rotated,{...edited,secretAccessKey:"new-secret"});
  assert.equal(remove(revision()).status,0);
  delete original.storage.Harbor;
  assert.deepEqual(JSON.parse(await readFile(file)),original);
});

test("file review CLI requires the selected asset and saved connection review",async t=>{
  const {run,settings,connect,file} = await fixture(t);
  assert.equal(connect(request).status,0);
  const before = await readFile(file,"utf8");
  const {campaign,revision} = settings().libraries[0];
  const scan = run(["storage","check-files"],{campaign,revision},"review");
  assert.equal(scan.status,0,scan.stderr);
  const [{access,path,review}] = JSON.parse(scan.stdout).files;
  assert.equal(access,"private");
  assert.equal(path,"maps/gate.webp");
  const publish = data => run(["storage","publish-file"],data,"review");
  assert.equal(publish({campaign,revision,path}).status,1);
  const result = publish({campaign,revision,path,review});
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).outcome,"readable");
  assert.equal(await readFile(file,"utf8"),before);
});

test("draft and saved tests report public delivery separately from listing", async t => {
  const { run } = await fixture(t);
  const data = {...request,region:"us-east-1",endpoint:"https://nyc3.digitaloceanspaces.com",
    publicBaseUrl:"https://cdn.example/content"};
  for (const [status,delivery] of [[206,"readable"],[403,"denied"],[302,"unknown"],[500,"unknown"]]) {
    const result = run(["storage","test-bucket"], data, "asset:"+status);
    assert.equal(result.status,0,result.stderr);
    assert.equal(JSON.parse(result.stdout).delivery,delivery);
    assert.equal(JSON.parse(result.stdout).sampleFile,"maps/my map #1.png");
  }
  assert.equal(run(["storage","connect-bucket"],data).status,0);
  assert.equal(JSON.parse(run(["storage","test","Harbor"],{},"asset:403").stdout).delivery,"denied");
});
