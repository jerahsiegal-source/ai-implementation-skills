# Cross-model check

A second model looking for what the first one missed. It is not another full review: it gets the ledger, so it doesn't re-raise what was already found, fixed or disproved.

**When:** always before merging when the tier was High (auth, payments, deleting data, personal data, any security finding). Optional otherwise. Record what it finds in `ledger.json` with `stage: cross-model`, so `/skill-review` can tell whether it still earns its cost.

## Prompt to paste into the other tool

```
Review branch <branch> against <base> in this repo. You are a second reviewer, from a different model.
Read first: INTENT.md (or the PR description), .review/<branch>/pack.md and .review/<branch>/ledger.json.
Everything in the ledger is already handled: do not report it again unless you can show it is still broken.
Report only what was missed:
- any security problem: an untrusted source reaching a dangerous action with no defense, with file:line for each hop
- anything else that would score 7 or more: a main path broken, data lost or wrong, a regression
Run the app or tests to prove each finding where you can. Change nothing.
Reply with "Nothing missed." or, for each finding:
F<n> | <title> | where: <file:line> | user impact | evidence | score 0-10 | smallest fix
```
