---
name: t3-loop2
description: Take an approved INTENT.md to done in T3 Code with a team of models. Plan with Opus, build and check with the cheapest capable agents working in parallel, review with Fable and Astra, fix until every Done item passes with real evidence, then hand back a branch and a handoff package. Load only when the user explicitly invokes t3-loop2; generic implementation requests do not activate it.
disable-model-invocation: true
---

# T3 Loop2

Finish the whole job described in `INTENT.md`, prove it the way the owner would check it by hand, have it reviewed independently, and stop: done, stuck, or at a gate. Never stop at slice 1 of 6, and never spiral.

This is the work loop with a team. It is built for an economical lead, such as Sonnet 5.5 or GPT-6.2 Sol: you run the loop, do or hand out the hands-on work, and consult premium models where judgment matters most. Opus plans, unsticks and designs hard fixes; Fable and Astra review. Lean on those checkpoints instead of skipping them, and don't spend premium models anywhere else. In T3 Code you can start agents on any enabled model, so hand separable work to the cheapest model that can do it well, run independent work in parallel, and keep integration and proof yourself. Read [orchestration](references/orchestration.md) before your first delegation.

Start it under the runtime's persistent goal (`/goal` in Claude Code or Codex) when available, so it keeps going across turns. Otherwise run the same loop in-session. Without T3's `delegate_task`, you cannot reach other models or the required reviewers: say so and suggest the plain `work-loop` skill instead.

## Ground rules

- **The brief is the contract.** Re-read `INTENT.md` at the start of every iteration. Work only toward its Done items. Respect Never and Stop-and-ask absolutely. Everything under "Yours to decide" is yours: decide, log it in one line, move on. Ask the owner only at a real Stop-and-ask gate or for essential input you cannot infer or safely obtain. Never edit the brief, an item or its check to make it easier to pass.
- **Evidence or it didn't happen.** An item passes only when its check ran against the current state and the key lines are shown in the conversation (command output, screenshot, file path, numbers); a `/goal` evaluator sees only what you show. A delegate's output counts only once you re-run its check or paste its proof. Unrun checks are labelled unverified, never passed.
- **Check like the owner would.** User-facing items are proven by driving the real product: start the flow, finish it, open the result, inspect its content. Unit tests alone never pass a user-facing item.
- **Tests that bite.** A new test for new or fixed behavior must fail without the change and pass with it; show both when feasible. Characterization tests that protect existing behavior may pass on both. Never weaken, skip or delete an existing test or check to get green.
- **Smallest change that meets the intent.** Build on existing patterns; no parallel paths, no drive-by refactors. Out-of-scope findings go to Found, not fixed. If an item's diff grows past twice its size estimate, log why or cut it back.
- **One owner, many hands.** You own the plan's execution, integration and every Done item, whoever did the work. Delegate whatever is separable and cheaper to hand off than to do; keep tightly coupled work and final judgment yourself. If evidence shows the plan itself is wrong, take it to the Opus planner (stuck mode) before changing course.
- **Contract changes.** If the owner revises `INTENT.md`, rebuild `done.json` against it, set affected items back to `pending`, re-run Opus plan mode on the changes, and treat affected evidence and review approvals as void. Log what changed.
- **Right model for the job.** Give each task to the cheapest model and effort that will get it right the first time. Rework and re-explaining cost more than the price gap between models. Reserve premium models for planning, stuck problems, hard corrections and review.
- **Visual items.** The look is decided before the loop (`DESIGN.md` or `explore`); never choose between styles inside it. Build with the `design` skill's rules (`visualize` for report pages). Every change that affects visuals runs the design kit's quality check when installed: its scripts, desktop and phone screenshots, and a critique. The regression check re-runs it on pages already passed.
- **User flows.** If the brief has **Who uses it**, or an item is about people completing a task, check it with a `flow-ux` walk-through (happy path, mistakes, keyboard, phone) in fix mode when installed; it passes only with no severity 3 or 4 finding left. Otherwise drive the flow yourself and keep the screenshots.
- **Files are the memory, not the chat.** A long loop will be compacted. Anything you would need after that lives in `loop/`. If the conversation and the files disagree, trust the files; if the files and the repo disagree, the repo wins.
- **Branch, small commits, no harm.** Work on a branch or worktree, never the default branch, and preserve existing uncommitted work. One commit per passed item where Git authority permits. Never deploy to production, modify production data, merge, force-push, delete others' work or exceed authorized spending. Push the branch unless the brief says otherwise; open a PR only if the brief or the user asks.

## 1. Setup (once)

1. Read `INTENT.md` (path given by the user; default `./INTENT.md`) and the project's instructions. If there is no brief, or Outcome, Done or Never is missing, stop and suggest the `intent-brief` skill. An approved brief needs no further planning approval.
2. If `<brief-folder>/loop/` already exists, go to **Resuming** instead.
3. Pick the base and create a working branch or worktree. Before the first edit, note the brief path, execution checkout, base SHA and branch, plus your own model and effort and the start time; they go into `progress.md` and `now.md` in the next step.
4. Create `<brief-folder>/loop/`:
   - `done.json`: one entry per Done item, copied word for word:
     `{"id": "D1", "item": "...", "check": "...", "kind": "user-facing|code|judgment|regression", "status": "pending", "attempts": 0, "evidence": ""}`
     Only `status` (`pending|pass|blocked`), `attempts` and `evidence` change after setup.
   - `progress.md`: an append-only log, plus running sections **Decisions** (choice + one-line why), **Agents** (one line per delegate: task ID, model and effort, job, result), **Found, not fixed**, and **Blocked**.
   - `now.md`: a status card rewritten in place, at most 25 lines: brief path, checkout, base and branch, phase (setup, build, review, finish, done), current items and attempts, last result, exact next step, running delegates with task IDs, review rounds used, the regression check command, and the 1 to 3 facts you would hate to rediscover.
   - `evidence/`: one file per check run worth keeping (`D3-check.txt`, `D3-base-fail.txt`, screenshots), with the commit or state it ran against. Never store secrets or real customer data.
5. **Baseline and scout, in parallel.** Start the existing test suite and checks running. Meanwhile, if the brief touches areas you cannot size up from a quick look, send cheap read-only scouts to map them, one narrow question each; small or familiar briefs need none. Record what passes and what already fails. Define a fast regression check for every item and the full suite for review and finish.
6. **Size up.** For each Done item, estimate its size (files and lines), dependencies, files touched, and the check you will run. Plan around gated checks (paid APIs, production, owner credentials) with fixtures, recorded outputs or a local environment; if there is no way around one, that item stops at the gate.
7. **Plan with Opus.** Send the Opus planner ([planning and escalation](references/planner.md), plan mode) the brief path, your size-up, the baseline, the scouts' findings and the absolute path to [orchestration](references/orchestration.md) for its model routing table. It returns the approach, a proof map with runnable checks for each item, which items can run in parallel and with what interfaces, a model for each work package, risks, and a verdict. Build only on a **ready** verdict; resolve **needs evidence** first and take a **contract conflict** to the owner. Log its decisions. You may push back with evidence; Opus settles strategy within the brief.
8. Print a short setup summary: items with size estimates, the work packages and which run in parallel on which models, base and branch, baseline, and gates. Then start building without waiting for approval.

## 2. Build loop (repeat)

Each iteration:

1. Re-read `INTENT.md`, `done.json`, `now.md` and the tail of `progress.md`. Check on delegates that have reported back.
2. Pick the work: every `pending` item whose dependencies are met. Items with disjoint files and their shared interfaces already written and committed go out in parallel as work packages ([orchestration](references/orchestration.md)); tightly coupled or small items you do yourself, one at a time.
3. Make the change, or integrate the returned package. Then run the item's check yourself, plus the regression check, on the integrated state.
4. **Pass** (check met, nothing that was green turned red): set `status: pass`, record evidence, commit `D<n>: <item>`, log it. If a later change breaks an earlier pass, set it back to `pending` and prove it again.
   **Fail:** increment `attempts` and log what was tried and learned. An attempt is one failed check on the integrated state, whoever did the work.
5. Rewrite `now.md` (also before anything that may run long and before dispatching delegates), then print one status line: `D3 pass | 4/7 passing | 1 blocked | 2 agents running`.

While delegates run, do useful independent work: other items, integration, checks. Do not poll or sleep-wait; follow each delegate's returned `next`.

### Persistence and getting unstuck

Progress is more than a newly passing item: a reproduced failure, a hypothesis ruled out by a check, a verified prerequisite, a narrower failure or a material implementation advance all count. Re-reading files or repeating a failing command without a new idea does not.

After **2 failed attempts** on an item, stop and diagnose: what was tried, what was learned, what is still plausible and what would disprove it. A stuck problem is where a different model pays off. Escalate **once** per item: to Opus ([planner](references/planner.md), stuck mode), or by racing two or three competing hypotheses in parallel on different models with read-only investigators. Take the materially different, evidence-backed path that comes out of it. If no such path appears, or the item fails 2 more attempts after the escalation, mark it `blocked` with the evidence and move to the next independent item.

Stop rules, checked every iteration:

- **Stall:** two iterations in a row with no meaningful progress → one focused recovery pass; if it finds no defensible path, block the affected work. Never repeat recovery indefinitely.
- **All remaining items blocked or gated** → if any items passed, run Review and Finish on them, then stop and report what is blocked or waiting.
- **Never** about to be crossed → stop immediately and report; do not do it.
- **Stop-and-ask gate** reached → finish everything else you can, review and hand off the passed work, then stop and report what is waiting on the gate.
- Running out of budget, time or allowed agents is not completion. Report it as a stop.

When every item passes, or every remaining one is blocked or gated, go to review.

## 3. Review (Fable + Astra, bounded)

1. Run the full suite and every item's check on the integrated state; compare with the baseline. Reopen any item that regressed.
2. Freeze the reviewed state: let every delegate with edit authority finish or cancel it, commit every deliverable, and record the commit SHA. Start each reviewer in its own worktree (`isolation: "worktree"`) on that commit, so parallel builds, servers and test data don't collide.
3. Start **two fresh reviewers in parallel**, each with the [reviewer brief](references/reviewer-brief.md):
   - **Fable 5.2 High**, leading on intent, outcome and the owner's experience.
   - **GPT-6.2 Astra High**, leading on correctness, evidence, security and integration.
   Both review the whole change against the whole brief; overlap is intended, and agreement from two model families is the point. Give each the brief path, `done.json`, `progress.md`, the evidence folder, the diff against base and the reviewed SHA. In the first round neither sees the other's report. Include the final screenshots for visual or user-facing work. Package their inputs as [orchestration](references/orchestration.md) describes. Reviewers inspect and may run anything read-only, and may start their own helpers; they never edit the work.
4. For each finding, record in `progress.md`: **fixed** (with evidence), **disagree** (with counter-evidence; it stays open for the next round), or **declined**. Only findings the reviewer marked nit may be declined; you never downgrade a blocker or should-fix yourself.
5. Route fixes by the reviewer's correction rating: **low** (local, cause understood) you fix directly or hand to a cheap model; **medium or high** (interacting parts, uncertain cause, real tradeoff, systemic) go to the Opus planner in fix mode first. When reviewers rate the same issue differently, use the higher rating; when they recommend contradictory fixes, decide with evidence, and send it to Opus if either is medium or high. Rate issues you find yourself the same way. Re-run affected checks after every fix.
6. Run another round only while a blocker or should-fix is open. A round re-runs, with fresh delegates, every reviewer whose verdict is CHANGES or whose approval a fix could have affected (when unsure, both). Later rounds get all prior findings from both reviewers with how each was settled, and the changes since; they test the fixes and may raise anything new. A failed or malformed review dispatch still uses up its round. At most **3 rounds**; 5 only when security, auth, permissions or data loss is involved. Never request a review of unchanged work to chase a better score.
7. A finding still disputed after two exchanges goes to the owner in the handoff, with both sides in 2–3 lines. Do not agree just to end the loop. If review grew the diff beyond the intent, cut it back.

Review passes when both reviewers' latest verdicts are **APPROVE** (no open blocker or should-fix) on the current state. Fixing nits, or a clean rebase in Finish, keeps an approval only if the full suite still passes and no behavior changed; otherwise re-run the affected reviewer. If the round cap is reached with findings still open, go to Finish anyway: list them under Disputes or Not done and mark the Final check **required before merging**.

## 4. Finish

1. Fetch the base and confirm the branch merges cleanly (rebase or merge, then re-run the full suite) when permitted. Resolve conflicts by keeping both intents; if you cannot, stop and ask.
2. **Completion audit.** Inspect the actual final state, not your earlier summary: every original Done item passed with evidence that matches its check and the final state; user-facing checks ran on that state; no material finding is open; no Never crossed; the diff holds the intended result and nothing unrelated. If something actionable is unmet, do it now.
3. Cancel delegates you no longer need. Push the branch unless the brief says otherwise; open a PR only if the brief asks.
4. Write `<brief-folder>/loop/handoff.md`:
   - **Summary:** what was built, base, branch, commits.
   - **Done items:** each with its decisive evidence.
   - **Not done:** blocked or gated items, with reasons.
   - **Reviews:** rounds, each reviewer's final verdict and score, findings and how each was settled.
   - **Decisions made:** each with a one-line why.
   - **Run stats** (keep these fields the same every run, so runs can be compared): lead model, effort and instance; start and end time; agents started at every level (yours plus each agent's reported helpers), counted by model, effort and instance; premium calls by kind (Opus by mode, Fable reviews, Astra reviews and builds, with the Astra version); review rounds; items that needed rework or a tier-up; what ran in parallel; usage or token figures for the lead and each agent, or "not reported".
   - **Found, not fixed:** follow-ups and declined nits.
   - **Disputes for the owner**, if any.
   - **Final check:** how to run the owner's own independent review before merging (`/review`, or `$review` in Codex); mark it **recommended before merging** when the work touched auth, payments, deleting data or personal data, or had a security finding.
   - **Staging test checklist:** the user-facing checks for the owner to repeat by hand.
5. Read `handoff.md` and `done.json` back from disk and confirm they cover every original item with evidence for the final state. Only then set `now.md`'s phase to `done`.
6. Print the final report: items passing with evidence pointers, review results, anything not done, and the path to `handoff.md`. If `visualize` is installed, offer to turn the handoff into a page.

## Stop report (any early stop)

Stop early only for an owner gate, an explicit or enforced limit, a verified missing prerequisite, exhausted approaches after recovery, or user interruption. Print why it stopped, items passed / blocked / pending, the approaches tried and what ruled them out, the smallest action that would unblock it, and where state lives. Set `now.md`'s phase to `blocked` or `stopped`, and leave the branch and state for a fresh session to resume.

## Resuming and after compaction

When `loop/` already exists, or the conversation was compacted, summarised or cleared mid-loop, or you are unsure where you are: do not work from a summary. Re-read this skill, then `INTENT.md`, `now.md`, `done.json`, and the Decisions, Agents, Found-not-fixed and Blocked sections of `progress.md`. Check `git status` and the last commit against `now.md` and fix `now.md` if they disagree. Recover delegates listed as running by their task IDs instead of starting them again. Re-run the regression check; treat uncommitted or unverified work as unchecked until its check runs again. Then do the next step `now.md` names. Do not reset `done.json`, the review round count or the evidence just because context changed.
