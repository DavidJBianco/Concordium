import { readFile } from "node:fs/promises";

// Product suffixes describe a release. Only the numeric build orders Foundry updates.
const suffix = /^(?:dev|(?:alpha|beta|rc)\.[1-9]\d*|trial\.[a-z0-9]+(?:-[a-z0-9]+)*\.[1-9]\d*|nightly\.\d{8}\.[1-9]\d*)$/;
const component = n => /^(?:0|[1-9]\d*)$/.test(n) && Number.isSafeInteger(Number(n));

export function releaseInfo({ version, buildNumber }) {
  const [base, ...label] = typeof version === "string" ? version.split("-") : [""];
  const parts = base.split(".");
  if (parts.length !== 3 || !parts.every(component) || version.length > 200 || (label.length && !suffix.test(label.join("-"))))
    throw new Error("Invalid Concordium product version: " + version);
  if (!Number.isSafeInteger(buildNumber) || buildNumber < 1)
    throw new Error("Expected a positive integer buildNumber.");
  return { version, base, buildNumber, moduleVersion: base + "." + buildNumber };
}

export function nextRelease(previous, record) {
  const next = releaseInfo(record);
  const old = previous.base.split(".").map(Number);
  const delta = next.base.split(".").map((n, i) => Number(n) - old[i]).find(n => n !== 0);
  if (delta === undefined) {
    if (previous.version === previous.base) throw new Error("Use a later base version after stable.");
    if (next.buildNumber <= previous.buildNumber) throw new Error("Increase buildNumber for this base version.");
  } else if (delta < 0) throw new Error("Cannot decrease the base version.");
  return next;
}

export async function buildRelease(file = process.env.CONCORDIUM_RELEASE_FILE) {
  const checkout = releaseInfo(JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")));
  if (!file) return checkout;
  const record = JSON.parse(await readFile(file, "utf8"));
  // A release job can supply its latest allocation, including a private or trial build.
  if (record.previous !== undefined) nextRelease(releaseInfo(record.previous), record);
  return nextRelease(checkout, record);
}
