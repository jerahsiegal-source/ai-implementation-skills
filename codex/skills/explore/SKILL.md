---
name: explore
description: Use $explore when a visual direction is open. Research real examples, compare working mockups, critique a shortlist and record the selected look in DESIGN.md.
---

# Explore

Turn "what should this look like?" into a few excellent options side by side, grounded in real research. Use the user's selection or make it when delegated. Deliver working mockups for the decision.

Use the project's `DESIGN.md` and the installed Codex `design/SKILL.md` for context order. Read personal taste only when the task permits it and leaves a meaningful design choice. Every direction obeys the floor and the project's brand. The brand fixes the colors. Directions vary everything else.

## Codex resources

Use absolute paths to this package's files. Find shared kits and companion packages in the installed skills directory (usually ~/.agents/skills). If the entrypoint is resolved to a junction's source checkout, find Codex variants under codex/skills and shared kits under skills in that checkout. Copy installations use installed siblings. Continue with the workflow's own references if a companion is missing.

Use an available connected browser or local Playwright with Chromium for visual evidence. If automation is unavailable, use an available preview and run the shared Node checker in static mode. Without a visual surface, identify the unverified render and interaction checks.

## Bounded explorations

When the user sets the concept count or says to use only the project, use this bounded workflow instead of steps 1 through 6. Confirm the fixed inputs from the project, then build the requested concepts once at working size and compare them on the user's task. Share fixture data and domain logic where both concepts should behave identically. Spend the time on the interaction that distinguishes them. A simple comparison with named links is sufficient for a local prototype. When the user asks for a selection in `DESIGN.md`, that file can serve as the comparison and link directly to the working concepts.

Create the comparison and handoff files alongside the first working preview. If a choice is delegated, record the preferred concept in `DESIGN.md` with its concrete design decisions, the source concept path, and the decision's evidence status. Update the affected Look or Pages section in place. Preserve previously settled rules and unrelated pages. Update that status and the rationale after validation. For an owner decision still open, keep the options and evidence in the comparison and leave settled project design untouched. State which question the owner is deciding and give each option a testable consequence from the fixture.

As soon as both core interactions work, replay the same representative inputs across them. Capture the requested pass and recovery cases before adding polish. Use the observed difference to decide, even when it changes the provisional choice. Reuse evidence from that pass for the critique. Keep the working mockups, comparison and decision usable before spending time on extra screenshots or stylistic polish. Finish after confirming the selected artifact and the evidence for the decision.

## 1. Frame (one short message, at most two questions)

Use `/explore` when the look or layout is genuinely open. If the user already has a clear spec and only needs it built, say so in one line and suggest `/design` instead: in tests, exploring a settled spec made the result worse.


State back in two or three lines:
- **What** is being designed (a page, a flow, a report format, a whole look).
- **For whom** and **the one job** it must do.
- **Fixed:** brand, content, features, anything in `INTENT.md` Done or Never.

Ask only if "what" or "for whom" is truly unclear. Otherwise state your reading and go.

## 2. Research (do it unless the user opts out)

Use available web research and browser capture. Honor any user limit on examples or mockups.

- Find **10 to 12 standout real examples** that solve the same job: the best-in-class ones in the category, plus at least three from outside it (editorial, data journalism, games, print, physical products).
- **Capture each one.** Take a screenshot (Playwright or the tool's browser) and save it to `./explore/<topic>/refs/`. If you can't capture one, link it and say so.
- For each, write **what makes it great** in craft terms, not adjectives: type pairing and scale, spacing rhythm, color strategy, how it hides and reveals detail, one signature detail.
- No web access: say so, then work from named real examples you know well and label them "from memory".

## 3. Concepts as quick, clickable mockups

Write **6 to 8 concepts**, each in 3 lines: a name, the big idea, and which references it borrows from. Then make each one a **quick but real web page**, not a static sketch or a picture of a page: full width, the user's real content (or a believable stand-in), and the one interaction that defines it working (tabs switch, rows expand, a drawer opens). Rough polish is fine at this stage; the layout, density and feel must be judgeable by clicking around. Cover the spread:
- Every concept differs from every other on at least two of: **layout idea**, **density**, **type personality**, **color strategy** (within brand), **interaction model**.
- Include an **expected** concept (the proven pattern done extremely well), a **bold** one, and a **borrowed** one from outside the category.
- Reuse an existing style only if it truly fits. Recycled looks are not new concepts.

Run the `design-kit/scripts/README.md` (page checker) on every concept mockup and fix its FAILs before showing it (floor problems like overflow and contrast are never part of a concept; WARNs may wait for step 4). Put the concepts on one page next to the reference gallery, each with an "Open full size" link, and ask the user to shortlist **2 to 4**. If they say "you pick", choose the strongest four and say why in one line each. Skip this step only when the user says "just build them".

## 4. Build the shortlist properly

- Take each shortlisted mockup to a **finished, full-size, working page** on the user's **real content**, not a thumbnail and not fake data unless none exists.
- Apply `/design`, the `design-kit/floor.md` (floor), `design-kit/craft.md` (craft) and the user's personal taste.
- Every direction obeys the brand in `DESIGN.md`. The brand fixes colors; directions vary everything else.

## 5. Critique and revise (once)

- Hand the screenshots, the reference gallery and the concepts to a **fresh reviewer**: a fresh reviewer where delegation is available and authorized. Otherwise do a labelled self-critique pass from the screenshots alone.
- The reviewer first checks the user's **main job**: can they do the main task from a visible button where they'd expect it (on every row, for lists), and does nothing change data without a clear action or confirm? A direction that fails this is fixed before anything else, however good it looks.
- The reviewer scores each direction 1 to 5 on: **would a top studio ship this**, distinct from generic AI output, hierarchy in 5 seconds, craft details (type, spacing, alignment), and fit to the job. It lists the three biggest fixes for each.
- Fix those, re-render, and keep before and after screenshots. One round only; report anything left over.
- Run the `design-kit/quality-check.md` (quality check) on the final pages.

## 6. Compare, pick, record

One HTML file at `./explore/<topic>/index.html` (or where the user says) with:
- **Top:** the job in one line and the shortlist as large previews, each with best at, risk and its critique score.
- **Each direction:** the working page, clickable where interaction matters.
- **Steal list:** standout features across directions as checkable chips, so the user can mix.
- **Research gallery:** the reference screenshots with their craft notes and links.

Ask "Which direction, or which mix?" when the choice belongs to the owner. Use a supplied choice or make the delegated decision directly. Then:
- **For a project:** write the choice to `DESIGN.md` (**Look**, and **Pages** if it is page-specific), using `design-kit/brand-intake.md` (brand intake) if the file doesn't exist yet.
- **For your personal styles:** if the user says "save this style", write it to `~/.ai-skills/personal/styles/<name>.md` in the kit's style format.
- **Remember taste:** when the user asks to save lasting preferences, record what they liked and rejected under **What I like** / **What I don't like** in `~/.ai-skills/personal/taste.md`, so the next round starts smarter.
- **Next step:** hand off to `/design` to build it, or to the work loop when an `INTENT.md` exists, with the chosen direction as a fixed input.

## Reply

Under 6 lines: the page path, the direction names with a few words each, which direction was picked or recommended and why, and the choice question if it remains open.
