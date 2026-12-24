import type { z } from "zod";

export type Data = Record<string, unknown>;
export interface Operation {
  id: string;
  revision: number;
  tool?: string;
  description: string;
  input: z.ZodObject;
  output: z.ZodType<Data>;
  readOnly: boolean;
  interactive?: boolean;
  audience: string;
}
export interface Contract {
  id: string;
  api: 1;
  version: string;
  guide: string;
  features: readonly string[];
  supports(version: string, foundry: string): boolean;
  operations: readonly Operation[];
}
export interface Selection {
  id: string;
  version: string;
  foundry: string;
  fingerprint: string;
  operations: string[];
  profile: Data;
}
export interface SystemCommand {
  action: "system_operation";
  operation: string;
  revision: number;
  readOnly: boolean;
  input: Data;
}

export function lookup(operations: readonly Operation[], command: SystemCommand) {
  const op = operations.find(o => o.id === command.operation && o.revision === command.revision);
  if (!op || op.readOnly !== command.readOnly) throw new Error("Unsupported system operation, revision or access mode. Refresh describe_capabilities.");
  return op;
}
