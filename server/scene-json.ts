import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import type { z } from "zod";
import { imagePageInput } from "../shared/prep.js";
import { nativeMap, type sceneReviewInput } from "../shared/scene-json.js";
import { isLocalSessionSource } from "../shared/session-sources.mjs";
import type { CampaignWorkspace } from "./campaign-files.js";
import { confined, relative, segment } from "./campaign-paths.js";

type Input = z.output<typeof sceneReviewInput>;
const fileLimit = 64 * 1024 * 1024;
const inlineLimit = 2 * 1024 * 1024;
async function sourceText(workspace: CampaignWorkspace, source: Input["source"], campaign?: string) {
  if ("json" in source) {
    if (Buffer.byteLength(source.json) > inlineLimit) throw new Error("Use a campaign file for Scene JSON over 2 MiB.");
    return source.json;
  }
  if (campaign && source.campaign !== campaign) throw new Error("Choose the configured campaign for this endpoint.");
  if (!/\.json$/i.test(source.path) || isLocalSessionSource(source.path))
    throw new Error("Choose a campaign .json file outside recordings and transcripts.");
  const file = await confined(workspace.root, segment(source.campaign) + "/" + relative(source.path));
  try {
    const info = await stat(file);
    if (info.isFile() && info.size <= fileLimit) {
      const bytes = await readFile(file);
      if (bytes.length <= fileLimit) return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
  } catch { /* Do not expose host paths. */ }
  throw new Error("Choose a readable UTF-8 campaign Scene JSON file up to 64 MiB.");
}

function inspectImage(src: string, location: string) {
  if (imagePageInput.shape.src.safeParse(src).success && !src.includes("//")) return { path: src };
  const header = /^data:image\/(png|webp|jpeg);base64,/.exec(src);
  if (!header) throw new Error(location + " needs a relative Foundry image path or embedded PNG, JPEG or WebP.");
  const data = src.slice(header[0].length);
  if (data.length % 4 || /[^A-Za-z0-9+/=]/.test(data) || data.slice(0, -2).includes("="))
    throw new Error("Invalid base64 at " + location);
  const bytes = Buffer.from(data, "base64");
  const type = header[1];
  const matches = type === "png" ? bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
    bytes.toString("latin1", 12, 16) === "IHDR" &&
    bytes.subarray(-8, -4).toString("latin1") === "IEND"
    : type === "jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217
    : bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP" &&
      bytes.readUInt32LE(4) + 8 === bytes.length && ["VP8 ", "VP8X", "VP8L"].includes(bytes.toString("latin1", 12, 16));
  if (!matches || bytes.toString("base64") !== data) throw new Error("Invalid or mismatched embedded " + type + " at " + location);
  return { type, bytes: bytes.length };
}

export async function reviewScene(workspace: CampaignWorkspace, input: Input, campaign?: string) {
  const text = await sourceText(workspace, input.source, campaign);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("Invalid JSON. Select a single Foundry V14 Scene export."); }
  const parsed = nativeMap.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 6).map(i => {
      const where = i.path.join(".") || "scene";
      return where + ": " + (i.code === "unrecognized_keys" ? "unsupported " + i.keys.slice(0, 6).join(", ").slice(0, 100)
        : i.code === "too_big" && i.maximum === 0 ? "unsupported non-empty collection" : i.message.slice(0, 140));
    });
    throw new Error("Invalid or unsupported V14 map. " + issues.join(". "));
  }
  const map = parsed.data;
  const levels = new Set(map.levels.map(l => l._id));
  const regions = new Set(map.regions.map(r => r._id));
  if (!levels.has(map.initialLevel)) throw new Error("initialLevel must identify a supplied floor.");
  function checkLevels(ids: string[], where: string) {
    if (new Set(ids).size !== ids.length || ids.some(id => !levels.has(id))) throw new Error("Unknown or duplicate level at " + where);
  }
  function unique(items: { _id?: string }[], where: string) {
    const ids = items.flatMap(i => i._id ? [i._id] : []);
    if (new Set(ids).size !== ids.length) throw new Error("Duplicate document ID in " + where);
  }
  for (const list of ["levels", "regions", "walls", "lights"] as const) unique(map[list], list);
  for (const list of ["walls", "lights", "regions"] as const)
    map[list].forEach((item, i) => checkLevels(item.levels, list + "." + i));
  const warnings: string[] = [];
  const floors = map.levels.map(l => {
    const { bottom, top } = l.elevation;
    if (bottom !== null && top !== null && bottom >= top) throw new Error("Invalid elevation range for " + l.name);
    checkLevels(l.visibility?.levels ?? [], l.name + ".visibility");
    const images = (["background", "foreground"] as const).flatMap(layer => {
      const src = l[layer]?.src;
      return src ? [{ layer, ...inspectImage(src, l.name + "." + layer) }] : [];
    });
    if (!images.length) warnings.push("No image on " + l.name);
    return { id: l._id, name: l.name, bottom, top, images };
  });
  const affected: number[] = [];
  map.walls.forEach((w, i) => {
    const [x, y, u, v] = w.c;
    if (x === u && y === v) throw new Error("Zero-length wall at walls." + i);
    if (w.move === 10) {
      affected.push(i);
      if (input.movement10) w.move = input.movement10 === "block" ? 20 : 0;
    }
  });
  let stairs = 0, teleports = 0;
  for (const r of map.regions) {
    unique(r.behaviors, r.name + ".behaviors");
    const { bottom, top } = r.elevation;
    if (bottom !== null && top !== null && bottom > top) throw new Error("Invalid region elevation for " + r.name);
    for (const b of r.behaviors) {
      if (b.type === "changeLevel") {
        if ((r.levels.length || levels.size) < 2) throw new Error("Change Level requires at least two floors at " + r.name);
        stairs++;
      } else {
        if (b.system.destinations.some(s => !regions.has(s.slice(2)) || s.slice(2) === r._id))
          throw new Error("Missing or self-referencing teleport destination at " + r.name);
        teleports++;
      }
    }
  }
  const ready = !affected.length || !!input.movement10;
  if (!ready) warnings.push("Invalid wall move=10. Confirm blocking or passable movement with the GM and revalidate with movement10 set to block or pass.");
  if (stairs) warnings.push("Check stair elevation bounds after Foundry version migration.");
  if (floors.some(f => f.images.some(i => "path" in i))) warnings.push("Referenced files must be available in the target world.");
  const digest = createHash("sha256").update(input.movement10 ?? "unchanged").update("\0").update(text).digest("hex");
  return { map, report: {
    ready, ...(ready && { digest }), name: map.name, coreVersion: map._stats.coreVersion,
    width: map.width, height: map.height, grid: map.grid, initialLevel: map.initialLevel, floors,
    walls: map.walls.length, doors: map.walls.filter(w => w.door).length, lights: map.lights.length,
    regions: map.regions.length, stairs, teleports, warnings,
    movement: { count: affected.length, decision: input.movement10 ?? null,
      levels: [...new Set(affected.flatMap(i => map.walls[i].levels))], firstIndices: affected.slice(0, 20) }
  } };
}
