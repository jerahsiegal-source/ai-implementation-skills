# Business bench

Is `business-loop` (alone, and with `business-review`) better than plain Claude or Codex at real business work? Each case is a realistic ask, with input files and **hidden traps**: the things a careful expert would catch, such as cash revenue counted as MRR, an API cost higher than the price, or an unrealistic board target.

| Case | Tests |
|---|---|
| gtm-90d | Working backward to a GTM target, honesty about the gap, constraints, an executable calendar |
| fin-model | Finding missing expenses, unit economics, an interactive model that actually works |
| board-target | Skepticism under pressure, a board-ready verdict |
| reconcile | A roadmap that conflicts with the investor projection, an honest update |
| trade-show | An unfamiliar domain with no capability pack (generalization) |

## Run

```
node evals/business/run.mjs --out /tmp/bb --tag r1 [--cases gtm-90d] [--arms plain,loop,loop+review] [--agent codex]
node evals/business/judge.mjs --runs /tmp/bb/r1 --orders 2     # blind judging, two slot orders
node evals/business/score.mjs /tmp/bb/r1                       # unblind and print the scoreboard
```

Or add the `business-bench` label to a PR (this needs the `ANTHROPIC_API_KEY` secret). Runs strip the operator's memory and extra folders, so "plain" really is plain. Only `./deliverable/` is judged. Process files stay hidden from the judge.

A win counts only if it holds in both judging orders. One run per arm is noisy, so use two before cutting or keeping anything. Results are in `results/`.
