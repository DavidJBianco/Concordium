import { assetKind } from "./asset-fields.js";

// Adapters expose only allowlisted core settings for writes. Other settings
// are inspected for possible references without returning their values.
type Data = Record<string, unknown>;
interface Settings {
  get(scope: string, key: string): unknown;
  set(scope: string, key: string, value: unknown): Promise<unknown>;
  storage?: Map<string, { contents: { key: string; value: unknown; user?: unknown }[] }>;
}
declare const game: {
  world: { id: string; background?: string; description?: string };
  settings?: Settings;
};
const core = ["combatTrackerConfig", "prototypeTokenOverrides", "fonts"];
function data(value: unknown): Data {
  if (value && typeof value === "object" && "toObject" in value && typeof value.toObject === "function")
    return value.toObject(true);
  return structuredClone(value ?? {}) as Data;
}
export function worldSetting(key: string) {
  if (!core.includes(key) || !game.settings) throw new Error("Unsupported world setting.");
  const settings = game.settings;
  const read = () => data(settings.get("core", key));
  return {
    uuid: "Setting.core." + key, documentName: "WorldSetting",
    toObject: () => ({ key, value: read() }),
    async update(patch: Data) {
      const value = read();
      for (const [field, next] of Object.entries(patch)) {
        if (assetKind("WorldSetting", field, { key }) !== "path") throw new Error("Unsupported setting field.");
        const parts = field.split(".").slice(1);
        let target = value;
        for (const part of parts.slice(0, -1)) {
          if (!Object.hasOwn(target, part)) throw new Error("Setting changed.");
          target = target[part] as Data;
        }
        target[parts.at(-1)!] = next;
      }
      await settings.set("core", key, value);
      return true;
    },
  };
}

export function inspectSettings(inspect: (doc: {
  uuid: string; documentName: string; toObject(): Data; update(changes: Data): Promise<unknown>;
}) => void, errors: string[]) {
  const readonly = (uuid: string, documentName: string, value: Data) =>
    inspect({ uuid, documentName, toObject: () => value, async update() { throw new Error("Read only"); } });
  readonly("World." + game.world.id, "World", { background: game.world.background, description: game.world.description });
  if (!game.settings?.get) return;
  for (const key of core) {
    try { inspect(worldSetting(key)); }
    catch { errors.push("Setting.core." + key); }
  }
  const settings = game.settings.storage?.get("world");
  if (!settings) return;
  for (const entry of settings.contents) {
    if (entry.user || !entry.key || entry.key.startsWith("core.")) continue;
    try {
      const value = entry.value;
      readonly("Setting." + entry.key, "ModuleSetting", { value: typeof value === "string" ? value : data(value) });
    } catch { errors.push("Setting." + entry.key); }
  }
}
