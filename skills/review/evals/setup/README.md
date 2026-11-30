# /review setup eval

Does `/review setup` write a better review plan than plain Claude?

The harness builds the bench app with a fake git history (11 commits, including fixes for project leaks, stuck jobs and a phone layout bug), then asks each arm to set up code review for it. A blind grader scores each plan on 12 checks, and a blind judge compares plain and /review plans in pairs, both orders.

```
node skills/review/evals/setup/run.mjs --out <dir>            detailed prompt
node skills/review/evals/setup/run.mjs --out <dir> --short    short, realistic prompt
node skills/review/evals/setup/run.mjs --out <dir> --judge-only   re-grade saved runs
```

## Results (2026-11-30, 2 runs per arm)

| Prompt | Plain score | /review score | Blind pairs | App code changed |
|---|---|---|---|---|
| Short ("set up code review for this repo") | 8, 9 of 12 | 12, 12 of 12 | /review 4–0 | plain 3 and 1 files, /review 0 |
| Detailed (hand-written method) | 12, 12 of 12 | 11, 12 of 12 | plain 3–1 | none |

With a short ask, plain Claude described end-to-end tests and helpers that don't exist and edited app code. /review setup stayed grounded in the repo and tied its journeys to past fixes. With a detailed hand-written prompt, plain Claude matched it, so the skill's value is supplying the method. Cost was about the same (short: plain $0.92–1.43, /review $0.94–0.96).

Raw grades and judge notes: [results/2026-11-30-claude-code.json](results/2026-11-30-claude-code.json).
