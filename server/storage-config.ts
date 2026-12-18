import { z } from "zod";
const limits = {
  warnBytes: z.number().int().positive().optional(),
  maxBytes: z.number().int().positive().optional(),
};
const endpoint = z.url().refine((value) => {
  const url = new URL(value);
  return (
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    (url.protocol === "https:" ||
      (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)))
  );
});
export const s3Config = z.strictObject({
  provider: z.literal("s3"),
  region: z.string().regex(/^[a-z0-9-]+$/),
  bucket: z
    .string()
    .regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
    .refine((s) => !s.includes("..")),
  prefix: z
    .string()
    .regex(/^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]*$/)
    .default("")
    .transform((p) => p.replace(/\/$/, "")),
  endpoint: endpoint.optional(),
  publicBaseUrl: endpoint.optional(),
  expectedPublicRead: z.boolean().optional(),
  expectedVersioning: z.boolean().optional(),
  objectPublicRead: z.boolean().default(false),
  forcePathStyle: z.boolean().default(false),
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
export function publicRoot(c: S3Config) {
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
