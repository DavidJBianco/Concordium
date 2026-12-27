import { z } from "zod";
import type { Operation } from "../../shared/systems.js";

const itemUuid = z.string().regex(/^Item\.[\w-]+$/);
const id = z.string().regex(/^[a-zA-Z0-9]{16}$/);
const reference = z.string().min(1).nullable();
const participant = z.strictObject({
  id,
  name: z.string(),
  role: z.enum(["chaser", "prey"]),
  subjectUuid: reference,
  actorUuid: reference,
  vehicleUuid: reference,
  dex: z.number(),
  mov: z.number(),
  adjustedMov: z.number(),
  speedCheck: z.strictObject({
    name: z.string(),
    score: z.number(),
    status: z.enum(["unrolled", "pending", "rolled"]),
    total: z.int().min(1).max(100).nullable(),
  }),
  actions: z.int(),
  remainingActions: z.int(),
  bonusDice: z.int(),
  active: z.boolean(),
  tooFast: z.boolean(),
  tooSlow: z.boolean(),
  locationId: id.nullable(),
});

export const chaseOperation = {
  id: "CoC7.inspect_coc7_chase",
  tool: "inspect_coc7_chase",
  revision: 1,
  readOnly: true,
  requiresAny: ["chases"],
  audience: "Keeper only via MCP",
  description:
    "Read a world Chase Item in route order. Keep participants and obstacles private. Check the native obstacle card before resuming or applying consequences. Vehicle mode alone does not identify occupants.",
  input: z.strictObject({ itemUuid }),
  output: z.strictObject({
    itemUuid,
    name: z.string(),
    started: z.boolean(),
    vehicle: z.boolean(),
    participants: z.array(participant),
    locations: z.array(
      z.strictObject({
        id,
        name: z.string(),
        active: z.boolean(),
        obstacle: z.enum(["none", "hazard", "barrier", "unspecified"]),
        participantIds: z.array(id),
      }),
    ),
  }),
} as const satisfies Operation;

export type ChaseState = z.infer<typeof chaseOperation.output>;
