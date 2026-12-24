import { actorFor } from "../../module/session.js";
import { dialog } from "./character.js";
import type { Review, ReviewResult } from "./review-contract.js";

type Step = ReviewResult["sources"][number]["steps"][number];
type Goal = Review["goals"][number];
type Check = ReviewResult["checks"][number];
type ItemGoal = Extract<Goal, { kind: "item" }>;
type Addition = NonNullable<NonNullable<Review["proposal"]>["sources"]>[number];

interface Owned {
  uuid: string;
  type: string;
  _stats?: { compendiumSource?: string };
  system: { levels?: number; quantity?: number; equipped?: boolean; prepared?: number };
}
interface Actor {
  uuid: string;
  id: string;
  type: string;
  _stats: { modifiedTime: number };
  items: { contents: Owned[] };
  system: {
    abilities?: Record<string, { value: number; max?: number }>;
    skills?: Record<string, { value: number }>;
    attributes?: { hp?: { max: number }; ac?: { value: number } };
    details?: { level: number };
    spells?: Record<string, { value: number }>;
  };
  toObject(): { system: Actor["system"] };
}
interface Advancement {
  id: string;
  type: string;
  level?: number;
  toObject(): {
    configuration: {
      fixed?: Record<string, number>;
      locked?: string[];
      points?: number;
      cap?: number;
      items?: { uuid: string; optional?: boolean }[];
      optional?: boolean;
      spell?: { ability?: string[] };
    };
  };
}
interface Source {
  uuid: string;
  documentName: string;
  type: string;
  system: { advancement?: Iterable<Advancement> };
}
declare const game: { packs: { get(id: string): { visible: boolean; documentName: string } | undefined } };
declare const foundry: {
  applications: { instances?: Map<string, unknown> };
  utils: { fromUuid(uuid: string): Promise<Source | null> };
};

export function supportsReview() {
  return (
    typeof foundry.utils.fromUuid === "function" &&
    typeof game.packs.get === "function" &&
    typeof foundry.applications.instances?.values === "function"
  );
}

function distinct(values: string[]) {
  if (new Set(values).size !== values.length) throw Error("Supply each goal, source or allocation only once.");
}

// Inspect configuration only. No manager, clone, flow application or native dialog.
function describeStep(a: Advancement, addition: Addition): Step {
  const step: Step = { advancementId: a.id, type: a.type, level: a.level ?? 0, handling: "native_review" };
  if (a.type === "ItemGrant") {
    const c = a.toObject().configuration;
    if (
      c.items?.length &&
      !c.optional &&
      !c.items.some((i) => i.optional) &&
      (!c.spell?.ability || (Array.isArray(c.spell.ability) && c.spell.ability.length <= 1))
    ) {
      step.handling = "automatic_grant";
      step.grants = c.items.map((i) => i.uuid);
    }
  }
  if (a.type !== "AbilityScoreImprovement") return step;
  const c = a.toObject().configuration;
  if (!Number.isInteger(c.points) || !Number.isInteger(c.cap) || !Array.isArray(c.locked) || !c.fixed) return step;
  const fixed = Object.entries(c.fixed)
    .filter(([, n]) => n !== 0)
    .map(([key, amount]) => ({ key, amount }));
  const proposed = addition.choices?.find((choice) => choice.advancementId === a.id)?.increases ?? [];
  distinct(proposed.map((v) => v.key));
  if (
    proposed.reduce((sum, v) => sum + v.amount, 0) > c.points! ||
    proposed.some(
      (v) => !Object.hasOwn(c.fixed!, v.key) || c.locked!.includes(v.key) || (c.cap! > 0 && v.amount > c.cap!),
    )
  )
    throw Error("Allocation exceeds available points, is locked or exceeds the source cap.");
  return { ...step, handling: "ability_choice", fixed, proposed, locked: c.locked, cap: c.cap, points: c.points };
}

async function inspectSources(actor: Actor, additions: Addition[], valid: () => boolean) {
  const seen = new Set(actor.items.contents.map((i) => i.type));
  const sources: ReviewResult["sources"] = [];
  const targetLevel = additions.find((a) => a.levels !== undefined)?.levels ?? actor.system.details?.level ?? 0;
  for (const addition of additions) {
    const { sourceUuid, levels, choices = [] } = addition;
    const pack = game.packs.get(sourceUuid.split(".").slice(1, 3).join("."));
    if (!pack?.visible || pack.documentName !== "Item") throw Error("Use an accessible Item compendium.");
    const item = await foundry.utils.fromUuid(sourceUuid).catch(() => null);
    if (!valid()) throw Error("Session changed. Inspect again.");
    if (
      !item ||
      item.uuid !== sourceUuid ||
      item.documentName !== "Item" ||
      !["race", "background", "class"].includes(item.type) ||
      !item.system.advancement
    )
      throw Error("Choose a readable class, species or background source.");
    if (seen.has(item.type)) throw Error("Duplicate or already owned category. Include only new progression sources.");
    seen.add(item.type);
    if ((item.type === "class") !== (levels !== undefined)) throw Error("Specify levels for a new class only.");
    distinct(choices.map((c) => c.advancementId));
    if (typeof item.system.advancement[Symbol.iterator] !== "function")
      throw Error("Cannot read native advancement data. Review the source in Foundry.");
    const steps = Array.from(item.system.advancement)
      .filter((a) => (a.level ?? 0) <= targetLevel)
      .map((a) => describeStep(a, addition));
    distinct(steps.map((s) => s.advancementId));
    if (choices.some((c) => !steps.some((s) => s.handling === "ability_choice" && s.advancementId === c.advancementId)))
      throw Error("Unknown or unavailable ability choice. Refresh the source plan.");
    sources.push({ sourceUuid, type: item.type, levels, steps });
  }
  return sources;
}

function itemCheck(actor: Actor, goal: ItemGoal): Check {
  const owned = goal.ref.startsWith("Actor.");
  const matches = actor.items.contents.filter((i) => (owned ? i.uuid : i._stats?.compendiumSource) === goal.ref);
  if (matches.length !== 1)
    return {
      goal,
      outcome: owned && !matches.length ? "different" : "unverified",
      reason: matches.length ? "ambiguous_source" : owned ? "missing_owned_item" : "source_not_confirmed",
    };
  const [{ uuid, type, system: s }] = matches;
  const observed = {
    uuid,
    type,
    levels: Number.isFinite(s.levels) ? s.levels : undefined,
    quantity: Number.isFinite(s.quantity) ? s.quantity : undefined,
    equipped: typeof s.equipped === "boolean" ? s.equipped : undefined,
    prepared: type === "spell" && [0, 1, 2].includes(s.prepared ?? -1) ? s.prepared !== 0 : undefined,
  };
  const fields = (["levels", "equipped", "quantity", "prepared"] as const).filter((f) => goal[f] !== undefined);
  if (fields.some((f) => observed[f] === undefined))
    return { goal, observed, outcome: "unverified", reason: "missing_item_field" };
  return { goal, observed, outcome: fields.every((f) => goal[f] === observed[f]) ? "matched" : "different" };
}

function observe(actor: Actor, goal: Goal): Check {
  const s = actor.system;
  let observed: number | undefined;
  switch (goal.kind) {
    case "item":
      return itemCheck(actor, goal);
    case "level":
      observed = s.details?.level;
      break;
    case "maxHP":
      observed = s.attributes?.hp?.max;
      break;
    case "ac":
      observed = s.attributes?.ac?.value;
      break;
    case "ability":
      observed = s.abilities?.[goal.key]?.value;
      break;
    case "skill":
      observed = s.skills?.[goal.key]?.value;
      break;
    case "slot":
      observed = s.spells?.[goal.key]?.value;
      break;
  }
  if (observed === undefined || !Number.isFinite(observed))
    return { goal, outcome: "unverified", reason: "missing_sheet_value" };
  const match = "atLeast" in goal ? observed >= goal.atLeast : observed === goal.value;
  return { goal, observed, outcome: match ? "matched" : "different" };
}

function forecast(
  check: Check,
  actor: Actor,
  savedScores: Actor["system"]["abilities"],
  baseScores: Map<string, number>,
  sources: ReviewResult["sources"],
): Check {
  const { goal, observed } = check;
  const unresolved = (reason: string): Check => ({ goal, observed, outcome: "unverified", reason });
  if (check.outcome === "unverified") return check;
  if (goal.kind === "level") {
    const projected = sources.find((s) => s.type === "class")?.levels ?? actor.system.details!.level;
    return {
      goal,
      observed,
      projected,
      outcome: projected === goal.value ? "predicted_match" : "predicted_difference",
    };
  }
  if (goal.kind !== "ability") return unresolved("verify_after_native_changes");
  const saved = savedScores?.[goal.key]?.value;
  if (saved === undefined || saved !== observed) return unresolved("base_or_effective_score_uncertain");
  const base = baseScores.get(goal.key) ?? saved;
  let projected = base;
  for (const step of sources.flatMap((s) => s.steps)) {
    if (step.type !== "AbilityScoreImprovement") continue;
    if (step.handling !== "ability_choice") return unresolved("unsupported_improvement");
    const proposed = step.proposed!;
    const increase = proposed.find((v) => v.key === goal.key)?.amount ?? 0;
    const remaining = step.points! - proposed.reduce((n, v) => n + v.amount, 0);
    if (remaining > 0 && !step.locked!.includes(goal.key) && (!step.cap || increase < step.cap))
      return unresolved("unassigned_points");
    projected += increase + (step.fixed!.find((v) => v.key === goal.key)?.amount ?? 0);
  }
  const max = actor.system.abilities?.[goal.key]?.max;
  if (projected > (max ?? 20)) return unresolved("check_native_maximum");
  return {
    goal,
    observed,
    base,
    projected,
    outcome: projected === goal.value ? "predicted_match" : "predicted_difference",
  };
}

export async function reviewCharacter(cmd: Review, valid: () => boolean): Promise<ReviewResult> {
  const { subjectUuid, phase, expectedRevision: revision, goals, proposal } = cmd;
  const read = () => actorFor(subjectUuid) as unknown as Actor;
  const actor = read();
  if (actor.type !== "character" || actor.uuid !== subjectUuid) throw Error("Choose a world character.");
  const current = () => valid() && actor._stats?.modifiedTime === revision && read() === actor;
  if (!current()) throw Error("Character or session changed. Inspect again.");
  distinct(goals.map((g) => g.kind + ":" + ("key" in g ? g.key : "ref" in g ? g.ref : "")));
  if (goals.some((g) => g.kind === "item" && g.ref.startsWith("Actor.") && !g.ref.startsWith(actor.uuid + ".Item.")))
    throw Error("Choose an item on this character.");
  const scores = proposal?.baseScores ?? [];
  distinct(scores.map((s) => s.key));
  if (scores.some((s) => !goals.some((g) => g.kind === "ability" && g.key === s.key)))
    throw Error("Include an ability goal for every proposed base score.");
  const sources = proposal?.sources?.length ? await inspectSources(actor, proposal.sources, valid) : [];
  if (!current()) throw Error("Character or session changed during review. Inspect again.");
  const advancementOpen = dialog(actor);
  const savedScores = phase === "plan" && !advancementOpen ? actor.toObject().system.abilities : undefined;
  const bases = new Map(scores.map((s) => [s.key, s.value]));
  const checks = goals.map((goal): Check => {
    if (advancementOpen) return { goal, outcome: "unverified", reason: "advancement_open" };
    try {
      const check = observe(actor, goal);
      return phase === "plan" ? forecast(check, actor, savedScores, bases, sources) : check;
    } catch {
      return { goal, outcome: "unverified", reason: "unreadable_sheet_value" };
    }
  });
  return {
    subjectUuid,
    phase,
    revision,
    advancementOpen,
    sources,
    checks,
    verified: phase === "verify" && checks.every((c) => c.outcome === "matched"),
    limits:
      phase === "plan"
        ? [
            "Estimate from listed sources and proposed allocations only. Native decisions, feats, nested grants and effects can change it. No legality check or writes.",
          ]
        : ["Current sheet evidence only. Does not establish how a change occurred or validate build legality."],
  };
}
