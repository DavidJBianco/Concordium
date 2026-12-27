import { z } from "zod";
import type { Operation } from "../../shared/systems.js";

const subject = z.string().regex(/^(?:Actor\.[\w-]+|Scene\.[\w-]+\.Token\.[\w-]+)$/);
const procedure = z.enum(["initial_reading", "full_study", "learn_spell", "opposed_pow"]);
const audience = z.enum(["private", "public"]);
const spellId = z.string().regex(/^[a-zA-Z0-9]{16}$/);
const input = z
  .strictObject({
    procedure,
    audience: audience.describe("Use private whenever anyone at the table must be excluded."),
    subjectUuid: subject.describe("Reader or first POW participant, using an exact actor or token UUID."),
    opponentUuid: subject.optional().describe("Second participant for opposed_pow only."),
    bookUuid: z.string().min(1).optional().describe("Reader's owned book UUID from inspect_actor."),
    spellId: spellId.optional().describe("For learn_spell, the embedded spell's _id inside the owned book."),
  })
  .refine(
    (i) =>
      (i.procedure === "opposed_pow") === !!i.opponentUuid &&
      (i.procedure !== "opposed_pow") === !!i.bookUuid &&
      (i.procedure === "learn_spell") === !!i.spellId,
    "Supply only the opponent for opposed POW, the book for reading, or both book and embedded spell ID for learning.",
  );

export const preflightOperation = {
  id: "CoC7.inspect_coc7_preflight",
  tool: "inspect_coc7_preflight",
  revision: 1,
  readOnly: true,
  requiresAny: ["preflight"],
  audience: "Keeper only via MCP",
  description:
    "Before a native tome award, spell grant or opposed POW post, compare the intended audience with public chat risks and check the reader's inventory for duplicate spells. A hold means stop. Keeper review never authorizes a grant or post.",
  input,
  output: z.strictObject({
    subjectUuid: subject,
    actorUuid: z.string(),
    opponentUuid: subject.nullable(),
    opponentActorUuid: z.string().nullable(),
    procedure,
    audience,
    chatMode: z.string(),
    nativeAudience: z.enum(["public", "unverified"]),
    disposition: z.enum(["hold", "keeper_review"]),
    reasons: z.array(
      z.enum([
        "public_announcement",
        "unverified_audience",
        "already_read",
        "initial_reading_required",
        "study_complete",
        "spell_recorded",
        "possible_duplicate",
      ]),
    ),
    study: z
      .strictObject({
        bookUuid: z.string(),
        initialReading: z.boolean(),
        fullStudies: z.int().nonnegative(),
        progress: z.int().nonnegative(),
        necessary: z.int().nonnegative(),
      })
      .nullable(),
    spell: z
      .strictObject({
        spellId,
        recorded: z.boolean(),
        candidates: z.array(z.strictObject({ itemUuid: z.string(), match: z.enum(["id", "cocid", "name"]) })),
      })
      .nullable(),
  }),
} as const satisfies Operation;

export type Preflight = z.infer<typeof preflightOperation.output>;
