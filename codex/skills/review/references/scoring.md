# Scoring guide (0 to 10)

One number per finding: how much it matters to the people using the software. It is not the reviewer's confidence and not how hard it is to fix.

## Three questions

1. **Harm:** what happens to the user, their data or the business when it goes wrong?
2. **Reach:** how many users hit it, how often? The main path, a common path, or a rare one?
3. **Proof:** was it shown (repro with output), traced (file:line for every hop), or guessed?

Pick the band by Harm and Reach, then apply the Proof cap.

| Score | Band | Harm and reach | Examples |
|---|---|---|---|
| 9–10 | Ship-stopper | Someone outside can reach data or actions they shouldn't; data is lost or corrupted; the main task can't be done | Any user can delete another user's project. The job "succeeds" and saves an empty report. Sign-up throws for everyone. |
| 7–8 | Major | A common path gives a wrong result or breaks; something that worked before is broken | The new button shows "Saved" but nothing is saved. An unrelated page now shows "Invalid Date". Phone users can't reach the submit button. |
| 5–6 | Average | A real problem users will notice sometimes; a real edge case with real harm; changed behavior with no test guarding it | Error message gives no way forward on a failed upload. Double-click creates two records. A retry loop has no limit. |
| 3–4 | Minor | Rare case, small cost, cosmetic but noticed; **any finding without proof** | Spacing off on one screen width. A slow query on a table that stays small. |
| 1–2 | Nit | Taste, naming, tidy-ups that change nothing for a user | Variable names, comment wording, a helper that could be shorter. |
| 0 | Not real | The skeptic disproved it, or it is pre-existing and untouched by this change | — |

## Rules

- **No proof, max 4.** A finding with neither a repro nor a fully traced path is capped at 4, so a guess can never block a ship.
- **Pre-existing problems** the change didn't touch score 0 for this review. List them once under "Found, not caused" in the pack.
- **Security:** a confirmed path from an untrusted source to a dangerous action with no defense is 9–10 when it exposes other users' data or allows changes to it; 7–8 when it is limited to the attacker's own account or needs an unusual setup. "Looks risky" or "best practice" without a path is at most 4.
- **Regression** of something that worked before scores at least 7 if users use it.
- **Tests:** a weakened, skipped or deleted existing test is 7+. A new behavior with no test is 5 unless the repo has no test setup (then 3).
- **Two findings, one cause:** score the cause once.
- Round 2 and later: a finding's score can only change with new evidence.

## The fix line

Fix everything at or above **5** (or `fix_at` in `REVIEW.md`). Below the line, list it as a follow-up and never fix it inside the loop. Ship needs nothing open at or above the line.
