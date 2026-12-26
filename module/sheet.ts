import type { Doc } from "./documents.js";
import type { SessionCommand } from "../shared/session.js";

type Data = Record<string, unknown>;
type Model = { toObject?(source?: boolean): Data };
export interface Effect extends Model {
  uuid: string; name: string; origin?: string; disabled: boolean; isSuppressed: boolean; duration?: Data;
  statuses?: Set<string>; changes?: unknown[];
}
export interface SheetItem extends Doc {
  type: string; effects?: Iterable<Effect>;
  system: Model;
}
export interface SheetActor extends Doc {
  items: { contents: SheetItem[] };
  statuses?: Set<string>; effects?: Iterable<Effect>; allApplicableEffects?(): Iterable<Effect>;
  system: Model;
}
function effects(list: Iterable<Effect>, full: boolean) {
  return Array.from(list, e => ({ uuid: e.uuid, name: e.name, origin: e.origin, disabled: e.disabled,
    suppressed: e.isSuppressed, statuses: [...e.statuses ?? []], duration: e.duration,
    ...(full && { changes: e.changes, system: e.toObject?.(false).system }) }));
}
export function actorEffects(actor: SheetActor, full = false) {
  return effects(actor.allApplicableEffects?.() ?? actor.effects ?? [], full);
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
