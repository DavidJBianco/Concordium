import type { Doc } from "./documents.js";
import type { SessionCommand } from "../shared/session.js";

type Data = Record<string, unknown>;
type Option = { value: string; label: string; disabled?: boolean };
type Uses = { value: number; max: number; spent: number; recovery: { period: string; type: string; formula: string }[] };
type Slot = { value: number; max: number; level: number; type: string };
type Model = { toObject?(source?: boolean): Data };
interface ActivitySave {
  ability?: Set<string> | string[] | string;
  dc?: { value?: number; calculation?: string; formula?: string };
  bonus?: string;
  visible?: boolean;
}
export interface AttackRoll {
  total: number;
  formula?: string;
  d20?: { results: { result: number; active?: boolean; discarded?: boolean }[] };
  isCritical?: boolean; isFumble?: boolean; hasAdvantage?: boolean; hasDisadvantage?: boolean;
  options?: { attackMode?: string };
  parent?: { uuid: string; system?: { evaluatedTargets?: { token: string; ac: number | null; isMiss: boolean }[] } };
}
export interface Activity {
  id: string; name: string; type: string; canUse: boolean; canScale: boolean;
  requiresSpellSlot: boolean; requiresConcentration: boolean; uses?: Uses;
  labels?: Data; activation?: Data; duration?: Data; range?: Data;
  isLike?(type: string): boolean;
  ability?: string | null; save?: ActivitySave;
  damage?: { onSave?: string };
  effects?: { _id?: string; uuid?: string; onSave?: boolean }[];
  consumption: { spellSlot?: boolean; scaling?: { allowed: boolean }; targets: unknown[] };
  target?: { template?: { type?: string } };
  use(config: Data, dialog: Data, message: Data): Promise<{ message?: { id: string; uuid: string } } | undefined>;
  rollAttack?(config: Data, dialog: Data, message: Data): Promise<AttackRoll[] | null>;
}
interface Effect extends Model {
  uuid: string; name: string; origin?: string; disabled: boolean; isSuppressed: boolean; duration?: Data;
  statuses?: Set<string>; changes?: unknown[];
}
export interface SheetItem extends Doc {
  type: string; effects?: Iterable<Effect>;
  system: Model & { quantity?: number; equipped?: boolean; prepared?: number; method?: string; level?: number;
    properties?: Set<string>; uses?: Uses; range?: Data; duration?: Data; activation?: Data;
    activities?: { contents: Activity[] }; attackModes?: Option[]; ammunitionOptions?: Option[]; masteryOptions?: Option[] };
  getFlag?(scope: string, key: string): unknown;
  use(config: Data, dialog: Data, message: Data): Promise<unknown>;
}
export interface SheetActor extends Doc {
  items: { contents: SheetItem[] };
  statuses?: Set<string>; effects?: Iterable<Effect>; allApplicableEffects?(): Iterable<Effect>;
  concentration?: { effects: Set<Effect> };
  system: Model & { spells?: Record<string, Slot>; traits?: Data; resources?: Data; abilities?: Data; skills?: Data };
}
function uses(u?: Uses) {
  if (!u?.max && !u?.spent && !u?.recovery?.length) return;
  return { value: u.value, max: u.max, spent: u.spent,
    recovery: u.recovery?.map(({ period, type, formula }) => ({ period, type, formula })) };
}
function options(list?: Option[]) {
  return list?.length ? list.map(({ value, label, disabled }) => ({ value, label, disabled })) : undefined;
}
function saveDetails(a: Activity) {
  // The localized save label can name the caster's ability. D&D5e builds its
  // actual roll buttons from save.ability and the prepared save.dc.value.
  if (a.type !== "save" && !a.isLike?.("save")) return;
  const { ability, dc, bonus, visible } = a.save ?? {};
  const choices = typeof ability === "string" ? [ability] : Array.from(ability ?? []);
  const { calculation, value } = dc ?? {};
  const formula = calculation === "";
  // For a fixed or formula DC, the native ability getter can return the first
  // defender choice. Only report a source ability for ability-based DCs.
  const dcAbility = calculation === "spellcasting" ? a.ability
    : calculation && calculation === a.ability ? calculation : null;
  return {
    abilities: choices.filter(Boolean),
    dc: Number.isFinite(value) ? value : null,
    dcCalculation: formula ? "formula" : calculation ?? null,
    dcAbility: dcAbility ?? null,
    ...(formula && { dcFormula: dc?.formula ?? null }),
    ...(bonus && { rollBonus: bonus }),
    ...(visible === false && { visible: false }),
    damageOnSuccess: a.damage?.onSave ?? null,
    ...(a.effects?.length && { effects: a.effects.map(e => ({
      id: e._id, uuid: e.uuid, onSave: e.onSave ?? null
    })) })
  };
}
function activityRange(item: SheetItem, activity: Activity) {
  const range = activity.range;
  const weapon = item.system.range;
  if (item.type !== "weapon" || activity.type !== "attack" || !weapon || range?.override) return range;
  // D&D5e replaces the inherited activity value and its labels with maximum
  // targeting distance. The prepared weapon retains normal range and reach.
  const { value, long, reach, units } = weapon;
  return { value: value ?? reach ?? null, normal: value ?? null, long: long ?? null,
    reach: reach ?? null, units: units ?? range?.units, override: false };
}

export function inventoryItem(item: SheetItem, dnd = false) {
  const s = item.system;
  return { uuid: item.uuid, name: item.name, type: item.type, quantity: s.quantity ?? null, equipped: s.equipped ?? null,
    ...(dnd && { uses: uses(s.uses), properties: s.properties ? [...s.properties] : undefined,
      attackModes: options(s.attackModes), ammunition: options(s.ammunitionOptions),
      activities: s.activities?.contents.map(a => ({
        id: a.id, name: a.name, type: a.type, canUse: a.canUse, uses: uses(a.uses),
        activation: a.activation, range: activityRange(item, a), duration: a.duration,
        concentration: a.requiresConcentration, consumesSlot: !!(a.requiresSpellSlot && a.consumption.spellSlot),
        toHit: a.labels?.toHit, damage: a.labels?.damages, save: saveDetails(a)
      })) }) };
}
function effects(list: Iterable<Effect>, full: boolean) {
  return Array.from(list, e => ({ uuid: e.uuid, name: e.name, origin: e.origin, disabled: e.disabled,
    suppressed: e.isSuppressed, statuses: [...e.statuses ?? []], duration: e.duration,
    ...(full && { changes: e.changes, system: e.toObject?.(false).system }) }));
}
function trait(value: unknown) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, v instanceof Set ? [...v] : v]));
}
function actorEffects(actor: SheetActor, full = false) {
  return effects(actor.allApplicableEffects?.() ?? actor.effects ?? [], full);
}
export function combatDetails(actor: SheetActor) {
  const { spells, traits, resources } = actor.system;
  return {
    spellSlots: Object.fromEntries(Object.entries(spells ?? {}).map(([key, s]) =>
      [key, { value: s.value, max: s.max, level: s.level, type: s.type }])),
    defenses: { resistances: trait(traits?.dr), immunities: trait(traits?.di), vulnerabilities: trait(traits?.dv), conditionImmunities: trait(traits?.ci) },
    resources, effects: actorEffects(actor), statuses: [...actor.statuses ?? []],
    concentration: Array.from(actor.concentration?.effects ?? [], e => e.uuid)
  };
}
export function ownedItem(actor: SheetActor, uuid: string) {
  const item = actor.items.contents.find(i => i.uuid === uuid);
  if (!item) throw new Error("Inspect this subject and choose an item from its inventory.");
  return item;
}
// Keep system data and effect changes separate from document flags, permissions and client state.
export function sheetDetail(actor: SheetActor, subjectUuid: string, command: Extract<SessionCommand, { action: "inspect_actor" }>) {
  const { detail, offset = 0, itemUuid } = command;
  const item = itemUuid ? ownedItem(actor, itemUuid) : undefined;
  const doc = item ?? actor;
  const data = detail === "effects" ? actorEffects(actor, true) : {
    name: doc.name, source: doc.toObject().system, prepared: doc.system.toObject?.(false),
    ...(item && { effects: effects(item.effects ?? [], true) })
  };
  const json = JSON.stringify(data, (_, v) => v instanceof Set ? [...v] : v);
  if (offset > json.length) throw new Error("Detail offset exceeds the sheet length.");
  const end = Math.min(offset + 24000, json.length);
  return { subjectUuid, actorUuid: actor.uuid, detail, itemUuid, offset, length: json.length, nextOffset: end < json.length ? end : null,
    ...(offset || end < json.length ? { json: json.slice(offset, end) } : { data: JSON.parse(json) }) };
}
