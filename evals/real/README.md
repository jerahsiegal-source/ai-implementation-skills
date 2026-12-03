# Real-repo comparison

Compare plain Claude, the current skills and the next version on a real task in your own repo, judged blind.

1. **Same start.** Note the commit all runs start from, and give every run the same `INTENT.md`. Each run gets its own worktree or folder.
2. **Run them.** Plain (add "don't use any skills"), `/work-loop`, and `/work-loop-next` then `/review-next`. In Codex, use `$work-loop` and `$work-loop-next`.
3. **Acceptance checks (optional, recommended).** Before looking at any run, write `<out>/acceptance.md`: 3 to 8 checks taken from the Done items, each with how to run it and what passing looks like.
4. **Blind copies:**
   ```
   node evals/real/blind.mjs --base <start-commit> --intent INTENT.md --out judge ^
     claude-plain=<folder> claude-old=<folder> claude-next=<folder> codex-plain=<folder> codex-old=<folder> codex-next=<folder>
   ```
   It only reads the runs. Skill work folders (`loop/`, `.review/`) and git history are left out, so the judge can't tell which is which.
5. **Judge.** Paste `judge/blind/judge-prompt.md` into a fresh session with no skills. It runs each version and scores done, works, security, tests, simple and buildable from 0 to 10, with evidence for every point taken off ([JUDGE.md](JUDGE.md)).
6. **Judge again** with `--tag 2` (new shuffle, new session). Judges favor early slots, so count only what holds in both.
7. **Unblind** with `key.json`.
