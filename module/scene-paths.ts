import type { SessionCommand } from "../shared/session.js";

type Request = Extract<SessionCommand, { action: "check_scene_readiness" }>;
type Expectation = NonNullable<Request["expectations"]>[number];
type Point = { x: number; y: number; elevation?: number };
export interface PathToken {
  uuid: string;
  level: string;
  hidden: boolean;
  sight: { enabled: boolean };
  getMovementOrigin(): Point;
  getVisionOrigin(): Point;
  object?: {
    document: PathToken;
    checkCollision(destination: Point, options: { origin: Point; type: "move" | "sight"; mode: "any" }): boolean;
  } | null;
}
interface Scene {
  uuid: string;
  initialLevel?: { id: string };
  tokenVision: boolean;
  tokens: { contents: PathToken[] };
}
declare const canvas: { ready: boolean; scene?: Scene; level?: { id: string } };

// A GM's visible tokens and combined vision sources are not a player's view.
// Test one directed segment without selecting tokens, switching scenes or moving.
export function checkPaths(scene: Scene, request: Request) {
  const levelId = request.levelId ?? scene.initialLevel?.id;
  const find = (uuid: string) => scene.tokens.contents.find((t) => t.uuid === uuid);
  return (request.expectations ?? []).map((expectation: Expectation) => {
    const { kind, fromTokenUuid, to, expected } = expectation;
    const base = { ...expectation, levelId };
    const unknown = (reason: string) => ({ ...base, status: "unknown" as const, reason });
    try {
      const from = find(fromTokenUuid);
      const target = typeof to === "string" ? find(to) : undefined;
      if (!from || (typeof to === "string" && !target)) return unknown("token_not_in_scene");
      if (from === target) return unknown("same_token");
      if (!levelId || from.level !== levelId || (target && target.level !== levelId)) return unknown("wrong_level");
      if (typeof canvas === "undefined" || !canvas?.ready || canvas.scene !== scene || canvas.level?.id !== levelId)
        return unknown("view_scene_level_first");
      const object = from.object;
      if (object?.document !== from || (target && target.object?.document !== target))
        return unknown("token_not_rendered");
      const result = (predicted: string, reason: string) => ({
        ...base,
        status: predicted === expected ? ("match" as const) : ("mismatch" as const),
        predicted,
        reason,
        targetHidden: target?.hidden,
      });
      if (kind === "visibility") {
        if (target?.hidden) return result("obscured", "target_hidden");
        if (!scene.tokenVision) return result("visible", "scene_vision_unrestricted");
        if (!from.sight.enabled) return unknown("observer_sight_disabled");
      }
      const type = kind === "movement" ? "move" : "sight";
      const point = (token: PathToken) => (type === "move" ? token.getMovementOrigin() : token.getVisionOrigin());
      const origin = point(from);
      const destination = typeof to === "string" ? point(target!) : to;
      if (
        ![origin, destination].every(
          (p) =>
            Number.isFinite(p.x) && Number.isFinite(p.y) && (p.elevation === undefined || Number.isFinite(p.elevation)),
        )
      )
        return unknown("invalid_point");
      const blocked = object.checkCollision(destination, { origin, type, mode: "any" });
      if (typeof blocked !== "boolean") return unknown("collision_unavailable");
      const predicted = kind === "visibility" ? (blocked ? "obscured" : "visible") : blocked ? "blocked" : "clear";
      return result(predicted, blocked ? "collision" : "no_collision");
    } catch {
      return unknown("collision_unavailable");
    }
  });
}
