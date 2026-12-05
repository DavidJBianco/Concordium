import { resolve, type Doc } from "./documents.js";
import { actorFor, exclusive } from "./session.js";
import { searchCampaign } from "./campaign-search.js";
import { sceneMap } from "./scene-map.js";
import { previewUpdates, usePreview } from "./update-preview.js";
import type { CampaignCommand } from "../shared/campaign.js";

interface BattleActor extends Doc {
  statuses: Set<string>;
  system: { attributes?: { hp?: { value: number; max: number; temp?: number } } };
  concentration?: { items: Set<Doc>; effects: Set<Doc> };
  toggleStatusEffect(id: string, options: { active: boolean }): Promise<unknown>;
  applyDamage(damage: { value: number; type: string; properties: Set<string> }[]): Promise<unknown>;
}
interface Participant extends Doc { actor: BattleActor | null; token: Doc | null; initiative: number | null; hidden: boolean; defeated: boolean; parent: Battle }
interface Battle extends Doc { round: number; turn: number | null; turns: Participant[]; combatant?: Participant; setInitiative(id: string, n: number): Promise<void> }
interface Sound extends Doc { playing: boolean; parent: Playlist }
interface Playlist extends Doc {
  playing: boolean; sounds: { contents: Sound[] }; playSound(s: Sound): Promise<unknown>; stopSound(s: Sound): Promise<unknown>;
  playAll(): Promise<unknown>; stopAll(): Promise<unknown>
}
interface Scene extends Doc {
  active: boolean; levels: { get(id: string): Doc | undefined };
  activate(options: object): Promise<Scene>; view(options: object): Promise<unknown>
}
declare const CONFIG: { statusEffects: { id: string; name?: string }[]; DND5E: { damageTypes: Record<string, unknown>; healingTypes: Record<string, unknown> } };
declare const game: { system: { id: string }; combats: { get(id: string): Battle | undefined }; i18n: { localize(key: string): string } };
declare const Hooks: { on(name: string, cb: () => void): unknown };
declare const canvas: { scene: Scene | null; level: Doc | null };
function hp(actor: BattleActor | null) {
  const h = actor?.system.attributes?.hp;
  return h ? { value: h.value, max: h.max, temp: h.temp ?? 0 } : null;
}
function combatState(battle: Battle) {
  return {
    round: battle.round, turn: battle.turn, current: battle.combatant?.uuid ?? null,
    roster: battle.turns.map(c => ({
      uuid: c.uuid, name: c.name, actorUuid: c.actor?.uuid ?? null, tokenUuid: c.token?.uuid ?? null,
      hp: hp(c.actor), statuses: [...c.actor?.statuses ?? []].sort(), initiative: c.initiative, hidden: c.hidden, defeated: c.defeated,
      concentrating: game.system.id === "dnd5e" && !!c.actor?.concentration?.effects.size,
      concentrationItems: [...c.actor?.concentration?.items ?? []].map(d => d.name)
    }))
  };
}
type State = ReturnType<typeof combatState>;
interface Event { time: number; uuid: string; field: string; before: unknown; after: unknown }
interface History { state: State; since: number; changes: Event[]; truncated: boolean }
const histories = new Map<string, History>();
let watching = false;
function record(id: string, state: State) {
  const prior = histories.get(id);
  if (!prior) { histories.set(id, { state, since: Date.now(), changes: [], truncated: false }); return; }
  if (prior.state.round !== state.round) { prior.changes = []; prior.since = Date.now(); prior.truncated = false; }
  const add = (uuid: string, field: string, before: unknown, after: unknown) => {
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    prior.changes.push({ time: Date.now(), uuid, field, before, after });
    if (prior.changes.length > 250) { prior.changes.shift(); prior.truncated = true; }
  };
  add("Combat." + id, "current", prior.state.current, state.current);
  const previous = new Map(prior.state.roster.map(r => [r.uuid, r]));
  for (const row of state.roster) {
    const old = previous.get(row.uuid);
    previous.delete(row.uuid);
    if (!old) { add(row.uuid, "participant", null, row.name); continue; }
    for (const key of Object.keys(row) as (keyof typeof row)[]) add(row.uuid, key, old[key], row[key]);
  }
  for (const row of previous.values()) add(row.uuid, "participant", row.name, null);
  prior.state = state;
}
function watch() {
  if (watching) return;
  const observe = () => {
    for (const id of histories.keys()) {
      const battle = game.combats.get(id);
      if (battle) record(id, combatState(battle)); else histories.delete(id);
    }
  };
  for (const type of ["Combat", "Combatant", "Actor", "ActorDelta", "Token", "ActiveEffect", "Item"]) {
    for (const event of ["update", "create", "delete"]) Hooks.on(event + type, observe);
  }
  watching = true;
}
export async function handleCampaign(command: CampaignCommand): Promise<{ data: Record<string, unknown> }> {
  switch (command.action) {
    case "search_campaign": return { data: searchCampaign(command) };
    case "preview_scene_map": return { data: await sceneMap(command) };
    case "preview_document_updates": return { data: previewUpdates(command) };
    case "use_update_preview": return { data: await usePreview(command) };
    case "inspect_encounter": {
      const doc = resolve(command.combatUuid);
      if (doc.documentName !== "Combat") throw new Error("Select a combat encounter.");
      watch();
      const state = combatState(doc as Battle);
      record(doc.id, state);
      const history = histories.get(doc.id)!;
      return {
        data: {
          combatUuid: doc.uuid, ...state, observedSince: history.since, changes: history.changes, truncated: history.truncated,
          conditions: CONFIG.statusEffects.map(s => ({ id: s.id, name: game.i18n.localize(s.name ?? s.id) })),
          ...(game.system.id === "dnd5e" && { damageTypes: Object.keys(CONFIG.DND5E.damageTypes), healingTypes: Object.keys(CONFIG.DND5E.healingTypes) })
        }
      };
    }
    case "set_initiative": {
      const doc = resolve(command.combatantUuid);
      if (doc.documentName !== "Combatant") throw new Error("Select a combatant.");
      const c = doc as Participant;
      await c.parent.setInitiative(c.id, command.initiative);
      if (c.initiative !== command.initiative) throw new Error("Foundry did not confirm the initiative.");
      return { data: { uuid: c.uuid, initiative: c.initiative, order: c.parent.turns.map(t => t.uuid) } };
    }
    case "set_condition": {
      const actor = actorFor(command.subjectUuid) as unknown as BattleActor;
      if (!CONFIG.statusEffects.some(s => s.id === command.condition)) throw new Error("Unknown status effect.");
      await actor.toggleStatusEffect(command.condition, { active: command.active });
      if (actor.statuses.has(command.condition) !== command.active) throw new Error("Foundry did not confirm the requested condition.");
      return { data: { subjectUuid: command.subjectUuid, statuses: [...actor.statuses] } };
    }
    case "apply_actor_damage": {
      if (game.system.id !== "dnd5e") throw new Error("Requires D&D5e.");
      if (![CONFIG.DND5E.damageTypes, CONFIG.DND5E.healingTypes].some(types => Object.hasOwn(types, command.type))) throw new Error("Unknown D&D5e damage or healing type.");
      const actor = actorFor(command.subjectUuid) as unknown as BattleActor;
      return exclusive(actor.uuid, async () => {
        const before = hp(actor);
        if (!before) throw new Error("This actor has no HP.");
        await actor.applyDamage([{ value: command.amount, type: command.type, properties: new Set(command.properties) }]);
        return { data: { subjectUuid: command.subjectUuid, before, after: hp(actorFor(command.subjectUuid) as unknown as BattleActor) } };
      });
    }
    case "switch_scene": {
      const doc = resolve(command.sceneUuid);
      if (doc.documentName !== "Scene") throw new Error("Select a scene.");
      const scene = doc as Scene;
      if (command.levelId && !scene.levels.get(command.levelId)) throw new Error("Unknown level for this scene.");
      const options = command.levelId ? { level: command.levelId } : {};
      if (command.operation === "view") {
        await scene.view(options);
        if (canvas.scene?.uuid !== scene.uuid || (command.levelId && canvas.level?.id !== command.levelId)) throw new Error("Foundry did not switch the GM view.");
      } else {
        await scene.activate({ viewOptions: options, pullUsers: true });
        if (!scene.active) throw new Error("Foundry did not confirm scene activation.");
      }
      return { data: { sceneUuid: scene.uuid, operation: command.operation, active: scene.active, requestedLevel: command.levelId ?? null } };
    }
    case "control_playlist": {
      const doc = resolve(command.playlistUuid);
      if (doc.documentName !== "Playlist") throw new Error("Select a world playlist.");
      const list = doc as Playlist;
      const sound = command.soundUuid ? list.sounds.contents.find(s => s.uuid === command.soundUuid) : undefined;
      if (command.soundUuid && !sound) throw new Error("Select a sound in the given playlist.");
      if (sound && command.operation === "play") await list.playSound(sound);
      else if (sound) await list.stopSound(sound);
      else if (command.operation === "play") await list.playAll();
      else await list.stopAll();
      return { data: { playlistUuid: list.uuid, playing: list.playing, sounds: list.sounds.contents.map(s => ({ uuid: s.uuid, name: s.name, playing: s.playing })) } };
    }
  }
}
