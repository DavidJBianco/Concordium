import { licenseText, protocol, version, buildNumber, moduleVersion } from "./build-info.js";

declare const game: {
  user: { isGM: boolean };
  settings: {
    registerMenu(module: string, key: string, config: object): void;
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

const versionDetails = `Concordium ${version} · Build ${buildNumber}<br>Module ${moduleVersion} · Bridge protocol ${protocol}`;

function createDialog(id: string) {
  if (!game.user.isGM || typeof document === "undefined") return;
  document.getElementById(id)?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = id;
  dialog.setAttribute("aria-labelledby", id + "-heading");
  dialog.style.cssText = "max-width:min(440px,90vw);padding:24px;border-radius:12px;background:linear-gradient(125deg,#101b35,#063b42);color:#f7f8fa;border:1px solid #69cbc2;line-height:1.5";
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  return dialog;
}

function showDialog(dialog: HTMLDialogElement) {
  document.body.append(dialog);
  dialog.showModal();
}

function about() {
  const dialog = createDialog("concordium-about");
  if (!dialog) return;
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="concordium-about-heading" style="color:#ffedbb;margin:0 0 12px">About Concordium</h2>
      <p>${versionDetails}</p>
      <p class="notice"></p>
      <details>
        <summary>View MIT License</summary>
        <pre></pre>
      </details>
      <button style="width:100%" autofocus>Close</button>
    </form>`;
  const notice = licenseText.match(/^Copyright \(c\) (.+)$/m)?.[1];
  dialog.querySelector(".notice")!.textContent = notice ? "© " + notice : "";
  dialog.querySelector("pre")!.textContent = licenseText;
  // Keep Space local to the disclosure. Foundry binds it to pausing the game.
  const summary = dialog.querySelector("summary")!;
  for (const type of ["keydown", "keyup"] as const) {
    summary.addEventListener(type, event => {
      if (event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      if (type === "keydown" && !event.repeat) summary.click();
    });
  }
  showDialog(dialog);
}

export function connectionHelp(reason?: string) {
  const dialog = createDialog("concordium-help");
  if (!dialog) return;
  dialog.innerHTML = `
    <form method="dialog">
      <strong style="color:#e6c385;letter-spacing:.13em">CONCORDIUM</strong>
      <h2 id="concordium-help-heading" style="color:inherit;margin:12px 0"></h2>
      <p class="detail"></p>
      <p>Open Concordium on the computer where you use Foundry. When you open a world as GM, the module requests pairing automatically. Check <b></b>, your world and GM in the companion, then enter the six digits. Paired browsers reconnect automatically. Look for the anvil at the bottom of the left toolbar. An orange ring means waiting. A solid green anvil means connected.</p>
      <p>Trusted AI clients can read campaign files and act with your GM permissions. Click the anvil to stop or try again. Change automatic connections in Game Settings → Concordium.</p>
      <p><a target="_blank" rel="noopener noreferrer" style="color:#f1cb83;text-decoration:underline">Setup and bridge updates ↗</a></p>
      <small>${versionDetails}</small>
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
  showDialog(dialog);
}

Hooks.once?.("init", () => {
  class SetupMenu extends foundry.applications.api.ApplicationV2 {
    render() { connectionHelp(); return this; }
  }
  game.settings.registerMenu("concordium", "setup", {
    name: "Concordium", label: "Setup and connection help", icon: "fa-solid fa-dice-d20",
    hint: "Set up the companion, connect a GM tab or check bridge updates.", type: SetupMenu, restricted: true
  });
  class AboutMenu extends foundry.applications.api.ApplicationV2 {
    render() { about(); return this; }
  }
  game.settings.registerMenu("concordium", "about", {
    name: "Version information", label: "About Concordium", icon: "fa-solid fa-circle-info",
    hint: "Check the installed module’s product version, build and bridge protocol.", type: AboutMenu, restricted: true
  });
});
