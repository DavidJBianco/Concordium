import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

// Each executable has exactly one entry point. Keep SwiftPM state separate
// from the source checkout, npm dependencies and the packaged application.
const variants = {
  development: [],
  installed: ["INSTALLED"],
  companion: ["COMPANION_TEST", "CompanionCheck.swift"],
  menu: ["COMPANION_MENU_TEST", "MenuCheck.swift"]
};
const [variant, destination] = process.argv.slice(2);
const [flag, check] = variants[variant];
const project = await mkdtemp(resolve("dist/swift-"));
try {
  await copyFile("companion/Package.swift", join(project, "Package.swift"));
  const source = join(project, "Sources");
  await mkdir(source);
  for (const file of await readdir("companion/macos")) {
    if (file.endsWith(".swift")) await copyFile(join("companion/macos", file), join(source, file));
  }
  if (check) await copyFile(join("tests", check), join(source, check));
  const args = ["build", "--package-path", project, "--disable-automatic-resolution",
    "--cache-path", join(project, "cache"), "--security-path", join(project, "security"),
    "--config-path", join(project, "config"), "-c", variant === "installed" ? "release" : "debug"];
  if (flag) args.push("-Xswiftc", "-D" + flag);
  execFileSync("swift", args, { stdio: "inherit" });
  const bin = execFileSync("swift", [...args, "--show-bin-path"], { encoding: "utf8" }).trim();
  await copyFile(join(bin, "Concordium"), destination);
} finally {
  await rm(project, { recursive: true, force: true });
}
