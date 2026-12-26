import { z } from "zod";

const keeper = z.enum(["Ada", "Bo", "Cy"]);
const change = { revision: z.number().int().nonnegative(), keeper };
const choice = { ...change, ticket: z.uuid() };
function op(name, fields, readOnly = false) {
  return { id: "bellkeepers." + name, revision: 1, readOnly, input: z.strictObject(fields),
    description: "Tower " + name, audience: "GM and participating keepers",
    output: z.strictObject({ revision: z.number(), remaining: z.number(), actions: z.array(z.string()),
      ticket: z.uuid().optional(), color: z.string().optional() }) };
}
export const contract = {
  id: "bellkeepers", version: "1.0.0", api: 2, features: [], guide: "bellkeepers",
  coreRestrictions: {
    set_initiative:"Tower order comes from the draw.", set_condition:"Use tower states.",
    "combat.roll_initiative":"Eligible keepers draw instead."
  },
  compatibility: version => version === "one" ? "compatible" : undefined,
  operations: [op("inspect", { keeper }, true), op("draw", change),
    op("offer", { ...choice, to: keeper }), op("accept", choice)]
};
