import { join } from "node:path";
import { buildRelease } from "../release.mjs";
import { verifyBundle } from "./bundle.mjs";

const info = await buildRelease();
const dir = join("dist/macos", info.version + "-" + info.buildNumber);
verifyBundle(dir, info);
