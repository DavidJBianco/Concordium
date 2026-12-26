import { readFile } from "node:fs/promises";

// The fourth Foundry component orders stages within a single base version.
const offsets = { dev: 0, alpha: 100, beta: 200, rc: 300 };
const product = /^(\d+\.\d+\.\d+)(?:-(dev|alpha|beta|rc)\.([1-9]\d?))?$/;

export function releaseInfo(record) {
  const version = record?.version;
  const match = typeof version === "string" && version.length <= 200 && product.exec(version);
  if (!match || !match[1].split(".").every(n => Number.isSafeInteger(Number(n)) && String(Number(n)) === n))
    throw new Error("Invalid Concordium product version: " + version);
  if (Object.hasOwn(record, "buildNumber")) throw new Error("Remove buildNumber. It is derived from version.");
  const [, base, stage, sequence] = match;
  const buildNumber = stage ? offsets[stage] + Number(sequence) : 400;
  return { version, base, buildNumber, moduleVersion: base + "." + buildNumber };
}

export function nextRelease(previous, record) {
  const next = releaseInfo(record);
  const old = previous.base.split(".").map(Number);
  const delta = next.base.split(".").map((n, i) => Number(n) - old[i]).find(n => n !== 0);
  if (delta === undefined) {
    if (previous.version === previous.base) throw new Error("Use a later base version after stable.");
    if (next.buildNumber <= previous.buildNumber) throw new Error("Use a later prerelease or stable version.");
  } else if (delta < 0) throw new Error("Cannot decrease the base version.");
  return next;
}

export async function buildRelease(file = process.env.CONCORDIUM_RELEASE_FILE) {
  const checkout = releaseInfo(JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")));
  if (!file) return checkout;
  const record = JSON.parse(await readFile(file, "utf8"));
  // A rehearsal can also check its candidate against the last published version.
  if (record.previous !== undefined) nextRelease(releaseInfo(record.previous), record);
  return nextRelease(checkout, record);
}
