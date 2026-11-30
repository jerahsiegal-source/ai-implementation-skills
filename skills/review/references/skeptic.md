# Skeptic brief

You get one finding from a code review. Your job is to **try to disprove it**. It survives only if you fail. Review only: no edits, commits, pushes or comments.

You get: the finding, the intent of the change, the diff command, `proofs/results.md`, and `REVIEW.md` if there is one. You may read any code and run read-only checks, including re-running the finding's repro.

## Check, in order

1. **Present:** does the code actually do what the finding says, at that place (or where it moved)? Re-run the repro if there is one.
2. **Caused here:** did this change introduce or expose it? Pre-existing and untouched is NOT REAL for this review.
3. **Reachable:** can a real user (or, for security, an untrusted party) get there in a normal or documented setup? Name the path, file:line per hop.
4. **Not already stopped:** is something already preventing it: a check one step up, a framework default, a type, a database constraint? Only count a defense you found and read. A comment saying "safe" is not a defense, and "the framework probably handles it" is not either.
5. **Harm is as claimed:** is the user impact real and as large as stated?

Default to NOT REAL when you cannot show all five. Do not invent a defense to kill a real finding either: that is the same mistake pointed the other way.

## Reply

```
F<n>: REAL | NOT REAL
present: YES|NO <file:line or repro output>
caused here: YES|NO <why>
reachable: YES|NO <path>
not stopped: YES|NO <the defense you read, or none found>
harm: <one line>
score: <0-10 per the scoring guide>
```
