---
name: concordium-journal-diagrams
description: Draw or revise GM adventure flowcharts for scene navigation and clue maps for tracing evidence to conclusions in any system.
---

# Journal diagrams

Use the requested view independently or put both on separate GM-only pages in the same journal. For a diagram alone, work from the supplied material without starting a full adventure workflow. Skip diagrams for ordinary outlines, clue lists or typo fixes.

Sketch in chat first when planning. In Guided, show open branches as questions while the GM develops the adventure. In Adapt, trace each connection to the manuscript or a GM decision. Respect both workflows’ approval and creative limits. Flag gaps, contradictions and fragile paths with their impact. Ask before inventing a fix. Keep working on independent paths.

## Adventure flowchart

Read top to bottom. Start with the situation, objective and any deadline. Use linked scene cards with one or two cues about what changes or where to go next. Branch for real choices or parallel scenes, label conditions and reunite paths only where they actually meet. Name return routes, optional detours and consequences of inaction when known. Distinguish independent outcomes from exclusive endings. A suggested route never obliges the PCs to follow it.

This example shows two sites in either order and two independent rulings at one hearing. Adapt the shape to the adventure. Leave detailed evidence tests to the clue map or scene pages.

```html
<div style="background:#131c23;color:#f3ebdb;text-align:center;font-size:15px;line-height:1.3;padding:12px;border-radius:8px">
  <strong style="color:#e6bf78">BELL POINT · BEFORE NOON</strong>
  <div>Find Tom’s mark before the council sells the well.</div>
  <div>Visit both sites in either order.</div>
  <div style="width:50%;margin:8px auto 0;height:10px;border:2px solid #e6bf78;border-bottom:0">&nbsp;</div>
  <div style="display:flex;gap:10px">
    <div style="flex:1;background:#222a30;border:1px solid #758490;border-radius:6px;padding:8px">▼ @UUID[ROOM]{Reading Room}<br>Compare the rent receipt. The archive slip names the borrower.</div>
    <div style="flex:1;background:#222a30;border:1px solid #758490;border-radius:6px;padding:8px">▼ @UUID[SHOP]{Bindery}<br>Check the binding order. A rubbing reveals the buyer’s offer.</div>
  </div>
  <div style="width:50%;margin:auto;height:10px;border:2px solid #e6bf78;border-top:0">&nbsp;</div>
  <div style="color:#e6bf78">▼</div>
  <div style="background:#222a30;border:1px solid #e6bf78;border-radius:6px;padding:8px">
    <strong style="color:#e6bf78">NOON</strong> · @UUID[HEARING]{Council Hearing}<br>Request the minutes or approach Nell privately.<br>Resolve the two questions independently.
  </div>
  <div style="width:50%;margin:8px auto 0;height:10px;border:2px solid #e6bf78;border-bottom:0">&nbsp;</div>
  <div style="display:flex;gap:10px">
    <div style="flex:1;background:#193a39;border:1px solid #87ddce;border-radius:6px;padding:8px"><strong style="color:#87ddce">▼ Ownership</strong><br>Verify the original deed to keep the well public. Otherwise the sale passes.</div>
    <div style="flex:1;background:#442c28;border:1px solid #ffb69c;border-radius:6px;padding:8px"><strong style="color:#ffb69c">▼ Fraud</strong><br>Evidence against the buyer opens an inquiry. Otherwise Nell keeps her post.</div>
  </div>
</div>
```

## Clue map

Read left to right, one question per panel. Work backward from each conclusion. Link each clue to its source scene and give its discovery trigger. Keep flexible leads unassigned. Show intermediate inferences before outcomes. Group prerequisites inside a border and label **AND** for all required, **OR** for alternatives. Use a separate route for direct evidence. Preserve uncertainty, partial results and time limits. A lead may suggest a next step without proving anything.

When evidence has different strengths, give each viable case its own row, from weakest to strongest. Show **evidence and source → what it establishes → outcome**. Label combinations within a row. Include the agreed change in difficulty, consequence or automatic success where applicable. Preserve any rules for choosing a case or retrying. Never invent thresholds or require every row in sequence. Check what remains possible if the strongest clue is missed.

This example isolates the fraud ruling. Either record establishes access. Access and the rubbing together suffice, as does voluntary testimony alone. Repeat the panel for other conclusions, including any that can change independently.

```html
<div style="background:#131c23;color:#f3ebdb;font-size:15px;line-height:1.25;padding:12px;border-radius:8px;text-align:center">
  <strong style="color:#ffb69c">WHO ARRANGED THE FRAUD?</strong>
  <div style="display:flex;align-items:center;gap:6px;margin-top:10px">
    <div style="flex:1;min-width:0">
      <div style="border:1px solid #ffb69c;border-radius:6px;padding:6px">
        <div style="display:flex;align-items:center;gap:6px">
          <div style="flex:1;background:#222a30;padding:6px;border-radius:5px">
            @UUID[ROOM]{Archive slip}<br>Check the borrower
            <div style="color:#e6bf78;font-weight:bold">OR</div>
            @UUID[SHOP]{Binding order}<br>Check the pocket request
          </div>
          <strong style="color:#ffb69c">▶</strong>
          <div style="flex:1;background:#442c28;padding:6px;border-radius:5px">Nell had access to the minutes</div>
        </div>
        <div style="color:#ffb69c;font-weight:bold;margin:5px">AND</div>
        <div style="background:#222a30;padding:6px;border-radius:5px">@UUID[SHOP]{Rubbing} · Use charcoal<br>▶ Buyer offered debt relief</div>
      </div>
      <div style="color:#e6bf78;font-weight:bold;margin:6px">OR</div>
      <div style="border:1px solid #ffb69c;border-radius:6px;padding:6px">@UUID[HEARING]{Nell testifies} voluntarily<br>Direct evidence against the buyer</div>
    </div>
    <strong style="color:#ffb69c">▶</strong>
    <div style="flex:0 0 24%;background:#442c28;border:1px solid #ffb69c;border-radius:6px;padding:8px"><strong style="color:#ffb69c">Inquiry opens</strong><br>Buyer investigated</div>
  </div>
</div>
```

The map tracks dependencies. Never assume discovery or infer party knowledge from a GM page. For requested play updates, mark only confirmed discoveries, with theories and unresolved leads separate. Use explicit text labels. There is no automatic tracking.

## Prepare and check the pages

Use named scene links and specific labels for threats and choices. Trace what happens when the party refuses, including any established response and where reconsidering leads. Keep a real refusal possible. Follow `journal-authoring` for page references in complete journal exports.

- Keep ordinary journal pages in their existing format. Save each selected diagram as editable HTML alongside the Markdown pages in `journals/` for authorized local drafts. Use short labels, inline styles and text arrows. No scripts, external renderer or image dependency. Split crowded diagrams by phase or conclusion. Give a plain text equivalent when needed.
- For local diagrams use relative links to the Markdown pages. Resolve them for each selected edition with `journal-authoring`. Only in the Foundry copy replace ROOM, SHOP and HEARING in the examples with verified scene **page** UUIDs. Adapt every label. Until verified, use readable plain text and record pending links. Link between selected pages when useful and authorized. Never publish placeholders.
- For authorized live work call `describe_capabilities`, check the world and system and follow `content` and `review`. Check parent access, create a new page empty with `create_journal_page` in HTML format and verify page privacy before adding secrets. Read the target with `read_journal_page`. Use `update_journal_page` with its exact current `expectedSource`. Preserve intervening edits and unrelated pages.
- Reopen each saved page. Check editable source, privacy, wrapping, arrow direction and link destinations. Walk each route against the scene text, including missed clues and alternative proofs. Check both views against each other after revisions. Flag disagreements for the GM before changing an existing diagram.
