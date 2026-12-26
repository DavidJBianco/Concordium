import type { Tier } from "../../shared/systems.js";

// Native compatibility is independent of the legacy/modern world setting.
// Reviewed families accept stable patch updates. Other 6.x minors are inspection-only.
export function compatibility(version: string, foundry: string): Tier | undefined {
  const build = /^14\.([1-9]\d*)$/.exec(foundry);
  const release = /^(5|6)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if (!build || !release || !release.slice(2).every(part => Number.isSafeInteger(+part)) || !Number.isSafeInteger(+build[1]) || +build[1] < 367) return;
  if (release[1] === "5" && release[2] !== "3") return;
  if (release[1] === "6" && +release[2] > 1) return "provisional";
  if (foundry === "14.371" && ["5.3.3", "6.0.6", "6.1.0", "6.1.2"].includes(version)) return "verified";
  return "compatible";
}

export function restrictions(version: string): Record<string, string> {
  if (!version.startsWith("5.")) return {};
  const reason = "D&D5e 5.3 lacks confirmed attack targets. Use native activity and damage cards.";
  return { character_review: "Review characters on the native 5.3 sheet.", character_setup: "Use the native 5.3 character sheet.", advancement: "Use native 5.3 advancement.", activity: reason, target_cards: reason, attack_details: reason, linked_damage: reason };
}

export const checks = {
  save_followup: "Use the native save card and verify each recipient.",
  area_templates: "Reviewed sphere placement unavailable. Use native GM placement.",
  character_review: "Character review unavailable. Inspect the sheet and sources manually.",
  character_setup: "Character edits unavailable. Use the native sheet.",
  advancement: "Advancement manager unavailable. Use native class and level controls.",
  ability: "Ability checks unavailable. Use the actor sheet.",
  skill: "Skill checks unavailable. Use the actor sheet.",
  save: "Independent saves unavailable. Use the native card.",
  hp: "HP correction unavailable. Check the actor sheet.",
  damage: "Typed damage unavailable. Use native damage controls.",
  item_overrides: "Item field overrides unavailable. Copy the item without overrides.",
  activity: "Native activity use unavailable. Use the item sheet.",
  spell_slots: "Slot configuration unavailable. Cast from the sheet.",
  structured_saves: "Save activity data unavailable. Verify the native card.",
  attack_details: "Native attacks unavailable. Use the weapon sheet.",
  target_cards: "Cannot verify native card links. Use the weapon sheet.",
  linked_damage: "Cannot bind damage targets. Verify every recipient manually."
};
