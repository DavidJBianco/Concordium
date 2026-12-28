import { readChatHistory } from "../../module/chat-history.js";

interface Message {
  uuid: string; author?: { id: string }; speaker: { actor?: string };
  content?: string; visible: boolean; isContentVisible: boolean;
  whisper: string[]; blind: boolean;
}
declare const game: {
  messages: { get(id: string): Message | undefined };
  user: { id: string };
  users: { get(id: string): { isGM: boolean } | undefined };
  i18n: { localize(key: string): string };
};
declare const Hooks: {
  on(name: "createChatMessage", callback: (m: Message) => void): number;
  off(name: "createChatMessage", id: number): void;
};

// Carl 2.0.0 stores native card titles in rendered HTML, without machine
// readable check/advancement IDs. Labels are hints, never rules or authority.
function labels(m: Message) {
  if (!m.visible || !m.isContentVisible || !m.content) return;
  const template = document.createElement("template");
  template.innerHTML = m.content;
  const head = template.content.querySelector(".dcc-card > .dcc-card-head");
  if (!head) return;
  return { title: head.querySelector(".dcc-card-actname")?.textContent?.trim().slice(0, 128),
    tag: head.querySelector(".dcc-card-sub")?.textContent?.trim().slice(0, 128) };
}

export function carlCards(subjectUuid: string, messageUuids: string[]) {
  const { messages } = readChatHistory({ action: "read_chat_history", audience: "visible",
    messageUuids, speakerUuid: subjectUuid, rollsOnly: false });
  if (messages.length !== messageUuids.length) throw Error("Check the visible cards and exact speaker.");
  return messages.map(entry => {
    const m = game.messages.get(entry.messageUuid.split(".")[1])!;
    const label = labels(m);
    if (!label) throw Error("Select a native Carl card for that speaker.");
    return { ...entry, ...label };
  });
}

export function checkRam(subject: string, uuid: string, audience: string) {
  const [card] = carlCards(subject, [uuid]);
  if (card.authorId !== game.user.id || card.blind || card.truncated ||
      card.recipientIds.some(id => !game.users.get(id)?.isGM) || card.title !== "Ram" || card.tag !== "Core rules" || card.rolls.length !== 1 ||
      card.rolls[0].dice[0]?.faces !== 20 || card.audience !== (audience === "public" ? "public" : "whisper"))
    throw Error("Check original ram card and audience. Confirm hit, Move and driver with the GM.");
}

// The native advancement method returns rolls but omits its summary UUID.
// Observe only during that call, and discard ambiguous or unrelated posts.
export async function observeCheckpoint<T>(subject: string, checkpoint: string, advance: () => Promise<T>) {
  const candidates: string[] = [];
  const tag = game.i18n.localize("DCC.Advance." + (checkpoint === "session" ? "EndSession" : "EndFloor"));
  const hook = Hooks.on("createChatMessage", m => {
    if (m.author?.id !== game.user.id || "Actor." + m.speaker.actor !== subject || m.whisper.length || m.blind) return;
    const label = labels(m);
    if (label?.title === game.i18n.localize("DCC.Advance.Label") && label.tag === tag) candidates.push(m.uuid);
  });
  try {
    const outcome = await advance();
    return { outcome, messageUuid: candidates.length === 1 ? candidates[0] : null };
  } finally {
    Hooks.off("createChatMessage", hook);
  }
}
