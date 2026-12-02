# Lens: proof

Show that every changed behavior works **the way a user would check it**, end to end, and capture the evidence with tools. You run first and alone, because you drive the real app.

## 1. Plan

From the intent and the diff, list each changed behavior as a user story with a visible result:

`<who> <does what> → <what they see or get>`, e.g. "Signed-in user clicks Start on a project → job reaches the worker → results page shows the new Industry field."

Add one **neighbour check** per changed shared piece (a helper, a component, an API both pages use): open one other place that uses it and confirm it still works. Add the **unhappy path** that matters most (bad input, failed request, empty state).

Use `REVIEW.md`'s proof map when it names what a path needs ("pipeline/ → full staging run").

## 2. Set up

- Start the app the way `REVIEW.md` says (or the README). Prefer local or a preview/staging environment. Never production.
- Use the test account and seed data `REVIEW.md` names. Never use a real customer's account or data.
- Respect the budget: if a run would call paid APIs past `REVIEW.md`'s limit, use the fixtures or recorded responses it names, or mark the behavior **Not run: over budget**.
- If the app can't start, try twice with what the repo documents, then mark affected behaviors **Not run** with the error output. Don't guess around it.

## 3. Drive and capture

Drive it like the user: real clicks and typing in a browser, real HTTP calls for APIs (`curl`), real CLI runs for tools.

**For browser flows, use [scripts/proof.mjs](../../scripts/proof.mjs).** Write a short script per behavior that calls `proof(name, opts, flow)`. It records the video, numbered screenshots, console errors, page errors and failed requests into `proofs/<name>/` with a `summary.json`, and prints one result line to paste into `log.md`. Run phone width with `phone: true`. If Playwright isn't available, use the tool's browser and save screenshots by hand.

For each behavior capture:

- **Screenshots** of each key step and the end state, at desktop (about 1280px) and, for screens, phone (about 390px).
- **A video** of each UI flow (Playwright `recordVideo`). Video catches jumps, flashes and wrong order that stills miss.
- **Browser console errors and failed network requests.**
- **Server and worker logs** for the run, trimmed to the lines that matter.
- **The data:** confirm the result really landed. After "Saved", reload and see it. After a job, open the output and check the new field is there with the right value. A success message alone is not proof.

Save everything to `.review/<branch>/<model>/proofs/`. Record each command and its real output in `proofs/log.md` as you go: paste output from the tool, never retype it.

Look at every screenshot before you call it proof. A screenshot of an error page is not a pass.

## 4. Report

Write `proofs/results.md`:

```
B1 <user story>
result: Proven | Failed | Not run
evidence: <files and the decisive output lines>
repro (if Failed): <exact steps> → <what happened> vs <what should happen>
```

Each Failed behavior also goes back as a finding (lens `proof`), scored with the scoring guide. A Failed main path is at least 7.

## 5. Keep the proof

When a proof caught a real bug, or covers a main path with no automated test, offer to turn it into a saved end-to-end test in the repo's test setup, so the next change can't break it silently.
