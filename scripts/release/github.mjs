import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { repo } from "./policy.mjs";

export function run(cmd, ...args) {
  return execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }).trim();
}
export const git = (...args) => run("git", ...args);
export const gh = (...args) => run("gh", ...args);
export function api(path, body) {
  const args = ["api", "repos/" + repo + "/" + path];
  if (!body) return JSON.parse(gh(...args));
  const { method = "POST", ...data } = body;
  return JSON.parse(execFileSync("gh", [...args, "-X", method, "--input", "-"], {
    input: JSON.stringify(data), encoding: "utf8"
  }));
}
export function output(values) {
  for (const [key, value] of Object.entries(values)) {
    if (!/^[a-zA-Z0-9./_-]+$/.test(String(value))) throw Error("Invalid workflow output");
    appendFileSync(process.env.GITHUB_OUTPUT, key + "=" + value + "\n");
  }
}
