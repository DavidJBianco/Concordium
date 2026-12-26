import { lease } from "./adapters.js";
import type { PlayCommand } from "../shared/play.js";
import { resolve, type Doc } from "./documents.js";
type Data = Record<string, unknown>;
interface Scene extends Doc {
  active: boolean; navigation: boolean; tokens: { contents: TokenDoc[] };
  clone(data: Data, options: Data): Promise<Scene | undefined>;
}
interface TokenDoc extends Doc {
  hidden: boolean; actorLink: boolean; level: string; actor?: { uuid: string };
  movementHistory?: { cost: number; action: string }[];
}
export interface Token {
  id: string; document: TokenDoc; isInteractable: boolean;
  control(options: Data): boolean; release(): boolean;
}
declare const canvas: { ready: boolean; scene?: Scene; level?: Doc; tokens: {
  controlled: Token[]; active: boolean; get(id: string): Token | undefined; setTargets(ids: string[]): void;
} };
declare const game: { system: { id: string }; user: { targets: Set<Token> } };
declare const Hooks: { on(name: string, fn: (user: unknown) => void): number; off(name: string, id: number): void };
export function viewed(sceneUuid?: string) {
  if (!canvas.ready || !canvas.scene || (sceneUuid && canvas.scene.uuid !== sceneUuid))
    throw new Error("View the intended scene on the GM canvas first.");
  return canvas.scene;
}
function tokenInfo(t: Token) {
  const { uuid, name, hidden, actorLink, level } = t.document;
  return { uuid, name, hidden, actorLink, level };
}
function selectedInfo(t: Token) {
  const history = t.document.movementHistory;
  if (!history?.length) return tokenInfo(t);
  const cost = history.reduce((sum, point) => sum + point.cost, 0);
  return { ...tokenInfo(t), movement: { recordedCost: Number.isFinite(cost) ? cost : null,
    actions: [...new Set(history.map(point => point.action))] } };
}
function selection(sceneUuid?: string) {
  const scene = viewed(sceneUuid);
  return { sceneUuid: scene.uuid, levelId: canvas.level?.id, selected: canvas.tokens.controlled.map(selectedInfo),
    targeted: Array.from(game.user.targets, tokenInfo) };
}
export function onCanvas(uuid: string) {
  const token = canvas.tokens.get(uuid.split(".").at(-1)!);
  if (!token || token.document.uuid !== uuid) throw new Error("Token unavailable on the viewed canvas: " + uuid);
  return token;
}
export function same(a: Iterable<Token>, b: Token[]) {
  const tokens = new Set(a);
  return tokens.size === b.length && b.every(t => tokens.has(t));
}
function select(sceneUuid: string, kind: "selected" | "targeted", uuids: string[]) {
  viewed(sceneUuid);
  const next = uuids.map(onCanvas);
  if (kind === "targeted") canvas.tokens.setTargets(next.map(t => t.id));
  else {
    const prior = canvas.tokens.controlled;
    if (!canvas.tokens.active || next.some(t => !t.isInteractable && !prior.includes(t)))
      throw new Error("Activate the token layer and view the selected tokens’ level first.");
    for (const token of next) {
      if (!token.control({ releaseOthers: false, switchView: false })) {
        for (const added of canvas.tokens.controlled) if (!prior.includes(added)) added.release();
        throw new Error("Foundry refused token control. Inspect the GM selection.");
      }
    }
    for (const token of prior) if (!next.includes(token)) token.release();
  }
  const confirmed = same(kind === "targeted" ? game.user.targets : canvas.tokens.controlled, next);
  return { ...selection(sceneUuid), status: confirmed ? "confirmed" : "unknown" };
}

export async function withTargets(uuids: string[] | undefined, run: () => Promise<Data>) {
  const valid = lease();
  if (!uuids) return run();
  const scene = viewed();
  const previous = [...game.user.targets];
  const next = uuids.map(onCanvas);
  if (same(previous, next)) return run();
  let changed = false;
  let hook: number | undefined;
  let restoration = "skipped";
  let result: Data;
  try {
    canvas.tokens.setTargets(next.map(t => t.id));
    if (!same(game.user.targets, next)) throw new Error("Could not confirm temporary targets.");
    hook = Hooks.on("targetToken", user => { if (user === game.user) changed = true; });
    result = await run();
  } finally {
    if (hook !== undefined) Hooks.off("targetToken", hook);
    if (valid() && !changed && canvas.ready && scene === canvas.scene && same(game.user.targets, next)
        && previous.every(t => canvas.tokens.get(t.id) === t)) {
      try {
        canvas.tokens.setTargets(previous.map(t => t.id));
        restoration = same(game.user.targets, previous) ? "restored" : "unknown";
      } catch { restoration = "unknown"; }
    }
  }
  return { ...result, temporaryTargets: restoration };
}

export async function handlePlay(command: PlayCommand): Promise<{ data: Data }> {
  switch (command.action) {
    case "inspect_token_selection": return { data: selection(command.sceneUuid) };
    case "set_token_selection": return { data: select(command.sceneUuid, command.kind, command.tokenUuids) };
    case "clone_scene": {
      const source = resolve(command.sceneUuid) as Scene;
      if (source.documentName !== "Scene") throw new Error("Select a world scene.");
      try {
        const copy = await source.clone({ name: command.name, active: false, navigation: false },
          { save: true, addSource: true, renderSheet: false });
        if (copy && copy.uuid !== source.uuid && resolve(copy.uuid) === copy) {
          return { data: { uuid: copy.uuid, name: copy.name, sourceUuid: source.uuid, active: copy.active, navigation: copy.navigation,
            tokens: copy.tokens.contents.map(({ uuid, name, actorLink }) => ({ uuid, name, actorLink })) } };
        }
      } catch (error) {
        return { data: { status: "unknown", message: "Inspect scenes before retrying.", reason: String(error) } };
      }
      return { data: { status: "unknown", message: "No confirmed copy. Inspect scenes before retrying." } };
    }
  }
}
