// Keep file identity separate from the browser's cache and viewer state.
// The same rules run in Foundry and when the server stages explicit paths.
const cacheKeys = new Set([
  "v", "ver", "version", "rev", "revision", "build", "hash", "t", "ts", "time", "timestamp",
  "mtime", "lastmodified", "updated", "cb", "cache", "cachekey", "bust", "cachebust",
  "cachebuster", "nocache", "rnd", "random", "_",
]);

function cacheQuery(query: string) {
  // A bare timestamp, dotted version or hexadecimal build hash.
  if (/^(?:\d+(?:\.\d+)*|[a-f\d]{8,64})$/i.test(query)) return true;
  // Check every parameter, including HTML-escaped separators. Never extract
  // just the first version from a signed or transformed URL.
  return query.split(/&(?:amp;)?/i).every(part => {
    const match = /^([a-z_-]+)=([a-z\d._~:-]+)$/i.exec(part);
    if (!match) return false;
    const name = match[1] === "_" ? "_" : match[1].toLowerCase().replace(/[_-]/g, "");
    return cacheKeys.has(name);
  });
}

function viewerFragment(fragment: string) {
  // A named anchor, PDF page, media time range or spatial media fragment.
  return /^#(?:[\w.~-]+|page=\d+|t=(?:npt:)?[\d.:]+(?:,[\d.:]+)?|xywh=(?:(?:pixel|percent):)?\d+(?:,\d+){3})$/i.test(fragment);
}

export function parseAssetReference(reference: string, origin?: string) {
  const value = origin && reference.startsWith(origin + "/")
    ? reference.slice(origin.length + 1) : reference;
  const hash = value.indexOf("#");
  const fragment = hash < 0 ? "" : value.slice(hash);
  const resource = hash < 0 ? value : value.slice(0, hash);
  const mark = resource.indexOf("?");
  const path = mark < 0 ? resource : resource.slice(0, mark);
  const remote = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path);
  let reason: string | undefined;
  if ((mark >= 0 || fragment) && !/\.[a-z\d]{2,6}$/i.test(path)) reason = "ambiguous file path";
  else if (mark >= 0 && (remote || !cacheQuery(resource.slice(mark + 1))))
    reason = "query may control access or change file content";
  else if (fragment && !viewerFragment(fragment)) reason = "unrecognized link fragment";
  return { path, fragment, reason };
}

// Keep unresolved inputs distinct so they cannot authorize a base-file rewrite.
export function foundryAssetPath(reference: string, origin?: string) {
  const { path, reason } = parseAssetReference(reference, origin);
  return reason ? reference : path;
}
