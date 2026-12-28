// Only opaque, non-secret identifiers go on messages. Never persist request
// bodies, subjects, private outcomes or return values in player-readable flags.

interface Entry {
  uuid: string;
  author?: { id: string } | null;
  flags?: { concordium?: { operationId?: unknown } };
}
declare const game: { user: { id: string }; messages: { contents: Entry[] } };
declare const Hooks: { on(event: string, handler: (message: Entry) => void): number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function postedId(m: Entry) {
  const id = m.flags?.concordium?.operationId;
  return typeof id === "string" && uuid.test(id) ? id.toLowerCase() : undefined;
}

// Build once on first keyed use in this GM tab. Retain reservations even if
// the message is edited/deleted. Always re-check the live document on reads.
let index: { collection: typeof game.messages; author: string; ids: Map<string, Set<string>> } | undefined;
function remember(m: Entry) {
  if (!index || index.collection !== game.messages || m.author?.id !== index.author) return;
  const id = postedId(m);
  if (!id) return;
  const messages = index.ids.get(id) ?? new Set<string>();
  messages.add(m.uuid);
  index.ids.set(id, messages);
}
export function operationMessages(id: string) {
  if (!index) {
    Hooks.on("createChatMessage", remember);
    Hooks.on("updateChatMessage", remember);
  }
  if (index?.collection !== game.messages || index.author !== game.user.id) {
    index = { collection: game.messages, author: game.user.id, ids: new Map() };
    for (const m of game.messages.contents) remember(m);
  }
  return index.ids.get(id);
}

// Reserve synchronously before any dice are evaluated. This is a local guard,
// not a cross-browser lock. Recovery always uses a separate read-only query.
export function reservePost(id?: string) {
  if (!id) return;
  if (operationMessages(id)) throw Error("Operation ID already used in this GM session. Inspect chat before continuing.");
  index!.ids.set(id, new Set());
}
export function verifyPost(m: Entry, id: string) {
  if (postedId(m) !== id || m.author?.id !== game.user.id)
    throw Error("Posted message identity unconfirmed. Inspect chat before continuing.");
  remember(m);
}
