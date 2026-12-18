import type { AssetCommand } from "../shared/assets.js";
type Request = Extract<AssetCommand, { action: "asset_io" }>;
type Transfer = {
  blob?: Blob;
  parts?: BlobPart[];
  size: number;
  name: string;
  path?: string;
  mime?: string;
  dialog?: HTMLDialogElement;
  error?: string;
  timer?: ReturnType<typeof setTimeout>;
};
const transfers = new Map<string, Transfer>();
declare const game: { world: { id: string } };
declare const CONFIG: {
  ux: {
    FilePicker: {
      browse(source: string, path: string, options?: object): Promise<{ dirs: string[]; files: string[] }>;
      createDirectory(source: string, path: string): Promise<unknown>;
      upload(
        source: string,
        path: string,
        file: File,
        body: object,
        options: object,
      ): Promise<{ path: string } | false>;
    };
  };
};
export async function pickerAccess(r: Extract<AssetCommand, { action: "asset_picker_access" }>) {
  if (r.world !== game.world.id) throw new Error("World changed");
  try {
    const result = await CONFIG.ux.FilePicker.browse("s3", r.prefix, { bucket: r.bucket });
    if (Array.isArray(result?.files) && Array.isArray(result?.dirs)) return { access: "readable" };
  } catch {
    // Avoid leaking picker errors and unrelated bucket names.
  }
  return { access: "unavailable" };
}
function release(id: string) {
  const t = transfers.get(id);
  if (t) {
    clearTimeout(t.timer);
    t.dialog?.remove();
    transfers.delete(id);
  }
}
export function clearTransfers() {
  for (const id of transfers.keys()) release(id);
}
function track(t: Transfer, id: string = crypto.randomUUID()) {
  clearTimeout(t.timer);
  t.timer = setTimeout(() => release(id), 10 * 60_000);
  transfers.set(id, t);
  return { transfer: id, name: t.name, size: t.size, status: t.error ?? (t.blob ? "ready" : "pending") };
}
function choose(r: Request) {
  const dialog = document.createElement("dialog");
  const t: Transfer = { size: 0, name: "", dialog };
  const info = track(t);
  const message = document.createElement("p");
  message.textContent =
    "World " +
    r.world +
    " • Upload to " +
    r.destination +
    ". Anyone with the resulting URL may be able to read this file. Keep session recordings and transcripts local.";
  const input = document.createElement("input");
  input.type = "file";
  input.accept =
    "image/*,audio/*,video/*,application/pdf,.glb,.gltf,.usdz,.json,.txt,.md,.csv,.woff,.woff2,.ttf,.otf";
  const cancel = document.createElement("button");
  cancel.textContent = "Cancel";
  const end = () => {
    t.error = "cancelled";
    dialog.remove();
  };
  cancel.onclick = dialog.oncancel = end;
  input.oncancel = end;
  input.onchange = () => {
    const f = input.files?.[0];
    if (!f) return end();
    if (r.maxBytes && f.size > r.maxBytes) t.error = "File exceeds configured limit";
    else {
      t.blob = f;
      t.name = f.name;
      t.size = f.size;
    }
    dialog.remove();
  };
  dialog.append(message, input, cancel);
  document.body.append(dialog);
  dialog.showModal();
  return info;
}
function pathOf(value: string) {
  const path = decodeURIComponent(value).replace(/^\//, "");
  if (path.split("/").some((s) => !s || s.startsWith(".") || /[\\:#?%\x00-\x1f]/.test(s)))
    throw new Error("Invalid asset path");
  return path;
}
async function directory(path: string, create = false) {
  const picker = CONFIG.ux.FilePicker;
  let dir = "";
  for (const part of path.split("/").filter(Boolean)) {
    const next = dir ? dir + "/" + part : part;
    const parent = await picker.browse("data", dir);
    if (!parent.dirs.some((s) => pathOf(s) === next)) {
      if (!create) return { files: [], dirs: [] };
      await picker.createDirectory("data", next);
    }
    dir = next;
  }
  const result = await picker.browse("data", dir);
  return { files: result.files.map(pathOf), dirs: result.dirs.map(pathOf) };
}
function encode(bytes: Uint8Array) {
  let s = "";
  for (let p = 0; p < bytes.length; p += 8192) s += String.fromCharCode(...bytes.subarray(p, p + 8192));
  return btoa(s);
}
export async function assetIO(r: Request): Promise<Record<string, unknown>> {
  if (r.world !== game.world.id) throw new Error("World changed");
  if (r.op === "choose") return choose(r);
  const root = "campaign-assets-" + r.world;
  const file = r.path ? pathOf(r.path) : root;
  if (r.op === "startRead") {
    if (/^(worlds|config|logs|backups)\//i.test(file)) throw new Error("Restricted source");
    const url = new URL(file.split("/").map(encodeURIComponent).join("/"), document.baseURI);
    if (url.origin !== location.origin) throw new Error("Expected a local Foundry asset.");
    const response = await fetch(url, { cache: "no-store", redirect: "error" });
    if (!response.ok || response.headers.get("content-type")?.includes("text/html"))
      throw new Error("Asset read failed");
    if (r.maxBytes && Number(response.headers.get("content-length")) > r.maxBytes)
      throw new Error("File exceeds configured limit");
    const blob = await response.blob();
    if (r.maxBytes && blob.size > r.maxBytes) throw new Error("File exceeds configured limit");
    return track({ blob, size: blob.size, name: file.split("/").pop()! });
  }
  if (r.op === "list") return directory(file);
  if (file !== root && !file.startsWith(root + "/")) throw new Error("Outside the managed asset directory");
  if (r.op === "folder") {
    await directory(file, true);
    return { path: file };
  }
  if (r.op === "startWrite")
    return track({ parts: [], size: 0, name: file.split("/").pop()!, mime: r.mime, path: file });
  const id = r.transfer!;
  const t = transfers.get(id);
  if (r.op === "release") {
    release(id);
    return {};
  }
  if (!t) throw new Error("Transfer expired. Start again.");
  const state = track(t, id);
  if (r.op === "status") return state;
  if (r.op === "chunk" && t.blob) {
    const start = r.offset!;
    const chunk = await t.blob.slice(start, start + 512 * 1024).arrayBuffer();
    return { bytes: encode(new Uint8Array(chunk)) };
  }
  if (r.op === "append" && t.parts && r.offset === t.size) {
    const bytes = Uint8Array.from(atob(r.bytes!), (c) => c.charCodeAt(0));
    t.parts.push(bytes);
    t.size += bytes.length;
    return { size: t.size };
  }
  if (r.op !== "finish" || !t.parts || t.size !== r.size || !t.path)
    throw new Error("Invalid transfer or length");
  release(id);
  const upload = new File(t.parts, t.name, { type: t.mime });
  if (r.download) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(upload);
    a.download = t.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return { status: "download_requested" };
  }
  const dir = t.path.slice(0, t.path.lastIndexOf("/"));
  const listing = await directory(dir, true);
  if (listing.files.includes(t.path)) throw new Error("File exists. Choose a different name.");
  const result = await CONFIG.ux.FilePicker.upload("data", dir, upload, {}, { notify: false });
  if (!result || !result.path) throw new Error("Upload unconfirmed. Inspect the destination.");
  return { path: pathOf(result.path), reference: result.path };
}
