// Preloaded only by the guided setup CLI tests. No requests leave the Mac.
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";

const madePublic = new Set();
S3Client.prototype.send = async function (cmd) {
  if (process.env.SCENARIO === "batch" && ![1,10].includes(cmd.input.MaxKeys)) {
    assert.equal(cmd.input.Bucket, "test-harbor");
    if (cmd.constructor.name === "ListObjectsV2Command") {
      assert.equal(cmd.input.Prefix,"");
      const start = Number(cmd.input.ContinuationToken ?? 0);
      const end = Math.min(start + cmd.input.MaxKeys, 63);
      const Contents = Array.from({length:end-start}, (_,i)=>({Key:"maps/asset-" + (start+i) + ".jpg"}));
      return {Contents,IsTruncated:end<63,NextContinuationToken:String(end)};
    }
    if (cmd.constructor.name === "HeadObjectCommand")
      return { ETag:"v1",LastModified:new Date(0),ContentLength:200 };
    if (cmd.constructor.name === "GetObjectAclCommand")
      return { Owner:{ID:"owner"},Grants:[{Grantee:{ID:"owner",Type:"CanonicalUser"},Permission:"FULL_CONTROL"}] };
    assert.equal(cmd.constructor.name,"PutObjectAclCommand");
    assert.equal(cmd.input.ACL,"public-read");
    assert(!madePublic.has(cmd.input.Key));
    madePublic.add(cmd.input.Key);
    return {};
  }
  if (process.env.SCENARIO === "review") {
    if (cmd.constructor.name === "ListObjectsV2Command")
      return { Contents: [{ Key: "maps/gate.webp" }] };
    assert.equal(cmd.input.Key,"maps/gate.webp");
    if (cmd.constructor.name === "HeadObjectCommand")
      return { ETag:"v1", LastModified:new Date(0), ContentLength: 42 };
    if (cmd.constructor.name === "GetObjectAclCommand")
      return { Owner:{ID:"owner"}, Grants:[{Grantee:{ID:"owner",Type:"CanonicalUser"},Permission:"FULL_CONTROL"}] };
    assert.equal(cmd.constructor.name,"PutObjectAclCommand");
    assert.equal(cmd.input.ACL,"public-read");
    published = true;
    return {};
  }
  assert.equal(cmd.constructor.name, "ListObjectsV2Command");
  assert([1,10].includes(cmd.input.MaxKeys));
  assert.deepEqual(cmd.input, { Bucket: "test-harbor", Prefix: "", MaxKeys: cmd.input.MaxKeys });
  assert.equal((await this.config.endpoint()).hostname, "nyc3.digitaloceanspaces.com");
  assert.equal((await this.config.credentials()).accessKeyId, "limited-id");
  if (process.env.SCENARIO === "denied") throw new Error("hidden-secret");
  if (process.env.SCENARIO?.startsWith("error:")) {
    throw Object.assign(new Error("hidden-secret"), { name: process.env.SCENARIO.slice(6) });
  }
  return process.env.SCENARIO?.startsWith("asset:") ?
    { Contents: [{ Key: "folder/" }, { Key: "../unsafe" }, { Key: "maps/my map #1.png" }] } : {};
};
let published = false;
globalThis.fetch = async (url, options) => {
  if (process.env.SCENARIO === "batch" && url.includes("/maps/")) {
    const key = new URL(url).pathname.slice(1);
    return new Response(null,{ status:madePublic.has(key) || key === "maps/asset-51.jpg" ? 206 : 403 });
  }
  if (process.env.SCENARIO === "review" && url.endsWith("maps/gate.webp"))
    return new Response(null,{status: published ? 206 : 403});
  if (process.env.SCENARIO?.startsWith("asset:") && !url.includes("list-type")) {
    assert.equal(url, "https://cdn.example/content/maps/my%20map%20%231.png");
    assert.deepEqual(options.headers, { Range: "bytes=0-0" });
    assert.equal(options.redirect, "manual");
    return new Response(null, { status: Number(process.env.SCENARIO.slice(6)) });
  }
  assert.equal(url, "https://test-harbor.nyc3.digitaloceanspaces.com/?list-type=2&max-keys=1&prefix=");
  assert.equal(options.redirect, "manual");
  assert.equal(options.method, undefined);
  assert.equal(options.headers, undefined);
  const status = { public: 200, unknown: 503 }[process.env.SCENARIO] ?? 403;
  return new Response(null, { status });
};
