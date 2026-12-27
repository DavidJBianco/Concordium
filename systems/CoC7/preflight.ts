import { actorFor } from "../../module/session.js";
import type { SheetActor, SheetItem } from "../../module/sheet.js";
import { preflightOperation, type Preflight } from "./preflight-contract.js";

declare const game: {
  user: { isGM: boolean };
  system: { id: string; version: string };
  version: string;
  settings: { get(scope: string, key: string): unknown };
};

interface Tagged {
  flags?: { CoC7?: { cocidFlag?: { id?: string } } };
}
interface BookRecord {
  id: string;
  cocid: string;
  initialReading: boolean;
  fullStudies: number;
  progress: number;
  necessary: number;
  spellsLearned: string[];
}
interface Spell extends Tagged {
  _id: string;
  name: string;
  type: string;
}

export function supportsPreflight() {
  return (
    game.user?.isGM === true &&
    game.system.id === "CoC7" &&
    game.system.version === "9.2" &&
    game.version === "14.371" &&
    typeof game.settings?.get === "function"
  );
}

const cocid = (item: Tagged) => item.flags?.CoC7?.cocidFlag?.id || "";
const normalized = (name: string) => name.normalize("NFKC").trim().toLowerCase();
function readerBook(actor: SheetActor, uuid: string) {
  const book = actor.items.contents.find((i) => i.uuid === uuid && i.type === "book");
  if (!book || (actor as SheetActor & { type?: string }).type !== "character")
    throw Error("Select this investigator's owned book.");
  const { books } = actor.system as { books: BookRecord[] };
  const key = cocid(book as SheetItem & Tagged);
  // Native getBook accepts either local ID or CoCID. A copied book can share its history.
  const matches = books.filter((r) => r.id === book.id || (key && key === r.cocid));
  const [record] = matches;
  if (matches.length > 1 || (record && record.id === book.id && key && record.cocid && key !== record.cocid))
    throw Error("Ambiguous book history. Review the reader in Foundry.");
  const system = book.system as { study: { necessary: number }; itemDocuments: Spell[] };
  const study = {
    bookUuid: book.uuid,
    initialReading: record ? record.initialReading : false,
    fullStudies: record ? record.fullStudies : 0,
    progress: record ? record.progress : 0,
    necessary: record ? record.necessary : system.study.necessary,
  };
  return { study, record, system };
}

function spellEvidence(actor: SheetActor, book: ReturnType<typeof readerBook>, spellId: string) {
  // Native book.system.itemDocuments is initialized by Foundry. Linked compendium
  // keys need a separate native lookup and must never be guessed from a title.
  const matches = book.system.itemDocuments.filter((s) => s._id === spellId);
  const [spell] = matches;
  if (matches.length !== 1 || spell.type !== "spell" || !normalized(spell.name))
    throw Error("Select a unique embedded spell in this book. Review linked spells in Foundry.");
  const recorded = book.record ? book.record.spellsLearned.includes(spellId) : false;
  const candidates: NonNullable<Preflight["spell"]>["candidates"] = [];
  for (const item of actor.items.contents) {
    if (item.type !== "spell") continue;
    // Granting a spell can generate a fresh Item ID and leave spellsLearned empty.
    // A matching name alone is only a reason to stop, never proof of identity.
    if (item.id === spellId) candidates.push({ itemUuid: item.uuid, match: "id" });
    else if (cocid(spell) && cocid(spell) === cocid(item as SheetItem & Tagged))
      candidates.push({ itemUuid: item.uuid, match: "cocid" });
    else if (normalized(item.name!) === normalized(spell.name)) candidates.push({ itemUuid: item.uuid, match: "name" });
  }
  return { spellId, recorded, candidates };
}

export function inspectPreflight(input: unknown): Preflight {
  if (!supportsPreflight()) throw Error("Review this procedure in the native Keeper session.");
  const i = preflightOperation.input.parse(input);
  const actor = actorFor(i.subjectUuid);
  const opponent = i.opponentUuid ? actorFor(i.opponentUuid) : null;
  const chatMode = game.settings.get("core", "messageMode");
  if (typeof chatMode !== "string" || !chatMode) throw Error("Review the native chat mode.");
  const reasons: Preflight["reasons"] = [];
  // The development table and opposed card can post publicly even in GM mode.
  const nativeAudience = i.procedure === "learn_spell" ? "unverified" : "public";
  if (i.audience === "private")
    reasons.push(nativeAudience === "public" ? "public_announcement" : "unverified_audience");
  let study = null;
  let spell = null;
  if (opponent) {
    const pow = (a: SheetActor) =>
      (a.system as { characteristics?: { pow?: { value?: number } } }).characteristics?.pow?.value;
    if (actor.uuid === opponent.uuid || !Number.isFinite(pow(actor)) || !Number.isFinite(pow(opponent)))
      throw Error("Select two different actors with POW.");
  } else {
    const book = readerBook(actor, i.bookUuid!);
    study = book.study;
    if (i.procedure === "initial_reading" && study.initialReading) reasons.push("already_read");
    if (i.procedure !== "initial_reading" && !study.initialReading) reasons.push("initial_reading_required");
    if (i.procedure === "full_study" && study.progress >= study.necessary) reasons.push("study_complete");
    if (i.spellId) {
      spell = spellEvidence(actor, book, i.spellId);
      if (spell.recorded) reasons.push("spell_recorded");
      if (spell.candidates.length) reasons.push("possible_duplicate");
    }
  }
  return preflightOperation.output.parse({
    subjectUuid: i.subjectUuid,
    actorUuid: actor.uuid,
    opponentUuid: i.opponentUuid ?? null,
    opponentActorUuid: opponent?.uuid ?? null,
    procedure: i.procedure,
    audience: i.audience,
    chatMode,
    nativeAudience,
    disposition: reasons.length ? "hold" : "keeper_review",
    reasons,
    study,
    spell,
  });
}
