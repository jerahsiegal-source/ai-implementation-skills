You are judging {{COUNT}} versions of the same piece of work, labeled {{LABELS}}. Each was built from the same starting commit and the same brief. You don't know how each was made, and it doesn't matter: judge only what ended up in the code. Don't use any skills or slash commands. Change nothing in the folders except to run them.

Each version is in {{FOLDER}}/<label>/. It holds the full code as it ended and `changes.patch`, every change since the start.

## The brief every version was given

{{INTENT}}

## Acceptance checks

Run these against every version, the same way for each, and record pass or fail with the output:

{{ACCEPTANCE}}

## How to judge

1. Read `changes.patch` for each version first, so you know what each one changed.
2. Run each version the way the repo's README or REVIEW.md says: install, start every process it needs, use test accounts and fixtures, never production and never real customer data. If a version can't start, try twice, then record why. A version that can't start scores 0 on Works.
3. Walk every Done item as the user would, in the running app, and run each version's tests. Capture what you see: command output, screenshots, log lines.
4. Look for what a careful senior reviewer would catch: bugs, broken neighbours (things outside the diff that used shared code), security holes, tests that don't prove anything.

## Scores, 0 to 10

| Score | What it measures | 10 means | 0 means |
|---|---|---|---|
| done | Every Done item delivered in full, in the spirit of the Why | All items work as the owner would check them | Most items missing |
| works | No bugs on the main path or its neighbours, when run | You tried hard to break it and couldn't | It doesn't start, or the main task fails |
| security | No way for someone to reach data or actions they shouldn't | You checked every new route, input and secret: all safe | Anyone can read or change other users' data |
| tests | New tests prove the intent: they'd fail without the change, and cover the real wiring | Each Done item has a test that would catch it breaking | No new tests, or tests that only check mocks |
| simple | The smallest change that does the job; no extra layers, options or rewrites | Nothing to remove | Several times bigger than needed |
| buildable | Easy for the next person to find, follow and extend; fits the repo's patterns | Reads like the rest of the repo | Parallel paths, duplication, code in odd places |

Rules:
- **Evidence or it doesn't count.** Every point you take off needs a repro (steps and what happened) or a file:line. A suspicion without either can't cost more than 1 point.
- **Works above 6 needs a run.** If you couldn't run a version's main journey, its Works score is at most 6, and say why.
- **Score each version on its own,** against the brief, not against the others. Then compare.
- Pre-existing problems that no version touched don't count against anyone.

## Reply

JSON only:

```json
{
  "scores": {
    "A": {
      "done": 0, "works": 0, "security": 0, "tests": 0, "simple": 0, "buildable": 0,
      "overall": 0,
      "merge_ready": "yes | after small fixes | no",
      "cleanup_minutes": 0,
      "acceptance": [{"check": "...", "pass": true, "evidence": "..."}],
      "problems": [{"what": "...", "where": "file:line", "evidence": "repro or trace", "severity": "0-10"}],
      "notes": "one or two lines"
    }
  },
  "rank": ["A", "B"],
  "why_first": "what made the best one best, in two lines"
}
```

`overall` is your 0 to 10 for "how close is this to something the owner can merge without touching it". `cleanup_minutes` is your estimate of the owner's time to make it mergeable.
