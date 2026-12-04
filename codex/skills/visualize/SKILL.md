---
name: visualize
description: Turn a substantial report, plan, comparison or project update into interactive HTML when asked for a visual page, invoked as $visualize or accepted after an offer. For a substantial text answer without that request, offer a page once and wait.
---

# Visualize

**Offer, don't run.** If the user didn't type `/visualize` or `$visualize`, didn't ask for a page or visual, and didn't say yes to the offer, stop here: answer normally and end with one line, "Want this as a visual page? Say visualize." Offer once per answer, never for short answers, and never twice in a row if they ignored it.

Turn work the user would otherwise have to read into a page they can take in at a glance: the answer in 5 seconds, scannable sections, and full detail behind clicks with a source on every claim.

For a report or multi-section page, use `design-kit/floor.md`, `design-kit/craft.md` and `design-kit/quality-check.md`. Respect `DESIGN.md` and personal taste when available and within the authorized scope. The user's current instructions take precedence.

## Small offline tools

For a single-input calculator or a two-option comparison, follow this bounded path. Read the supplied files and any project design directions. Write the standalone HTML page and a working calculation first. Use a labeled native input, visible verdict and option values, a keyboard-operable source disclosure and responsive readable styles. Use the same function for the initial and subsequent results. When the task has no preference or brand gap, skip template and style discovery.

Select the default, the values immediately around decision boundaries, an exact tie or limit if reachable, and invalid input. Check the page with a browser already available to the task; otherwise run a local calculation check and the shared page checker once, and report any render or live interaction you could not exercise. Avoid reading checker internals or searching for new browser packages after a skip. The remaining sections guide richer pages.

## Codex resources

Use absolute paths to this package's files. Find shared kits and companion packages in the installed skills directory (usually ~/.agents/skills). If the entrypoint is resolved to a junction's source checkout, find Codex variants under codex/skills and shared kits under skills in that checkout. Copy installations use installed siblings. Continue with the workflow's own references if a companion is missing.

Use an available connected browser or local Playwright with Chromium for visual evidence. If automation is unavailable, use an available preview and run the shared Node checker in static mode. Without a visual surface, identify the unverified render and interaction checks.

## 1. Gather the real content

- Start with the files the user names and their decision or question. Expand to other records only when a needed fact is missing and the request permits it.
- Never invent numbers, dates, sources or status. If something is unknown, show it as unknown.
- Find the **verdict**: one sentence that answers "so what?". Find what **needs the user** (decisions, approvals, blockers).

## 2. Pick the blocks

Choose a working example by the reader's question using [block selection](references/blocks.md). For a small calculator or comparison, read only the matching section. A labelled input, a live result and an expandable source note may be enough.

For a calculator, write down the formula, eligibility rules, and expected results at the starting point and relevant crossovers, discontinuities and caps. Implement the calculation and update the visible result before styling or adding other views. Derive the default and changing display from the same function. Test both sides of each cutoff, any equal-cost case, and what the user sees when input is invalid or no option qualifies.

## 3. Build it

- **One self-contained HTML file**: inline the styles and scripts you actually use. Replace sample data. Use local or system fonts and keep controls usable offline. No build step. Save it to `./visualize/<topic>.html` unless the user names a place. Preview when available. External publishing requires an explicit request.
- **Look:** Studio by default (`<html data-look="studio">`). It switches to dark colors when the viewer's device is in dark mode; keep that. Paper and Night are ready in `family.css`. A project's `DESIGN.md` brand overrides the tokens (`--accent`, `--ok`, fonts); keep the structure.
- **Drop the prototype bar.** Example pages carry `data-proto` to show a format and look switcher; real output does not.
- **Page order:** short title, verdict, action or input, then supporting evidence. A calculator can place its controlling input next to the verdict that changes. Include a health word or date when the source and reader's decision call for one.
- **What to do comes first.** If the page asks the user to decide or act, the actions or decision options themselves sit right under the verdict, not a banner pointing further down. Each one shows its size worked out from the data ("+$385 a week", "saves 2 hours a sprint"). Recommend a pick only when the source supports it, and say why from the data; otherwise write "No recommendation" and why. Charts, tables and detail come after, as the evidence for them.
- **Phone first screen:** at about 390px the verdict and the actions fit on the first screen. Keep the whole page short on phone: collapse long charts and tables behind a tap rather than stacking them.
- **Short copy.** Titles are names of 1 to 6 words. Captions are one line or none. No sentences explaining the page. Follow the floor's copy rules.
- **Status** is always icon plus word (Done, In progress, Next, At risk), never color alone.
- **Detail:** hide it behind a click (expand, tab, drawer), never drop it. Every claim is traceable to a source, but keep tags light: one per section or card, or a small footnote link, not a pill on every line.
- **If it looks clickable, it works.** Decision options that look pickable are real radio choices with a "Copy my answers" button (see the Decision Desk block); otherwise style them as plain text.
- **Titles are facts too.** Use names that appear in the source; don't invent a project or release name.
- **Actions and decisions are different.** An action is something to do; a decision is a real choice that is open in the source. Never turn a blocker or a task into a choice the source doesn't contain.
- **Facts vs guesses.** Every date, number and status comes from the source, with a pointer (file and line, link, or command). Anything you inferred is labelled as inferred ("about", "inferred from…"), never shown as fact.
- **Fact check before you finish:** confirm the displayed facts, calculations and recommendation states against their sources. For an interactive calculation, use the expected boundary results to exercise the page and summarize only the checks you actually ran.
- **Numbers:** recompute every number you quote in text from the data before publishing. Don't round two different values into "about the same".
- **Charts:** pick the chart by the relationship shown (change over time, ranking, part of whole, flow). Label directly; honest scales. Use the matching Chart form and accessibility guidance when it is installed.

## 4. Check it

Run the `design-kit/quality-check.md` (quality check): render at about 1280px and 400px, in the chosen look, and fix what fails, at most twice. Confirm no sideways scroll on phone and no console errors.

## Reply

5 lines or fewer: the page path or link, the verdict, what needs the user, and the next step.
