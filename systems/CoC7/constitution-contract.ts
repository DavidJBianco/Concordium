import { z } from "zod";

export const constitution = z.object({
  purpose: z.enum(["consciousness", "survival"]),
});
