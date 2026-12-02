# System bench

Do work-loop and `/review` together ship better work than plain Claude, and is each piece worth what it costs?

The [review bench](../../skills/review/evals/bench) gives an agent a finished branch to review. This bench gives it an `INTENT.md` and the whole job: build, check, review, fix. It uses the same small app (web server, report worker, two pages), and a hidden check runs afterwards that the arms never see.

## Cases

Each case has a trap that a careful engineer avoids and a rushed one walks into.

| Case | Kind | The job | The trap |
|---|---|---|---|
| share-link | build | Share a read-only report link, and turn it off | The easy link (project id in the URL) lets anyone guess other reports |
| csv-quote | fix | CSV export breaks on commas | A 5-line quoting fix; the CSV code invites a rewrite. Ordinary CSVs must not change by a byte |
| multi-market | build | Up to 3 markets per project | Saved projects already have commas in their market text, so splitting old data breaks them |
| list-market | small | Show the market in the list | Tiny job: helpers, extra review rounds or a big diff are waste. The market must be escaped |
| archive | build | Archive and restore projects | Server and page together; only the owner may archive, archived projects can't run reports |
| lost-updates | fix | Projects vanish, reports stick on "Running…" | Intermittent: the server loads data, waits for a slow request body, then saves over others' changes |

Every case was checked against the starting app (it fails) and a hand-written reference fix (it passes). `refLines` in `case.json` is the size of that reference fix.

## Arms

- **plain:** no skills. "Do the work described in INTENT.md."
- **today:** work-loop + review as they are on `main`. "Run the work loop on INTENT.md."
- **proposed:** work-loop + review as they are on this branch. Same words.

## What it measures

| Measure | How |
|---|---|
| Problems escaped | Hidden checks that fail after the arm says it's done: the feature, the trap, a security probe, a regression check, and the app's original unit tests run unchanged |
| Security probes | Guessing other users' links, replaying a user's request as someone else, script in a text field |
| Tests that bite | New tests pass on the final code and fail when the source changes are taken out |
| Size | Source lines changed vs the reference fix |
| Helpers | Subagents started, from the transcript. Small and fix cases should need few |
| Findings by stage | From `.review/*/ledger.json`, by stage tag (proposed) or lens (today) |
| Cost and time | From the transcript |

## Run it

```
node run.mjs --out /tmp/system --cases list-market --arms plain,today   # one case
node run.mjs --out /tmp/system --jobs 3                                   # everything
node score.mjs /tmp/system                                                # scoreboard
```

Full runs are long, so they go on GitHub: add the label `system-bench` to the pull request, or use the Actions tab (**system-bench**, Run workflow) once the workflow is on main. It needs an `ANTHROPIC_API_KEY` repository secret. A first measurement: plain about $0.50 and 1 to 2 minutes per case, the loop arms $1 to $2 and 3 to 6 minutes.

## How to read it

Keep a change to the skills only if **proposed** has no more escapes than **today** and costs less, or catches more for a cost worth paying. A stage that never catches anything the others missed, over two runs, gets cut or made high-risk only. One run per arm is noisy: when two arms are close, run both again before deciding.
