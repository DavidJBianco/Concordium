import { renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { readPrivate } from "./profile.js";
import type { Identity } from "../shared/pairing-wire.js";

export function device(origin: string, { id, world, user, name, environment }: Identity) {
  return { origin, id, world, user, name, environment };
}
type Device = ReturnType<typeof device>;
type Saved = Device & { secret: string; lastSeen: string; profile: string };

export async function pairs(directory: string, profile: string) {
  const file = path.join(directory, "paired-worlds.json");
  let records: Saved[] = [];
  try { records = JSON.parse(await readPrivate(file)); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  function save(next: Saved[]) {
    const tmp = file + "." + randomUUID();
    writeFileSync(tmp, JSON.stringify(next), { flag: "wx", mode: 0o600 });
    renameSync(tmp, file);
    records = next;
  }
  return {
    list: () => records.filter(r => r.profile === profile).map(({ secret, profile, ...info }) => info),
    has: (id: string) => records.some(r => r.id === id),
    lookup(d: Device) {
      return records.find(r => r.profile === profile && r.origin === d.origin && r.world === d.world &&
        r.user === d.user && r.id === d.id && r.environment === d.environment)?.secret;
    },
    remember(d: Device, secret: string) {
      save([...records.filter(r => r.id !== d.id), { ...d, profile, secret, lastSeen: new Date().toISOString() }]);
    },
    forget(id: string) { save(records.filter(r => r.profile !== profile || r.id !== id)); }
  };
}
