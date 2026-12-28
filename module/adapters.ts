import { coreCapabilities } from "./core.js";
import { installed, effectiveChecks, lookup, permittedOperations, validateInput } from "./installed.js";
import type { DecisionMaker, Contract, Operation, Data, Selection, SystemCommand } from "../shared/systems.js";
import type { SheetItem, SheetActor } from "./sheet.js";
import type { Doc } from "./documents.js";

type Refusal = { status: "ineligible" | "unknown"; reason: string; existingMessageUuid?: string }
  | { status: "requires_decision"; reason: string; decisionMaker: DecisionMaker };
type Eligible = { status: "eligible" };
// An adapter that waits for native data must supply a synchronous final
// comparison against its subject references and observed revision(s).
type DeferredEligibility = Promise<Refusal | (Eligible & { current(): boolean })>;

export interface Adapter {
  contract: Contract;
  profile(): Data;
  probes?: Record<string, () => boolean>;
  available?(op: Operation): boolean;
  start?(dispose: (cleanup: () => void) => void, checks: string[]): void;
  actor?(subject: string, actor: SheetActor, report: ReportIssue): Data;
  inventory?(item: SheetItem, report: ReportIssue): Data;
  participant?(actor: Doc | null, report: ReportIssue): Data;
  encounter?(report: ReportIssue): Data;
  chatMessage?(message: { type: string; system?: Data }): Data | undefined;
  html?(field: string): boolean;
  itemFields?: Record<string, (value: unknown) => void>;
  validateGrant?(type: unknown, options: Data | undefined): void;
  prepareItem?(system: Data, options: Data): void;
  check?(op: Operation, input: Data, checks: string[]): Eligible | Refusal | DeferredEligibility;
  run(op: Operation, input: Data, valid: () => boolean, checks: string[]): Promise<Data>;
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
  return JSON.stringify([game.world?.id, game.user?.id, game.user?.isGM, game.system?.id, game.system?.version, game.version, coreCapabilities()]);
}
export function probe(registry = installed): Selection | undefined {
  try {
    const { id, version } = game.system;
    const match = registry.find(a => a.contract.id === id);
    const tier = match?.contract.compatibility(version, game.version);
    if (!match || !tier) return;
    const native = Object.keys(match.contract.checks ?? {}).filter(key => {
      try { return match.probes?.[key]?.() === true; } catch { return false; }
    });
    const checks = effectiveChecks(match.contract, version, game.version, native).filter(c => c.available).map(c => c.id);
    const operations = permittedOperations(match.contract, tier, checks).filter(op => {
      try { return match.available?.(op) ?? true; } catch { return false; }
    }).map(op => op.id);
    return { id, version, foundry: game.version, fingerprint: match.fingerprint, profile: match.profile(), native, checks, operations };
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
    if (match.contract.compatibility(local.version, local.foundry) !== "provisional")
      match.start?.(cleanup => disposers.push(cleanup), local.checks);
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
export function activeFeatures() {
  if (!current || !active) return [];
  return current.contract.features.filter(key => active?.checks.includes(key));
}
// Keep exception text, native field values and stacks out of bridge diagnostics.
const remedies = {
  unreadable: "Inspect the affected fields on the native sheet.",
  missing_reference: "Inspect the missing link on the native sheet before use.",
  cyclic_reference: "Inspect the circular link on the native sheet before use."
};
export type ReportIssue = (field: string, code: keyof typeof remedies, index?: number) => void;
type Scope = "actor" | "inventory" | "participant" | "encounter" | "chatMessage";
export function extensions(scope: Scope, subjectUuid: string, read: (adapter: Adapter, report: ReportIssue) => Data | undefined) {
  if (!current) return {};
  const id = current.contract.id;
  const issues: Data[] = [];
  const report: ReportIssue = (field, code, index) => {
    issues.push({ adapter: id, scope, subjectUuid, field: /^[a-zA-Z][\w.]{0,63}$/.test(field) ? field : scope,
      ...(Number.isSafeInteger(index) && { index }), code, guidance: remedies[code] });
  };
  try {
    const data = read(current, report);
    return { ...(data && { extensions: { [id]: data } }), ...(issues.length && { extensionIssues: issues }) };
  } catch {
    report(scope, "unreadable");
    return { extensionError: "Unable to interpret " + id + " " + scope + " for " + subjectUuid + ". Inspect native data.",
      extensionIssues: issues };
  }
}
export class NotStarted extends Error {}
// Core copying survives failed negotiation. Allow the local adapter to
// refuse an unsafe grant without authorizing any system-specific writes.
export function validateItemGrant(type: unknown, options: Data | undefined) {
  installed.find(a => a.contract.id === game.system.id)?.validateGrant?.(type, options);
}
export function itemAdapter() {
  const cap = current?.contract.itemCapability;
  return active && current && current.contract.compatibility(active.version, active.foundry) !== "provisional"
    && (!cap || active.checks.includes(cap)) ? current : undefined;
}
export const activeTools = () => current?.contract.operations.flatMap(op => op.tool && active?.operations.includes(op.id) ? [op.tool] : []) ?? [];
export function lease() {
  const start = generation;
  return () => generation === start && (!identity || validSession());
}
export async function invokeSystem(command: SystemCommand) {
  if (!current || !active?.operations.includes(command.operation) || !game.user.isGM || !validSession())
    throw new Error("System operation unavailable. Check describe_capabilities.");
  const adapter = current;
  const { checks } = active;
  const op = lookup(adapter.contract.operations, command);
  const valid = lease();
  const input = validateInput(op, command.input, checks);
  if (op.eligibility) {
    if (!adapter.check) throw new NotStarted("Eligibility check unavailable.");
    let decision: Eligible | Refusal;
    try {
      const result = adapter.check(op, input, checks);
      if ("then" in result) {
        const checked = await result;
        if (!valid()) throw new NotStarted("Session changed during eligibility check.");
        decision = checked.status === "eligible" && checked.current() !== true
          ? { status: "ineligible", reason: "Subject changed. Inspect again." } : checked;
      } else decision = result;
    } catch (error) {
      if (error instanceof NotStarted) throw error;
      decision = { status: "unknown", reason: "Unable to verify eligibility. Inspect before acting." };
    }
    if (!valid()) throw new NotStarted("Session changed during eligibility check.");
    if (decision.status !== "eligible") {
      if (command.eligibility) return { data: { eligible: false, ...decision } };
      throw new NotStarted(decision.reason);
    }
    if (command.eligibility) return { data: { eligible: true, status: "eligible" } };
  }
  const result = await adapter.run(op, input, valid, checks);
  if (!valid() || !op.output.safeParse(result).success) throw new Error("Unknown system outcome. Inspect before retrying.");
  return { data: result };
}
