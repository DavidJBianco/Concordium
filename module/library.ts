import type { LibraryCommand } from "../shared/library.js";

interface Entry { _id: string; name: string; type?: string }
interface Pack {
  collection: string; documentName: string; metadata: { label: string }; visible: boolean;
  getIndex(): Promise<{ contents: Entry[] }>;
  getUuid(id: string): string;
}
interface Folder { uuid: string; id: string; type: string }
interface Directory { dirs: string[]; files: string[]; target: string }
declare const CONFIG: { ux: { FilePicker: {
  browse(source: string, path: string): Promise<Directory>;
  createDirectory(source: string, path: string): Promise<unknown>;
  upload(source: string, path: string, file: File, body: object, options: { notify: false }): Promise<{ path: string } | false | undefined>;
} } };
declare const game: {
  world: { id: string };
  packs: { contents: Pack[]; get(key: string): Pack | undefined };
  folders: { get(id: string): Folder | undefined };
  collections: Map<string, { importFromCompendium(pack: Pack, id: string, data: object, options: object):
    Promise<{ uuid: string; name: string } | undefined> }>;
};
const importTypes = ["Actor", "Item", "RollTable", "JournalEntry", "Scene", "Playlist", "Cards"];
const mimeTypes: Record<string, string> = {
  png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", webm: "video/webm", mp4: "video/mp4"
};
function page<T>(values: T[], offset: number, limit: number) {
  return { entries: values.slice(offset, offset + limit), total: values.length,
    nextOffset: offset + limit < values.length ? offset + limit : null };
}
function assetDirectory(path: string, forWrite: boolean) {
  if (path && path.split("/").some(segment => !segment || segment === "." || segment === ".." ||
      /[\\%?#:\u0000-\u001f]/.test(segment))) throw new Error("Supply a relative Foundry directory with ordinary path segments.");
  return forWrite ? ["campaign-assets-" + game.world.id, path].filter(Boolean).join("/") : path;
}
function decodeBase64(encoded: string) {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function visiblePack(id: string) {
  const pack = game.packs.get(id);
  if (!pack?.visible) throw new Error("Compendium unavailable: " + id);
  return pack;
}
export async function handleLibrary(command: LibraryCommand) {
  switch (command.action) {
    case "browse_assets": {
      const path = assetDirectory(command.directory, false);
      const dir = await CONFIG.ux.FilePicker.browse(command.source, path);
      const entries = [...dir.dirs.map(path => ({ type: "directory", path })), ...dir.files.map(path => ({ type: "file", path }))];
      return { data: { directory: dir.target, source: command.source, ...page(entries, command.offset, command.limit) } };
    }
    case "create_asset_folder": {
      const path = assetDirectory(command.directory, true);
      await CONFIG.ux.FilePicker.createDirectory("data", path);
      return { data: { directory: path, source: "data" } };
    }
    case "upload_asset": {
      if (command.expectedWorld && command.expectedWorld !== game.world.id) throw new Error("The connected world changed. Inspect before uploading.");
      const directory = assetDirectory(command.directory, true);
      const match = /^([\w -]+)\.([a-z0-9]+)$/i.exec(command.filename);
      const ext = match?.[2].toLowerCase();
      if (!match || !ext || !Object.hasOwn(mimeTypes, ext)) throw new Error("Use a supported media filename.");
      const bytes = decodeBase64(command.base64);
      if (!bytes.length || bytes.length > 16 * 1024 * 1024) throw new Error("Asset size must be between 1 byte and 16 MiB.");
      const filename = match[1] + "-" + crypto.randomUUID() + "." + ext;
      const file = new File([bytes], filename, { type: mimeTypes[ext] });
      const result = await CONFIG.ux.FilePicker.upload("data", directory, file, {}, { notify: false });
      if (!result || !result.path) throw new Error("Foundry did not confirm the upload. Browse the target directory before retrying.");
      return { data: { path: result.path, bytes: bytes.length } };
    }
    case "list_compendiums": {
      const packs = game.packs.contents.filter(p => p.visible && (!command.type || p.documentName === command.type));
      return { data: page(packs.map(p => ({ pack: p.collection, name: p.metadata.label, type: p.documentName,
        canImport: importTypes.includes(p.documentName) })), command.offset, command.limit) };
    }
    case "search_compendium": {
      const pack = visiblePack(command.pack);
      const query = command.query.toLowerCase();
      const results = (await pack.getIndex()).contents.filter(e => e.name.toLowerCase().includes(query));
      return { data: page(results.map(e => ({ id: e._id, name: e.name, uuid: pack.getUuid(e._id), type: e.type ?? pack.documentName })),
        command.offset, command.limit) };
    }
    case "import_compendium_entry": {
      const pack = visiblePack(command.pack);
      const collection = game.collections.get(pack.documentName);
      if (!importTypes.includes(pack.documentName) || !collection) throw new Error("This pack type does not support world import through MCP.");
      const folder = command.folderUuid && game.folders.get(command.folderUuid.split(".")[1]);
      if (command.folderUuid && (!folder || folder.uuid !== command.folderUuid || folder.type !== pack.documentName)) {
        throw new Error("Select a world folder of the same document type.");
      }
      const imported = await collection.importFromCompendium(pack, command.entryId, folder ? { folder: folder.id } : {},
        { clearFolder: !folder, keepId: false, renderSheet: false });
      if (!imported) throw new Error("Foundry did not confirm the import.");
      return { data: { uuid: imported.uuid, name: imported.name, sourceUuid: pack.getUuid(command.entryId) } };
    }
  }
}
