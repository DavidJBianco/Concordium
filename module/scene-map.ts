import { resolve, type Doc } from "./documents.js";
import type { Input } from "../shared/campaign.js";

interface Point { x: number; y: number }
interface Rect extends Point { width: number; height: number }
interface MarkerDoc extends Doc, Point {
  label?: string; hidden?: boolean; includedInLevel(id: string): boolean;
  getCenterPoint?(): Point;
}
interface Scene extends Doc {
  dimensions: { sceneRect: Rect };
  grid: { size: number; isGridless: boolean; getOffsetRange(r: Rect): number[]; getVertices(o: { i: number; j: number }): Point[] };
  createThumbnail(options: object): Promise<{ thumb: string }>;
  levels: { get(id: string): Doc | undefined };
  notes: { contents: MarkerDoc[] }; tokens: { contents: MarkerDoc[] };
}
export async function sceneMap({ sceneUuid, levelId, proposals }: Input<"preview_scene_map">) {
  const doc = resolve(sceneUuid);
  if (doc.documentName !== "Scene") throw new Error("Select a scene.");
  const scene = doc as Scene;
  const level = scene.levels.get(levelId);
  if (!level) throw new Error("Select a level ID from this scene.");
  const { x, y, width, height } = scene.dimensions.sceneRect;
  const scale = Math.min(1280 / width, 960 / height);
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  const { thumb } = await scene.createThumbnail({ level: levelId, width: w, height: h, format: "image/png" });
  const art = new Image();
  art.src = thumb;
  await art.decode();
  const docs = [...scene.notes.contents, ...scene.tokens.contents];
  const visible = docs.filter(d => d.includedInLevel(levelId));
  const legendCount = Math.min(visible.length + proposals.length, 12);
  const out = document.createElement("canvas");
  const left = 56, top = 26;
  out.width = w + left; out.height = h + top + legendCount * 19;
  const g = out.getContext("2d");
  if (!g) throw new Error("Canvas rendering unavailable.");
  g.fillStyle = "#20252c"; g.fillRect(0, 0, out.width, out.height);
  const background = level.toObject().background as { color?: string } | undefined;
  g.fillStyle = background?.color || "#555555";
  g.fillRect(left, top, w, h);
  g.drawImage(art, left, top, w, h);
  const px = (n: number) => left + (n - x) * w / width;
  const py = (n: number) => top + (n - y) * h / height;
  const grid = scene.grid;
  const [i0, j0, i1, j1] = grid.getOffsetRange(scene.dimensions.sceneRect);
  const drawGrid = !grid.isGridless && (i1 - i0) * (j1 - j0) <= 30000;
  g.save(); g.beginPath(); g.rect(left, top, w, h); g.clip();
  if (drawGrid) {
    g.beginPath(); g.strokeStyle = "rgba(200,215,230,0.45)"; g.lineWidth = 0.7;
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
      const vertices = grid.getVertices({ i, j });
      g.moveTo(px(vertices[0].x), py(vertices[0].y));
      for (const p of vertices.slice(1)) g.lineTo(px(p.x), py(p.y));
      g.closePath();
    }
    g.stroke();
  }
  g.restore();
  g.fillStyle = "#ffffff"; g.font = "12px sans-serif";
  const tick = Math.max(1, Math.ceil(80 / (grid.size * scale))) * grid.size;
  for (let n = Math.ceil(x / tick) * tick; n < x + width; n += tick) g.fillText(String(n), px(n), top - 7);
  for (let n = Math.ceil(y / tick) * tick; n < y + height; n += tick) g.fillText(String(n), 4, py(n) + 11);
  const markers: { uuid: string; name: string; kind: string; x: number; y: number; center: Point; hidden: boolean; onImage: boolean }[] = [];
  const draw = (d: MarkerDoc, kind: string, position: Point, center: Point) => {
    const onImage = center.x >= x && center.x < x + width && center.y >= y && center.y < y + height;
    markers.push({ uuid: d.uuid, name: d.label ?? d.name ?? "", kind, x: position.x, y: position.y, center, hidden: !!d.hidden, onImage });
    if (!onImage) return;
    const cx = px(center.x), cy = py(center.y);
    g.fillStyle = kind === "proposal" ? "#faad4c" : kind === "pin" ? "#8de5ed" : "#dfb6fe";
    g.strokeStyle = "#151821"; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, 8, 0, 2 * Math.PI); g.fill(); g.stroke();
    g.fillStyle = "#151821"; g.textAlign = "center"; g.font = "bold 11px sans-serif"; g.fillText(String(markers.length), cx, cy + 4);
    g.textAlign = "left";
  };
  for (const d of visible) {
    draw(d, d.documentName === "Note" ? "pin" : "token", d, d.getCenterPoint?.() ?? { x: d.x, y: d.y });
  }
  for (const p of proposals) {
    const d = docs.find(d => d.uuid === p.uuid);
    if (!d) throw new Error("Proposals must identify a pin or token in this scene.");
    const center = d.getCenterPoint?.() ?? d;
    draw(d, "proposal", p, { x: p.x + center.x - d.x, y: p.y + center.y - d.y });
  }
  g.font = "13px sans-serif";
  markers.slice(0, legendCount).forEach((m, i) => {
    g.fillStyle = m.kind === "proposal" ? "#faad4c" : m.kind === "pin" ? "#8de5ed" : "#dfb6fe";
    g.fillText((i + 1) + "  " + m.name + " · " + m.kind + " (" + m.x + ", " + m.y + ")" + (m.hidden ? " · hidden" : ""), left, top + h + (i + 1) * 19 - 4);
  });
  return {
    sceneUuid, levelId, level: level.name, bounds: { x, y, width, height }, imageRect: { x: left, y: top, width: w, height: h },
    gridSize: grid.size, gridDrawn: drawGrid, markers, image: out.toDataURL("image/png").split(",")[1]
  };
}
