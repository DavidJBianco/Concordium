import { z } from "zod";

// Only these fields may be published to a world or sent to a companion.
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
export const sharedS3 = z.strictObject({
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
  objectPublicRead: z.boolean().default(false),
  forcePathStyle: z.boolean().default(false),
});
export const sharedLibrary = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("filepicker") }), sharedS3
]);
export type SharedLibrary = z.infer<typeof sharedLibrary>;
