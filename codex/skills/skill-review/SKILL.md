---
name: skill-review
description: Use $skill-review to review skill adoption, first-try feedback and benchmark evidence, build a private Skill Health report and turn confirmed misses into regression cases.
---

# Skill Review

The goal is the user's north star: **the right output the first time, more often than not.** This review checks two signals and acts on them:

- **Real use** (private): how often each skill was right first try, how many fix rounds it took, how often it's used.
- **Lab** (in the repo, `evals/history/`): does the skill still beat plain runs on the same host and model in blind judging, pass the checkers, and at what token cost.

Run it monthly, after a new model comes out, or whenever a skill feels off. Aim for 15 minutes.

## 1. Gather

Start with the copy of the package named in the invocation. When the user supplies session, manual log, output or history paths, use them directly. Run the scanner and dashboard in one tool call, checking the scan succeeded before building. The scanner recognizes released skills in historical records even if those skills are no longer installed. It joins overlapping Codex export files when their metadata names the same session. Work from separate sessions stays distinct even when their prompts match. Record any coverage limits. For Codex report explicit requests and observed skill loads separately. State whether the first-try rate is based on explicit ratings or includes inferred outcomes. Use `--tool codex` and add `--model` if the user names the model to evaluate. Retain other lab entries as history. Only the selected host and model can drive a lab verdict, and a win must hold in both judge orders. Review the latest applicable result for each task and stack. A newer batch that omits a task does not replace that task's evidence. If the same task and stack were retested, use the newer check status and cite the comparison date.

```
node <skill-review>/scripts/scan.mjs --claude-dir <claude-dir> --codex-dir <codex-dir> --out <private-dir>/usage-auto.jsonl
node <skill-review>/scripts/dashboard.mjs --personal <private-dir> --history <history-dir>
```

Use an empty directory for any source the user excludes. After building, read the JSON to verify totals, explicit ratings, and requested versus loaded counts. For a dashboard-only request, finish there and return the local HTML and JSON paths. For suspected duplicates, use the explicit rating records to verify the original transcript and saved timestamps and the associated work. Keep a numeric final score separate from the first-try result. For direct first-try feedback, use the report's explicitFirstTry and reportedFirstTry fields. Treat any estimate inferred from a score or transcript behavior as separate. An unknown first-answer outcome stays unknown in the direct-feedback display. Read the direct counts and denominators for each month before drawing a trend conclusion. The estimated rate can include final-score inference or observed behavior. A month without direct ratings has no direct rate. When a saved rating mirrors the same numeric transcript rating, use the saved first-try result. Distinguish observed correction requests from user-reported fix counts. Treat the latter as unknown without a saved count. Where an attribution depends on timestamp proximity, say that it was inferred. Surface any unresolved matches separately. Preview the local page when possible. For a copy install without the checkout omit lab history and state the coverage gap. If Node is unavailable, summarize readable private records and report the generated dashboard as unavailable. Use `skill-health.json` for the rest of this review. Everything personal stays in `~/.ai-skills/personal/`. Never copy usage rows, notes, project names or transcripts into the repo.

## 2. Read the misses

For each skill marked **Fix**, open its misses (notes, follow-up asks, and the session file if needed). Find the pattern in one line, for example "charts pick bars for time series" or "pages too wordy". A guessed miss (no `/rate`) can be a false alarm; check the follow-up text before acting on it.

## 3. Decide, using the rules

Thresholds are in [rules.json](rules.json). Defaults:

| Signal | Verdict | Action |
|---|---|---|
| Wins blind vs plain runs on the same host and model, right first try 50%+ | Keep | Nothing |
| Right first try under 50% over the last 10 uses | Fix | Steps 4 to 6 |
| No blind win on the latest model | Watch | Re-run that skill's lab test once |
| No blind win on two runs in a row | Cut | The model caught up. Propose archiving |
| Not used in 60 days | Cut | Ask the user once |
| Over 2x plain runs on the same host and model's tokens, no clear win | Trim | Shorten the skill or drop steps, re-test |
| A stack no better than its best single skill in both valid blind orders | Trim | Say to use the single skill for that kind of task |
| A stack comparison has missing, failed, or split evidence | Re-test | Compare the stack and its strongest eligible single skill in both orders |
| The user's current model has no lab run | Re-test | Run the full lab (step 7) |

Cut and archive only with the user's OK.

## 4. Turn the miss into a test

Add a case to `skills/<name>/evals/evals.json` that reproduces the miss, with one expectation that fails today. Make it generic: no client names, real data, private paths or personal details, because the repo is public. Put any needed files in `evals/fixtures/`. Each new case is a permanent regression test.

## 5. Fix the skill

Change the smallest thing in `SKILL.md` or its references that addresses the pattern. Keep the skill short. Explain why, not only the rule.

## 6. Prove it

Run that skill's evals with and without the change (a fresh paired Codex run with and without the skill, using the checkout's Codex runner where it covers the workflow). Keep the change only if the new case passes and nothing else got worse. If it didn't help, revert and note it in the reply.

## 7. Full lab run (new model, or every 3 months)

Run the relevant Codex cases and match the host and model across arms. For a stack, use the relevant combo case. Judge twice with independent shuffles (`blind.mjs runs --tag 2`) so a win only counts when it holds in both orders. Then record it:

```
node <skill-review>/scripts/record.mjs <runs-dir> --model <model id> --tool codex --blind2 <runs-dir>/blind-2 --out <checkout>/evals/history
```

This writes `evals/history/<date>-<model>-<tool>.json`. Record only synthetic lab results. Keep raw transcripts private and leave edits local unless the user asks for a commit.

## Reply

Open the Skill Health page. Then 5 lines or fewer: right-first-try rate and its trend, what you changed and whether the lab confirmed it, and what needs the user (cuts to approve, a lab run to start).

---
Created by Jerah Siegal · https://www.linkedin.com/in/jerah-siegal-ai-tech/ · MIT License
