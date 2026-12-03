# Review

A code review that proves the change works for a user, instead of only reading the diff. It runs the app like a user and records screenshots, video and logs. Then it sends specialist reviewers in parallel, has a skeptic try to disprove every finding, scores what survives from 0 to 10, fixes everything at 5 or above, and re-checks until it can ship.

You only look once it says **Ship** and hands you the proof.

## How it works

1. **Scope:** finds the change, its intent (`INTENT.md`, PR text, your words) and the repo's `REVIEW.md`.
2. **Risk map:** picks reviewers by what changed. High tier for auth, billing, deleting data or security findings.
3. **Proof run:** one agent drives the real app (local or staging) and captures each changed behavior: Proven, Failed or Not run.
4. **Reviewers in parallel:** correctness, tests, security, flow, intent (when there is an INTENT.md), structure, plus any the repo defines, each only when the change calls for it. Each is a fresh subagent.
5. **Disprove and score:** duplicates merge, a skeptic tries to kill each finding, and each gets one 0–10 score. No proof means 4 at most.
6. **Fix:** one fixer, highest score first, each fix proven with its repro and a test.
7. **Re-check:** only open findings and new code. 3 rounds, 5 for High tier.
8. **Proof pack:** verdict, proofs, findings and what needs you.

## Use it

```
/review                 everything that fits the change, then fix
/review security        one reviewer only (also: correctness, tests, flow, proof, intent, structure, or a repo lens)
/review report          find and score, change nothing
/review compare         merge independent reviews from two or more models into one verdict
/review setup           study the app, then write its REVIEW.md: reviewers to turn on and end-to-end tests to build
```

In Codex use `$review`. Without subagents, the reviewers run one after another.

## Tailor it per repo

Run `/review setup` once in each repo. It reads the code and git history, runs the app, ranks what would hurt most if it broke, and drafts `REVIEW.md` plus a short report: which reviewers to turn on (with the reason for each), the 3 to 7 end-to-end journeys to test, and what's missing before reviews can prove anything. Or copy [templates/REVIEW.md](templates/REVIEW.md) and fill it in by hand: how to start the app, staging, the test account, which proof each area needs, your own reviewers (for example a pipeline reviewer), the fix line and a spend cap. The skill stays generic; the repo file makes it yours.

## Works with

- **intent-brief:** its `INTENT.md` is what the review proves.
- **work-loop:** builds and checks on its own. Run `/review` after it as the final check before merging, on one model or several (`/review report` in each, then `/review compare`).
- **flow-ux:** runs the flow reviewer when installed.
- **visualize:** turns the proof pack into a page.

## Install

Run `install.sh` or `install.ps1` from the repo root, or copy this folder to `~/.claude/skills/review/` (Claude Code) and `~/.agents/skills/review/` (Codex). In Claude Code this replaces the built-in `/review`. The built-in `/code-review` and `/security-review` still work.

---
Built by [Jerah Siegal](https://www.linkedin.com/in/jerah-siegal-ai-tech/) · MIT License
