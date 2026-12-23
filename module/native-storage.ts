// Foundry 14 exposes the picker endpoint and bucket names, not the signing
// region. Keep the raw Foundry response local to the full GM's settings panel.
export type FoundryFiles = {
  storages?: string[];
  s3?: { endpoint?: { protocol?: string; host?: string }; buckets?: string[] };
};
export type NativePicker = {
  browse(source: string, target: string, options?: { bucket: string }):
    Promise<{ dirs?: string[]; files?: string[]; bucket?: string; target?: string }>;
};

export class StorageProblem extends Error {}

// Only use this for new choices. Older settings that omit the flag used bucket policy.
export function uploadDefault(endpoint: string, saved?: { objectPublicRead?: boolean }) {
  if (saved) return saved.objectPublicRead ?? false;
  const host = new URL(endpoint).hostname;
  return !/(^|\.)amazonaws\.com(\.cn)?$/.test(host);
}

function serviceAddress(files?: FoundryFiles) {
  if (!files?.storages?.includes("s3"))
    throw new StorageProblem("Set up S3 in Foundry, restart the server and check the File Browser.");
  const { protocol, host } = files.s3?.endpoint ?? {};
  if (host && /^[a-z0-9.-]+(:[0-9]+)?$/i.test(host) && (protocol === "https:" || protocol === "http:")) {
    try {
      const url = new URL(protocol + "//" + host);
      if (url.protocol === "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) return url.origin;
    } catch { /* Show a fixed message without service details. */ }
  }
  throw new StorageProblem("Check the S3 service address in Foundry. Use an HTTPS address.");
}

export async function discoverStorage(files: FoundryFiles | undefined, picker: NativePicker) {
  const endpoint = serviceAddress(files);
  // Use the same operation as the native File Browser. Never send the bucket
  // list to the companion or assume a different bucket if one disappears.
  let dirs;
  try { ({ dirs } = await picker.browse("s3", "")); }
  catch { throw new StorageProblem("Can’t list buckets. Check S3 in Foundry’s File Browser and try again."); }
  const allowed = files?.s3?.buckets;
  const buckets = Array.isArray(dirs) ? [...new Set(dirs.filter(name =>
    typeof name === "string" && /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(name) && !name.includes("..") &&
    (!allowed?.length || allowed.includes(name))))].sort() : [];
  if (!buckets.length) throw new StorageProblem("No buckets found. Check the bucket list in Foundry’s S3 settings.");
  return { endpoint, buckets };
}

export function selectedBucket(buckets: string[], saved?: string) {
  if (saved) return buckets.includes(saved) ? saved : "";
  return buckets.length === 1 ? buckets[0] : "";
}

export async function verifyFolder(picker: NativePicker, bucket: string, prefix: string) {
  try {
    const listing = await picker.browse("s3", prefix, { bucket });
    const sameFolder = listing.target === undefined || listing.target.replace(/\/$/, "") === prefix;
    if (sameFolder && listing.bucket === bucket && Array.isArray(listing.dirs) && Array.isArray(listing.files)) return;
  } catch { /* Provider errors may include private details. */ }
  throw new StorageProblem("Foundry can’t open this folder. Check the folder name and bucket access.");
}
