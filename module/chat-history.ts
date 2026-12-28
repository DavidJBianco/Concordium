import { operationMessages, postedId } from "./chat-operations.js";
import type { SessionCommand } from "../shared/session.js";
import { extensions } from "./adapters.js";

type Query = Extract<SessionCommand, { action: "read_chat_history" }>;
interface StoredRoll {
  formula?: string;
  total?: number;
  dice?: { faces: number; results: { result: number; active?: boolean; discarded?: boolean }[] }[];
}
interface ChatEntry {
  uuid: string;
  timestamp: number;
  visible: boolean;
  isContentVisible: boolean;
  type: string;
  author?: { id: string; name: string } | null;
  speaker: { alias?: string; actor?: string; scene?: string; token?: string };
  whisper: string[];
  blind: boolean;
  content?: string;
  flavor?: string;
  rolls: StoredRoll[];
  system?: Record<string, unknown>;
}
declare const game: { user: { id: string; isGM: boolean }; messages: { contents: ChatEntry[]; get(id: string): ChatEntry | undefined } };

// Never render a card, run enrichers or send raw flags, HTML, datasets or roll options.
function plainText(raw?: string) {
  if (!raw) return "";
  if (!/[<&]/.test(raw)) return raw.trim();
  const template = document.createElement("template");
  template.innerHTML = raw;
  const root = template.content;
  for (const el of root.querySelectorAll("script,style,template,button,input,select,textarea,[hidden],[aria-hidden=true],.secret:not(.revealed)"))
    el.remove();
  for (const el of root.querySelectorAll("br,p,div,li,section,tr")) el.append("\n");
  return (root.textContent ?? "").trim();
}

function speakerRefs({ actor, scene, token }: ChatEntry["speaker"]) {
  return {
    ...(actor && { actorUuid: "Actor." + actor }),
    ...(scene && token && { tokenUuid: "Scene." + scene + ".Token." + token })
  };
}

function rollSummary(roll: StoredRoll) {
  const dice = roll.dice ?? [];
  return {
    formula: roll.formula?.slice(0, 256),
    total: Number.isFinite(roll.total) ? roll.total : null,
    dice: dice.slice(0, 10).map(die => {
      const kept = die.results.filter(r => r.active !== false && !r.discarded).map(r => r.result);
      return { faces: die.faces, kept: kept.slice(0, 20), truncated: kept.length > 20 };
    }),
    truncated: dice.length > 10 || (roll.formula?.length ?? 0) > 256
  };
}

function summary(m: ChatEntry) {
  const text = plainText(m.content), flavor = plainText(m.flavor);
  return {
    messageUuid: m.uuid, timestamp: m.timestamp, type: m.type,
    authorId: m.author?.id, authorName: m.author?.name?.slice(0, 128),
    speaker: { alias: m.speaker.alias?.slice(0, 128), ...speakerRefs(m.speaker) },
    audience: m.whisper.length || m.blind ? "whisper" : "public",
    recipientIds: m.whisper.slice(0, 100), blind: m.blind,
    text: text.slice(0, 1200), flavor: flavor.slice(0, 256),
    rolls: m.rolls.slice(0, 10).map(rollSummary),
    truncated: text.length > 1200 || flavor.length > 256 || m.rolls.length > 10 || m.whisper.length > 100,
    ...extensions("chatMessage", m.uuid, adapter => adapter.chatMessage?.(m))
  };
}

export function readChatHistory(query: Query, roster?: Set<string>) {
  if (!game.user.isGM) throw new Error("Chat history requires a connected GM.");
  // Foundry can show a roll placeholder while withholding its content. Omit it
  // entirely, even from cursor resolution, counts and pagination.
  const allowed = (m: ChatEntry) => m.visible && m.isContentVisible &&
    (query.audience === "visible" || (query.audience === "public" ? !m.whisper.length && !m.blind : m.whisper.length || m.blind));
  const matches = (m: ChatEntry) => {
    if (query.rollsOnly && !m.rolls.length) return false;
    if (query.authorId && m.author?.id !== query.authorId) return false;
    const refs = speakerRefs(m.speaker);
    if (roster && (!refs.tokenUuid || !roster.has(refs.tokenUuid))) return false;
    return !query.speakerUuid || query.speakerUuid === refs.actorUuid || query.speakerUuid === refs.tokenUuid;
  };
  if (query.messageUuids || query.operationId) {
    const ids = query.messageUuids ?? [...(operationMessages(query.operationId!) ?? [])];
    const messages = [];
    for (const uuid of ids) {
      const m = game.messages.get(uuid.slice("ChatMessage.".length));
      if (!m || m.uuid !== uuid || !allowed(m) || !matches(m)) continue;
      if (query.operationId && (m.author?.id !== game.user.id || postedId(m) !== query.operationId)) continue;
      if (query.operationId && messages.length) throw Error("Ambiguous operation. Review the original cards.");
      messages.push(summary(m));
    }
    return { messages, nextBeforeUuid: null };
  }
  const visible = game.messages.contents.filter(allowed);
  // Sort a copy. For equal timestamps retain the collection's insertion order.
  visible.sort((a, b) => a.timestamp - b.timestamp);
  const index = (uuid: string) => {
    const i = visible.findIndex(m => m.uuid === uuid);
    if (i < 0) throw new Error("Chat boundary unavailable in this audience. Check the saved reference and available history.");
    return i;
  };
  const start = query.afterUuid ? index(query.afterUuid) + 1 : 0;
  const end = query.beforeUuid ? index(query.beforeUuid) : visible.length;
  const messages = [];
  let nextBeforeUuid: string | null = null;
  for (let i = end - 1; i >= start; i--) {
    const m = visible[i];
    if (query.since !== undefined && m.timestamp < query.since) break;
    if (!matches(m)) continue;
    if (messages.length === (query.limit ?? 10)) {
      nextBeforeUuid = messages[messages.length - 1].messageUuid;
      break;
    }
    messages.push(summary(m));
  }
  return { messages, nextBeforeUuid };
}
