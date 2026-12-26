import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { cast, castImage, crew, log, tide } from "../showcases/last-broadcast/inputs.mjs";
import { castImage as prizeImage, readBrief } from "../showcases/prize/inputs.mjs";

async function checkCastSheet(url, cells) {
  const png = await readFile(url);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  const width = png.readUInt32BE(16);
  assert.ok(width > 0 && width % 3 === 0);
  assert.equal(png.readUInt32BE(20), width);
  assert.equal(cells, 9, "Each portrait or reward needs one cell in the 3×3 sheet.");
}

test("Last Broadcast pairs the crew and cast with portraits and separates the Keeper log", async () => {
  await checkCastSheet(castImage, cast.length + Object.keys(crew).length);
  assert.match(log, /^## Keeper only$/m);
  assert.doesNotMatch(tide, /Keeper only|18:50/);
  assert.match(tide, /19:10/);
});

test("Prize opening uses the full brief hash, valid cast placements and two public pages", async () => {
  const { cast, maps, pages, hash } = await readBrief();
  const source = await readFile(new URL("../showcases/prize/brief.md", import.meta.url));
  assert.equal(hash, createHash("sha256").update(source).digest("hex"));
  await checkCastSheet(prizeImage, cast.length + 2);
  assert.equal(maps.length, 4);
  for (const [name, placements, , hidden] of maps) {
    for (const index of Object.keys(placements)) assert.ok(cast[index], name);
    for (const index of hidden) assert.ok(placements[index], name);
  }
  assert.equal(pages.length, 3);
  assert.match(pages[0], /^# Receipt 007/);
  assert.match(pages[1], /^# Dispatch docket/);
  assert.match(pages[2], /^## Private floor manager log/);
  for (const page of pages.slice(0, 2)) assert.doesNotMatch(page, /Private floor manager log/);
});
