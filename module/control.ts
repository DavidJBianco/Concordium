export type ConnectionState = "off" | "waiting" | "offline" | "connected";

const labels = {
  off: "Concordium disconnected · Click to connect",
  waiting: "Waiting for Concordium · Click to stop trying",
  offline: "Foundry disconnected · Concordium is waiting for the game · Click to disconnect",
  connected: "Concordium connected · Click to disconnect"
};

const colors = { off: "", waiting: "#ffb454", offline: "#ffb454", connected: "#66e5a3" };

// Use the companion's small menu bar mark. Fill the anvil only after confirmation.
export function updateControl(button: HTMLButtonElement, state: ConnectionState) {
  button.setAttribute("aria-label", labels[state]);
  button.setAttribute("aria-pressed", String(state !== "off"));
  button.style.color = colors[state];
  button.querySelector(".progress-ring")!.setAttribute("visibility", state === "waiting" || state === "offline" ? "visible" : "hidden");
  button.querySelector(".anvil")!.setAttribute("fill", state === "connected" ? "currentColor" : "none");
}

// A layer button would switch the canvas tool. Give this toggle its own action
// alongside the layers, including when Foundry renders only part of the controls.
export function renderControl(root: HTMLElement, gm: boolean, toggle: () => void) {
  const layers = root.querySelector("#scene-controls-layers");
  if (!layers) return;
  const existing = layers.querySelector("#concordium-control");
  if (!gm) {
    existing?.remove();
    return;
  }
  const current = existing?.querySelector("button");
  if (current) return current;
  const item = document.createElement("li");
  item.id = "concordium-control";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "control ui-control";
  button.dataset.tooltip = "";
  button.innerHTML = `
    <svg aria-hidden="true" width="28" height="28" viewBox="-5 -5 28 28"
         stroke="currentColor" stroke-linejoin="round" fill="none" style="pointer-events:none">
      <circle class="progress-ring" cx="9" cy="9" r="13" stroke-width="1.6"
              stroke-dasharray="56 26" stroke-linecap="round" fill="none"/>
      <path d="M9.5 .5 13.5 2.8V6.7L9.5 9 5.5 6.7V2.8Z M5.5 2.8H13.5L9.5 9Z"/>
      <path class="anvil" stroke-width="1.2" d="M1 10.7H6V10H17V11.3Q11 13.1 13.5 16L14.1 17.4H5L5.6 16Q8.1 13.5 4.5 13Q2 12.5 1 10.7Z"/>
    </svg>`;
  button.addEventListener("click", toggle);
  item.append(button);
  layers.append(item);
  return button;
}
