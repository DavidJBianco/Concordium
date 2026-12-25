import {
  behind,
  chooseArea,
  gridPoints,
  included,
  type AreaToken,
  type Point,
  type TemplateRegion,
} from "../../module/area.js";
import { viewed } from "../../module/play.js";
import { exclusive } from "../../module/session.js";
import type { Command } from "./contract.js";
import { prepareActivity, subjectSpeaker } from "./activity.js";
import type { Activity, SheetActor, SheetItem } from "./sheet.js";
import type { Data } from "../../shared/systems.js";

type Preview = Extract<Command, { action: "preview_template" }>;
type Cast = Extract<Command, { action: "cast_template" }>;
type Scene = {
  uuid: string;
  active: boolean;
  tokens: { contents: AreaToken[] };
  walls: { contents: { toObject(): unknown }[] };
  grid: { size: number; distance: number; units: string; type: number };
  createEmbeddedDocuments(type: "Region", data: Data[]): Promise<TemplateRegion[]>;
};
declare const canvas: {
  scene: Scene;
  level: { id: string };
  dimensions: { sceneRect: Point & { width: number; height: number; contains(x: number, y: number): boolean } };
  grid: { measurePath(points: Point[]): { distance: number } };
};
declare const CONFIG: {
  Region: {
    documentClass: new (
      data: Data,
      options: { parent: Scene },
    ) => TemplateRegion & { updateShapeConstraints(): void; area: number };
  };
  Token: { documentClass: { prototype: AreaToken } };
  ChatMessage: {
    dataModels: {
      usage: { schema: { getField(key: string): { constructor: { getDescriptors(tokens: AreaToken[]): Data[] } } } };
    };
  };
  DND5E: { areaTargetTypes: { sphere: { template: string } } };
};
declare const CONST: { REGION_VISIBILITY: { ALWAYS: number } };
declare const Hooks: {
  call(name: string, a: Activity, data: unknown): boolean;
  callAll(name: string, a: Activity, data: unknown): void;
};
declare const game: { system: { version: string }; user: { name: string; color: unknown; can(key: string): boolean } };
const descriptors = () => CONFIG.ChatMessage.dataModels.usage.schema.getField("targets").constructor;
export function supportsTemplates() {
  return (
    /^6\.1\./.test(game.system.version) &&
    typeof CONFIG.Region.documentClass === "function" &&
    typeof CONFIG.Region.documentClass.prototype.updateShapeConstraints === "function" &&
    typeof CONFIG.Token.documentClass.prototype.testInsideRegion === "function" &&
    CONFIG.DND5E.areaTargetTypes.sphere.template === "circle" &&
    typeof descriptors().getDescriptors === "function"
  );
}

const sculptSources = new Set([
  "Compendium.dnd5e.classfeatures.Item.6VBXkjjBgjSpNElh",
  "Compendium.dnd5e.classes24.Item.phbwzdSculptSpel",
]);
// Evaluate eligibility once per preview. Only creatures actually inside a
// candidate consume its protection allowance. Others may stay outside for free.
function sculpt(
  actor: SheetActor,
  item: SheetItem,
  level: number,
  caster: AreaToken,
  forced: AreaToken[],
  spare: AreaToken[],
) {
  const feature =
    item.system.school === "evo" &&
    actor.items.contents.find((f) => {
      const source = f._stats?.compendiumSource;
      return f.type === "feat" && source && sculptSources.has(source) && f.system.identifier === "sculpt-spells";
    });
  if (forced.length && !feature) throw new Error("Sculpt Spells requires the owned D&D5e feature and an evocation.");
  const limit = level + 1;
  if (forced.length > limit || forced.some((t) => t.actor?.uuid === actor.uuid))
    throw new Error("Choose at most spell level + 1 other creatures for Sculpt Spells.");
  const eligible = new Set(
    [...forced, ...spare]
      .filter(
        (t) =>
          feature &&
          t.actor?.uuid !== actor.uuid &&
          !actor.statuses?.has("blinded") &&
          !t.hidden &&
          !t.actor?.statuses.has("invisible") &&
          !caster.object.checkCollision(center(t), { type: "sight" }),
      )
      .map((t) => t.uuid),
  );
  if (forced.some((t) => !eligible.has(t.uuid)))
    throw new Error("Cannot verify sight for Sculpt Spells. Review visibility in Foundry.");
  const optional = spare.filter((t) => !forced.includes(t)).map((t) => t.uuid);
  return {
    feature: feature ? feature.uuid : undefined,
    at(inside: string[]) {
      const needed = optional.filter((id) => inside.includes(id));
      if (forced.length + needed.length > limit || needed.some((id) => !eligible.has(id))) return;
      return needed;
    },
  };
}

// Canvas positions interpolate during movement. Review persisted token coordinates.
function center(t: AreaToken) {
  const { x, y } = t.getCenterPoint(t.toObject());
  return { x, y };
}
function battlefield() {
  viewed();
  const scene = canvas.scene,
    grid = scene.grid,
    levelId = canvas.level.id;
  if (
    !scene.active ||
    !game.user.can("REGION_CREATE") ||
    grid.type !== 1 ||
    !/^ft\.?$/i.test(grid.units) ||
    !(grid.size > 0 && grid.distance > 0)
  )
    throw new Error("Use an active square-grid scene in feet with Region permission, or place manually.");
  const tokens = scene.tokens.contents.filter((t) => t.level === levelId);
  if (tokens.length > 100 || tokens.some((t) => !t.actor || !t.object || t.elevation !== tokens[0].elevation))
    throw new Error(
      "Use manual placement for mixed elevations, unavailable tokens or more than 100 tokens on a level.",
    );
  if (tokens.some((t) => t.object.animationContexts?.size))
    throw new Error("Wait for token movement to finish and preview again.");
  const token = (id: string) => {
    const t = tokens.find((t) => t.uuid === id);
    if (!t) throw new Error("Choose an exact token on this scene and level: " + id);
    return t;
  };
  const stamp = JSON.stringify([
    scene.uuid,
    levelId,
    grid,
    canvas.dimensions.sceneRect,
    scene.walls.contents.map((w) => w.toObject()),
    tokens.map((t) => {
      const { x, y, width, height, shape, depth, elevation, rotation } = t.toObject() as Data;
      return [
        t.uuid,
        t.name,
        t.hidden,
        t.actor!.uuid,
        [...t.actor!.statuses],
        x,
        y,
        width,
        height,
        shape,
        depth,
        elevation,
        rotation,
      ];
    }),
  ]);
  return { scene, levelId, tokens, token, stamp };
}

function plan(input: Preview, checks: string[], reviewed?: Point) {
  const { subjectUuid, itemUuid, activityId, spellSlot, audience, placement, require, prefer, avoid, protect, spare } =
    input;
  const { actor, item, a, subject } = prepareActivity(
    { action: "use_activity", subjectUuid, itemUuid, activityId, spellSlot, audience, mode: "auto" },
    checks,
  );
  const target = a?.target as
    | {
        template?: { type: string; size: number; units: string; count: number };
        affects?: { type: string; choice: boolean; special: string };
      }
    | undefined;
  const shape = target?.template,
    affects = target?.affects;
  const range = Number(a?.range?.value);
  // The 2014 SRD entry leaves affects.type blank. Do not generalize this to unknown spells.
  const legacyFireball =
    item._stats?.compendiumSource?.startsWith("Compendium.dnd5e.spells.Item.") &&
    item.system.identifier === "fireball" &&
    item.system.school === "evo" &&
    item.system.level === 3;
  if (
    !a?.uuid ||
    item.type !== "spell" ||
    a.type !== "save" ||
    a.requiresConcentration ||
    a.consumption.targets.length ||
    a.damage?.onSave !== "half" ||
    a.effects?.length ||
    !shape ||
    shape.type !== "sphere" ||
    shape.count !== 1 ||
    !affects ||
    (affects.type !== "creature" && !(legacyFireball && affects.type === "")) ||
    affects.choice ||
    affects.special ||
    shape.units !== "ft" ||
    a.range?.units !== "ft" ||
    !(Number.isFinite(range) && range > 0 && Number.isFinite(shape.size) && shape.size > 0)
  )
    throw new Error(
      "Use manual placement for this activity. Directed placement requires one fixed save-for-half sphere.",
    );
  const { scene, levelId, tokens, token, stamp } = battlefield();
  const caster = token(subjectUuid),
    origin = center(caster);
  const slot = actor.system.spells![spellSlot];
  const { level, value } = slot;
  const protection = sculpt(actor, item, level, caster, protect.map(token), spare.map(token));
  for (const id of [...prefer, ...require, ...avoid]) token(id);
  if (
    [...prefer, ...require].some((id) => protect.includes(id) || spare.includes(id) || avoid.includes(id)) ||
    avoid.some((id) => protect.includes(id))
  )
    throw new Error("Conflicting requested, protected or avoided tokens.");
  if (placement.kind === "optimize" && !prefer.length && !require.length)
    throw new Error("Choose preferred or required creatures to optimize.");
  const rect = canvas.dimensions.sceneRect,
    scale = scene.grid.size / scene.grid.distance;
  const radius = shape.size;
  const points = reviewed
    ? [reviewed]
    : placement.kind === "point"
      ? [{ x: placement.x, y: placement.y }]
      : placement.kind === "relative"
        ? [behind(origin, center(token(placement.tokenUuid)), placement.behindFeet * scale)]
        : gridPoints(rect, scene.grid.size, origin, range * scale);
  const regionData = (center: Point) => ({
    name: item.name + " [" + game.user.name + "]",
    color: game.user.color,
    levels: [levelId],
    shapes: [{ type: "circle", ...center, radius: radius * scale, rotation: 0 }],
    restriction: { enabled: true, type: "move" },
    visibility: CONST.REGION_VISIBILITY.ALWAYS,
    highlightMode: "coverage",
    flags: {
      dnd5e: {
        activity: a.uuid,
        item: itemUuid,
        origin: subjectUuid,
        spellLevel: level,
        dimensions: { size: radius, units: scene.grid.units },
      },
    },
  });
  const area = chooseArea(points, input, (p) => {
    if (!rect.contains(p.x, p.y)) return;
    const distance = canvas.grid.measurePath([origin, p]).distance;
    if (!Number.isFinite(distance) || distance > range || caster.object.checkCollision(p, { type: "move" })) return;
    const region = new CONFIG.Region.documentClass(regionData(p), { parent: scene });
    region.updateShapeConstraints();
    if (!(region.area > 0)) return;
    const inside = included(tokens, region);
    const additional = protection.at(inside);
    if (!additional) return;
    return { distance, inside, protected: additional };
  });
  if (area.affected.some((id) => token(id).hidden))
    throw new Error("Hidden recipients require private GM adjudication. Place manually.");
  if (new Set(area.inside.map((id) => token(id).actor!.uuid)).size !== area.inside.length)
    throw new Error("Several covered tokens share an actor. Adjudicate shared damage manually.");
  const feature = area.protected.length ? protection.feature : undefined;
  const data = regionData(area.center);
  const signature = JSON.stringify([
    stamp,
    item.toObject(),
    feature,
    level,
    value,
    data,
    area.inside,
    area.protected,
    range,
    area.distance,
  ]);
  const report = {
    subjectUuid,
    itemUuid,
    activityId,
    spellSlot,
    audience,
    sceneUuid: scene.uuid,
    levelId,
    level,
    radius,
    range,
    ...area,
    spare,
    tokens: area.inside.map((uuid) => ({ uuid, name: token(uuid).name })),
    search: placement.kind === "optimize" ? "square centers and intersections" : "specified point",
    placement,
    avoid,
    require,
    prefer,
    ...(feature && { feature, protection: "Automatic save and no damage. GM must confirm caster sight." }),
  };
  return { signature, report, actor, a, subject, data, scene, tokens, token, stamp, value };
}

type Saved = { input: Preview; signature: string; center: Point; valid: () => boolean; expires: number };
const plans = new Map<string, Saved>();
export function clearPlans() {
  plans.clear();
}
export function previewTemplate(input: Preview, valid: () => boolean, checks: string[]) {
  const { signature, report } = plan(input, checks);
  const planId = crypto.randomUUID();
  for (const [key, p] of plans) if (p.expires <= Date.now() || plans.size >= 32) plans.delete(key);
  plans.set(planId, { input, signature, center: report.center, valid, expires: Date.now() + 300000 });
  return { ...report, planId };
}

export function checkTemplate(cmd: Cast, checks: string[]) {
  const saved = plans.get(cmd.planId);
  if (!saved || saved.input.subjectUuid !== cmd.subjectUuid || !saved.valid() || saved.expires <= Date.now())
    throw new Error("Missing, used or expired plan. Preview again.");
  const current = plan(saved.input, checks, saved.center);
  if (current.report.protected.length && !cmd.confirmSight)
    throw new Error("Confirm that the caster can see each protected creature.");
  if (current.signature !== saved.signature) throw new Error("Scene, spell or resources changed. Preview again.");
  return current;
}

export async function castTemplate(cmd: Cast, valid: () => boolean, checks: string[]): Promise<Data> {
  const { actor, subject, a, scene, report, data, tokens, token, stamp, value } = checkTemplate(cmd, checks);
  return exclusive(actor.uuid, async () => {
    const { spellSlot, audience, affected, inside, level } = report;
    const targets = descriptors().getDescriptors(affected.map(token));
    const speaker = subjectSpeaker(subject, actor);
    const info: Data = { ...report, planId: cmd.planId };
    plans.delete(cmd.planId);
    try {
      const result = await a.use(
        { subsequentActions: false, spell: { slot: spellSlot }, create: { measuredTemplate: false } },
        { configure: false },
        {
          rollMode: audience,
          data: { speaker, system: { targets }, flags: { concordium: { areaTargets: affected } } },
        },
      );
      info.messageUuid = result?.message?.uuid;
      const actual = result?.message?.system?.targets;
      if (
        JSON.stringify(result?.message?.getFlag?.("concordium", "areaTargets")) !== JSON.stringify(affected) ||
        !valid() ||
        !info.messageUuid ||
        result?.templates?.length ||
        !actual ||
        actual.length !== affected.length ||
        !affected.every((id) => actual.some((t) => t.token === id && t.actor === token(id).actor!.uuid)) ||
        actor.system.spells?.[spellSlot]?.value !== value - 1 ||
        battlefield().stamp !== stamp
      )
        throw new Error("Card targets, slot or scene could not be verified.");
      // Mirror the native Region data and creation hooks without opening a second placement prompt.
      const config = { color: game.user.color, shapes: [{ type: "circle", size: report.radius }] };
      const original = JSON.stringify(config);
      if (Hooks.call("dnd5e.preCreateMeasuredTemplate", a, config) === false || JSON.stringify(config) !== original)
        throw new Error("Native placement blocked or changed. Check the existing card.");
      const rows = [data];
      const expected = JSON.stringify(rows);
      if (
        Hooks.call("dnd5e.createMeasuredTemplate", a, rows) === false ||
        JSON.stringify(rows) !== expected ||
        !valid() ||
        battlefield().stamp !== stamp
      )
        throw new Error("Region creation blocked or changed.");
      const created = await scene.createEmbeddedDocuments("Region", rows);
      const [region] = created;
      info.regionUuid = region?.uuid;
      if (created.length !== 1 || !region || !valid()) throw new Error("Inspect the scene for the template.");
      Hooks.callAll("dnd5e.postCreateMeasuredTemplate", a, created);
      const [shape] = region.shapes;
      if (
        battlefield().stamp !== stamp ||
        region.shapes.length !== 1 ||
        shape.type !== "circle" ||
        shape.x !== report.center.x ||
        shape.y !== report.center.y ||
        shape.radius !== data.shapes[0].radius ||
        region.flags.dnd5e?.origin !== cmd.subjectUuid ||
        region.flags.dnd5e?.spellLevel !== level ||
        region.flags.dnd5e?.activity !== a.uuid ||
        region.flags.dnd5e?.item !== report.itemUuid ||
        JSON.stringify(included(tokens, region)) !== JSON.stringify(inside)
      )
        throw new Error("Placed area differs from preview.");
      return { ...info, status: "used" };
    } catch (error) {
      return {
        ...info,
        status: "unknown",
        reason: error instanceof Error ? error.message : "Inspect card, map and slot. Do not recast.",
      };
    }
  });
}
