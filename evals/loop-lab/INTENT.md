# Intent: Workflow log and eval dashboard

## Outcome
A simple local dashboard that logs every run of your workflow skills (work-loop, intent-brief, t3-loop2, t3-loop-opus and future ones) across Claude Code, Codex and T3 Code. For each run it shows which agents ran, which models they used, where each one stopped, how good the output was, how long the run took and what it cost. You can compare any run against your earlier work-loop versions.

## Why
Your work-loop skill already passed evals in Claude Code and Codex. You now want a version that works in T3 Code and uses the best parts of Claude Code, Codex and Antigravity: the right lead model, plus independent review by models from other providers. Your tests haven't made that work yet. This tool should show you why: whether the agent did what the skill says, where it stopped early, which orchestrator model works, and where tokens go. Then each skill change can be measured against a real baseline. A good work loop is how you make sure your code is good before you push it. Keep it simple: seeing and comparing the data matters more than features.

## Who uses it
- You want to **open a finished run** and see its agents, models, stop points, review, quality, tokens, cost and time. Done when the run's full breakdown is on one screen.
- You want to **compare a t3-loop run with past work-loop runs** side by side. Done when both appear next to each other on the same measures.
- You want to **see what's running now**. Done when in-progress runs are listed and each one's breakdown appears once it finishes. It doesn't need to update while running.

## Done when (all must pass)
- [ ] **Your prior data is in.** Every existing eval folder and report in `ai-implementation-skills` is imported (codex-eval-*, codex-migration-*, skill-evaluation-*, evals, and both reports), plus past Claude Code and Codex session logs for these skills. Evidence: the dashboard's count matches the source count, and 3 runs picked at random match their source files.
- [ ] **T3 Code runs are logged.** Evidence: run t3-loop on a small task. It shows as in progress, then as a full breakdown once it completes.
- [ ] **Each run has a full breakdown:** skill and version; lead model and provider; every agent started (model, provider, role, how it was started, by whom); where each agent stopped and what it did; independent review (whether it ran, which models did it, what it found); tokens in, tokens out and total; cost (API price, and share of your subscriptions where it can be worked out); time taken; final outcome. Evidence: owner review of 3 runs, one each from Claude Code, Codex and T3.
- [ ] **Skill adherence is visible.** For each run it shows whether the agent did what the skill says: delegated or not, ran the independent review or not, reached the end or stopped early. An early stop shows the step where it stopped and why, linked to the skill wording that applies. Evidence: one known early-stop run from your past data is flagged at the right step.
- [ ] **Quality and proof are shown.** Each run shows whether its result was proven (tests or checks run, review passed, code works) or only claimed, plus a quality rating that you can add or override. Evidence: owner review.
- [ ] **Side-by-side comparison works** for any runs, skill versions and lead models, including past work-loop versions as the baseline. Evidence: compare t3-loop2 vs t3-loop-opus vs the best work-loop version on the same task.
- [ ] **Token spend can be traced.** You can see where tokens went in a run (by agent and phase) and totals per skill and per model. Evidence: one run's per-agent totals add up to the run total.
- [ ] **End to end:** after a new t3-loop run, you can do all three tasks under Who uses it without leaving the dashboard. Evidence: a walkthrough with screenshots.
- [ ] Runs locally with one command.

Partial completion is not done. If any item can't be met (for example, T3 Code doesn't log something), stop and report which item and why.

## Never
- Change, move or delete the existing eval folders, reports or session logs. Read them only.
- Send any run data off your machine.
- Make up or guess a number and present it as measured. Anything missing shows as unknown.
- Grow it into a complex platform. Logging, viewing and comparing come first.

## Stop and ask before
- Starting real skill runs or experiments beyond one small test task (they use your subscriptions).
- Changing any skill file (t3-loop, work-loop or others). Suggestions are fine; edits are your call.
- Going ahead if T3 Code's or Antigravity's run data can't be found or read.

## Yours to decide
Everything not listed above: stack, storage, layout, how logs are parsed, how quality is scored by default, and how subscription share is worked out. Prefer what best serves the Why.
