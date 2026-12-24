import { protocol, version, buildNumber, moduleVersion } from "./build-info.js";

declare const game: {
  user: { isGM: boolean };
  settings: {
    register(module: string, key: string, config: object): void;
    registerMenu(module: string, key: string, config: object): void;
    get(module: string, key: string): boolean;
    set(module: string, key: string, value: boolean): Promise<unknown>;
  };
};
declare const Hooks: { once?(event: string, callback: () => void): void };
declare const foundry: { applications: { api: { ApplicationV2: new () => object } } };

let pair: (() => void) | undefined;
let allowed = () => game.user.isGM;
export function setupPairing(start: () => void, canPair: () => boolean) {
  pair = start;
  allowed = canPair;
}
export function connectionHelp(reason?: string) {
  if (!game.user.isGM || typeof document === "undefined") return;
  document.getElementById("concordium-help")?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = "concordium-help";
  dialog.setAttribute("aria-labelledby", "concordium-heading");
  dialog.style.cssText = "max-width:min(440px,90vw);padding:24px;border-radius:12px;background:#192830;color:#f7f2e7;border:1px solid #b69d67;line-height:1.5";
  dialog.innerHTML = `
    <form method="dialog">
      <strong style="color:#e6c385;letter-spacing:.13em">CONCORDIUM</strong>
      <h2 id="concordium-heading" style="color:inherit;margin:12px 0"></h2>
      <p class="detail"></p>
      <p>Open Concordium on the computer where you use Foundry. Save <b></b> as your Foundry address. Pair this browser once for each world and GM. It reconnects automatically. Look for the anvil at the bottom of the left toolbar. An orange ring means waiting. A solid green anvil means connected.</p>
      <p>Trusted AI clients can read campaign files and act with your GM permissions. Click the anvil to stop or try again. Change automatic connections in Game Settings → Concordium.</p>
      <p><a target="_blank" rel="noopener noreferrer" style="color:#f1cb83;text-decoration:underline">Setup and bridge updates ↗</a></p>
      <small>Concordium ${version} · Build ${buildNumber}<br>Module ${moduleVersion} · Bridge protocol ${protocol}</small>
      <button type="button" class="pair">Pair this browser</button>\n      <button style="margin-top:16px;width:100%" autofocus>Close</button>
    </form>`;
  if (!allowed()) {
    dialog.querySelector<HTMLButtonElement>(".pair")!.hidden = true;
    reason = "Ask a full GM to enable your account in Access & Permissions.";
  }
  dialog.querySelector<HTMLButtonElement>(".pair")!.onclick = () => { dialog.close(); pair?.(); };
  dialog.querySelector("h2")!.textContent = reason ? "Connection help" : "Connect your GM session";
  dialog.querySelector(".detail")!.textContent = reason ?? "You’ll need the Concordium companion app.";
  dialog.querySelector("b")!.textContent = location.origin;
  dialog.querySelector("a")!.href = new URL("./setup.html", import.meta.url).href;
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

Hooks.once?.("init", () => {
  game.settings.register("concordium", "welcomed", { scope: "client", config: false, type: Boolean, default: false });
  class SetupMenu extends foundry.applications.api.ApplicationV2 {
    render() { connectionHelp(); return this; }
  }
  game.settings.registerMenu("concordium", "setup", {
    name: "Concordium", label: "Setup and connection help", icon: "fa-solid fa-dice-d20",
    hint: "Set up the companion, connect a GM tab or check bridge updates.", type: SetupMenu, restricted: true
  });
});
Hooks.once?.("ready", async () => {
  if (!allowed() || game.settings.get("concordium", "welcomed")) return;
  connectionHelp();
  await game.settings.set("concordium", "welcomed", true);
});
