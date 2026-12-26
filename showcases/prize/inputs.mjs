import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export const castImage = new URL("./cast.png", import.meta.url);

export async function readBrief() {
  const brief = await readFile(new URL("./brief.md", import.meta.url), "utf8");
  const logStart = brief.search(/^## Private floor manager log$/m);
  const publicPart = brief.slice(0, logStart);
  const data = publicPart.match(/^```json\n([\s\S]+?)\n```$/m);
  const pages = [...publicPart.matchAll(/^```md\n([\s\S]+?)\n```$/gm)].map((m) => m[1]);
  if (!data || pages.length !== 2 || logStart < 0) {
    throw new Error("Expected Prize build data, two player pages and a private floor manager log.");
  }
  const { cast, maps } = JSON.parse(data[1]);
  return {
    cast,
    maps,
    pages: [...pages, brief.slice(logStart).trim()],
    hash: createHash("sha256").update(brief).digest("hex"),
  };
}
