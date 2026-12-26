import type { z } from "zod";

export type Data = Record<string, unknown>;
export type DecisionMaker = "gm" | "player" | "keeper" | "participant";
export interface PendingStep {
  id: string;
  decisionMaker: DecisionMaker;
  sourceUuid: string;
  instruction: string;
}
export interface Progress {
  pendingSteps?: PendingStep[];
  status: "complete" | "pending" | "partial" | "unknown" | "not_started";
  completedSteps: string[];
  remainingSteps: string[];
}
export interface Operation {
  eligibility?: boolean;
  progress?(result: Data): Progress;
  id: string;
  revision: number;
  tool?: string;
  description: string;
  input: z.ZodObject;
  output: z.ZodType<Data>;
  readOnly: boolean;
  interactive?: boolean;
  requiresAny?: readonly string[];
  capabilityFor?(input: Data): string | undefined;
  audience: string;
}
export type Tier = "verified" | "compatible" | "provisional";
export interface Contract {
  id: string;
  api: 2;
  version: string;
  guide: string;
  features: readonly string[];
  compatibility(version: string, foundry: string): Tier | undefined;
  tested?: string;
  profileLabel?(profile: Data): string;
  restrictions?(version: string): Record<string, string>;
  observedModules?: readonly string[];
  coreRestrictions?: Partial<Record<import("./core.js").CoreAction, string>>;
  dependencies?: Record<string, readonly string[]>;
  checks?: Record<string, string>;
  itemOptions?: z.ZodObject;
  itemCapability?: string;
  operations: readonly Operation[];
}
export interface Selection {
  id: string;
  version: string;
  foundry: string;
  fingerprint: string;
  operations: string[];
  native: string[];
  checks: string[];
  profile: Data;
}
export interface SystemCommand {
  action: "system_operation";
  eligibility?: true;
  operation: string;
  revision: number;
  readOnly: boolean;
  input: Data;
}

export function lookup(operations: readonly Operation[], command: SystemCommand) {
  const op = operations.find(o => o.id === command.operation && o.revision === command.revision);
  if (!op || (command.eligibility !== undefined
    ? !(command.eligibility === true && command.readOnly === true && op.eligibility && !op.readOnly)
    : op.readOnly !== command.readOnly)) throw new Error("Unsupported system operation, revision or access mode. Refresh describe_capabilities.");
  return op;
}

// Both peers filter the same local contract. A module offer can only remove
// capabilities. In particular, a provisional session has no adapter writes.
export function permittedOperations(contract: Contract, tier: Tier, checks: string[]) {
  return contract.operations.filter(op => (op.readOnly || tier !== "provisional")
    && (!op.requiresAny || op.requiresAny.some(key => checks.includes(key))));
}
export function validateInput(op: Operation, input: Data, checks: string[]) {
  const parsed = op.input.parse(input);
  const required = op.capabilityFor?.(parsed);
  if (required && !checks.includes(required)) throw new Error("Unavailable capability: " + required);
  return parsed;
}

// Resolve declared dependencies to a fixed point. Missing and cyclic prerequisites
// stay disabled. Both peers use this policy, never a reason string sent by a world.
export function effectiveChecks(contract: Contract, version: string, foundry: string, native: string[]) {
  const tier = contract.compatibility(version, foundry);
  const restricted = contract.restrictions?.(version) ?? {};
  const checks = Object.entries(contract.checks ?? {});
  const available = new Set<string>();
  const missing = (id: string) => contract.dependencies?.[id]?.find(key => !available.has(key));
  const reason = (id: string, fallback: string) => !tier || tier === "provisional"
    ? "Adapter inspection only." : restricted[id] || (!native.includes(id) ? fallback : undefined);
  let previous;
  do {
    previous = available.size;
    for (const [id, fallback] of checks) if (!reason(id, fallback) && !missing(id)) available.add(id);
  } while (previous !== available.size);
  return checks.map(([id, fallback]) => ({
    id, available: available.has(id),
    ...(!available.has(id) && { reason: reason(id, fallback) ?? "Requires " + missing(id) + "." })
  }));
}
