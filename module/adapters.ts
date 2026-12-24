import { installed, lookup } from "./installed.js";
import type { Contract, Operation, Data, Selection, SystemCommand } from "../shared/systems.js";
import type { SheetItem, SheetActor } from "./sheet.js";
import type { Doc } from "./documents.js";

export interface Adapter {
  contract: Contract;
  profile(): Data;
  available?(op: Operation): boolean;
  start?(dispose: (cleanup: () => void) => void): void;
  actor?(subject: string, actor: SheetActor): Data;
  inventory?(item: SheetItem): Data;
  participant?(actor: Doc | null): Data;
  encounter?(): Data;
  html?(field: string): boolean;
  itemFields?: Record<string, (value: unknown) => void>;
  prepareItem?(system: Data, options: { quantity?: number; equipped?: boolean }): void;
  run(op: Operation, input: Data, valid: () => boolean): Promise<Data>;
}

declare const game: { system: { id: string; version: string }; version: string; world: { id: string }; user: { id: string; isGM: boolean } };
let current: Adapter | undefined;
let active: Selection | undefined;
let generation = 0;
let identity = "";
const disposers: (() => void)[] = [];
export function deactivate() {
  generation++;
  active = current = undefined;
  identity = "";
  for (const dispose of disposers.splice(0).reverse()) {
    try { dispose(); } catch (error) { console.error("Concordium adapter teardown", error); }
  }
}
function key() {
  return JSON.stringify([game.world?.id, game.user?.id, game.user?.isGM, game.system?.id, game.system?.version, game.version]);
}
export function probe(registry = installed): Selection | undefined {
  try {
    const { id, version } = game.system;
    const match = registry.find(a => a.contract.id === id);
    if (!match || !match.contract.supports(version, game.version)) return;
    const operations = match.contract.operations.filter(op => {
      try { return match.available?.(op) ?? true; } catch { return false; }
    }).map(op => op.id);
    return { id, version, foundry: game.version, fingerprint: match.fingerprint, profile: match.profile(), operations };
  } catch { return; }
}
export function activate(approved?: Selection, registry = installed) {
  deactivate();
  identity = key();
  if (!approved || !game.user?.isGM) return;
  const local = probe(registry);
  const match = registry.find(a => a.contract.id === approved.id);
  if (!match || !local || JSON.stringify(local) !== JSON.stringify(approved)) throw new Error("Game profile changed.");
  try {
    match.start?.(cleanup => disposers.push(cleanup));
    current = match;
    active = local;
  } catch (error) {
    deactivate();
    throw error;
  }
}
export function validSession() {
  return identity === key() && (!active || JSON.stringify(active) === JSON.stringify(probe()));
}
export const currentAdapter = () => current;
export const selection = () => active;
export const activeFeatures = () => current?.contract.features ?? [];
export const activeTools = () => current?.contract.operations.flatMap(op => op.tool && active?.operations.includes(op.id) ? [op.tool] : []) ?? [];
export function lease() {
  const start = generation;
  return () => generation === start && (!identity || validSession());
}
export async function invokeSystem(command: SystemCommand) {
  if (!current || !active?.operations.includes(command.operation) || !game.user.isGM || !validSession())
    throw new Error("System operation unavailable. Check describe_capabilities.");
  const op = lookup(current.contract.operations, command);
  const valid = lease();
  const result = await current.run(op, op.input.parse(command.input), valid);
  if (!valid() || !op.output.safeParse(result).success) throw new Error("Unknown system outcome. Inspect before retrying.");
  return { data: result };
}
