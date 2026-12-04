# Artifact quality

A good analysis in a broken or bloated file fails. This guide lists the Layer 3 checks for each format, and how to inspect the real file. Making a file is not the same as checking it.

## Use the installed skills

| Skill | Use it for |
|---|---|
| `chart` | Any chart: picking the right type, honest axes, accessible color |
| The design kit | Any page or tool UI: run `node <design-kit>/scripts/check-page.mjs <file> --out loop/evidence/page` |
| `my-voice` | Writing that goes out under the owner's name (emails, posts, proposals) |
| `deslop` | Any prose: `python <deslop>/scripts/lint.py <file>` |

If a skill isn't installed, apply its intent by hand and say so in `progress.md`.

## Information density

Use a density standard, not a page limit. Every page, section, chart and paragraph must help someone **understand, decide or act**. For each one, ask: "If I deleted this, would the reader miss it?" If not, cut it.

- Page one gives the decision, the cost, the expected return, the verdict, and what to do first.
- Put methodology, long tables and source lists in an appendix or a drill-down.
- Don't use background the reader already knows, conclusions repeated in each section, or generic advice that would fit any company.
- Titles are short names. Captions are one line or nothing.

### Length budgets

If the ask names a length, it's the limit. Check it by printing to PDF (Playwright `page.pdf({format:'Letter'})`, then count the pages) or by counting slides or words. Otherwise, use these defaults, with anything beyond them going into a collapsed appendix:

| Deliverable | Main body |
|---|---|
| Investor or board update, memo | 1–2 printed pages |
| Board or decision plan | 2–3 pages, plus an appendix |
| GTM, operating or event plan | Page one is the summary; the rest is a calendar or table the reader works from, not prose |
| Pitch deck | 10–15 slides |
| Email or proposal | What the recipient will actually read: an email under 250 words |
| Interactive model | One screen of inputs and outputs; detail in tabs |

Common bloat to cut: several alternative plans when one is recommended (keep one line each for the others), more than 3 scenarios, sensitivity tables nobody asked for, and methodology prose.

## Final design pass

Run it last, once the content has passed, so it never fights the substance. Its job is to make the page easy to look at: room to breathe, one thing to look at first, detail behind a click.

Check each of these against the screenshots, and fix the page in place:

- **5-second test:** the verdict and the first action are the biggest thing on screen. Nothing competes with them.
- **Room:** generous space between sections (at least 32px), body text at 16px or more, line length around 65 characters, no more than 3 lines per paragraph.
- **Less on screen:** detail goes into `<details>`, tabs or an appendix, so the first screen has a headline, 3 to 5 key numbers and one chart or table, not everything.
- **Tables and charts over prose** for numbers, schedules and comparisons. One accent color, and status shown with a word plus a color.
- **Phone width:** nothing scrolls sideways. Tables scroll inside their own box. Controls can be tapped.
- **Both themes** readable if the page follows the system theme.

Change only the presentation. Every number, claim and control works the same after the pass. Prove it by re-running the functional checks and `trace-numbers.mjs`.

## Inspection by format

Use an available browser, local renderer or connected artifact preview. Record missing render or recalc capabilities against the affected checks. If Node is unavailable, build as far as alternate evidence supports and record the unavailable release validator.

| Format | Required inspection | Typical checks |
|---|---|---|
| **Slide deck (.pptx or HTML)** | Render every slide to an image and look at each one, then review the whole deck in order | See the deck checks below |
| **PDF or document report** | Render every page and look at it | Page one answers the decision; no orphan headings; tables fit; sources resolve |
| **Spreadsheet (.xlsx)** | Recalculate (LibreOffice headless or openpyxl plus a formula check), then change inputs and confirm the outputs move | No `#REF!`/`#DIV/0!`; inputs separate from calculations; scenario switch works; totals match the model |
| **Interactive HTML tool** | Open it in a browser (Playwright), run the functional tests below, at desktop and phone width | Controls change outputs correctly; reset works; no console errors |
| **HTML report or dashboard** | `check-page.mjs`, plus screenshots at desktop and phone width, in light and dark | Charts bound to model numbers; filters work; hierarchy passes the 5-second test |
| **Content calendar** | Check every date against a real calendar and confirm the cadence | Dates fall on the stated days; no holiday clashes left unflagged; each item has an audience, goal, channel, owner and status; dependencies come in order |
| **Roadmap or project plan** | Walk the dependencies | Every task has an owner and dates; nobody is booked past their capacity in any week; buffers on uncertain items; the critical path is named |
| **Written content (email, proposal, post)** | Read it as the recipient | Every claim is true and sourced; the ask is clear; the length suits the channel; it's in the owner's voice if `my-voice` is set up |

### Decks

First infer the deck type, and ask only if you can't tell and it matters:

- **Live presentation:** minimal text, one idea per slide, large type, speaker notes carry the detail.
- **Sent or investor/sales deck:** more evidence on the slide, but each slide still has one message and a clear hierarchy.

Check every slide for:

| Check | Pass |
|---|---|
| Purpose | One main message |
| Title | A short claim or name, not "Overview" |
| Visual | Shows information rather than decorating |
| Density | Right for the deck type |
| Readability | Legible at the size it'll be viewed (projector or laptop) |
| Composition | Aligned, balanced, a clear focal point |
| Accuracy | Every number traces to the model |
| Rendering | No clipping, overlap, broken image or overflowing text box |
| Narrative | Earns its place in the story |

When a slide fails, fix that slide, re-render it, and then look through the whole deck again for regressions. Don't regenerate the whole deck.

For .pptx: render with LibreOffice (`soffice --headless --convert-to pdf`, then images per page) or the `pptx` skill's thumbnail tool if it's installed.

### Functional tests for interactive tools and models

Write the tests before you build, as checks with an `expected` value. For a financial model, for example:

| Action | Expected |
|---|---|
| Set revenue to zero | Runway and profit update; nothing shows `NaN` |
| Raise one cost by 30% | Every dependent cost, margin and total moves |
| Delay launch 4 weeks | Acquisition and revenue shift to the right periods |
| Double acquisition | Usage costs, onboarding load and revenue adjust |
| Change price | Revenue and unit economics update |
| Switch scenario | Every dependent chart and number updates consistently |
| Reset | The original values return |
| Phone width | Controls and charts are still usable |

Automate them with Playwright where you can (`page.fill`, then read the output element and compare it against the model's value). Save the log to `loop/evidence/`.

## Perceptual checks need eyes

For each screenshot, write one line saying what you looked at and what you saw. "Checked the slides" is not evidence. "Slide 7: the chart legend overlaps the axis label at 1280px. Fixed, re-rendered, clear" is evidence.
