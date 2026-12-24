import { build } from "esbuild";
import { buildRelease } from "./release.mjs";
import { installedModuleId, treeId } from "../dist/server/environment.js";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { ZipFile } from "yazl";

const moduleDir = new URL("../dist/module/", import.meta.url);
await mkdir(moduleDir, { recursive: true });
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
const moduleInfo = id => contract + metadata + `export const environment = ${JSON.stringify(id)};\n`;
await writeFile(new URL("build-info.js", moduleDir), moduleInfo(await treeId()));

async function appResources(contents, installed) {
  const template = await readFile(new URL("../companion/macos/Info.plist", import.meta.url), "utf8");
  const license = await readFile(new URL("LICENSE", moduleDir), "utf8");
  const notice = license.match(/^Copyright \(c\) (.+)$/m)?.[1];
  if (!notice) throw new Error("Missing copyright notice in LICENSE.");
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
  for (const name of ["module.json", "LICENSE", "setup.html", "control.css", "build-info.js", "asset-path.js", "pairing-wire.js", "tssrp6a-LICENSE", ...files.sort()]) {
    if (installed && name === "build-info.js") zip.addBuffer(Buffer.from(moduleInfo(installedModuleId)), name);
    else zip.addFile(new URL(name, moduleDir), name);
  }
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(file));
}

if (process.argv.includes("--companion")) await appResources(new URL("../Concordium.app/Contents/", moduleDir), false);
if (process.argv.includes("--package")) await moduleZip(new URL("../concordium.zip", moduleDir), false);
if (process.argv.includes("--macos")) {
  const { packageMac } = await import("./package-macos.mjs");
  await packageMac({ version, buildNumber, appResources, moduleZip });
}
