import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { S3Client } from "@aws-sdk/client-s3";
import { IAMClient } from "@aws-sdk/client-iam";
import { main, check } from "../dist/server/storage-admin.js";
import { admin } from "../scripts/storage-admin.mjs";

const runtime = {
  provider: "s3",
  region: "us-east-1",
  bucket: "test-harbor",
  prefix: "one",
  accessKeyId: "restricted",
  secretAccessKey: "sample-secret",
  expectedVersioning: true,
};
const absent = (name) => {
  throw Object.assign(new Error(name), { name });
};
for (const provider of ["aws", "spaces"])
  test(provider + " provisioning, repeat and rotation preserve scope and redact credentials", async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), "setup-fixture-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const config = path.join(dir, "settings.json"),
      request = path.join(dir, "setup.json");
    const sibling = { ...runtime, bucket: "sibling", prefix: "two" };
    const save = (file, value) => writeFile(file, JSON.stringify(value), { mode: 0o600 });
    await save(config, { campaignRoot: "/campaigns", storage: { Other: sibling }, targets: {} });
    const setup = {
      campaign: "Harbor",
      provider,
      region: provider === "aws" ? "us-east-1" : "nyc3",
      bucket: runtime.bucket,
      prefix: "one",
      origins: ["https://test.invalid"],
      create: true,
      makePublic: true,
      versioning: true,
      accessKeyId: "adminid",
      secretAccessKey: "admin-secret",
      token: "admin-token",
    };
    await save(request, setup);
    const printed = [];
    t.mock.method(console, "log", (...args) => printed.push(args.join(" ")));
    let exists = false,
      issued = 0,
      user = false,
      policy,
      cors = [],
      versioned = false,
      created = 0;
    const newKey = () => ({
      AccessKeyId: "runtime-id-" + ++issued,
      SecretAccessKey: "runtime-secret-" + issued,
    });
    t.mock.method(S3Client.prototype, "send", async function (cmd) {
      assert.equal(cmd.input.Bucket, runtime.bucket);
      switch (cmd.constructor.name) {
        case "HeadBucketCommand":
          return exists ? {} : absent("NotFound");
        case "CreateBucketCommand":
          exists = true;
          created++;
          return {};
        case "PutBucketVersioningCommand":
          versioned = true;
          return {};
        case "PutBucketCorsCommand":
          cors = cmd.input.CORSConfiguration.CORSRules;
          return {};
        case "GetBucketCorsCommand":
          return { CORSRules: cors };
        case "GetBucketPolicyCommand":
          return { Policy: policy };
        case "PutBucketPolicyCommand":
          policy = cmd.input.Policy;
          return {};
        case "GetPublicAccessBlockCommand":
          return { PublicAccessBlockConfiguration: {} };
        default:
          throw Error("Unexpected S3 command " + cmd.constructor.name);
      }
    });
    t.mock.method(IAMClient.prototype, "send", async (cmd) => {
      assert.equal(provider, "aws");
      switch (cmd.constructor.name) {
        case "GetUserCommand":
          return user ? { User: { Path: "/concordium/" } } : absent("NoSuchEntityException");
        case "CreateUserCommand":
          user = true;
          return {};
        case "PutUserPolicyCommand":
          assert.match(cmd.input.PolicyDocument, /test-harbor\/one\/\*/);
          return {};
        case "CreateAccessKeyCommand":
          return { AccessKey: newKey() };
        default:
          throw Error("Unexpected IAM command");
      }
    });
    t.mock.method(globalThis, "fetch", async (url, opts) => {
      assert.equal(provider, "spaces");
      assert.equal(url, "https://api.digitalocean.com/v2/spaces/keys");
      assert.deepEqual(JSON.parse(opts.body).grants, [{ bucket: "test-harbor", permission: "readwrite" }]);
      const k = newKey();
      return Response.json({ key: { access_key: k.AccessKeyId, secret_key: k.SecretAccessKey } });
    });
    const run = (mode) => main([mode, config, request]);
    const read = async () => JSON.parse(await readFile(config, "utf8"));
    await run("plan");
    assert.equal(exists, false);
    assert.equal(issued, 0);
    await run("apply");
    assert.equal(issued, 1);
    assert(versioned);
    assert.equal(created, 1);
    const settings = await read();
    assert.deepEqual(settings.storage.Other, sibling);
    assert.equal(settings.storage.Harbor.accessKeyId, "runtime-id-1");
    assert.equal(settings.storage.Harbor.expectedVersioning, true);
    assert(!JSON.stringify(settings).includes("admin-secret"));
    await run("apply");
    assert.equal(issued, 1);
    assert.equal(created, 1);
    assert.equal(cors.length, 1);
    assert.deepEqual(await read(), settings);
    await run("rotate");
    assert.equal(issued, 2);
    const rotated = await read();
    assert.equal(rotated.storage.Harbor.accessKeyId, "runtime-id-2");
    assert.equal(rotated.storage.Harbor.secretAccessKey, "runtime-secret-2");
    assert.deepEqual(rotated.storage.Other, sibling);
    assert.equal((await stat(config)).mode & 0o777, 0o600);
    assert.doesNotMatch(printed.join(" "), /admin-secret|admin-token|runtime-secret|runtime-id/);
    await admin(["check-write", "Harbor"], config, (_, args) => {
      assert(args.includes(dir + ":/settings:ro"));
      assert.equal(args.at(-1), "Harbor");
      return { status: 0 };
    });
  });

test("audit distinguishes denial from errors, uses the bucket origin and cleans up only its verified probe", async (t) => {
  let put = 0,
    mode = 403,
    key,
    removed = 0,
    object = false;
  const c = { ...runtime, publicBaseUrl: "https://cdn.example.test" };
  t.mock.method(S3Client.prototype, "send", async (cmd) => {
    switch (cmd.constructor.name) {
      case "ListObjectsV2Command":
        return { Contents: [{ Key: "one/image.png" }] };
      case "GetBucketVersioningCommand":
        return { Status: "Suspended" };
      case "HeadObjectCommand":
        assert.equal(cmd.input.Key, key);
        return object ? { ContentLength: 0, ETag: '"probe"' } : absent("NotFound");
      case "DeleteObjectCommand":
        assert.equal(cmd.input.Key, key);
        assert.equal(cmd.input.IfMatch, '"probe"');
        removed++;
        object = false;
        return {};
      default:
        throw Error("Unexpected command");
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const u = new URL(url);
    calls.push([u.host, opts.method, opts.redirect]);
    if (opts.method === "HEAD")
      return new Response(null, { status: u.hostname.startsWith("cdn.") ? 200 : 403 });
    if (opts.method === "PUT") {
      put++;
      key = u.pathname.slice(1);
      if (mode === 200) object = true;
      return new Response(null, { status: mode, headers: { etag: '"probe"' } });
    }
    return new Response(null, { status: 403 });
  });
  const passive = await check(c);
  assert.equal(put, 0);
  assert.deepEqual(passive.unverified, ["anonymousWrite"]);
  assert.equal(passive.anonymousRead, true);
  assert.equal(passive.originRead, false);
  const restricted = await check(c, true);
  assert.equal(restricted.writeProbe.write, false);
  assert.deepEqual(restricted.differences, ["versioning"]);
  mode = 503;
  const uncertain = await check(c, true);
  assert(uncertain.unverified.includes("anonymousWrite"));
  assert.equal(removed, 0);
  mode = 200;
  const open = await check(c, true);
  assert(open.differences.includes("anonymousWrite"));
  assert.equal(removed, 1);
  assert.match(key, /^one\/concordium-probe-[a-f0-9-]+\.txt$/);
  assert(
    calls.every(
      ([host, method, redirect]) =>
        redirect === "manual" && (method === "HEAD" || host === "test-harbor.s3.us-east-1.amazonaws.com"),
    ),
  );
});
