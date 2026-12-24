import { discoverStorage, selectedBucket, verifyFolder, uploadDefault, StorageProblem, type FoundryFiles, type NativePicker } from "./native-storage.js";
import { environment } from "./build-info.js";
import type { SharedLibrary } from "../shared/storage.js";

type Device = { id: string; lastSeen: string };
type User = {
  id: string; name: string; isGM: boolean; role: number; active: boolean;
  getFlag(scope: string, key: string): Device[] | undefined;
  setFlag(scope: string, key: string, value: Device[]): Promise<unknown>;
};
type Rules = { enabled?: Record<string, boolean>; revoked?: string[] };
declare const CONFIG: { ux: { FilePicker: NativePicker } };
declare const game: {
  data: { files?: FoundryFiles };
  world: { id: string }; user: User; users: Iterable<User>;
  settings: {
    register(scope: string, key: string, options: object): void;
    registerMenu(scope: string, key: string, options: object): void;
    get(scope: string, key: string): unknown;
    set(scope: string, key: string, value: unknown): Promise<unknown>;
  }
};
declare const CONST: { USER_ROLES: { GAMEMASTER: number; ASSISTANT: number } };
declare const Hooks: { on(event: string, callback: () => void): void };
declare const foundry: { applications: { api: { ApplicationV2: new () => object } } };
const rules = () => game.settings.get("concordium", "access") as Rules;
export const library = () => game.settings.get("concordium", "library") as SharedLibrary;
export const full = (u = game.user) => u?.isGM && u.role === CONST.USER_ROLES.GAMEMASTER;
export function permitted(u = game.user, id?: string) {
  if (!u?.isGM || !(full(u) || u.role === CONST.USER_ROLES.ASSISTANT)) return false;
  const policy = rules();
  return (policy.enabled?.[u.id] ?? full(u)) && !(id && policy.revoked?.includes(id));
}

export type Pair = { id: string; secret: string };
export function pairKey() {
  return JSON.stringify(["concordium-pair", environment, game.world.id, game.user.id]);
}
function browserPair(): Pair | undefined {
  try {
    const pair = JSON.parse(localStorage.getItem(pairKey()) ?? "null");
    if (pair?.secret && pair.id) return pair;
  } catch { /* Browser storage may be disabled. */ }
}
export function canConnect() {
  // A revoked browser must not silently acquire a fresh device ID.
  return permitted(game.user, browserPair()?.id);
}
export function saved(): Pair | undefined {
  const pair = browserPair();
  if (pair && permitted(game.user, pair.id)) return pair;
}
function devices(u: User) {
  const list = u.getFlag("concordium", "devices");
  return Array.isArray(list) ? list : [];
}
export async function recordDevice(id: string) {
  const previous = devices(game.user).filter(d => d.id !== id && !rules().revoked?.includes(d.id));
  await game.user.setFlag("concordium", "devices", [...previous, { id, lastSeen: new Date().toISOString() }]);
}

function panel(title: string) {
  const dialog = document.createElement("dialog");
  dialog.style.cssText = "width:min(520px,92vw);padding:22px;border-radius:12px;background:#192830;color:#f7f2e7;border:1px solid #b69d67;line-height:1.5";
  const heading = document.createElement("h2");
  heading.textContent = title;
  heading.style.color = "inherit";
  dialog.append(heading);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
export function showCode(code: string, cancel: () => void) {
  const d = panel("Pair with Concordium");
  d.id = "concordium-code";
  d.innerHTML += '<p>Check the site, world and GM in Concordium. Enter this code in the companion within five minutes.</p><strong style="font-size:2em;letter-spacing:0.2em"></strong><p>Keep this code private. Paired apps can act as you in this world.</p><button>Cancel</button>';
  d.querySelector("strong")!.textContent = code;
  d.querySelector("button")!.onclick = () => d.close();
  d.addEventListener("close", cancel);
  return () => { d.removeEventListener("close", cancel); d.close(); };
}

function accessPanel() {
  if (!full()) return;
  const d = panel("Access & Permissions");
  d.innerHTML += "<p>Choose who can pair in this world. Only full GMs can change these settings. Turning off access also revokes saved browsers.</p>";
  const original = rules();
  const next = structuredClone(original);
  const revoked = new Set(next.revoked);
  const enabled = next.enabled ??= {};
  for (const user of game.users) {
    if (!user.isGM) continue;
    const row = document.createElement("p");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = permitted(user);
    check.setAttribute("aria-label", "Allow " + user.name);
    check.onchange = () => {
      // Re-enabling a full GM must not grant Assistant GM access after a demotion.
      if (check.checked && full(user)) delete enabled[user.id];
      else enabled[user.id] = check.checked;
    };
    row.append(check, user.name + (full(user) ? " · GM" : " · Assistant GM") + (user.active ? " · Online" : ""));
    d.append(row);
    for (const device of devices(user)) {
      if (revoked.has(device.id)) continue;
      const line = document.createElement("p");
      const revoke = document.createElement("input");
      revoke.type = "checkbox";
      revoke.setAttribute("aria-label", "Revoke browser " + device.id.slice(0, 8));
      revoke.onchange = () => { if (revoke.checked) revoked.add(device.id); else revoked.delete(device.id); };
      line.append(revoke, "Revoke browser " + device.id.slice(0, 8) + " · Last connected " + new Date(device.lastSeen).toLocaleString());
      d.append(line);
    }
  }
  actions(d, async () => {
    if (!full() || JSON.stringify(original) !== JSON.stringify(rules())) throw Error();
    for (const u of game.users) if (enabled[u.id] === false)
      for (const device of devices(u)) revoked.add(device.id);
    await game.settings.set("concordium", "access", { enabled, revoked: [...revoked] });
  });
}
function actions(d: HTMLDialogElement, save: () => Promise<void>) {
  const error = document.createElement("p");
  error.style.color = "#ff9980";
  const submit = document.createElement("button"), cancel = document.createElement("button");
  submit.textContent = "Save";
  cancel.textContent = "Cancel";
  cancel.onclick = () => d.close();
  error.setAttribute("role", "alert");
  submit.onclick = async () => {
    error.textContent = "";
    submit.disabled = true;
    try { await save(); d.close(); }
    catch (e) { error.textContent = e instanceof StorageProblem ? e.message : "Couldn’t save. Check the details and reopen settings if they changed."; }
    finally { submit.disabled = false; }
  };
  const buttons = document.createElement("div");
  buttons.style.cssText = "display:flex; gap:8px; justify-content:end";
  buttons.append(cancel, submit);
  d.append(error, buttons);
  return submit;
}

function storagePanel() {
  if (!full()) return;
  const d = panel("Campaign Storage");
  const initial = library();
  const saved = initial.provider === "s3" ? initial : undefined;
  d.id = "concordium-storage";
  d.insertAdjacentHTML("beforeend", `
    <p>All GMs share this library. Changing it reconnects GMs and leaves existing files in place.</p>
    <label>Asset library<select name="library">
      <option value="filepicker">Foundry files</option><option value="s3">S3 in Foundry</option>
    </select></label>
    <section>
      <p role="status"></p>
      <button type="button" name="retry">Try again</button>
      <fieldset>
        <label>Bucket<select name="bucket"></select></label>
        <label>Service address<input name="endpoint" readonly></label>
        <label>Signing region<input name="region" placeholder="Region from your storage provider"></label>
        <label>Folder in bucket (optional)<input name="prefix" placeholder="Leave blank for the whole bucket"></label>
        <p>Players need readable asset links. Anyone with a public link can open it, even for art in GM notes.</p>
        <p data-access role="note"></p>
        <details><summary>Advanced settings</summary>
          <label><input name="acl" type="checkbox"> Request public read on each new Concordium upload</label>
          <label>Public bucket address (optional)<input name="publicUrl" placeholder="https://…"></label>
          <label><input name="path" type="checkbox"> Put the bucket name in the address path</label>
        </details>
      </fieldset>
    </section>`);
  const choice = d.querySelector<HTMLSelectElement>('[name="library"]')!;
  const section = d.querySelector("section")!;
  const fields = d.querySelector("fieldset")!;
  const status = d.querySelector<HTMLElement>('[role="status"]')!;
  const retry = d.querySelector<HTMLButtonElement>('[name="retry"]')!;
  const bucket = d.querySelector<HTMLSelectElement>('[name="bucket"]')!;
  const input = (name: string) => d.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
  const endpoint = input("endpoint"), region = input("region"), prefix = input("prefix");
  const publicUrl = input("publicUrl"), path = input("path"), acl = input("acl");
  choice.value = initial.provider;
  let discovery: Awaited<ReturnType<typeof discoverStorage>> | undefined;
  let loading = false;
  function explainAccess() {
    const aws = discovery && !uploadDefault(discovery.endpoint);
    d.querySelector<HTMLElement>("[data-access]")!.textContent = acl.checked
      ? "New uploads request public read. " + (aws ? "AWS buckets with ACLs disabled will reject these uploads." : "Existing files keep their permissions.")
      : "Using bucket policy. Players may be unable to load maps, tokens or audio unless the policy or delivery service allows public reads.";
  }
  acl.onchange = explainAccess;
  function selectBucket() {
    const current = saved?.bucket === bucket.value ? saved : undefined;
    region.value = current?.region ?? "";
    prefix.value = current?.prefix ?? "";
    publicUrl.value = current?.publicBaseUrl ?? "";
    path.checked = current?.forcePathStyle ?? false;
    acl.checked = uploadDefault(discovery!.endpoint, current);
    explainAccess();
    status.textContent = saved && !current ? "Current bucket: " + saved.bucket + ". Choose a replacement to switch." :
      current && (current.endpoint ?? "https://s3." + current.region + ".amazonaws.com").replace(/\/$/, "") !== discovery?.endpoint
        ? "Foundry’s service address has changed. Check it before saving." : "";
  }
  bucket.onchange = selectBucket;
  async function refresh() {
    section.hidden = choice.value !== "s3";
    fields.hidden = !discovery;
    submit.disabled = !section.hidden && !discovery;
    if (section.hidden || discovery || loading || !full()) return;
    loading = true;
    retry.hidden = true;
    status.textContent = "Looking for buckets in Foundry…";
    try {
      const found = await discoverStorage(game.data.files, CONFIG.ux.FilePicker);
      if (!d.open || !full()) return;
      discovery = found;
      endpoint.value = found.endpoint;
      bucket.replaceChildren(new Option("Choose a bucket", ""));
      for (const name of found.buckets) bucket.add(new Option(name, name));
      bucket.value = selectedBucket(found.buckets, saved?.bucket);
      selectBucket();
      fields.hidden = false;
      submit.disabled = false;
    } catch (e) {
      status.textContent = (saved ? "Saved bucket " + saved.bucket + " is unchanged. " : "") +
        (e instanceof StorageProblem ? e.message : "Can’t reach Foundry’s File Browser.");
      retry.hidden = false;
    } finally { loading = false; }
  }
  const submit = actions(d, async () => {
    function checkWorld() {
      if (!d.open || !full() || JSON.stringify(initial) !== JSON.stringify(library()))
        throw new StorageProblem("The world settings changed. Reopen Campaign Storage and try again.");
    }
    checkWorld();
    if (choice.value === "filepicker") {
      if (saved) await game.settings.set("concordium", "library", { provider: "filepicker" });
      return;
    }
    const name = bucket.value, area = region.value.trim(), folder = prefix.value.trim().replace(/\/$/, "");
    if (!discovery?.buckets.includes(name)) throw new StorageProblem("Choose a bucket.");
    if (!/^[a-z0-9-]+$/.test(area)) throw new StorageProblem("Enter the signing region from your provider.");
    if (folder && !/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(folder))
      throw new StorageProblem("Use letters, numbers, dashes or underscores in folder names. Separate folders with /.");
    let publicBaseUrl;
    if (publicUrl.value.trim()) {
      try {
        const u = new URL(publicUrl.value.trim());
        if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) throw Error();
        publicBaseUrl = u.href.replace(/\/$/, "");
      } catch { throw new StorageProblem("Enter a public HTTPS address without keys or extra parameters."); }
    }
    const value: SharedLibrary = {
      provider: "s3", bucket: name, region: area, prefix: folder, endpoint: discovery.endpoint,
      publicBaseUrl, forcePathStyle: path.checked, objectPublicRead: acl.checked
    };
    choice.disabled = fields.disabled = true;
    try {
      await verifyFolder(CONFIG.ux.FilePicker, name, folder);
      checkWorld();
      await game.settings.set("concordium", "library", value);
    } finally { choice.disabled = fields.disabled = false; }
  });
  choice.onchange = retry.onclick = refresh;
  void refresh();
}
export function registerWorld(check: () => void, changed: () => void) {
  const world = { scope: "world", type: Object, config: false };
  game.settings.register("concordium", "access", { ...world, default: {}, onChange: check });
  game.settings.register("concordium", "library", { ...world, default: { provider: "filepicker" }, onChange: changed });
  Hooks.on("updateUser", check);
  Hooks.on("deleteUser", check);
  for (const [key, label, open] of [["permissions", "Access & Permissions", accessPanel],
    ["storage", "Campaign Storage", storagePanel]] as const) {
    class Menu extends foundry.applications.api.ApplicationV2 {
      render() { open(); return this; }
    }
    game.settings.registerMenu("concordium", key, { name: label, label, icon: "fa-solid fa-shield",
      restricted: true, type: Menu });
  }
}
