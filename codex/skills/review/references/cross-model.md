# Cross-model check

Two or more models review the same branch **independently**, then one merge step compares them. Each model keeps its own review: none sees another's findings until the compare, so one model's blind spot can't steer the other.

**When:** recommended before merging High-tier work (auth, payments, deleting data, personal data, any security finding). Optional otherwise. Over time, the compare results show whether the second model still catches things the first one misses.

## 1. Independent reviews

Run in each tool, on the same commit, in report mode so nothing changes under the other reviewer:

- Claude Code: `/review report`
- Codex: `$review report`

Each writes its own `.review/<branch>/<model>/` folder: proofs, ledger and pack.

## 2. Compare

Run `$review compare` in Codex or `/review compare` in Claude Code once every report is done.

1. **Same commit:** check every pack reviewed the same commit. If not, stop and say which to re-run.
2. **Match findings** across models by root cause, not wording. Each becomes one row in `.review/<branch>/compare.md`:
   - **Both found:** high confidence. Keep the higher score unless the other model's evidence shows it lower.
   - **One found:** when an independent context is available and authorized, ask a [skeptic](skeptic.md) from the model that missed it to check. Otherwise challenge the finding using the supplied evidence and record the limitation. Close it only with counterevidence.
   - **Disagree on score across the fix line:** both sides go to the owner in 2 to 3 lines each.
3. **Proofs:** a behavior counts as Proven only if every model that ran it proved it. A behavior one model proved and another failed is a finding.
4. **Verdict:** Ship only when no finding at or above the fix line is open and every changed behavior is Proven.

## 3. Fix

When fixes are authorized, use fix mode in one tool against `compare.md`: one fixer, highest score first, each fix proven. Then run report mode on the new commit in the other model and compare again. Stop after two compare rounds and record the remaining disagreements.

## Pack

`compare.md` uses the [pack format](proof-pack.md), plus a column for which models found each finding, and a line at the top: `models: <list> · both found <n> · one found <n> (kept <n>, disproved <n>)`.
