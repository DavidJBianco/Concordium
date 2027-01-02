import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { isBuiltin } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { stageNode } from "artificium-build";
import { skillFiles } from "../dist/shared/installed.js";

// Pin the official standalone archive, independently of the build host's Node.
export const nodeRuntime = {
  version: "24.24.0",
  sha256: "a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14",
  binarySHA256: "83f766c7d54f39f0f8f99bf6ae4364c1db505399c2fb270155d3d975d2789c37",
  licenseSHA256: "0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b"
};
const { version, sha256 } = nodeRuntime;
const runtime = "node-v" + version + "-darwin-arm64";
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit" });
const digest = async file => createHash("sha256").update(await readFile(file)).digest("hex");

async function installRuntime(stage, contents) {
  const archive = resolve("dist", runtime + ".tar.gz");
  if (await digest(archive).catch(e => { if (e.code !== "ENOENT") throw e; }) !== sha256) {
    const download = join(stage, "node.tar.gz");
    run("curl", "--fail", "--location", "--proto", "=https", "--show-error", "--silent", "--max-time", "180",
      "-o", download, "https://nodejs.org/dist/v" + version + "/" + runtime + ".tar.gz");
    if (await digest(download) !== sha256) throw new Error("Node archive checksum mismatch");
    await rename(download, archive);
  }
  await stageRuntime(archive, stage, contents);
}

export async function stageRuntime(archive, stage, contents) {
  const executable = "MacOS/node", license = "Resources/Node-LICENSE.txt";
  const { nodePath, licensePath } = await stageNode({
    archive, parent: stage, version, platform: "darwin", arch: "arm64", sha256, executable, license
  });
  // Contents already has the companion resources. packageMac removes the entire scratch tree.
  await copyFile(nodePath, join(contents, executable));
  await copyFile(licensePath, join(contents, license));
}

export async function installServer(resources) {
  const outfile = join(resources, "dist/server/cli.mjs");
  // The CLI's LevelDB binding must remain a loadable Mach-O outside the JS bundle.
  const binding = join(resources, "../Frameworks/classic-level.node");
  await mkdir(dirname(binding), { recursive: true });
  await copyFile("node_modules/classic-level/prebuilds/darwin-x64+arm64/classic-level.node", binding);
  run("codesign", "--force", "--sign", "-", "--timestamp=none", binding);
  const { metafile } = await build({
    entryPoints: ["dist/server/cli.js"], bundle: true, platform: "node", format: "esm", target: "node24",
    // The UMD entry wraps require(), hiding its relative imports from esbuild.
    alias: { "jsonc-parser": "jsonc-parser/lib/esm/main.js" },
    plugins: [{ name: "leveldb-binding", setup(builder) {
      builder.onLoad({filter: /\/classic-level\/binding\.js$/}, () => ({
        contents: 'module.exports = loadLevelBinding();'
      }));
    }}],
    // Use ws's portable implementation without probing for optional native addons.
    define: { CONCORDIUM_INSTALLED: "true", "process.env.WS_NO_BUFFER_UTIL": "true",
      "process.env.WS_NO_UTF_8_VALIDATE": "true" }, metafile: true, outfile,
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url); const loadLevelBinding = () => require("../../../Frameworks/classic-level.node");' }
  });
  for (const output of Object.values(metafile.outputs)) {
    for (const item of output.imports) {
      if (!isBuiltin(item.path)) throw new Error("Unbundled dependency: " + item.path);
    }
  }
  // The native executable also links the SwiftPM library.
  const packages = new Set(["node_modules/artificium-desktop"]);
  for (const file of Object.keys(metafile.inputs)) {
    const match = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if (match) packages.add(match[1]);
  }
  const notices = [
    await readFile("node_modules/classic-level/deps/leveldb/leveldb-1.20/LICENSE", "utf8"),
    await readFile("node_modules/classic-level/deps/snappy/snappy/COPYING", "utf8"),
  ];
  for (const folder of [...packages].sort()) {
    const { name, version, license } = JSON.parse(await readFile(join(folder, "package.json"), "utf8"));
    const files = (await readdir(folder)).filter(f => /^(licen[cs]e|notice|copying)(\.|$)/i.test(f));
    notices.push(name + " " + version + " (" + license + ")");
    // A few AWS packages declare Apache-2.0 without including the license file.
    if (!files.length && license === "Apache-2.0") {
      notices.push(await readFile("node_modules/@aws-sdk/client-s3/LICENSE", "utf8"));
    } else if (!files.length) throw new Error("Missing license for " + name);
    for (const file of files) notices.push(await readFile(join(folder, file), "utf8"));
  }
  await writeFile(join(resources, "Third-party notices.txt"), notices.join("\n\n"));
  for (const { name } of skillFiles) {
    const file = join("skills", name);
    await mkdir(dirname(join(resources, file)), { recursive: true });
    await copyFile(file, join(resources, file));
  }
  await mkdir(join(resources, "dist/module"));
  await copyFile("dist/module/setup.html", join(resources, "dist/module/setup.html"));
}

export async function packageMac({ version, buildNumber, appResources, moduleZip }) {
  if (process.platform !== "darwin" || process.arch !== "arm64") throw new Error("Build on an Apple Silicon Mac.");
  const label = version + "-" + buildNumber;
  const output = resolve("dist/macos", label);
  const stage = await mkdtemp(resolve("dist/macos-build-"));
  let mounted = false;
  try {
    const volume = join(stage, "volume");
    const app = join(stage, "Concordium.app");
    const contents = join(app, "Contents");
    const resources = join(contents, "Resources");
    await appResources(pathToFileURL(contents + "/"), true);
    run("plutil", "-insert", "LSMinimumSystemVersion", "-string", "15.0", join(contents, "Info.plist"));
    await installRuntime(stage, contents);
    await installServer(resources);
    const reader = join(contents, "MacOS/document-reader");
    run("swiftc", "-O", "-target", "arm64-apple-macosx15.0", "companion/document-reader.swift", "-o", reader);
    run("codesign", "--force", "--sign", "-", "--timestamp=none", reader);
    run("swift", "scripts/macos-icons.swift", stage);
    run("iconutil", "-c", "icns", join(stage, "Concordium.iconset"), "-o", join(resources, "Concordium.icns"));
    run(process.execPath, "scripts/build-companion.mjs", "installed", join(contents, "MacOS/Concordium"));
    run("codesign", "--force", "--sign", "-", "--timestamp=none", app);
    run("codesign", "--verify", "--deep", "--strict", app);
    await mkdir(volume);
    await rename(app, join(volume, "Concordium.app"));
    await symlink("/Applications", join(volume, "Applications"));
    const image = "Concordium-" + label + "-macos-arm64.dmg";
    const icon = join(volume, ".VolumeIcon.icns");
    run("iconutil", "-c", "icns", join(stage, "Concordium-installer.iconset"), "-o", icon);
    // Creating from a folder drops its custom icon flag. Set it on the
    // actual volume before compressing so the icon survives downloads.
    run("swift", "scripts/installer-art.swift", stage);
    await mkdir(join(volume, ".background"));
    run("tiffutil", "-cathidpicheck", join(stage, "installer.png"), join(stage, "installer@2x.png"),
      "-out", join(volume, ".background/installer.tiff"));
    const writable = join(stage, "writable.dmg");
    const mount = join(stage, "mount");
    run("hdiutil", "create", "-volname", "Concordium", "-format", "UDRW", "-fs", "HFS+",
      "-srcfolder", volume, writable);
    run("hdiutil", "attach", "-nobrowse", "-mountpoint", mount, writable);
    mounted = true;
    try {
      run("SetFile", "-a", "C", mount);
      run("uv", "run", "--cache-dir", "dist/uv-cache", "--locked", "--script", "scripts/installer-layout.py", "write", mount);
    } finally {
      run("hdiutil", "detach", mount);
      mounted = false;
    }
    run("hdiutil", "convert", writable, "-format", "UDZO", "-o", join(stage, image));
    // Finder also supports a file icon, stored separately in local metadata.
    run("swift", "scripts/macos-icons.swift", "--set-icon", icon, join(stage, image));
    await moduleZip(join(stage, "concordium.zip"), true);
    await writeFile(join(stage, "module.json"), execFileSync("unzip", ["-p", join(stage, "concordium.zip"), "module.json"]));
    const files = [image, "concordium.zip", "module.json"];
    const lines = await Promise.all(files.map(async f => await digest(join(stage, f)) + "  " + f));
    await writeFile(join(stage, "SHA256SUMS.txt"), lines.join("\n") + "\n");
    await mkdir(output, { recursive: true });
    for (const file of [...files, "SHA256SUMS.txt"]) await rename(join(stage, file), join(output, file));
    console.log("Built " + output);
  } finally {
    if (!mounted) await rm(stage, { recursive: true, force: true });
  }
}
