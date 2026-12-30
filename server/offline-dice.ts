import { createHmac, randomBytes } from "node:crypto";

const maxDraws = 1000;
type Problem = "syntax" | "unsupported" | "limit" | "arithmetic";
class FormulaError extends Error {
  constructor(readonly code: Problem, readonly offset: number, message: string) {
    super(message);
  }
}

// One independent stream per request. Rejection sampling keeps every face equally likely.
function generator(seed: string) {
  let block = Buffer.alloc(0), counter = 0, offset = 0;
  return (faces: number) => {
    const range = 2 ** 32;
    let sample;
    do {
      if (offset === block.length) {
        block = createHmac("sha256", seed).update(String(counter++)).digest();
        offset = 0;
      }
      sample = block.readUInt32BE(offset);
      offset += 4;
    } while (sample >= range - range % faces);
    return 1 + sample % faces;
  };
}

type Result = { value: number; active: boolean; rerolled?: boolean; exploded?: boolean; count?: number };
type Term = { term: string; results: Result[]; total: number };
type Run = { draw: (faces: number, offset: number) => number; terms: Term[] };
type Expression = (run: Run) => number;
type Modifier = (results: Result[], run: Run) => void;

function compare(value: number, op: string, target: number) {
  switch (op) {
    case ">": return value > target;
    case "<": return value < target;
    case ">=": return value >= target;
    case "<=": return value <= target;
    default: return value === target;
  }
}

function checked(n: number, at: number) {
  if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER)
    throw new FormulaError("arithmetic", at, "The result exceeds the supported numeric range.");
  return n;
}

// Compile the complete expression before drawing any dice. Only consume known syntax.
class Parser {
  private pos = 0;
  private minimumDraws = 0;
  constructor(private readonly source: string) {}

  private take(pattern: RegExp) {
    const match = pattern.exec(this.source.slice(this.pos))?.[0] ?? "";
    this.pos += match.length;
    return match;
  }

  private spaces() { this.take(/^\s+/); }

  private unexpected(expected: string): never {
    const token = this.source.slice(this.pos).match(/^[a-z@_]+|^./i)?.[0];
    if (token && /^[a-z@_!%^[\]]/i.test(token))
      throw new FormulaError("unsupported", this.pos, `Unsupported offline syntax “${token}”. ${expected}`);
    throw new FormulaError("syntax", this.pos, expected);
  }

  parse(repeat: number) {
    const expression = this.expression();
    if (this.pos !== this.source.length) this.unexpected("Expected an arithmetic operator or the end of the formula.");
    if (this.minimumDraws * repeat > maxDraws)
      throw new FormulaError("limit", 0, `Request at most ${maxDraws} dice across all repetitions.`);
    return expression;
  }

  private expression(precedence = 0): Expression {
    this.spaces();
    let left = this.atom();
    while (true) {
      this.spaces();
      const at = this.pos, op = this.source[at];
      const rank = op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : 0;
      if (rank <= precedence) return left;
      this.pos++;
      const first = left, second = this.expression(rank);
      left = run => {
        const a = first(run), b = second(run);
        if (op === "/" && b === 0) throw new FormulaError("arithmetic", at, "Cannot divide by zero.");
        return checked(op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b, at);
      };
    }
  }

  private atom(): Expression {
    const at = this.pos;
    const sign = this.take(/^[+-]/);
    if (sign) {
      this.spaces();
      const value = this.atom();
      return run => sign === "-" ? -value(run) : value(run);
    }
    if (this.take(/^\(/)) {
      const value = this.expression();
      if (!this.take(/^\)/)) this.unexpected("Close the expression with “)”.");
      return value;
    }
    if (this.take(/^\{/)) {
      const entries: Expression[] = [];
      do { entries.push(this.expression()); } while (this.take(/^,/));
      if (!this.take(/^\}/)) this.unexpected("Separate pool entries with commas and close the pool with “}”.");
      return this.term(at, 0, run => entries.map(entry => ({ value: entry(run), active: true })));
    }
    const number = this.take(/^\d+/);
    if (this.take(/^d/i)) {
      const count = Number(number || 1), sides = this.take(/^\d+/);
      if (!sides) this.unexpected("Expected a number of faces after “d”, such as d20.");
      const faces = Number(sides);
      if (count < 1 || faces < 1 || faces > 1_000_000)
        throw new FormulaError("limit", at, "Use at least one die with 1 to 1,000,000 faces.");
      this.minimumDraws += count;
      return this.term(at, faces, run => Array.from({ length: count }, () => ({ value: run.draw(faces, at), active: true })));
    }
    if (!number) {
      const previous = this.source.slice(0, at).trimEnd().at(-1);
      this.unexpected(`Expected a number, die or expression${previous ? " after “" + previous + "”" : ""}.`);
    }
    const value = checked(Number(number + this.take(/^\.\d+/)), at);
    return () => value;
  }

  private term(start: number, faces: number, initial: (run: Run) => Result[]): Expression {
    const modifiers: Modifier[] = [];
    let counted = false;
    while (true) {
      const at = this.pos;
      const name = this.take(/^([kd][hl]?|rr?|xo?|cs|cf)/i).toLowerCase();
      if (!name) break;
      if (counted) throw new FormulaError("unsupported", at, "Place the success or failure count last.");
      const suffix = this.take(/^\d+/);
      if (name[0] === "k" || name[0] === "d") {
        const count = Number(suffix || 1);
        if (!Number.isSafeInteger(count) || count < 1)
          throw new FormulaError("limit", at, "Keep or drop a positive whole number of results.");
        const high = name === "k" || name.endsWith("h");
        modifiers.push(results => {
          const ranked = results.filter(r => r.active).sort((a,b) => high ? b.value - a.value : a.value - b.value);
          const discard = name[0] === "k" ? ranked.slice(count) : ranked.slice(0, count);
          for (const result of discard) result.active = false;
        });
        continue;
      }
      const op = this.take(/^(?:>=|<=|=|>|<)/);
      if (suffix && op) throw new FormulaError("unsupported", at, "Use one comparison per modifier, such as x=6.");
      const targetText = op ? this.take(/^\d+/) : suffix;
      counted = name === "cs" || name === "cf";
      if (!targetText && (op || counted)) this.unexpected(`Expected a target number after “${name}${op}”.`);
      const target = checked(Number(targetText || (name.startsWith("r") ? 1 : faces)), at);
      const matches = (n: number) => compare(n, op, target);
      if (counted) {
        modifiers.push(results => {
          for (const result of results) if (result.active) result.count = Number(matches(result.value));
        });
        continue;
      }
      if (!faces) throw new FormulaError("unsupported", at, "Apply rerolls and explosions to dice inside the pool.");
      const recursive = name === "rr" || name === "x";
      if (recursive && matches(1) && matches(faces))
        throw new FormulaError("limit", at, `“${name}” would trigger on every face. Change its condition.`);
      modifiers.push((results, run) => {
        const initialCount = results.length;
        for (let i = 0; i < (recursive ? results.length : initialCount); i++) {
          const result = results[i];
          if (!result.active || !matches(result.value)) continue;
          if (name.startsWith("r")) {
            result.rerolled = true;
            result.active = false;
          } else result.exploded = true;
          results.push({ value: run.draw(faces, at), active: true });
        }
      });
    }
    const term = this.source.slice(start, this.pos);
    return run => {
      const results = initial(run);
      for (const modify of modifiers) modify(results, run);
      const total = results.reduce((sum, r) => r.active ? checked(sum + (r.count ?? r.value), start) : sum, 0);
      run.terms.push({ term, results, total });
      return total;
    };
  }
}

export function offlineRoll(formula: string, repeat = 1, seed = randomBytes(16).toString("hex")) {
  let drawn = 0;
  try {
    const expression = new Parser(formula).parse(repeat);
    const next = generator(seed);
    const draw = (faces: number, offset: number) => {
      if (drawn >= maxDraws) throw new FormulaError("limit", offset, `Exceeded ${maxDraws} dice including extra rolls.`);
      drawn++;
      return next(faces);
    };
    const rolls = Array.from({ length: repeat }, () => {
      const terms: Term[] = [];
      return { formula, total: expression({ draw, terms }), terms };
    });
    const structuredContent = { engine: "offline", seed, rolls };
    return { structuredContent, content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }] };
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    const position = error.offset + 1;
    const where = error.offset === formula.length ? "the end of the formula" : `character ${position} near “${formula.slice(error.offset, error.offset + 12)}”`;
    const text = `Offline roll failed at ${where}. ${error.message} ${drawn ? "No totals returned." : "No dice were rolled."}`;
    return { isError: true, structuredContent: { engine: "offline", code: error.code, position, drawn },
      content: [{ type: "text" as const, text }] };
  }
}
