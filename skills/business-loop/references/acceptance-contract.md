# Acceptance contract

`loop/contract.json` is the test suite for a business deliverable. It is written before substantive work, locked, and only ever added to. Anyone checking the work afterwards (you, another model, a reviewer) re-runs the same file.

## Shape

```json
{
  "deliverable": "deliverable/gtm-plan.html",
  "audience": "Founder executing it; co-founder approving spend",
  "format": "html-report",
  "checks": [
    {
      "id": "U6",
      "layer": "universal | domain | artifact",
      "dimension": "business | complete | artifact",
      "type": "deterministic | evidence | adversarial | perceptual | functional",
      "requirement": "Funnel math reconciles: leads x rates = customers in every scenario",
      "method": "node loop/model.mjs --check funnel",
      "cmd": "node loop/model.mjs --check funnel",
      "expected": "exit 0, all three scenarios reconcile within $1",
      "material": true,
      "status": "pending | pass | fail | blocked | n/a",
      "actual": "",
      "evidence": "loop/evidence/U6.txt",
      "fix": "",
      "added_by": "setup | build | challenge | review"
    }
  ]
}
```

- `requirement` says what must be true. `method` says how it's checked, in a way a stranger could repeat. `expected` is written before the check runs.
- `cmd` is optional. When it's set, `scripts/run-checks.mjs` runs it and records `actual` and the evidence file. Exit 0 means pass.
- `material: false` is for nice-to-haves. A failing non-material check doesn't block the release gate. It's listed as a follow-up.
- `n/a` and `blocked` need a reason in `actual`.
- `fix` holds the corrective action taken after a failure, in one line.

## The lock

`validate-contract.mjs --lock` saves `loop/contract.lock.json`, a copy of every check's `id`, `requirement`, `method`, `expected`, `type`, `dimension` and `material` fields. Later validations fail when a locked check is missing, when any of those fields changed, when `material` went from true to false, or when it was marked `n/a` after locking. If a check was genuinely wrong, add a new check that replaces it, mark the old one `blocked` with `actual: "superseded by <id>: <why>"`, and the handoff will list it for the owner.

## Layer 1: universal gates

Every task gets these 11, made specific to it. A customer email doesn't need three scenarios, but it still needs accurate claims. Mark a gate `n/a` only with a reason.

| ID | Gate | Dimension | Passing means | Typical evidence |
|---|---|---|---|---|
| U1 | Intent coverage | complete | Every material requirement in the brief is addressed in the actual output | A table mapping each brief line to where it's answered in the file |
| U2 | Substantive value | business | It solves the problem with specifics (who, what, how many, when, cost) rather than restating the ask | Count of recommendations that lack an owner, number or date: target 0 |
| U3 | Evidence integrity | business | Material claims cite a source file or page, or are labelled as assumptions with a range | `trace-numbers.mjs` clean, plus every benchmark linked in `sources.md` |
| U4 | Current relevance | business | Time-sensitive facts (prices, platform rules, benchmarks) are recent enough for the decision | Source dates in `sources.md`; anything older than about 18 months is flagged or refreshed |
| U5 | Reasoning integrity | business | Each recommendation follows from facts, assumptions and constraints; nothing contradicts another section | Challenger pass with no finding at 5+ in reasoning |
| U6 | Quantitative integrity | business | Totals, dependencies, time periods and scenarios reconcile; one model feeds every view | Model check output; the weekly, monthly and annual totals agree |
| U7 | Feasibility | business | Spend, hours, headcount and dates fit the constraints | An arithmetic check, for example plan hours per week ≤ available hours |
| U8 | Uncertainty | business | Material risks, adverse cases and the leading indicators that would reveal them are covered, each with a threshold for action | Scenario outputs, plus a list of risks with triggers |
| U9 | Usability | complete | The reader can act on it without rebuilding missing work: next steps, owners, dates, inputs they can change | A walk-through as the reader: "What do I do on Monday?" is answered |
| U10 | Communication quality | artifact | Decision first, within its length budget, dense, visual where that helps, no filler or AI tells | Printed page or slide count against the budget; page-one read test; `deslop` lint if installed; no section without a job |
| U11 | Artifact integrity | artifact | The real file was rendered, opened or run and inspected after the last change | Screenshots, recalculation output, functional test log |

## Layer 2: domain

Pull these from the capability pack you used (business-kit or private) plus research. Domain checks test whether the substance is what an expert would expect. For example, a GTM plan checks the funnel by channel with real conversion rates, CAC by channel and payback. A financial model checks expense discovery by category, cash runway and the timing of collections. A pitch deck checks the ask, the use of funds and traction that matches the data.

## Layer 3: artifact

Pull these from [artifact-quality.md](artifact-quality.md) for the format. Every interactive artifact gets functional checks that change inputs and confirm what should move does move.

## Five test types

| Type | What it covers | How to run it |
|---|---|---|
| deterministic | Formulas, totals, cash balances, dates, reconciliation, broken links, missing data | A script with a `cmd` and exit code. Prefer this type whenever you can. |
| evidence | Source accuracy, freshness, whether a benchmark actually supports the claim | Open the source and quote the line that supports the claim into the evidence file |
| adversarial | Assumptions, delays, capacity, alternatives, unrealistic expectations | The challenger, plus scenario runs (delay 4 weeks, conversion down 30%) |
| perceptual | Slides, pages, charts: hierarchy, readability, density, clipping | Render and look at each screenshot; write what you saw |
| functional | Controls, inputs, scenario switches, resets, a phone-width screen | Drive the real artifact (Playwright, recalculation) and log what you changed and what moved |

Say plainly what can't be proven before real results come in (for example, "will the 4% reply rate hold?"). Each of those becomes a leading indicator with a threshold in the deliverable, not a passed check.

## Release gate

`validate-contract.mjs` (without `--lock`) prints a per-dimension summary and one verdict:

- **READY:** every material check is `pass` or `n/a` (with a reason) in **each** dimension separately, the lock holds, and the U11 evidence is newer than the deliverable file.
- **BLOCKED:** as READY, except some material checks are `blocked` with a reason. Deliver it with a stop report that names them. Never call it finished.
- **NOT READY:** any material check is `pending` or `fail`, the lock is broken, or the artifact changed after its last inspection. Keep working.

Exit codes: 0 READY, 2 BLOCKED, 1 NOT READY or invalid.
