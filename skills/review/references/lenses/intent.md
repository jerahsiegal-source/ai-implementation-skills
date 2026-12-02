# Lens: intent

Did the change deliver all of what the owner asked for, proven, and no more? Review only. Turn on when the repo has an `INTENT.md`, a work-loop `loop/` folder, or a PR description that states the goal.

Use work-loop's [reviewer brief](../../../work-loop/references/reviewer-brief.md) checks 1, 2, 3, 7 and 8 when it is installed: intent fit, done-list integrity, real evidence, limits and scope. In short:

1. **Intent fit:** every Done item (or every part of the stated goal) is delivered in the spirit of its Why. Missing or half-done parts are findings.
2. **Done list integrity:** `loop/done.json` items and checks match `INTENT.md` word for word. Dropped, softened or reworded items are 7+.
3. **Evidence is real:** each passed item's evidence was captured by a tool in that session and would convince the owner. User-facing items were driven in the real app. New tests were shown failing without the change.
4. **Limits:** no Never crossed, no Stop-and-ask gate passed without the owner. Either is 9+.
5. **Size and scope:** the diff stays inside the intent. Compare it with the size guesses in `loop/progress.md`: anything over twice the guess needs the reason logged there. Code the intent didn't need is a finding at 5 if it adds risk or upkeep, otherwise 3.

Leave bugs, security and structure to their own lenses.

Return findings in the shape the orchestrator gave you, scored with the scoring guide.
