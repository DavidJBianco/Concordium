export type Portion = {
  type: string;
  resistant?: boolean;
  vulnerable?: boolean;
  immune?: boolean;
};

export interface Hit {
  kind: "hit" | "debuff";
  points: number;
  portions: Portion[];
  divisor?: 1 | 2 | 4;
}

// One instance of damage. The caller supplies the total after critical dice,
// plus the GM's type rulings. Never combine attacks before slot conversion.
export function previewHit(hit: Hit, before: number, resistance: number, pointsPerSlot: number) {
  if (
    ![before, resistance, pointsPerSlot].every(Number.isSafeInteger) ||
    before < 0 ||
    resistance < 0 ||
    pointsPerSlot < 1
  )
    throw Error("Review Health Bar and DR.");
  const names = hit.portions.map((p) => p.type.trim().toLowerCase());
  if (new Set(names).size !== names.length) throw Error("List each damage type once.");
  const incoming = Math.floor(hit.points / (hit.divisor ?? 1));
  const absorbed = hit.kind === "debuff" ? 0 : Math.min(incoming, resistance);
  const net = incoming - absorbed;
  // A remainder would require choosing which type gets the extra point.
  if (net % names.length)
    throw Error("Uneven split after DR. Resolve the remainder with the GM before applying damage.");
  const share = net / names.length;
  const parts = hit.portions.map((p) => {
    const reduced = p.resistant ? Math.floor(share / 2) : share;
    return { type: p.type, share, points: p.immune ? 0 : reduced * (p.vulnerable ? 2 : 1), immune: !!p.immune };
  });
  const effective = parts.reduce((n, p) => n + p.points, 0);
  const after = Math.max(0, before - Math.floor(effective / pointsPerSlot));
  return { before, after, incoming, absorbed, parts, effective, pointsPerSlot };
}
