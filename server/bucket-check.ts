import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { s3Client } from "./asset-store.js";
import { publicRoot, type S3Config } from "./storage-config.js";

export type Observation = boolean | "unknown" | "not tested";
export function allowed(response?: Response): Observation {
  if (response?.ok) return true;
  return response && [401, 403].includes(response.status) ? false : "unknown";
}
export async function unsigned(url: string, init: RequestInit = {}) {
  try {
    const response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    return response;
  } catch {
    return undefined;
  }
}

// Both drafts and saved libraries get the same read-only check. Use the
// bucket endpoint and configured prefix even when assets use a custom CDN.
export async function verifyListing(library: S3Config) {
  const prefix = library.prefix ? library.prefix + "/" : "";
  const client = s3Client(library);
  try {
    await client.send(new ListObjectsV2Command({ Bucket: library.bucket, Prefix: prefix, MaxKeys: 1 }),
      { abortSignal: AbortSignal.timeout(15000) });
  } catch (error) {
    // Use only known error codes. Service messages may include credential details.
    switch (error instanceof Error ? error.name : "") {
      case "InvalidAccessKeyId":
        throw new Error("Unknown accessKey ID. Copy the access key ID from your storage provider.");
      case "SignatureDoesNotMatch":
        throw new Error("Signature mismatch. Check that the secret matches the accessKey ID.");
      case "AccessDenied":
        throw new Error("Access denied. Check that the limited key can list this bucket.");
      case "NoSuchBucket":
        throw new Error("Bucket not found. Check the bucket name and region.");
      case "TimeoutError":
      case "AbortError":
        throw new Error("The storage service timed out. Check your connection and try again.");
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
