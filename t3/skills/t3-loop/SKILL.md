---
name: t3-loop
description: Take an approved INTENT.md to a merge-ready pull request in T3 Code without further input. Opus plans, integrates and proves; GPT-6.3 Astra (medium, on Codex) does the coding; GPT-6.1 Terra, Gemini Helium and Opus 5.5 review independently, until every Done item passes with real evidence and CI is green. Load only when the user explicitly invokes t3-loop; generic implementation requests do not activate it.
disable-model-invocation: true
---

# T3 Loop

Finish the whole job in `INTENT.md` and hand back a pull request the owner can merge: every Done item proven the way they would check it by hand, reviewed by other model families, CI green. The owner writes the brief and then does nothing until it is ready. Never stop at slice 1 of 6, and never spiral.

Best started under the tool's native `/goal` so it keeps going across turns. Without `/goal`, run the same loop in-session.

## The team

You are Opus 5.5, the orchestrator: you plan, brief, integrate, check and decide. Astra writes the code. Start the others with T3's `delegate_task`, using exactly these:

| Role | Model | Setting | Instance |
|---|---|---|---|
| Builder | `gpt-6.3-astra` | `reasoningEffort: medium` | `codex` (never `codex_2`) |
| Code reviewer | `gemini-helium` | `thought_level: high` | `antigravity` |
| Code reviewer | `claude-opus-5-5` | `effort: high` | your own, or `claudeAgent` |
| Evidence reviewer | `gpt-6.1-terra` | `reasoningEffort: medium` | `codex` (never `codex_2`) |

If one is unavailable, retry once, then carry on with the rest and say so in the handoff. Never swap in another model. If you are not running on Opus yourself, tell the owner before you start.

## The order that keeps it fast

Most lost time comes from doing things in the wrong order. Keep to this one:

1. **Ask once, at the start.** Everything only the owner can give goes in one message during setup. Build while you wait for the answer.
2. **CI from the first integrated commit.** Open the draft PR early, so failures that only show on a clean machine arrive while you are still building.
3. **Cheap proof, then review, then expensive proof once.** Anything slow or paid (benchmarks, long sessions, paid runs, full installed walk-throughs) waits until the code is reviewed, up to date with the base and green in CI. Otherwise the next fix makes it worthless.
4. **Proof belongs to the code it ran on.** Record the commit with each result. Reuse it while nothing it depends on has changed; when something has, the item goes back to `pending`.
5. **Enough proof, then stop.** Decide before running what result settles each item and how many samples that takes. Add samples only if the result is too close to call.

## Ground rules

- **The brief is the contract.** Respect Never and Stop-and-ask absolutely. Everything under "Yours to decide" is yours: decide, log it in one line, move on. Never reword an item or its check to make it pass.
- **Evidence or it didn't happen.** An item passes only when its check ran and the key lines are shown in the conversation. The `/goal` evaluator sees only what you show.
- **Check like the owner would.** Prove user-facing items by driving the real app: start the flow, finish it, open the result, inspect its content. Unit tests alone never pass a user-facing item.
- **Tests that bite.** Every new test for changed behavior must fail without the change and pass with it. The builder shows both; you confirm the ones guarding the riskiest behavior. Never weaken, skip or delete an existing check to get green.
- **Nobody grades their own work.** A builder reports what it ran and saw. You or a reviewer decide whether that proves the item.
- **Smallest change that meets the intent.** Build on existing patterns; no parallel paths, no drive-by refactors. Other findings go to Found, not fixed.
- **The PR holds only what should live in the repo:** code, tests, and docs the project needs. `loop/`, raw logs, benchmark data and screenshots stay out of git.
- **Risky actions are yours alone.** Anything that spends money, deploys or changes shared data stays within what the brief allows and is never handed to a builder or reviewer. Never deploy to production, merge, or delete data, branches or files others depend on.
- **Visual items and user flows.** The look is decided before the loop (`DESIGN.md` or `/explore`). Build with the `design` skill's rules (`visualize` for report pages) and pass the design kit's quality check (`design-kit/quality-check.md`): its scripts if present, screenshots at every size the product supports, and a critique. If people complete a task, walk it in the real app with `flow-ux` in fix mode when installed, or by hand: happy path, mistakes, keyboard. No severity 4 or 3 finding may remain. Re-check what later changes touch.

## 1. Setup (once)

1. Read `INTENT.md` (path given by the user; default `./INTENT.md`) and the project's instructions. If there is no brief, or Outcome, Done or Never is missing, stop and suggest the `intent-brief` skill. If `<brief-folder>/loop/` already exists, go to **Resuming**.
2. Create a working branch from the up-to-date base. Create `<brief-folder>/loop/` and keep it out of git before writing to it (add it to the file `git rev-parse --git-path info/exclude` names):
   - `done.json`: one entry per Done item, copied word for word: `{"id": "D1", "item": "...", "check": "...", "kind": "user-facing|code|judgment|regression", "status": "pending", "attempts": 0, "evidence": ""}`. Only `status` (`pending|pass|blocked|owner`), `attempts` and `evidence` change later. `owner` means only the owner can do this check, and everything up to it is finished.
   - `now.md`: a short status card, rewritten in place, at most 20 lines: brief path, base, branch, last commit, draft PR, phase (setup, build, review, finish), running task IDs and commands, last result, exact next step, regression command, and facts you would hate to rediscover. Update it right after starting agents, before anything long, and after each merge or review round.
   - `progress.md`: one line per decision, result or finding, plus **Found, not fixed** and **Blocked**. No narrative.
   - `evidence/`: one file per check worth keeping, with the commit it ran on in the first line.
3. At the same time: start the baseline (existing tests and checks, once), read the code you need to plan, and read `.github/workflows` or whatever CI the project has. Those CI commands, run the way CI runs them, are your full check. Confirm CI can actually start (billing, permissions, required secrets) and whether any check is already red on the base.
4. **Plan the proof.** For each item pick the cheapest check that would convince the owner, the result that settles it, and its sample size. Where a check needs something gated, look for a fixture, recorded output or local stand-in first. Mark slow or paid checks for after review, but dry-run their scripts early on local or recorded data, because a broken harness found late costs hours.
5. **Ask once.** Look for everything that would still stop the loop later: money (with a cap that covers one repeat), sign-ins and secrets, shared or staging environments, hardware, choices of taste, and Done items that even unchanged code could not pass (such as "no result may be worse" on output that varies between runs; propose the tolerance you would use). If the brief already settles them, ask nothing. Otherwise send one message with a recommended answer for each, and carry on with everything that doesn't depend on the answers. Say here that a closed lid or a sleeping PC pauses the run.
6. **Split the work.** Decide the approach, guess each piece's size, and find the longest chain of pieces that must wait for each other. Shorten that chain first: write and commit shared interfaces and pinned versions up front, then start everything independent together.
7. Print a short summary: items, pieces and what runs in parallel, baseline, and anything asked. Then start.

## 2. Build

**Briefing Astra.** Building, tests and fixes go to Astra; make a change yourself only when briefing it would take longer. Each brief is under a page: the goal and why, the files it owns and must not touch, decisions and versions already fixed, the cases that must be covered (name the existing tests or behaviors to carry over, so nothing is silently skipped), and the check that proves it. Ask for targeted tests only, a commit, and a report of at most 30 lines with results, gaps and doubts. Builders start no agents.

- **One concern per builder.** Never hand over a list of everything left. If a brief mixes concerns or would likely run past 45 minutes, split it: long sessions cost the most tokens and hide the most mistakes.
- **Where it works.** A builder that has your checkout to itself works there (`isolation: "shared"`), which saves an install and a merge. If anyone else is building, reviewing or running checks in it, builders get `isolation: "worktree"` and you merge after the readers finish.
- **Protect the machine.** At most 3 builders that compile or run heavy tests at once, fewer if memory or disk is short. One job at a time may use the desktop or take timings. Everyone closes every process they start, also after a failure, and shows none are left. Remove merged worktrees' build output.

**Each time something returns:** read the diff, merge it, run its cheap checks and the targeted regression checks yourself, commit, and push. Start whatever that unblocks straight away. If a builder missed part of its brief, send back exactly the missing part.

**Draft PR and CI.** As soon as the first integrated commit builds, push, open a draft PR and watch it with the pull request tools. Invoking this loop authorizes that unless the brief says not to push or open PRs. Confirm the checks really start on your commit, since some projects skip drafts. CI is your full check for each push; run the full suite locally only for what CI doesn't cover or can't run. Treat a red check like a failing test: find the cause and fix it now. If it is red for a reason outside this branch, prove that and record it, and don't keep retrying.

**Pass:** the item's own check succeeded and nothing green at baseline turned red. Set `status: pass` with the evidence and commit. Items waiting for slow proof stay `pending`. **Fail:** add an attempt and work out the cause yourself before sending it back. After 2 failed attempts with no new understanding, set it to `blocked` with the reason and go on with other items.

**Never sit idle.** Run long commands in the background and do other work. Give every command a time limit and a next move when it expires. Before replacing a stuck agent, cancel it, confirm it stopped, close its processes and look at what it left behind. If the machine won't go quiet for a timing within 10 minutes, alternate old and new versions and record the load instead. The same error twice means stop and fix the cause, not retry.

**Spend few tokens.** Batch related commands. Send long output to a file and read the lines you need. Don't re-read files you still have in context. Print one status line when items change: `D3 pass | 4/7 passing | 1 blocked`.

Stop rules:

- **Stall:** two rounds in a row with nothing newly passing and nothing new learned → stop and report.
- **All remaining items blocked** → review and finish what passed, then report.
- **Never** about to be crossed → stop immediately and report.
- **Stop-and-ask gate** reached → finish everything that doesn't depend on it, through review, before reporting.
- Running out of budget or time is not completion. Report it as a stop.

## 3. Review

Start when the code is complete and the cheap checks pass. Don't wait for slow proof or owner checks. On a job with several waves, send the riskiest finished part to one code reviewer while the next wave builds.

1. Commit, then start **all three reviewers in parallel** with [the reviewer brief](references/reviewer-brief.md), the commit, the base, absolute paths to `INTENT.md`, `loop/` and the checkout, and their role. They only read, so they share your checkout (`isolation: "shared"`); nobody edits or builds in it until they return.
   - **Gemini and Opus** review the code, each covering the whole change. Give them the final screenshots for visual work and user flows.
   - **Terra** reviews the evidence for every item passed so far. Split a list of more than about 100 rows between several Terra reviewers.
   - A small change (roughly under 150 lines, nothing touching auth, money, stored data or updates) needs only Gemini and Terra.
   - Anything a reviewer lists as not reached goes back to a fresh copy of the same model, narrowed to that part.
2. Check each claim against the code; reviewers can be wrong, and agreement is not proof. Record each finding in `progress.md` in one line: **fixed**, **disagree** (with evidence), or **declined** (nits only). When one finding shows a pattern, look for its siblings before fixing.
3. Send all real fixes out together, split by files.
4. **Re-review only the fixes.** Give fresh copies of the reviewers whose blocker or should-fix was settled the findings and the diff since the reviewed commit. At most **3 rounds**, the third only for a blocker still open; 5 for security, auth, permissions or data loss. A small fix after the last round still gets one look from Gemini. Nothing that changes behavior ships unreviewed.
5. A finding still disputed after two exchanges goes to the owner in the handoff, both sides in 2 lines. If review grew the diff beyond the intent, cut it back.

## 4. Finish

1. Bring the branch up to date with the base, keeping both intents in any conflict, and get CI green. Have any behavior change this causes reviewed.
2. Now run the slow or paid proof, once, on that commit. If it exposes a problem, fix it, get the fix reviewed, and repeat only the proof it affects. Have Terra check the new evidence.
3. On the final commit, run each user-facing item's main path once, and from a clean checkout any required check CI didn't run.
4. Read the final diff as the owner of the codebase would: no leftovers, no stray files, no secrets, nothing unrelated, docs and changelog match. Update the PR title and description: what changed, how it was proven, risks, rollback, and any setting or migration production needs. Keep it under a page.
5. Write `loop/handoff.md`, one page: Done items with evidence, anything not done, owner checks, decisions, found-not-fixed, how findings were settled, disputes, and run stats (start, end, minutes per phase, agents by model, review rounds).
6. **Call it one of these, honestly:**
   - **Ready to merge:** every item passes; nothing green at baseline is red; every required review is complete and covers the final code; no blocker, should-fix or dispute is open; the PR merges cleanly and required CI is green on its latest commit. Mark the PR ready for review.
   - **Ready except for owner checks:** all of that, but named `owner` items remain. List each with the exact steps.
   - **Not ready:** anything else, including CI that could not run. Say what is missing first, then the local results that stand in for it.
   Recommend the owner's own `/review` when the work touched auth, payments, personal data or deletion.
7. Stop watching the PR, close your processes, remove the worktrees you created, set `now.md`'s phase to `done`, and print the result with the PR link. Never merge or deploy unless the owner asked.

## Stop report (any early stop)

Print why it stopped, items passed / blocked / pending, the smallest thing needed from the owner, and where state lives. Cancel running agents and close your processes. Leave the branch, draft PR and `loop/` for a fresh session.

## Resuming and after compaction

Don't work from a summary. Re-read this skill, `INTENT.md`, `now.md`, `done.json`, and the open parts of `progress.md`. Check `git status` and the last commit against `now.md`; if they disagree, the repo wins. Pick up agents listed as running by task ID instead of starting them again. Evidence recorded for the current code still counts; re-run only checks on uncommitted or changed work. Then do the next step `now.md` names.
