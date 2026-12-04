---
name: flow-ux
description: Use $flow-ux to walk signup, setup, checkout, a form or navigation in a browser. Capture desktop and phone evidence, rank findings and fix them when asked.
---

# Flow UX

Find out whether a real person can finish the task, and where they get stuck. Look rules ask "does it look right?". This skill asks "does it work for a person trying to get something done?".

Two modes:
- **Review** (default): walk the flow, report ranked findings with screenshots. Change nothing.
- **Fix** (when the user authorizes fixes, including as part of implementation): review, fix the findings, then walk the flow again until it passes.

When `/design` pulls this skill in while building, apply only [the rules](references/rules.md). Don't run a full review unasked.

Read `design-kit/floor.md` (the floor) and relevant project `DESIGN.md`. Read personal taste only when the requested scope permits it and it matters to the walkthrough. The user's words win over all of them.

## Codex resources

Use absolute paths to this package's files. Find shared kits and companion packages in the installed skills directory (usually ~/.agents/skills). If the entrypoint is resolved to a junction's source checkout, find Codex variants under codex/skills and shared kits under skills in that checkout. Copy installations use installed siblings. Continue with the workflow's own references if a companion is missing.

Use an available connected browser or local Playwright with Chromium for visual evidence. If automation is unavailable, use an available preview and run the shared Node checker in static mode. Without a visual surface, identify the unverified render and interaction checks.

Keep the review in the requested deliverable as work happens. Create the report with the task, path matrix and unverified states before starting the walkthrough. After the first browser pass, record the verdict for covered paths, any severity 3 or 4 findings and direct evidence links. Add secondary checks and styling afterwards. One screenshot per meaningful screen state is sufficient if the action and focus transition are otherwise recorded.

For a local HTML flow, use `node <flow-ux>/scripts/walk-local.mjs <scenario.json> <evidence-dir>` when Playwright is available. Derive the selectors from the actual HTML. The scenario has `file` relative to its own location and `paths: [{name, viewport, steps}]`, with desktop or phone viewport. Steps have `action`, optional `description` and `screenshot: true`. Use `fill`, `click`, `tap`, `select` and `observe` with a CSS `selector`. Add `value` for fill or select. Use `press` or `type` with a `value` and `reload` without a selector. Start desktop, invalid, keyboard and phone paths from separate contexts. The helper records visible result text, focus, screenshots and unverified steps. Set `PLAYWRIGHT_CHROME_EXECUTABLE` only when the host uses a specific installed Chromium browser. Write the verdict from that evidence before optional checks. Use a stated local success boundary (for example, a form that explicitly promises in-tab confirmation) when judging persistence.

## 1. Frame (state it, don't interview)

In three lines:
- **Who:** the person doing it, and what they know coming in (first-timer, returning, expert).
- **Task:** what they are trying to finish, in their words ("send my first invoice").
- **Done:** the screen or result that means they finished.

If `INTENT.md` exists, take these from it: its **Who uses it** section lists the people, tasks and done screens to walk, and its Why says what matters most. Ask only if the task is truly unclear. A review with no task is a style critique, not a flow review.

## 2. Walk it for real

- **Drive the real thing.** Open the running app, preview or HTML in a browser (Playwright or the tool's browser) and complete the task as that person would. Use synthetic inputs and a safe test environment for submissions. When a live walk is unavailable, report a labelled static walkthrough and identify unverified paths.
- **Record every step:** save a screenshot for each distinct screen or meaningful state in `./flow-ux/<task>/`. Reuse that evidence for steps on the same unchanged screen. Record the action and what the person reads, decides or types.
- **Walk it three ways:** the happy path; a mistake path (wrong input, back button, refresh, empty fields, slow or failed request); and keyboard only. Then repeat the happy path at phone width (about 390px).
- **Check it really works, not just looks done.** On every submit, confirm the data goes somewhere: watch the network request (or read the form's field names and action) and confirm the next screen reflects what was entered. A success screen after a request that sent nothing is a severity 4.
- **Check what the screens promise.** Every "sent", "saved", "done" or time estimate must be true: the email is really sent, the count matches the steps really completed. A false promise is a severity 3 or 4.
- **Check secrets and edits.** Passwords, tokens and card numbers are never stored in plain text in the browser (localStorage, sessionStorage, URLs) or shown back, and names, emails or other entries never appear in URLs. "Edit" from a summary returns to that step and then back to the summary, not through the whole flow again.
- **Check that nothing jumps:** an error or banner that appears on blur must not move the button the person is about to click.
- **Check the basics a person never sees but always feels:** a viewport meta tag (phone zoom), page title, and that back and refresh behave.
- **Count the cost:** steps, decisions, fields, and anything the person must remember from one screen to the next.
- **Run the checker on each distinct screen** that is an HTML page or URL:
  `node <design-kit>/scripts/check-page.mjs <page or url> --out ./flow-ux/<task>/checks`
  Contrast, tiny text, phone overflow and console errors are flow problems too.

## 3. Ask the four questions at every step

This is a cognitive walkthrough. At each step, for this person:

1. **Will they try to do the right thing?** Do they know what this step is for?
2. **Will they see how?** Is the control visible and where they'd look?
3. **Will they know it's the right control?** Does its label match their goal in their words?
4. **Will they know it worked?** Is there clear feedback and an obvious next step?

Any "no" is a finding. Then sweep the whole flow with the [heuristics](references/heuristics.md).

## 4. Rank the findings

Each finding gets:
- **Severity** 0 to 4 (from the [heuristics](references/heuristics.md)): 4 blocks the task, 3 major, 2 minor, 1 cosmetic, 0 not a real problem (drop it).
- **Where:** step number and the screenshot path.
- **What happens:** what the person sees or does, in one sentence. No jargon.
- **Fix:** the smallest change that solves it.
- **Evidence:** the question or heuristic it fails, or the checker line.

Never report a finding you didn't see happen or can't point to on a screenshot. Merge duplicates. Keep the list to what matters: every 4 and 3, the worst 2s, and a count of the rest.

## 5. Report

- **Where it goes:** write the requested format under `./flow-ux/<task>/`. Use `review.md` by default and keep screenshots adjacent. Use `review.html` when asked for an interactive report. Work Loop points to the report as evidence.
- For an interactive review with `visualize` available, use its report layout: the flow as a **Mission Map** (one box per step, findings pinned to the step they occur on, the worst steps marked At risk), a **Decision Desk** for any fix that needs the user's choice, and the screenshots one click away.
- Otherwise write the markdown report: the frame, a one-line verdict ("Can a first-timer finish? Yes, with 2 major snags"), the step table (step, screenshot, cost), then findings by severity.
- Start with the verdict and the count: `0 blockers · 2 major · 5 minor`.

## 6. Fix mode

1. Fix in severity order, 4s first. Smallest change that solves each one; keep every existing feature. Build each fix with the `design` skill's rules and the project's `DESIGN.md` when they exist, plus [the rules](references/rules.md); otherwise use the rules and `design-kit/floor.md` (the floor) alone.
2. After each fix, walk the affected steps again and re-run the checker on the changed screens.
3. When all 4s and 3s are fixed, walk the whole flow once more (happy, mistake, keyboard, phone) and run the `design-kit/quality-check.md` (quality check).
4. Stop when no 4 or 3 remains and the checker exits 0. If a finding survives two fix attempts, stop on it and report why.
5. Show before and after screenshots for each fixed finding.

Inside a work loop, each user-facing Done item that involves a flow passes only when this walk-through shows no severity 4 or 3 left, with the screenshots shown.

## With the other skills

Works alone. When the others are installed:
- **Intent Brief** writes the **Who uses it** section this skill walks, and gates each task as "no blocker or major problem".
- **Work Loop** uses this walk-through, in fix mode, as the check for every user-task item, and again in review with a fresh reviewer.
- **Design** builds every fix, and pulls in [the rules](references/rules.md) when it builds flows, forms or navigation.
- **Visualize** draws the report.

## Reply

5 lines or fewer: the verdict, the counts by severity, the top finding, the report path, and the next step ("Say fix to fix the 4s and 3s").
