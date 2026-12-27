import { z } from "zod";

const message = z
  .string()
  .regex(/^ChatMessage\.[\w-]+$/)
  .nullable();
const documentUuid = z.string().min(1).nullable();

export const damage = z.object({
  attackMessageUuid: message,
  defenseMessageUuid: message,
  sourceUuid: documentUuid,
  recipientUuid: documentUuid,
  itemUuid: documentUuid,
  rollDamage: z.boolean(),
  critical: z.boolean(),
  impale: z.boolean(),
  armor: z.union([z.number(), z.string()]).nullable(),
  ignoreArmor: z.boolean(),
  rolledTotal: z.number().nullable(),
  applied: z.boolean(),
});

export const ranged = z.object({
  actorUuid: z.string().min(1),
  itemUuid: z.string().min(1),
  aiming: z.boolean(),
  multipleShots: z.boolean(),
  burst: z.boolean(),
  fullAuto: z.boolean(),
  weaponRolled: z.boolean(),
  badConsequence: z.boolean(),
  targets: z.array(
    z.object({
      targetUuid: documentUuid,
      active: z.boolean(),
      range: z.enum(["pointBlank", "base", "long", "extreme", "out", "unknown"]),
      poolKeys: z.array(z.string()),
    }),
  ),
  shots: z.array(
    z.object({
      targetUuid: documentUuid,
      bullets: z.number().int().nonnegative(),
      transitBullets: z.number().int().nonnegative(),
      malfunction: z.boolean().nullable(),
    }),
  ),
  damageRolled: z.boolean(),
  damageDealt: z.boolean(),
  damage: z.array(
    z.object({
      targetUuid: documentUuid,
      totals: z.array(z.number()),
      dealt: z.boolean(),
    }),
  ),
});
