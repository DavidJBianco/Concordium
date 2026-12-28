import type { ReportIssue } from "../../module/adapters.js";
import { actorEffects, type Effect } from "../../module/sheet.js";
import type { Doc } from "../../module/documents.js";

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
export interface ActivityUse {
  message?: { id: string; uuid: string; system?: {targets?: {token:string; actor:string}[]}; getFlag?(scope:string, key:string):unknown };
  templates?: import("../../module/area.js").TemplateRegion[];
}
export interface Activity {
  uuid?: string;
  activity?: { id?: string };
  id: string; name: string; type: string; canUse: boolean; canScale: boolean;
  requiresSpellSlot: boolean; requiresConcentration: boolean; uses?: Uses;
  labels?: Data; activation?: Data; duration?: Data; range?: Data;
  isLike?(type: string): boolean;
  ability?: string | null; save?: ActivitySave;
  damage?: { onSave?: string };
  roll?: { formula?: string };
  effects?: { _id?: string; uuid?: string; onSave?: boolean }[];
  consumption: { spellSlot?: boolean; scaling?: { allowed: boolean }; targets: unknown[] };
  target?: { template?: { type?: string } };
  use(config: Data, dialog: Data, message: Data): Promise<ActivityUse | undefined>;
  rollAttack?(config: Data, dialog: Data, message: Data): Promise<AttackRoll[] | null>;
}
export interface SheetItem extends Doc {
  _stats?: { compendiumSource?: string };
  type: string; effects?: Iterable<Effect>;
  system: Model & { identifier?: string; school?: string; source?: {rules?: string}; quantity?: number; equipped?: boolean; prepared?: number; method?: string; level?: number;
    properties?: Set<string>; uses?: Uses; range?: Data; duration?: Data; activation?: Data;
    activities?: { contents: Activity[] }; attackModes?: Option[]; ammunitionOptions?: Option[]; masteryOptions?: Option[] };
  getFlag?(scope: string, key: string): unknown;
  use(config: Data, dialog: Data, message: Data): Promise<unknown>;
}
export interface SheetActor extends Doc {
  items: { contents: SheetItem[] };
  statuses?: Set<string>; effects?: Iterable<Effect>; allApplicableEffects?(): Iterable<Effect>;
  concentration?: { effects: Set<Effect> };
  system: Model & { source?: {rules?: string}; spells?: Record<string, Slot>; traits?: Data; resources?: Data; abilities?: Data; skills?: Data };
}
function uses(u?: Uses) {
  if (!u?.max && !u?.spent && !u?.recovery?.length) return;
  return { value: u.value, max: u.max, spent: u.spent,
    recovery: u.recovery?.map(({ period, type, formula }) => ({ period, type, formula })) };
}
function options(list?: Option[]) {
  return list?.length ? list.map(({ value, label, disabled }) => ({ value, label, disabled })) : undefined;
}
export function behavesAs(a: Activity, kind: string) {
  return a.type === kind || a.isLike?.(kind) === true;
}
export function saveDetails(a: Activity) {
  // The localized save label can name the caster's ability. D&D5e builds its
  // actual roll buttons from save.ability and the prepared save.dc.value.
  if (!behavesAs(a, "save")) return;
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

// Forward activities retain their own activation and costs. The referenced
// activity supplies mechanics. Never read inherited duration getters on a forward.
export function describeActivity(item: SheetItem, source: Activity, index: number, report?: ReportIssue) {
  let id: string | undefined, type: string | undefined;
  const fail = (code: Parameters<ReportIssue>[1]) => {
    report?.("activities", code, index);
    return { id, type, requiresNative: true, interpretation: code };
  };
  try {
    id = source.id;
    type = source.type;
    let a = source;
    const seen = new Set<string>();
    while (a.type === "forward") {
      if (seen.has(a.id)) return fail("cyclic_reference");
      seen.add(a.id);
      const link = a.activity?.id;
      const next = link && item.system.activities?.contents.find(candidate => candidate.id === link);
      if (!next) return fail("missing_reference");
      a = next;
    }
    const forwarded = source !== a;
    return {
      id, name: source.name, type, canUse: source.canUse, uses: uses(source.uses),
      ...(forwarded && { forwardsTo: source.activity!.id, effectiveActivityId: a.id, effectiveType: a.type,
        requiresNative: true, resourceTargets: source.consumption.targets.length }),
      activation: source.activation, range: activityRange(item, a), duration: a.duration,
      concentration: a.requiresConcentration, consumesSlot: !forwarded && !!(a.requiresSpellSlot && a.consumption.spellSlot),
      toHit: a.labels?.toHit, damage: a.labels?.damages, save: saveDetails(a)
    };
  } catch {
    return fail("unreadable");
  }
}

export function inventoryItem(item: SheetItem, dnd = false, report?: ReportIssue) {
  const s = item.system;
  return { rules: s.source?.rules ?? null, quantity: s.quantity ?? null, equipped: s.equipped ?? null,
    ...(dnd && { uses: uses(s.uses), properties: s.properties ? [...s.properties] : undefined,
      attackModes: options(s.attackModes), ammunition: options(s.ammunitionOptions),
      activities: s.activities?.contents.map((a, i) => describeActivity(item, a, i, report)) }) };
}
function trait(value: unknown) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, v instanceof Set ? [...v] : v]));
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

// Read prepared traits, including changes from active effects, at each decision.
export function holdPersonTarget(actor: unknown) {
  const { system } = actor as { system?: {
    details?: { type?: { value?: string } };
    traits?: { ci?: { value?: Set<string> } };
  } };
  const creatureType = system?.details?.type?.value || null;
  const paralysisImmune = system?.traits?.ci?.value?.has("paralyzed") ?? false;
  return { creatureType, paralysisImmune };
}
