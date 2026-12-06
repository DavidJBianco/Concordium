import { isLocalSessionSource } from "./session-sources.mjs";
import { z } from "zod";

const page = {
  offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(100).default(50)
};
const directory = z.string().max(500).default("");
export const browseAssetsInput = z.object({ source: z.enum(["public", "data"]), directory, ...page });
export const assetFolderInput = z.object({ directory });
export const uploadAssetInput = z.object({
  directory: directory.refine(value => !isLocalSessionSource(value + "/"), "Session recordings and transcripts are local-only."),
  expectedWorld: z.string().min(1).optional(), filename: z.string().min(1).max(120), base64: z.base64().min(4).max(4 * Math.ceil(16 * 1024 * 1024 / 3))
});
export const listPacksInput = z.object({ type: z.string().optional(), ...page });
export const searchPackInput = z.object({ pack: z.string().min(1), query: z.string().default(""), ...page });
export const importEntryInput = z.object({ pack: z.string().min(1), entryId: z.string().min(1), folderUuid: z.string().min(1).optional() });
export type LibraryCommand =
  | ({ action: "browse_assets" } & z.infer<typeof browseAssetsInput>)
  | ({ action: "create_asset_folder" } & z.infer<typeof assetFolderInput>)
  | ({ action: "upload_asset" } & z.infer<typeof uploadAssetInput>)
  | ({ action: "list_compendiums" } & z.infer<typeof listPacksInput>)
  | ({ action: "search_compendium" } & z.infer<typeof searchPackInput>)
  | ({ action: "import_compendium_entry" } & z.infer<typeof importEntryInput>);
