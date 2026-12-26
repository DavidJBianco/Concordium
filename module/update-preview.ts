import { lease } from "./adapters.js";
import type { Input } from "../shared/campaign.js";
import { checkWrite, resolve } from "./documents.js";
import { exclusive } from "./session.js";

type Data = Record<string, unknown>;
type State = "planned" | "applying" | "applied" | "undoing" | "undone";
interface Field { path: string; before: unknown; proposed: unknown; saved?: unknown; state: State }
interface Row { uuid: string; fields: Field[] }
interface Plan { id: string; rows: Row[] }
declare const game: { world: { id: string }; user: { id: string } };
const fieldValue = (data: Data, path: string) => path.split(".").reduce<unknown>((v, k) => (v as Data | null)?.[k], data);
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
// A reviewed plan may never survive its authenticated world session.
const plans = new Map<string, string>();
export function expirePreviews() { plans.clear(); }
function storageKey(id: string) { return JSON.stringify([game.world.id, game.user.id, id]); }
function save(plan: Plan) { plans.set(storageKey(plan.id), JSON.stringify(plan)); }

export function previewUpdates({ updates }: Input<"preview_document_updates">) {
  if (new Set(updates.map(u => u.uuid)).size !== updates.length) throw new Error("Combine updates for the same document.");
  const rows = updates.map(({ uuid, data }) => {
    const doc = resolve(uuid);
    checkWrite(doc.documentName, data, doc);
    const source = doc.toObject();
    const fields = Object.entries(data).map(([path, proposed]): Field => {
      const before = fieldValue(source, path);
      if (before === undefined) throw new Error("Cannot preview an unset field: " + uuid + " " + path);
      return { path, before, proposed, state: "planned" };
    });
    return { uuid, fields };
  });
  const plan = { id: crypto.randomUUID(), rows };
  save(plan);
  return { previewId: plan.id, rows };
}
export async function usePreview({ previewId, operation, fields }: Input<"use_update_preview">) {
  return exclusive(storageKey(previewId), async () => {
    const valid = lease();
    const raw = plans.get(storageKey(previewId));
    if (!raw) throw new Error("Preview unavailable in this GM tab and world.");
    const plan: Plan = JSON.parse(raw);
    if (fields?.some(f => !plan.rows.some(r => r.uuid === f.uuid && r.fields.some(c => c.path === f.path)))) {
      throw new Error("Selected field is outside this preview.");
    }
    const results: { uuid: string; path: string; status: string; detail?: string }[] = [];
    for (const row of plan.rows) {
      if (!valid()) throw new Error("Session changed. Inspect documents before continuing.");
      const selected = row.fields.filter(f => !fields || fields.some(s => s.uuid === row.uuid && s.path === f.path));
      if (!selected.length) continue;
      const report = (f: Field, status: string, detail?: string) => results.push({ uuid: row.uuid, path: f.path, status, detail });
      const writes: Field[] = [];
      try {
        await exclusive("preview-write:" + row.uuid, async () => {
          const doc = resolve(row.uuid);
          const source = doc.toObject();
          const changes: Data = {};
          for (const f of selected) {
            if (f.state === "applying" || f.state === "undoing") { report(f, "unknown", "Inspect the document before a new preview."); continue; }
            if (f.state !== (operation === "apply" ? "planned" : "applied")) { report(f, f.state); continue; }
            const expected = operation === "apply" ? f.before : f.saved;
            if (!equal(fieldValue(source, f.path), expected)) { report(f, "conflict", "Current value differs from the recorded value."); continue; }
            changes[f.path] = operation === "apply" ? f.proposed : f.before;
            writes.push(f);
          }
          if (!writes.length) return;
          if (operation === "apply" && results.some(r => r.uuid === row.uuid && r.status === "conflict")) {
            for (const f of writes) report(f, "skipped", "Another selected field on this document changed.");
            return;
          }
          checkWrite(doc.documentName, changes, doc);
          for (const f of writes) f.state = operation === "apply" ? "applying" : "undoing";
          save(plan);
          await doc.update(structuredClone(changes));
          if (!valid()) throw new Error("Session changed. Inspect before retrying.");
          const saved = resolve(row.uuid).toObject();
          for (const f of writes) {
            const actual = fieldValue(saved, f.path);
            if (actual === undefined || !equal(actual, changes[f.path])) {
              report(f, "unknown", "Foundry did not confirm the change.");
              continue;
            }
            if (operation === "apply") f.saved = actual;
            f.state = operation === "apply" ? "applied" : "undone";
            report(f, f.state);
          }
          save(plan);
        });
      } catch (error) {
        for (const f of selected) if (!results.some(r => r.uuid === row.uuid && r.path === f.path)) {
          report(f, f.state === "applying" || f.state === "undoing" ? "unknown" : "failed", String(error));
        }
      }
    }
    return { previewId, results, rows: plan.rows };
  });
}
