import { z } from "zod";
import { sharedS3, type SharedLibrary } from "../shared/storage.js";
export { sharedLibrary, type SharedLibrary } from "../shared/storage.js";
const limits = {
  warnBytes: z.number().int().positive().optional(),
  maxBytes: z.number().int().positive().optional(),
};
export const s3Config = sharedS3.extend({
  expectedPublicRead: z.boolean().optional(),
  expectedVersioning: z.boolean().optional(),
  accessKeyId: z.string().min(1),
  secretAccessKey: z.string().min(1),
  ...limits,
});
export const storageConfig = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("filepicker"), ...limits }),
  s3Config,
]);
export type StorageConfig = z.infer<typeof storageConfig>;
export type S3Config = z.infer<typeof s3Config>;
export function publicRoot(c: Extract<SharedLibrary, {provider: "s3"}>) {
  const endpoint = new URL(c.endpoint ?? "https://s3." + c.region + ".amazonaws.com");
  const base =
    c.publicBaseUrl ??
    (c.forcePathStyle
      ? endpoint.origin + "/" + c.bucket
      : endpoint.protocol + "//" + c.bucket + "." + endpoint.host);
  return base.replace(/\/$/, "") + "/" + (c.prefix ? c.prefix + "/" : "");
}
export function checkLibraries(entries: Record<string, StorageConfig>) {
  const used: S3Config[] = [];
  for (const c of Object.values(entries)) {
    if (c.provider !== "s3") continue;
    for (const other of used) {
      if (
        (other.bucket === c.bucket &&
          (!other.prefix ||
            !c.prefix ||
            (other.prefix + "/").startsWith(c.prefix + "/") ||
            (c.prefix + "/").startsWith(other.prefix + "/"))) ||
        publicRoot(c).startsWith(publicRoot(other)) ||
        publicRoot(other).startsWith(publicRoot(c))
      )
        throw new Error("Campaigns need separate buckets or disjoint prefixes.");
    }
    used.push(c);
  }
}

export function matchesLibrary(required: SharedLibrary, local: StorageConfig) {
  if (required.provider === "filepicker") return local.provider === "filepicker";
  if (local.provider !== "s3") return false;
  const endpoint = (c: typeof required | S3Config) =>
    new URL(c.endpoint ?? "https://s3." + c.region + ".amazonaws.com").href;
  return required.bucket === local.bucket && required.prefix === local.prefix &&
    required.region === local.region && endpoint(required) === endpoint(local) &&
    required.forcePathStyle === local.forcePathStyle && required.objectPublicRead === local.objectPublicRead &&
    publicRoot(required) === publicRoot(local);
}
