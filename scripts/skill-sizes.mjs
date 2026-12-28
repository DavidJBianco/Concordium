// Run after npm run build. Count Markdown and discovery text separately.
import { guideSummary, loadBundle } from "../dist/server/environment.js";
import { installed } from "../dist/shared/installed.js";

const { skills } = await loadBundle();
const size = id => skills.find(s => s.id === id).text.length;
const lengths = lines => lines.join("\n").length;

console.table(skills.map(s => ({ skill: s.id, characters: s.text.length })));
console.table(installed.map(a => ({
  adapter: a.id,
  "combat + primary": size("combat") + size(a.guide),
  "adapter.skills JSON": JSON.stringify(a.skills.map(({ id, description }) => ({ id, description }))).length
})));
console.log("Catalog characters (instructions + tool summaries + ID array)",
  lengths(skills.map(s => `- ${guideSummary(s)} ${s.uri}`)) +
  lengths(skills.map(guideSummary)) + JSON.stringify(skills.map(s => s.id)).length);
