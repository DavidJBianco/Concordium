import assert from "node:assert/strict";
export const id = "dungeon-crawler-carl",
  fixture = { id, directory: process.env.CARL_PATH, world: "prize-floor", prize: true };
export const basic = { strength: 5, constitution: 6, dexterity: 6, intelligence: 5, charisma: 4 };
export function tools(call) {
  const create = async (type, data, parentUuid) =>
    (await batch({ op: "create", type, data, parentUuid }))[0].document.uuid;
  const batch = async (...operations) => (await call("apply_document_batch", { operations })).results;
  const update = (uuid, data) => batch({ op: "update", uuid, data });
  const sheet = (subjectUuid) => call("inspect_actor", { subjectUuid });
  const look = async (subjectUuid) => (await sheet(subjectUuid)).extensions[id];
  const ref = async (subjectUuid) => ({ subjectUuid, expectedRevision: (await look(subjectUuid)).revision });
  const act = async (tool, uuid, params) => {
    const r = await call(tool, { ...(await ref(uuid)), ...params });
    assert.ok(r.result, JSON.stringify(r));
    return r.result;
  };
  const item = async (owner, name, img, item) =>
    (
      await call("create_carl_item", {
        owner: owner ? await ref(owner) : undefined,
        name,
        img,
        item,
        ...(owner && item.contents && { releaseContents: true }),
      })
    ).result.itemUuid;
  const take = async (uuid, itemUuid, step) =>
    act("resolve_carl_reward", uuid, {
      step,
      itemUuid,
      gmConfirmed: true,
      ...(step === "claim" && { releaseContents: true }),
    });
  const roll = (uuid, action, audience = "public") => act("roll_carl_action", uuid, { action, audience });
  const advance = (uuid, checkpoint) =>
    act("advance_carl_actor", uuid, { checkpoint, gmConfirmed: true, audience: "public" });
  const health = (uuid, change) => act("change_carl_health", uuid, { change });
  return { create, batch, update, look, sheet, ref, act, item, take, roll, advance, health };
}
