import assert from "node:assert/strict";

export const edition = process.env.DND5E_EDITION || "modern";
assert.ok(["modern", "legacy"].includes(edition));
export const dnd5e = {
  id: "dnd5e",
  directory: process.env.DND5E_PATH,
  settings: { rulesVersion: edition },
};

export async function watchtowerActors(gm) {
  return gm.evaluate(async () => {
    const scene = await Scene.create({
      name: "The Broken Watchtower",
      width: 2000,
      height: 1500,
      grid: { size: 100 },
      navigation: true,
      tokenVision: false,
    });
    const sentry = await Actor.create({
      name: "Tower sentry",
      type: "npc",
      system: { attributes: { hp: { max: 12, value: 12, temp: 3 } }, details: { type: { value: "humanoid" } } },
    });
    const hero = await Actor.create({
      name: "Courier",
      type: "npc",
      system: {
        attributes: { hp: { max: 12, value: 12, temp: 3 }, spellcasting: "int" },
        spells: { spell3: { override: 3, value: 3 }, spell2: { override: 3, value: 3 } },
        abilities: { dex: { value: 18 }, int: { value: 18 } },
      },
    });
    const journal = await JournalEntry.create({ name: "Watchtower clue" });
    const packs = ["items", "equipment24", "spells24"];
    const items = [];
    for (const id of packs) {
      const pack = game.packs.get("dnd5e." + id);
      const index = await pack.getIndex();
      for (const name of id === "spells24"
        ? ["Hold Person"]
        : id === "items"
          ? ["Shortbow", "Arrow", "Arrows"]
          : ["Dagger"]) {
        const row = index.find((d) => d.name === name);
        if (row) items.push([name, pack.getUuid(row._id)]);
      }
    }
    return { scene: scene.uuid, hero: hero.uuid, sentry: sentry.uuid, journal: journal.uuid, items };
  });
}
export function nativeHP(gm, ids) {
  return gm.evaluate(
    (ids) =>
      ids.map((id) => {
        const doc = fromUuidSync(id);
        const { value, temp } = (doc.actor ?? doc).system.attributes.hp;
        return [value, temp];
      }),
    ids,
  );
}
