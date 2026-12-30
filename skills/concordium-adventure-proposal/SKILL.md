---
name: concordium-adventure-proposal
description: Present a private Guided or Adapt structure and journal proposal in chat before drafting.
---

# Adventure proposal

Use at the plan review in `adventure-authoring`. For a direct request, check the authoring scope and existing decisions first. A proposal organizes supplied material and clearly marked planning suggestions. Leave missing story, rules and player text open. Keep the GM's selected views, approval schedule and creative permissions.

## Show it in chat

Prefer **inline display in chat** whenever available. Show the readable proposal itself so the GM can review it without opening a file. Use native rich content or inline diagram previews when supported. If only part renders inline, include the remaining material in the message. A side panel, attachment or download link alone is insufficient unless requested. Honor a file-only request.

**Markdown fallback.** Use ordinary headings, short paragraphs, numbered choices, arrows and a page table. If tables wrap badly, put each page on its own line. Preserve conditions, sources, timings, open questions and approval scope. Never require HTML rendering, Mermaid, image generation, a browser or a particular client. Avoid raw markup in place of a readable review.

## Build the review

Include the adventure’s play environment and any planned publication targets when known. Reuse recorded decisions. Keep optional proposal files separate from adventure publication, which always starts with Markdown.

Lead with a GM-only title, the central decision and known system, party and session constraints. Name the style and one reason for the proposed grouping. Use these panels in order. Omit declined diagrams and renumber. Preserve a prose structure summary even without diagrams. Use `journal-diagrams` only for selected views and `journal-authoring` for the plan.

1. **Adventure flow.** Give the objective, stakes and deadline. Show the opening, choices, places to revisit, interruptions and outcomes. Group parallel options side by side with a clear instruction. Bring branches together only on a real common trigger. With a session target, show proposed elapsed time ranges, breaks and reserve. Count overlapping events once. Check the total for each likely route. Keep table time separate from fictional time. For Adapt preserve source order, dependencies, conflicts and unread areas. For Guided keep alternate routes and consequences of declining visible.
2. **Clue map.** Use one question per conclusion. Read left to right from source and discovery trigger → inference → what this supports. Label AND and OR explicitly. Keep independent proofs separate. Distinguish a suspect from a proven conclusion, and knowing a fact from acting on it. Check a missed clue and an early intervention. Flag unsupported routes. Never assume a discovery.
3. **Journal and decisions.** Number the proposed pages within each journal. Give their uses at the table, references and cross-links. Distinguish recurring places from triggered events. Separate handouts by audience and reveal. Group findings by severity with source, consequence and offer of help. Identify the first representative draft and next approval. Invite one combined decision by default. Keep open issues separate from approval. For split reviews show only the current stage. In Adapt wait for analysis approval before preparing a separate organization plan.

Keep the panels useful at the table. Reuse approved flow and evidence in separate private journal pages when drafting is authorized. Keep review commentary, unaccepted suggestions and approval records in the notes. A proposal never publishes or shares anything.

## Example in chat

Illustrative facts only. Replace all content, timings and choices with the GM's material. This short example selects both diagrams.

**The Missing Seal · GM only · 90 minutes**

Can the party clear Nel before the vote? One Classic journal keeps both leads beside the hearing.

### 01 · Adventure flow

- **0–10 min · Council hall.** Nel asks for help. Decline → the council votes on the accusation alone.
- **10–60 min · Either order.** Quay → question the ferryman. Archive → inspect the register. Revisit either until the bell.
- **60–85 min · Hearing.** The bell starts the vote even if the search is unfinished. Present proof → Nel is cleared. Without proof → the accusation stands.
- **85–90 min · Reserve.**

### 02 · Clue map

**Can Nel be cleared?**

- Quay · Ask the ferryman → he saw Nel elsewhere → call him to testify.
- **OR** Archive · Read the register → another borrower signed for the seal **AND** inspect the seal stamp → the entry is genuine → submit the verified record.

### 03 · Journal and decisions

| Page | Use at the table |
| --- | --- |
| 01–02 · Flow and clue map | Private references to the scenes below |
| 03 · Council hall | Opening and hearing in one place |
| 04 · Quay | Witness and testimony |
| 05 · Archive | Register and stamp |

**Significant.** The archive route needs both checks. Missing the stamp leaves only testimony. Would you like help reviewing that risk?

Approve this structure and journal plan together? I’ll show Council Hall in full for approval first.

## Optional printable companion

Keep the planning proposal separate from the adventure journal. For a PDF of the journal itself, follow `journal-authoring` for complete coverage and linked print references.

When authorized and supported, add a self-contained HTML copy with internal links. Aim for one panel per printed page on a short adventure. Split long panels at natural boundaries. Use warm paper, dark teal headings, rust labels, restrained borders and generous spacing. Keep the text readable on narrow screens and in monochrome. Escape supplied text. Use local anchors, no scripts or remote dependencies. This is a review document. Foundry diagram pages follow `journal-diagrams` instead.

Use this example as a layout, expanding the same material shown in chat. Link each scene to its row. Check destinations, branch labels, totals and page breaks. Save authorized local copies as `notes/structure-review.html` via the campaign text tools, comparing the exact current source before updates. Use no file tools for chat-only work. Include a PDF if useful and supported. Verify files before linking. If an export is unavailable, keep the complete chat review.

```html
<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Missing Seal · GM only</title>
<style>
*{box-sizing:border-box}
body{max-width:54rem;margin:auto;background:#163b40;color:#193e42;font:17px/1.4 Georgia,serif}
nav{display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;color:#fff5dc;padding:1rem}
a{color:inherit;text-underline-offset:3px}
section{background:#fbf4e4;border:1px solid #bda77c;margin-bottom:1rem;padding:clamp(1rem,4vw,2.5rem);overflow-wrap:anywhere}
header,h3,small{font:700 .85rem/1.4 system-ui;color:#923f24;letter-spacing:.05em}
header{border-bottom:1px solid #bda77c;padding-bottom:.6rem}
h2,h3,p{margin:.6rem 0}
article,aside{border:1px solid #bda77c;border-radius:4px;padding:.7rem;margin:.6rem 0;break-inside:avoid;background:#fffaf0}
aside{background:#e1ece5;border-color:#94b3a7}
.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr));gap:.5rem}
.event,th{background:#193e42;color:#fffaf0}
.route{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;align-items:center;gap:.5rem}
.route span{padding:.65rem;background:#fffaf0;border:1px solid #bda77c}
.route span:last-child{background:#e1ece5}
.route b{color:#923f24}
@media(max-width:38rem){.route{grid-template-columns:1fr}.route>b{transform:rotate(90deg);justify-self:center}}
table{border-collapse:collapse;width:100%}
td,th{padding:.5rem;text-align:left;vertical-align:top;border-bottom:1px solid #bda77c}
@media print{body{background:white;font-size:11pt}nav{display:none}section{break-before:page;margin:0;padding:1rem}section:first-of-type{break-before:auto}tr,h3{break-inside:avoid}h3{break-after:avoid}}
</style>
<nav><a href="#flow">Adventure flow</a><a href="#clues">Clue map</a><a href="#plan">Journal and decisions</a></nav>
<section id="flow">
<header>THE MISSING SEAL · GM ONLY · 01 · 90 MINUTES</header>
<h2>Can the party clear Nel before the vote?</h2>
<article><small>0–10 min · <a href="#hall">Council hall</a></small><br>Nel asks for help. If declined, the council votes on the accusation alone.</article>
<h3>↓ 10–60 min · Either order, return until the bell</h3>
<div class="choices"><article><a href="#quay">Quay</a> · Question the ferryman.</article><article><a href="#archive">Archive</a> · Inspect the register.</article></div>
<aside class="event"><b>↓ 60–85 min · Hearing</b><br>The bell starts the vote even if the search is unfinished. Proof clears Nel. Without it the accusation stands.</aside>
<p>85–90 min · Reserve</p>
</section>
<section id="clues">
<header>THE MISSING SEAL · GM ONLY · 02</header>
<h2>Can Nel be cleared?</h2>
<div class="route">
<span><a href="#quay">Quay</a> · Ask the ferryman.</span><b>→</b><span>He saw Nel elsewhere.</span><b>→</b><span>Call him to testify.</span>
</div>
<h3>OR</h3>
<div class="route">
<span><a href="#archive">Archive</a> · Read the register <b>AND</b> inspect the seal stamp.</span><b>→</b>
<span>Another borrower signed for the seal. The stamp authenticates the entry.</span><b>→</b>
<span>Submit the verified record.</span>
</div>
</section>
<section id="plan">
<header>THE MISSING SEAL · GM ONLY · 03</header>
<h2>Journal and decisions</h2>
<p>One Classic journal keeps both leads beside the hearing.</p>
<table><tr><th>Page</th><th>Use at the table</th></tr>
<tr><td>01–02 · <a href="#flow">Flow</a> and <a href="#clues">clue map</a></td><td>Private scene references</td></tr>
<tr id="hall"><td>03 · Council hall</td><td>Opening and hearing in one place</td></tr>
<tr id="quay"><td>04 · Quay</td><td>Witness and testimony</td></tr>
<tr id="archive"><td>05 · Archive</td><td>Register and stamp</td></tr></table>
<aside><b>Significant.</b> The archive route needs both checks. Missing the stamp leaves only testimony. Would you like help reviewing that risk?</aside>
<p>Approve this structure and journal plan together? I’ll show Council Hall in full for approval first.</p>
</section></html>
```
