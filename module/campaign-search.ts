import type { Doc } from "./documents.js";
import type { Input } from "../shared/campaign.js";

interface Reader { id: string; name: string; isBanned: boolean }
interface JournalDoc extends Doc { testUserPermission(user: Reader, permission: string): boolean }
interface Page extends JournalDoc { type: string; text: { format: number; content?: string; markdown?: string } }
interface Journal extends JournalDoc { pages: { contents: Page[] } }
interface Pin extends Doc { label: string; entryId: string; pageId?: string; x: number; y: number; levels: Set<string> }
declare const game: {
  journal: { contents: Journal[] }; users: { get(id: string): Reader | undefined };
  scenes: { contents: (Doc & { notes: { contents: Pin[] } })[] }
};
declare const CONST: { JOURNAL_ENTRY_PAGE_FORMATS: { MARKDOWN: number } };
function textContent(node: DocumentFragment) {
  for (const el of node.querySelectorAll("script,style")) el.remove();
  for (const el of node.querySelectorAll("p,div,li,h1,h2,h3,h4,br,section,tr")) el.append(" ");
  return (node.textContent ?? "").replace(/\s+/g, " ").trim();
}
function passage(page: Page) {
  const markdown = page.text.format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.MARKDOWN;
  const raw = (markdown ? page.text.markdown : page.text.content) ?? "";
  const links = new Set([...raw.matchAll(/@UUID\[([^\]]+)\]/g)].map(m => m[1]));
  if (markdown && !raw.includes("<")) return { body: raw.replace(/\s+/g, " "), publicBody: raw.replace(/\s+/g, " "), links: [...links] };
  const template = document.createElement("template");
  template.innerHTML = raw;
  for (const a of template.content.querySelectorAll("[data-uuid]")) if (a.getAttribute("data-uuid")) links.add(a.getAttribute("data-uuid")!);
  const body = textContent(template.content.cloneNode(true) as DocumentFragment);
  for (const secret of template.content.querySelectorAll("section.secret:not(.revealed)")) secret.remove();
  return { body, publicBody: textContent(template.content), links: [...links] };
}
export function searchCampaign(command: Input<"search_campaign">) {
  const words = [...new Set(command.query.toLowerCase().split(/\s+/).filter(Boolean))];
  const readers = [...new Set(command.readerIds)].map(id => {
    const user = game.users.get(id);
    if (!user) throw new Error("Unknown reader ID: " + id);
    return user;
  });
  const pins = new Map<string, { uuid: string; label: string; sceneUuid: string; x: number; y: number; levels: string[] }[]>();
  for (const scene of game.scenes.contents) for (const pin of scene.notes.contents) {
    const key = [pin.entryId, pin.pageId || ""].join("/");
    if (!pins.has(key)) pins.set(key, []);
    pins.get(key)!.push({ uuid: pin.uuid, label: pin.label, sceneUuid: scene.uuid, x: pin.x, y: pin.y, levels: [...pin.levels] });
  }
  const results = [];
  const matches = (s: string) => words.filter(w => s.toLowerCase().includes(w));
  const enough = (hits: string[]) => command.match === "all" ? hits.length === words.length : hits.length > 0;
  for (const entry of game.journal.contents) for (const page of entry.pages.contents) {
    if (page.type !== "text") continue;
    const { body, publicBody, links } = passage(page);
    const title = entry.name + " " + page.name;
    const matched = matches(title + " " + body);
    if (!enough(matched)) continue;
    const indexes = matched.map(w => body.toLowerCase().indexOf(w)).filter(n => n >= 0);
    const start = Math.max(0, (indexes.length ? Math.min(...indexes) : 0) - 80);
    const excerpt = body.slice(start, start + 300);
    const access = readers.map(u => {
      const canOpen = !u.isBanned && entry.testUserPermission(u, "OBSERVER") && page.testUserPermission(u, "OBSERVER");
      const canReadExcerpt = canOpen && (page.testUserPermission(u, "OWNER") || publicBody.includes(excerpt));
      return { userId: u.id, name: u.name, canOpen, canReadExcerpt };
    });
    results.push({
      journal: entry.name, journalUuid: entry.uuid, page: page.name, pageUuid: page.uuid, excerpt, matched, access,
      pins: pins.get(entry.id + "/" + page.id) ?? [], journalPins: pins.get(entry.id + "/") ?? [], links
    });
  }
  results.sort((a, b) => b.matched.length - a.matched.length || a.pageUuid.localeCompare(b.pageUuid));
  return {
    total: results.length, nextOffset: command.offset + command.limit < results.length ? command.offset + command.limit : null,
    results: results.slice(command.offset, command.offset + command.limit)
  };
}
