---
name: business-review
description: Independently verify a finished business deliverable (GTM plan, financial model, deck, pricing tool, report, proposal) before it is used or sent. Re-runs the acceptance contract from business-loop if one exists (or builds one), recomputes the key numbers itself, sends parallel reviewers (numbers, evidence, feasibility, completeness, artifact), has a skeptic try to disprove each finding, scores 0 to 10, and fixes what matters, or only reports it in report mode. Use for "/business-review", "independently verify this model/plan/deck", "check this before I send it to investors". Optional; business-loop does not need it.
---

# Business Review

An independent second pass for consequential business work. The question it answers is: did anything significant get past the loop? It doesn't redo the work. It proves or disproves what matters most.

Modes: `/business-review` (find, then fix the findings at 5+), and `/business-review report` (find and score, change nothing; use it on someone else's work). In Codex: `$business-review`.

## Ground rules

- **Re-verify, don't re-read.** Business Loop's evidence tells you where to look, not what to believe. Recompute the key numbers with your own script. Open the cited sources. Render and drive the artifact yourself.
- **Same definition of done.** If `loop/contract.json` exists, it is the contract. Re-run its automated checks (`node ../business-loop/scripts/run-checks.mjs loop/contract.json --all`) and spot-check the manual ones. If there's no contract, build one with business-loop's [acceptance-contract.md](../business-loop/references/acceptance-contract.md) before reviewing. Never quietly redefine done.
- **Reviewers start fresh and are read-only.** Each lens runs as its own subagent that didn't build the work. One fixer applies fixes, in order.
- **One score, 0–10,** from business-loop's [scoring guide](../business-loop/references/scoring.md). Fix line: 5. No evidence means a score of at most 4.
- **Smallest fix.** Fix the problem that was found. Don't redesign the strategy in review: a finding that the whole direction is wrong goes to the owner as a decision.
- **Nothing leaves the project.** No sending, posting or spending.

## 1. Scope

1. Find the deliverable, the brief (`BUSINESS-INTENT.md`, `INTENT.md` or `loop/brief.md`) and the `loop/` folder, if any.
2. Write the intent in 1 to 2 sentences: who will act on this, and what decision or action it drives.
3. Set the **stakes**. **High:** shown to investors, lenders or customers; commits money above the owner's stated risk tolerance; a legal or pricing change for existing customers. Otherwise **Normal**.
4. Make `.business-review/<model>/` with `ledger.json`, `evidence/` and `pack.md`. Use one folder per model, so reviews from different models stay independent.

## 2. Independent proof (first, one agent)

Before the lenses, prove the core yourself:

- **Recompute** the 3 to 5 numbers the decision rests on, from the inputs, in your own script (`.business-review/<model>/recompute.mjs`). Compare them with the deliverable.
- **Trace:** `node ../business-loop/scripts/trace-numbers.mjs <deliverable> loop/numbers.json` (if a registry exists).
- **Open the artifact as its reader would:** render the slides or pages, recalculate the sheet, drive the tool's controls at desktop and phone width.
- **Re-run** the contract's automated checks.

Write `evidence/results.md`: each core claim marked **Proven**, **Failed** (with the repro) or **Not checked** (with the reason). Each Failed item becomes a finding.

## 3. Lenses in parallel

Start one subagent per lens, all at once. Each gets the intent, the deliverable, the brief, `results.md`, the contract and its lens file in [references/lenses.md](references/lenses.md):

| Lens | Always? |
|---|---|
| numbers | yes, if there are any numbers |
| evidence | yes |
| feasibility | yes, for plans |
| completeness | yes |
| artifact | yes |
| audience | High stakes |

Each returns findings in this shape:

```
R<n> | <lens> | <dimension> | <title, under 10 words>
where: <section, slide, cell, element>
impact: <what the owner loses acting on it>
evidence: <recomputation, source quote, screenshot, failed step>
score: <0-10>
fix: <smallest fix>
```

**No subagents?** Run the lenses one at a time and label the pack "single-context review".

## 4. Disprove, score, ledger

For each finding at 5 or above, start a skeptic subagent with [references/skeptic.md](references/skeptic.md). It tries to kill the finding. Set the final score from its answer. Record every finding in `ledger.json` (`id, model, lens, dimension, title, where, score, status, evidence`), with status `open | fixed | declined | follow-up | disproved`. Each real gap also becomes a new check in `loop/contract.json` (`"added_by": "review"`), so a later run keeps it fixed.

## 5. Fix (skip in report mode)

Fix findings at 5 or above, highest score first, one at a time. Re-run the proof for each fix, and re-render if the artifact changed. If you disagree with a finding after looking, record **declined** with evidence. Run another round only while something at 5+ is open, at most 3 rounds. Then run `validate-contract.mjs` and paste the verdict.

## 6. Pack

Write `pack.md` and reply with:

- **Verdict:** Ready, Needs you, or Not ready, with the stakes.
- **Needs you:** only what a person must decide, such as direction-level concerns, disputes or Not checked items.
- **Proven:** each core claim with its evidence.
- **Findings:** score, lens, status.
- **What escaped the loop:** the findings at 5+ that the loop's contract didn't catch. These feed the loop's capability learning.

For High stakes, recommend running `/business-review report` in a second model, and comparing the two packs.
