import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9]{16}$/);
const subject = z.string().min(1).nullable();
const hp = z.int().nullable();

export const obstacleSnapshot = z.strictObject({
  messageUuid: z.string().regex(/^ChatMessage\.[\w-]+$/),
  chaseUuid: z.string().regex(/^Item\.[\w-]+$/),
  participantId: id,
  locationId: id,
  subjectUuid: subject,
  actorUuid: subject,
  phase: z.enum(["pending", "resolved", "closed"]),
  kind: z.enum(["hazard", "barrier"]),
  requested: z.boolean(),
  actionCost: z.int().nonnegative(),
  move: z.boolean(),
  damageRoll: z.number().nullable(),
  armor: z.union([z.string(), z.number()]).nullable(),
  damage: z.int().nonnegative(),
  currentLocationId: id.nullable(),
  remainingActions: z.int(),
  hp,
});

export const obstacle = z.strictObject({
  snapshot: obstacleSnapshot,
  checkpointMarkdown: z.string().optional(),
  routeObstacle: z.enum(["none", "hazard", "barrier", "unspecified"]),
  comparison: z
    .strictObject({
      priorDamage: z.int().nonnegative(),
      damageDisappeared: z.boolean(),
      priorHp: hp,
      hpChange: z.int().nullable().describe("Current HP minus earlier HP. Other changes can affect this difference."),
    })
    .nullable(),
});

export type ObstacleSnapshot = z.infer<typeof obstacleSnapshot>;
