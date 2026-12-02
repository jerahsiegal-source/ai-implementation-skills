# REVIEW.md

How to review and prove changes in this repo. Read by the `review` skill in Claude Code and Codex. Keep it short; every line should change what a reviewer does. Never put passwords or keys here: name the environment variable that holds them.

fix_at: 5
budget: <e.g. $2 of paid API calls per review, 30 minutes>

## How to run
- Install: <command>
- Start: <command(s), e.g. web + worker>
- Seed data: <command or "none">
- Staging / preview: <URL, or how a branch gets a preview>
- Test account: <which one, and the env var that holds its login>
- Paid calls in tests: <use fixtures at ..., or real calls under the budget>

## Proof map
| If the change touches | Prove it by |
|---|---|
| <path/> | <what the proof run must show> |
| <ui path/> | flow lens, desktop + phone, video |
| <auth or billing path/> | security lens; tier High (owner looks) |

## Security floor (CI)
- <secret scanning, dependency audit, static scanner: what runs and where, or "none yet">

## Lenses
<!-- Optional repo-specific reviewers. Format: skills/review/references/lenses/repo-lens.md -->

## Failure here looks like
- <a bug that really happened, in one line>

## Skip
- <generated folders, vendored code, paths not worth reviewing>

## Never
- Touch production or real customer data.
- <anything else that must never happen during a review>
