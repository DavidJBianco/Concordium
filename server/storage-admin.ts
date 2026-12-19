// Explicit, short-lived administrative entry point. Never imported by the MCP server.
import { writeFile, rename } from "node:fs/promises";
import { readPrivate } from "./profile.js";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  CreateBucketCommand,
  GetBucketCorsCommand,
  PutBucketCorsCommand,
  GetBucketPolicyCommand,
  PutBucketPolicyCommand,
  PutBucketVersioningCommand,
  GetPublicAccessBlockCommand,
  PutPublicAccessBlockCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  type BucketLocationConstraint,
} from "@aws-sdk/client-s3";
import {
  IAMClient,
  CreateAccessKeyCommand,
  CreateUserCommand,
  GetUserCommand,
  PutUserPolicyCommand,
} from "@aws-sdk/client-iam";
import { s3Client, Bucket } from "./asset-store.js";
import { s3Config, publicRoot, type S3Config } from "./storage-config.js";
import { validateConfig, segment } from "./campaign-paths.js";
import { prepareLibrary } from "./workspace-admin.js";

const request = z.strictObject({
  campaign: z.string(),
  provider: z.enum(["spaces", "aws"]),
  bucket: s3Config.shape.bucket,
  prefix: z.string().default(""),
  region: z.string().regex(/^[a-z0-9-]+$/),
  origins: z.array(z.url()).min(1),
  versioning: z.boolean().default(true),
  create: z.boolean().default(false),
  makePublic: z.boolean().default(false),
  accessKeyId: z.string().min(1),
  secretAccessKey: z.string().min(1),
  token: z.string().optional(),
});
export function policies(c: S3Config) {
  const bucket = "arn:aws:s3:::" + c.bucket,
    prefix = c.prefix ? c.prefix + "/" : "";
  const object = bucket + "/" + prefix + "*";
  return {
    read: {
      Version: "2012-10-17",
      Statement: [
        {
          Sid: "ConcordiumPublicRead",
          Effect: "Allow",
          Principal: "*",
          Action: "s3:GetObject",
          Resource: object,
        },
      ],
    },
    runtime: {
      Version: "2012-10-17",
      Statement: [
        { Effect: "Allow", Resource: bucket, Action: ["s3:GetBucketVersioning", "s3:GetBucketLocation"] },
        {
          Effect: "Allow",
          Resource: bucket,
          Action: "s3:ListBucket",
          ...(prefix ? { Condition: { StringLike: { "s3:prefix": prefix + "*" } } } : {}),
        },
        {
          Effect: "Allow",
          Resource: object,
          Action: [
            "s3:GetObject",
            "s3:PutObject",
            "s3:DeleteObject",
            "s3:AbortMultipartUpload",
            "s3:ListMultipartUploadParts",
          ],
        },
      ],
    },
  };
}
async function absent<T>(p: Promise<T>, name: string) {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Error && e.name === name) return;
    throw e;
  }
}
type Observation = boolean | "unknown" | "not tested";
function allowed(response?: Response): Observation {
  if (response?.ok) return true;
  return response && [401, 403].includes(response.status) ? false : "unknown";
}
async function unsigned(url: string, init: RequestInit = {}) {
  try {
    const response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    return response;
  } catch {
    return undefined;
  }
}

// Guided setup uses only a bucket key. Never accept a user-supplied host,
// provision resources, test writes, or send keys to the DigitalOcean API.
const spacesConnection = z.strictObject({
  campaign: z.string().trim().min(1).max(255),
  bucket: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  region: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9-]{1,30}[0-9]$/),
  accessKeyId: z.string().trim().min(1).max(128).regex(/^\S+$/),
  secretAccessKey: z.string().trim().min(1).max(256).regex(/^\S+$/),
  publicUploads: z.boolean(),
});

export async function connectSpaces(profile: string, input: unknown, mode: "save" | "test" = "save") {
  const r = spacesConnection.parse(input);
  if (r.accessKeyId === r.secretAccessKey)
    throw new Error("Duplicate accessKey fields. Enter the key ID and secret separately.");
  const campaign = segment(r.campaign);
  if (["__proto__", "constructor", "prototype"].includes(campaign)) throw new Error("Invalid campaign");
  const library = s3Config.parse({
    provider: "s3", region: "us-east-1", endpoint: "https://" + r.region + ".digitaloceanspaces.com",
    bucket: r.bucket, accessKeyId: r.accessKeyId, secretAccessKey: r.secretAccessKey,
    objectPublicRead: r.publicUploads, expectedPublicRead: r.publicUploads,
  });
  const commit = await prepareLibrary(profile, campaign, library);
  await verifyListing(library);
  if (mode === "save") await commit();
  return { campaign, bucket: r.bucket, authenticatedList: true, anonymousListDenied: true };
}

// Both drafts and saved libraries get the same read-only check. Use the
// bucket endpoint and configured prefix even when assets use a custom CDN.
async function verifyListing(library: S3Config) {
  const prefix = library.prefix ? library.prefix + "/" : "";
  const client = s3Client(library);
  try {
    await client.send(new ListObjectsV2Command({ Bucket: library.bucket, Prefix: prefix, MaxKeys: 1 }),
      { abortSignal: AbortSignal.timeout(15000) });
  } catch (error) {
    // Use only known error codes. Service messages may include credential details.
    switch (error instanceof Error ? error.name : "") {
      case "InvalidAccessKeyId":
        throw new Error("Unknown accessKey ID. Copy the access key ID from DigitalOcean.");
      case "SignatureDoesNotMatch":
        throw new Error("Signature mismatch. Check that the secret matches the accessKey ID.");
      case "AccessDenied":
        throw new Error("Access denied. Check that the limited key can list this bucket.");
      case "NoSuchBucket":
        throw new Error("Bucket not found. Check the bucket name and region.");
      case "TimeoutError":
      case "AbortError":
        throw new Error("DigitalOcean timed out. Check your connection and try again.");
    }
    throw new Error("Cannot list this bucket. Check the region and key.");
  } finally {
    client.destroy();
  }
  const root = publicRoot({ ...library, publicBaseUrl: undefined, prefix: "" });
  const listing = allowed(await unsigned(root + "?list-type=2&max-keys=1&prefix=" + encodeURIComponent(prefix)));
  if (listing === true) throw new Error("Public listing enabled. Restrict file listing for this bucket.");
  if (listing === "unknown") throw new Error("Could not verify restricted listing. Try again.");
}

// Use the origin endpoint for LIST and PUT. A custom delivery hostname can hide bucket policy errors.
async function checkWrite(store: Bucket, root: string) {
  const path = "concordium-probe-" + randomUUID() + ".txt";
  const response = await unsigned(root + path, {
    method: "PUT",
    body: "",
    headers: { "If-None-Match": "*" },
  });
  const write = allowed(response);
  if (write === false) return { write, cleanup: "not needed" };
  const etag = response?.headers.get("etag");
  const version = response?.headers.get("x-amz-version-id");
  const key = (store.config.prefix ? store.config.prefix + "/" : "") + path;
  try {
    const found = await store.info(path);
    if (!found) return { write, cleanup: "absent", key };
    if (
      write === true &&
      etag &&
      found.etag === etag &&
      found.size === 0 &&
      (!version || found.version === version)
    ) {
      await store.remove(found);
      if (!(await store.info(path))) return { write, cleanup: "removed from current listing", key, version };
    }
  } catch {
    /* Never retry a blind delete. */
  }
  return { write, cleanup: "inspect manually", key, version };
}
export async function check(c: S3Config, probe = false) {
  const store = new Bucket(c);
  const prefix = c.prefix ? c.prefix + "/" : "";
  const result = await store.client.send(
    new ListObjectsV2Command({ Bucket: c.bucket, Prefix: prefix, MaxKeys: 10 }),
  );
  const key = result.Contents?.find(
    (o) =>
      o.Key?.startsWith(prefix) &&
      !o.Key.endsWith("/") &&
      o.Key.split("/").every((p) => p && p !== "." && p !== ".."),
  )?.Key;
  const root = publicRoot({ ...c, publicBaseUrl: undefined });
  const bucketUrl = root.slice(0, root.length - prefix.length);
  const list = allowed(
    await unsigned(bucketUrl + "?list-type=2&max-keys=1&prefix=" + encodeURIComponent(prefix)),
  );
  const relativeKey = key?.slice(prefix.length).split("/").map(encodeURIComponent).join("/");
  const read = async (base: string): Promise<Observation> =>
    relativeKey ? allowed(await unsigned(base + relativeKey, { method: "HEAD" })) : "not tested";
  const anonymousRead = await read(publicRoot(c));
  const originRead = c.publicBaseUrl ? await read(root) : anonymousRead;
  const versioning = await store.versioning();
  const writeProbe = probe ? await checkWrite(store, root) : undefined;
  const expectations: Record<string, { expected: boolean; observed: Observation }> = {
    anonymousList: { expected: false, observed: list },
    anonymousWrite: { expected: false, observed: writeProbe?.write ?? "not tested" },
    anonymousRead: { expected: c.expectedPublicRead ?? true, observed: anonymousRead },
  };
  if (c.expectedVersioning !== undefined)
    expectations.versioning = {
      expected: c.expectedVersioning,
      observed: versioning === "Unknown" ? "unknown" : versioning === "Enabled",
    };
  const differences = Object.keys(expectations).filter(
    (k) =>
      typeof expectations[k].observed === "boolean" && expectations[k].expected !== expectations[k].observed,
  );
  const unverified = Object.keys(expectations).filter((k) => typeof expectations[k].observed !== "boolean");
  return {
    bucket: c.bucket,
    prefix: c.prefix,
    authenticatedList: true,
    versioning,
    anonymousListDenied: typeof list === "boolean" ? !list : "unknown",
    anonymousRead,
    originRead,
    writeProbe,
    expectations,
    differences,
    unverified,
    picker: "Use asset_library capabilities while connected to the GM.",
  };
}
export async function main([mode, configFile, requestFile]: string[]) {
  const config = JSON.parse(await readPrivate(configFile));
  const existing = validateConfig(config);
  if (mode === "test" || mode === "check" || mode === "check-write") {
    const c = existing.storage[segment(requestFile)];
    if (c?.provider !== "s3") throw new Error("Choose an S3 campaign");
    if (mode === "test") {
      await verifyListing(c);
      console.log(JSON.stringify({ authenticatedList: true, anonymousListDenied: true }));
      return;
    }
    console.log(JSON.stringify(await check(c, mode === "check-write")));
    return;
  }
  if (!["plan", "apply", "rotate"].includes(mode)) throw new Error("Expected plan, apply, rotate or check.");
  const r = request.parse(JSON.parse(await readPrivate(requestFile)));
  const name = segment(r.campaign);
  if (["__proto__", "constructor", "prototype"].includes(name)) throw new Error("Invalid campaign");
  const spaces = r.provider === "spaces";
  const before = existing.storage[name];
  const c = s3Config.parse({
    provider: "s3",
    region: spaces ? "us-east-1" : r.region,
    endpoint: spaces ? "https://" + r.region + ".digitaloceanspaces.com" : undefined,
    bucket: r.bucket,
    prefix: r.prefix,
    accessKeyId: r.accessKeyId,
    secretAccessKey: r.secretAccessKey,
    objectPublicRead: spaces && r.makePublic,
    expectedPublicRead:
      mode === "rotate" && before?.provider === "s3" ? before.expectedPublicRead : r.makePublic || undefined,
    expectedVersioning:
      mode === "rotate" && before?.provider === "s3" ? before.expectedVersioning : r.versioning || undefined,
  });
  if (before && (before.provider !== "s3" || publicRoot(before) !== publicRoot(c)))
    throw new Error("Change providers and locations explicitly in config first.");
  if (mode === "rotate" && !before) throw new Error("No previous key");
  if (mode === "rotate" && before?.provider === "s3") c.objectPublicRead = before.objectPublicRead;
  validateConfig({ ...config, storage: { ...existing.storage, [name]: c } });
  for (const origin of r.origins) {
    const url = new URL(origin);
    if (
      origin !== url.origin ||
      (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname))
    )
      throw new Error("Invalid origin");
  }
  const s3 = s3Client(c),
    Bucket = c.bucket;
  const exists = await absent(s3.send(new HeadBucketCommand({ Bucket })), "NotFound");
  if (!exists && (!r.create || mode === "rotate")) throw new Error("No such bucket");
  const access = policies(c);
  const cors = exists
    ? await absent(s3.send(new GetBucketCorsCommand({ Bucket })), "NoSuchCORSConfiguration")
    : undefined;
  const rules = cors?.CORSRules ?? [];
  const newRule = { AllowedOrigins: r.origins, AllowedMethods: ["GET", "HEAD"], AllowedHeaders: ["*"] };
  const addRule = !rules.some(
    (rule) =>
      r.origins.every((origin) => rule.AllowedOrigins?.includes(origin)) &&
      newRule.AllowedMethods.every((m) => rule.AllowedMethods?.includes(m)),
  );
  const policy =
    !spaces && exists && r.makePublic
      ? await absent(s3.send(new GetBucketPolicyCommand({ Bucket })), "NoSuchBucketPolicy")
      : undefined;
  if (policy?.Policy && JSON.stringify(JSON.parse(policy.Policy)) !== JSON.stringify(access.read))
    throw new Error("Existing policy requires manual review. Leave makePublic off.");
  const issue = !before || mode === "rotate";
  const user =
    "concordium-" +
    c.bucket.slice(0, 28) +
    "-" +
    createHash("sha256")
      .update(c.bucket + "/" + c.prefix)
      .digest("hex")
      .slice(0, 16);
  console.log(
    JSON.stringify({
      campaign: name,
      Bucket,
      create: !exists,
      origins: r.origins,
      addRule,
      enableVersioning: r.versioning,
      publicRead: r.makePublic,
      prefix: c.prefix,
      issue,
      provider: r.provider,
      permissions: spaces ? "bucket readwrite" : access.runtime,
      warning:
        "Storage, versions and network traffic may incur charges. CORS and versioning apply bucket-wide.",
    }),
  );
  if (mode === "plan") return;
  if (spaces && issue && !r.token) throw new Error("Missing temporary API token");
  if (!exists)
    await s3.send(
      new CreateBucketCommand({
        Bucket,
        ...(c.region === "us-east-1"
          ? {}
          : { CreateBucketConfiguration: { LocationConstraint: c.region as BucketLocationConstraint } }),
      }),
    );
  if (mode !== "rotate" && addRule)
    await s3.send(
      new PutBucketCorsCommand({ Bucket, CORSConfiguration: { CORSRules: [...rules, newRule] } }),
    );
  if (mode !== "rotate" && r.versioning)
    await s3.send(new PutBucketVersioningCommand({ Bucket, VersioningConfiguration: { Status: "Enabled" } }));
  if (mode !== "rotate" && r.makePublic && !spaces && !policy) {
    const block = await absent(
      s3.send(new GetPublicAccessBlockCommand({ Bucket })),
      "NoSuchPublicAccessBlockConfiguration",
    );
    const settings = block?.PublicAccessBlockConfiguration;
    if (settings?.BlockPublicPolicy || settings?.RestrictPublicBuckets) {
      if (exists) throw new Error("Existing public access block requires review");
      await s3.send(
        new PutPublicAccessBlockCommand({
          Bucket,
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            IgnorePublicAcls: true,
            BlockPublicPolicy: false,
            RestrictPublicBuckets: false,
          },
        }),
      );
    }
    await s3.send(new PutBucketPolicyCommand({ Bucket, Policy: JSON.stringify(access.read) }));
  }
  if (!issue) {
    if (before?.provider === "s3" && spaces && before.objectPublicRead !== c.objectPublicRead)
      throw new Error("Review the existing objectPublicRead setting in config.json.");
    return;
  }
  if (spaces) {
    if (!r.token) throw new Error("Missing temporary API token");
    const res = await fetch("https://api.digitalocean.com/v2/spaces/keys", {
      method: "POST",
      redirect: "error",
      headers: { Authorization: "Bearer " + r.token, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: user + "-" + randomUUID().slice(0, 8),
        grants: [{ bucket: Bucket, permission: "readwrite" }],
      }),
    });
    if (!res.ok) throw new Error("Unable to create limited key");
    const { key } = (await res.json()) as { key: { access_key: string; secret_key: string } };
    c.accessKeyId = key.access_key;
    c.secretAccessKey = key.secret_key;
  } else {
    const iam = new IAMClient({
      region: r.region,
      credentials: { accessKeyId: r.accessKeyId, secretAccessKey: r.secretAccessKey },
    });
    const current = await absent(iam.send(new GetUserCommand({ UserName: user })), "NoSuchEntityException");
    if (!current) {
      await iam.send(new CreateUserCommand({ UserName: user, Path: "/concordium/" }));
      await iam.send(
        new PutUserPolicyCommand({
          UserName: user,
          PolicyName: "Library",
          PolicyDocument: JSON.stringify(access.runtime),
        }),
      );
    } else if (mode !== "rotate" || current.User?.Path !== "/concordium/")
      throw new Error("Review existing IAM user");
    const key = await iam.send(new CreateAccessKeyCommand({ UserName: user }));
    c.accessKeyId = key.AccessKey!.AccessKeyId!;
    c.secretAccessKey = key.AccessKey!.SecretAccessKey!;
  }
  config.storage = { ...config.storage, [name]: { ...before, ...c } };
  validateConfig(config);
  const tmp = configFile + "." + randomUUID();
  await writeFile(tmp, JSON.stringify(config, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  await rename(tmp, configFile);
  console.log("Runtime key saved. Restart the server, verify access, then retire any superseded key.");
}
