/** Foundry scene coordinates. Never infer allegiance, reach or protection from a token. */
export interface Point {
  x: number;
  y: number;
}
export interface TemplateRegion {
  uuid: string;
  shapes: (Point & { type: string; radius?: number })[];
  flags: Record<string, Record<string, unknown>>;
}
export interface AreaToken {
  uuid: string;
  name: string;
  level: string;
  elevation: number;
  hidden: boolean;
  actor?: { uuid: string; statuses: Set<string> };
  getCenterPoint(source: unknown): Point;
  object: { animationContexts?: { size: number }; checkCollision(point: Point, options: { type: string }): boolean };
  testInsideRegion(region: TemplateRegion): boolean;
  toObject(): unknown;
}
export function included(tokens: AreaToken[], region: TemplateRegion) {
  return tokens.filter((t) => t.testInsideRegion(region)).map((t) => t.uuid);
}

export function behind(from: Point, anchor: Point, pixels: number): Point {
  const dx = anchor.x - from.x,
    dy = anchor.y - from.y;
  const length = Math.hypot(dx, dy);
  if (!length && pixels) throw new Error("Behind is ambiguous for coincident centers. Supply a point.");
  const scale = pixels ? pixels / length : 0;
  return { x: Math.round(anchor.x + dx * scale), y: Math.round(anchor.y + dy * scale) };
}

export function* gridPoints(rect: Point & { width: number; height: number }, size: number, from: Point, reach: number) {
  // Bound the scan independently of scene dimensions. Include boundaries only inside the map.
  for (const offset of [0.5, 0]) {
    const start = (edge: number, coord: number) =>
      edge + size * (offset + Math.max(0, Math.ceil((coord - reach - edge) / size - offset)));
    for (let y = start(rect.y, from.y); y < rect.y + rect.height && y <= from.y + reach; y += size)
      for (let x = start(rect.x, from.x); x < rect.x + rect.width && x <= from.x + reach; x += size) yield { x, y };
  }
}

export interface Goals {
  prefer: string[];
  require: string[];
  avoid: string[];
  protect: string[];
}
interface Coverage {
  inside: string[];
  // The active adapter decides which additional creatures can be protected at this center.
  protected?: string[];
  distance: number;
}

export function chooseArea(points: Iterable<Point>, goals: Goals, evaluate: (p: Point) => Coverage | undefined) {
  const { prefer, require, avoid, protect } = goals;
  const wanted = new Set([...prefer, ...require]);
  let best:
    | (Coverage & { center: Point; protected: string[]; affected: string[]; collateral: string[]; hits: number })
    | undefined;
  let tested = 0;
  for (const center of points) {
    if (++tested > 8192) throw new Error("Search too large. Specify a token or exact point.");
    const area = evaluate(center);
    if (
      !area ||
      avoid.some((id) => area.inside.includes(id)) ||
      ![...require, ...protect].every((id) => area.inside.includes(id))
    )
      continue;
    const protectedIds = [...new Set([...protect, ...(area.protected ?? [])])];
    const affected = area.inside.filter((id) => !protectedIds.includes(id));
    const hits = affected.filter((id) => wanted.has(id)).length;
    if (wanted.size && !hits) continue;
    const collateral = affected.filter((id) => !wanted.has(id));
    if (
      !best ||
      hits > best.hits ||
      (hits === best.hits &&
        (collateral.length < best.collateral.length ||
          (collateral.length === best.collateral.length &&
            (protectedIds.length < best.protected.length ||
              (protectedIds.length === best.protected.length && area.distance < best.distance)))))
    )
      best = { ...area, center, protected: protectedIds, affected, collateral, hits };
  }
  if (!best)
    throw new Error("No legal center satisfies the requested range, line of effect and token constraints. No cast.");
  return { ...best, tested };
}
