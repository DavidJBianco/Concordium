import { adapterSources, sharedSkillFiles } from "./adapter-sources.mjs";
import { build } from "esbuild";
import { releaseURLs } from "./release/policy.mjs";
import { buildRelease } from "./release.mjs";
import { installedModuleId, treeId } from "../dist/server/environment.js";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { ZipFile } from "yazl";
import { execFileSync } from "node:child_process";


const ids = (await readdir("systems", { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
const skillFiles = await sharedSkillFiles();
const sources = new Map();
for (const id of ids) {
  if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(id)) throw new Error("Invalid system directory");
  sources.set(id, await adapterSources(id));
}
for (const [layer, entry] of [["shared", "contract"], ["module", "adapter"]]) {
  const imports = ids.map((id, i) => `import { ${entry} as a${i} } from "./dist/systems/${id}/${entry}.js";`);
  const rows = ids.map((id, i) => {
    const source = sources.get(id);
    const metadata = layer === "shared" ? source : { fingerprint: source.fingerprint };
    return `{ ...a${i}, ...${JSON.stringify(metadata)} }`;
  });
  const contents = [
    ...imports,
    ...(layer === "shared" ? [`export const skillFiles = ${JSON.stringify(skillFiles)};`] : []),
    'export * from "./dist/shared/core.js";',
    'export { lookup, permittedOperations, effectiveChecks, validateInput } from "./dist/shared/systems.js";',
    `export const installed = [${rows.join(",")}];`
  ].join("\n");
  await build({ stdin: { contents, resolveDir: process.cwd() },
    bundle: true, format: "esm", outfile: "dist/" + layer + "/installed.js",
    external: layer === "shared" ? ["zod"] : [],
    plugins: [{ name: "single-core", setup(b) {
      b.onResolve({ filter: /^\.\.\/\.\.\/module\// }, args => ({ path: "./" + args.path.split("/").pop(), external: true }));
    }}] });
}
const { installed } = await import("../dist/shared/installed.js");
// Fail a build before it can advertise an unusable contract.
const names = new Set(["invoke_system", "query_system"]);
const guideIds = new Set(skillFiles.map(s => s.id));
for (const [i, c] of installed.entries()) {
  if (c.id !== ids[i] || c.api !== 2 || !c.guideText.trim() || !/^[a-zA-Z0-9_-]+$/.test(c.guide)) throw new Error("Invalid adapter " + ids[i]);
  for (const id of [c.guide, ...c.skills.map(s => s.id)]) {
    if (guideIds.has(id)) throw new Error("Duplicate skill " + id);
    guideIds.add(id);
  }
  for (const op of c.operations) {
    if (!op.id.startsWith(c.id + ".") || !Number.isSafeInteger(op.revision) || op.revision < 1) throw new Error("Invalid operation " + op.id);
    for (const name of [op.id, op.tool].filter(Boolean)) {
      if (names.has(name)) throw new Error("Duplicate operation or tool " + name);
      names.add(name);
    }
  }
}
const moduleDir = new URL("../dist/module/", import.meta.url);
await mkdir(moduleDir, { recursive: true });
await copyFile("node_modules/zod/LICENSE", new URL("zod-LICENSE", moduleDir));
const { version, base, buildNumber, moduleVersion } = await buildRelease();
const manifest = JSON.parse(await readFile(new URL("../module/module.json", import.meta.url), "utf8"));
const { compatibility } = manifest;
manifest.version = moduleVersion;
await writeFile(new URL("module.json", moduleDir), JSON.stringify(manifest, null, 2) + "\n");
const metadata = `export const { version, buildNumber, moduleVersion } = ${JSON.stringify({ version, buildNumber, moduleVersion })};\n`;
await writeFile(new URL("../shared/build-info.js", moduleDir), metadata);
for (const file of ["setup.html", "control.css"]) {
  await copyFile(new URL("../module/" + file, import.meta.url), new URL(file, moduleDir));
}
await copyFile(new URL("../LICENSE", import.meta.url), new URL("LICENSE", moduleDir));

await build({ entryPoints: ["dist/shared/pairing-wire.js"], bundle: true, platform: "browser",
  format: "esm", external: ["crypto"], define: { window: "globalThis" }, outfile: "dist/module/pairing-wire.js" });
await copyFile("node_modules/tssrp6a/LICENSE", new URL("tssrp6a-LICENSE", moduleDir));
await copyFile(new URL("../shared/asset-path.js", moduleDir), new URL("asset-path.js", moduleDir));

const contract = await readFile(new URL("../shared/bridge-protocol.js", moduleDir), "utf8");
const license = await readFile(new URL("LICENSE", moduleDir), "utf8");
const notice = license.match(/^Copyright \(c\) (.+)$/m)?.[1];
if (!notice) throw new Error("Missing copyright notice in LICENSE.");
const moduleInfo = id => contract + metadata + "export const licenseText = " + JSON.stringify(license) + ";\n" + `export const environment = ${JSON.stringify(id)};\n`;
await writeFile(new URL("build-info.js", moduleDir), moduleInfo(await treeId()));

async function appResources(contents, installed) {
  const template = await readFile(new URL("../companion/macos/Info.plist", import.meta.url), "utf8");
  const { minimum, maximum } = compatibility;
  const supported = minimum === maximum ? minimum : minimum + "–" + maximum;
  await mkdir(new URL("MacOS/", contents), { recursive: true });
  await mkdir(new URL("Resources/", contents), { recursive: true });
  await copyFile(new URL("LICENSE", moduleDir), new URL("Resources/LICENSE.txt", contents));
  await writeFile(new URL("Info.plist", contents),
    template.replace("@IDENTIFIER@", installed ? "dev.concordium.companion" : "dev.concordium.checkout")
      .replace("@BASE@", base).replace("@BUILD@", String(buildNumber))
      .replace("@VERSION@", version).replace("@FOUNDRY@", supported)
      .replace("@COPYRIGHT@", "© " + notice.replaceAll("&", "&amp;").replaceAll("<", "&lt;")));
}

async function moduleZip(file, installed) {
  const zip = new ZipFile();
  // Only package current source entries, even after a file was renamed or removed.
  const sources = await readdir(new URL("../module/", import.meta.url));
  const files = sources.filter(name => name.endsWith(".ts") && !name.endsWith(".d.ts"))
    .map(name => name.slice(0, -3) + ".js");
  for (const name of ["module.json", "LICENSE", "setup.html", "control.css", "build-info.js", "asset-path.js", "pairing-wire.js", "tssrp6a-LICENSE", "zod-LICENSE", "installed.js", ...files.sort()]) {
    if (installed && name === "module.json")
      zip.addBuffer(Buffer.from(JSON.stringify({ ...manifest, ...releaseURLs({ version, base }) }, null, 2) + "\n"), name);
    else if (installed && name === "build-info.js") zip.addBuffer(Buffer.from(moduleInfo(installedModuleId)), name);
    else zip.addFile(new URL(name, moduleDir), name);
  }
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(file));
}

if (process.platform === "darwin") {
  await mkdir("dist/helpers", { recursive: true });
  execFileSync("swiftc", ["companion/document-reader.swift", "-o", "dist/helpers/document-reader"], { stdio: "inherit" });
}
if (process.argv.includes("--companion")) await appResources(new URL("../Concordium.app/Contents/", moduleDir), false);
if (process.argv.includes("--package")) await moduleZip(new URL("../concordium.zip", moduleDir), false);
if (process.argv.includes("--macos")) {
  const { packageMac } = await import("./package-macos.mjs");
  await packageMac({ version, buildNumber, appResources, moduleZip });
}
