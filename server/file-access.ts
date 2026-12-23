// Local companion only. No bucket policy changes, uploads or credential output.
import { createHash } from "node:crypto";
import {
  GetObjectAclCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectAclCommand, type S3Client
} from "@aws-sdk/client-s3";
import { z } from "zod";
import { assetPath, media, s3Client } from "./asset-store.js";
import { publicAccess, verifyListing } from "./bucket-check.js";
import type { S3Config } from "./storage-config.js";
import { reviewedLibrary } from "./workspace-admin.js";

const connection = z.strictObject({ campaign: z.string(), revision: z.string().length(64) });
const page = connection.extend({ cursor: z.string().min(1).optional() });
const approval = connection.extend({ path: z.string(), review: z.string().length(64) });
const timeout = () => ({ abortSignal: AbortSignal.timeout(10000) });
const folder = (c: S3Config) => c.prefix ? c.prefix + "/" : "";

function asset(c: S3Config, path: string) {
  assetPath(path);
  if (/[\u202a-\u202e\u2066-\u2069]/u.test(path)) throw new Error("Unsafe asset filename.");
  media(path);
  return { Bucket: c.bucket, Key: assetPath(folder(c) + path) };
}

async function inspect(client: S3Client, c: S3Config, path: string, revision: string) {
  const params = asset(c, path);
  const access = await publicAccess(c, path);
  if (access !== "denied") return { path, access };
  // A blocked delivery hostname can mask a public origin. Changing an ACL
  // would expose the origin without fixing the actual delivery problem.
  const manual = { path, access: "manual" };
  if (c.publicBaseUrl && await publicAccess({ ...c, publicBaseUrl: undefined }, path) !== "denied") return manual;
  if (!c.objectPublicRead && (!c.endpoint || /\.amazonaws\.com(\.cn)?$/.test(new URL(c.endpoint).hostname))) return manual;
  try {
    const head = await client.send(new HeadObjectCommand(params), timeout());
    if (!head.ETag || !head.LastModified) return manual;
    const version = head.VersionId && head.VersionId !== "null" ? head.VersionId : undefined;
    const acl = await client.send(new GetObjectAclCommand({ ...params, VersionId: version }), timeout());
    const owner = acl.Owner?.ID;
    const grant = acl.Grants?.[0];
    // The canned public-read ACL replaces grants. Never erase custom grants.
    if (!owner || acl.Grants?.length !== 1 || grant?.Permission !== "FULL_CONTROL" ||
        grant.Grantee?.ID !== owner || grant.Grantee.Type !== "CanonicalUser") return manual;
    const review = createHash("sha256").update(JSON.stringify([
      revision, params, head.ETag, head.ContentLength, head.LastModified, version, owner
    ])).digest("hex");
    return { path, access: "private", review, version };
  } catch { return manual; }
}

export async function checkFiles(profile: string, input: unknown) {
  const { campaign, revision, cursor } = page.parse(input);
  const { old: c } = await reviewedLibrary(profile, campaign, revision);
  const client = s3Client(c);
  try { return await scanPage(client, c, revision, cursor); }
  finally { client.destroy(); }
}

async function scanPage(client: S3Client, c: S3Config, revision: string, cursor?: string) {
  const prefix = folder(c);
  try {
    const listing = await client.send(new ListObjectsV2Command({
      Bucket: c.bucket, Prefix: prefix, MaxKeys: 25, ContinuationToken: cursor
    }), timeout());
    const paths: string[] = [];
    let skipped = 0;
    for (const { Key } of listing.Contents ?? []) {
      if (!Key || Key.endsWith("/")) continue;
      const path = Key.slice(prefix.length);
      try {
        if (Key !== asset(c, path).Key) { skipped++; continue; }
        paths.push(path);
      } catch { skipped++; }
    }
    const next = listing.IsTruncated ? listing.NextContinuationToken : undefined;
    if (listing.IsTruncated && (!next || next === cursor)) throw new Error("Incomplete listing");
    const files = [];
    for (let i = 0; i < paths.length; i += 5) {
      const batch = paths.slice(i, i + 5);
      files.push(...await Promise.all(batch.map(path => inspect(client, c, path, revision))));
    }
    return { files, skipped, next };
  } catch { throw new Error("Cannot list files for review."); }
}

type Approval = z.infer<typeof approval>;

async function publishReviewed(profile: string, client: S3Client, c: S3Config,
  { campaign, revision, path, review }: Approval) {
  const params = asset(c, path);
  const fresh = await inspect(client, c, path, revision);
  if (!("review" in fresh) || fresh.review !== review) return { outcome: "changed" };
  await reviewedLibrary(profile, campaign, revision);
  // Pin the exact version when supported. Unversioned ACLs have no If-Match.
  try {
    await client.send(new PutObjectAclCommand({
      ...params, VersionId: fresh.version, ACL: "public-read"
    }), timeout());
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    return { outcome: status && [400, 403, 405, 501].includes(status) ? "rejected" : "unknown" };
  }
  return { outcome: await publicAccess(c, path) === "readable" ? "readable" : "unverified" };
}

export async function publishFile(profile: string, input: unknown) {
  const request = approval.parse(input);
  const { old: c } = await reviewedLibrary(profile, request.campaign, request.revision);
  await verifyListing(c);
  const client = s3Client(c);
  try { return await publishReviewed(profile, client, c, request); }
  finally { client.destroy(); }
}

const repair = page.extend({
  bucket: z.string(),
  scope: z.enum(["bucket", "folder"]),
  confirmPublicRead: z.literal(true)
});

// The companion continues each confirmed job one batch at a time. A cursor
// never carries authority to change the destination or expand a folder.
export async function fixFiles(profile: string, input: unknown) {
  const { campaign, revision, cursor, bucket, scope } = repair.parse(input);
  const { old } = await reviewedLibrary(profile, campaign, revision);
  if (bucket !== old.bucket || (scope === "folder" && !old.prefix))
    throw new Error("Settings changed. Check the repair scope.");
  const c = scope === "bucket" ? { ...old, prefix: "" } : old;
  await verifyListing(c);
  const client = s3Client(c);
  try {
    const { files, skipped, next } = await scanPage(client, c, revision, cursor);
    const results: { path: string; outcome: string }[] = [];
    for (let i = 0; i < files.length; i += 5) {
      const batch = await Promise.all(files.slice(i, i + 5).map(async file => {
        const { path, access } = file;
        if (access === "readable") return { path, outcome: "alreadyPublic" };
        if (!("review" in file) || !file.review) return { path, outcome: access === "manual" ? "manual" : "unreadable" };
        try {
          const result = await publishReviewed(profile, client, c, { campaign, revision, path, review: file.review });
          return { path, outcome: result.outcome };
        } catch {
          // A stale connection must stop the job without losing earlier results.
          return { path, outcome: "interrupted" };
        }
      }));
      results.push(...batch);
      if (batch.some(r => r.outcome === "unknown" || r.outcome === "interrupted"))
        return { results, skipped, stopped: true };
    }
    return { results, skipped, next, stopped: false };
  } finally { client.destroy(); }
}
