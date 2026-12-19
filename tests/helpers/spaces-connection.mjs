// Preloaded only by the guided setup CLI tests. No requests leave the Mac.
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";

S3Client.prototype.send = async function (cmd) {
  assert.equal(cmd.constructor.name, "ListObjectsV2Command");
  assert.deepEqual(cmd.input, { Bucket: "test-harbor", Prefix: "", MaxKeys: 1 });
  assert.equal((await this.config.endpoint()).hostname, "nyc3.digitaloceanspaces.com");
  assert.equal((await this.config.credentials()).accessKeyId, "limited-id");
  if (process.env.SCENARIO === "denied") throw new Error("hidden-secret");
  if (process.env.SCENARIO?.startsWith("error:")) {
    throw Object.assign(new Error("hidden-secret"), { name: process.env.SCENARIO.slice(6) });
  }
  return {};
};
globalThis.fetch = async (url, options) => {
  assert.equal(url, "https://test-harbor.nyc3.digitaloceanspaces.com/?list-type=2&max-keys=1&prefix=");
  assert.equal(options.redirect, "manual");
  assert.equal(options.method, undefined);
  assert.equal(options.headers, undefined);
  const status = { public: 200, unknown: 503 }[process.env.SCENARIO] ?? 403;
  return new Response(null, { status });
};
