import { z } from "zod";

const uuid = z.string().min(1);
const tokens = z.array(z.string().regex(/^Scene\.[^.]+\.Token\.[^.]+$/)).max(100)
  .refine(list => new Set(list).size === list.length, "Supply each token only once.");
export const cloneInput = z.strictObject({ sceneUuid: uuid, name: z.string().trim().min(1).max(160) });
export const canvasInput = z.strictObject({ sceneUuid: uuid.optional() });
export const selectionInput = z.strictObject({
  sceneUuid: uuid, kind: z.enum(["selected", "targeted"]), tokenUuids: tokens
});
export type PlayCommand =
  | ({ action: "clone_scene" } & z.infer<typeof cloneInput>)
  | ({ action: "inspect_token_selection" } & z.infer<typeof canvasInput>)
  | ({ action: "set_token_selection" } & z.infer<typeof selectionInput>);
