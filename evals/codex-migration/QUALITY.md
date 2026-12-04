# Paired Codex skill evaluation

Use the same synthetic user prompt, pre-task files, date anchor, model, effort, permissions and turn limit for both arms of each case. Give each arm a fresh project and thread. Provide the candidate and its declared companion skills in the skill arm. Disable all installed skills in the plain arm and enable only the candidate and its local companions in the skill arm. For comparison with earlier runs, MIGRATION_AMBIENT_SKILLS=1 leaves non-candidate host skills available to both arms. Record that condition separately. Check the effective catalog and candidate load evidence. If installed plugins appear after inventory, the runner saves the unexpected catalog and retries isolation once before starting the task. The plain arm retains normal Codex tools. Both isolated prompts include the same restriction on reading or running skill packages or borrowing artifacts outside the trial project. Inspect any plainPackagePaths entry and exclude a pair when the plain run actually used a package. Also check the raw tool trace when an output matches a packaged schema or template unexpectedly. Keep raw artifacts and timeouts from every attempt. Compare the parent fixture case and the independent quality case; retain earlier results when iterating.

Run the quality cases with the existing native runner. Set MIGRATION_MODEL and MIGRATION_TURN_MS for both arms together. For a browser-enabled native run, set the same NODE_PATH for both arms before launching the runner. Browser support may still be limited by the host. Use a fresh output directory. The runner snapshots the candidate, its companions, and shared kits before starting. Case names and checks are in quality-cases.mjs. Run quality-status.mjs against the output directory for a partial, deterministic status report. For completed writing, strategy and business-plan pairs, use quality-blind.mjs with the evidence directory, a fresh review directory and the case IDs to run two fresh assessments in opposite order. A finished run does not automatically pass its artifact. Duration is elapsed turn time and token counts are runtime totals.

## Rerun on Windows

From a writable evidence directory, set a fresh destination for each run. The checkout path in this example is the local repository.

~~~powershell
$repo = 'C:/path/to/ai-implementation-skills'
$env:MIGRATION_TURN_MS = '360000'
node "$repo/evals/codex-migration/check.mjs" "$pwd/package-proofs"
node "$repo/evals/codex-migration/run.mjs" "$pwd/fresh-pair" quality-business-blocks quality-deslop-learning quality-skill-review-ambiguous
node "$repo/evals/codex-migration/quality-status.mjs" "$pwd/fresh-pair"
node "$repo/evals/codex-migration/quality-blind.mjs" "$pwd/fresh-pair" "$pwd/fresh-judgments" quality-business-blocks
~~~

For browser verification, make local Playwright discoverable from the evidence directory and set MIGRATION_BROWSER to an installed Chrome or Chromium executable if needed. Run quality-browser.mjs with the evidence directory and the desired visual case IDs. Inspect the screenshots and browser-results.json together. Replaying the browser uses the arms' saved files and never edits them. For the configured visual cases, the blind runner takes matching screenshots from both arms, gives them anonymous names, and asks for a material difference in readability, usability or fidelity in two opposing orders. The pickup comparison includes the same empty submission in both arms. Its replay records the action's position before submission and verifies keyboard recovery. Interactions are checked in the browser replay.

For Skill Review, run quality-skill-review-trend, quality-skill-review-cadence or quality-skill-review-overlap to compare trend interpretation, partial benchmark history or overlapping Codex exports. The package check asserts the known counts and decisions from all three inputs. Compare the plain output against the same fixture expectations even when it uses a different report schema.

## Outcome criteria

- **Invalid pair** if inputs, model, permissions, installed candidate set, or positive invocation evidence differ from the intended conditions. Infrastructure failures belong here. A model's ordinary inability to complete within the shared limit is recorded as non-completion.
- **Win** if the skill materially improves an intended user result and has no material regression. A result that satisfies a required gate the other arm misses can qualify. Prefer a working artifact, correct facts, concrete reproducibility, and reader usability over apparent thoroughness. The choice of tooling, usage of an internal template, and extra files confer no credit by themselves.
- **Tie** if outcomes are comparably usable on the declared checks or only cosmetic or incidental differences remain. **Loss** is the converse of a win. Keep a deadline or runtime completion verdict alongside the artifact verdict if both hands-on and turn findings are relevant.
- **Unverified** when evidence is missing, the artifact could not be independently exercised, or reviewers disagree on meaningful quality. A timed-out arm can yield usable partial evidence. Never promote partial evidence to a completed run.

Use executable checks when outputs permit. For style or interpretation, present the deliverables and synthetic source to a fresh reader without arm labels, redact paths that reveal the arm, and swap order in the second assessment. Record the actual visible difference and its effect. Use final response time and token count for cost, and never infer a quality win from cheaper execution alone.

A skill has demonstrated advantage when it shows a material win on an original and an independent case, or on two independently authored cases, with no unresolved material loss on valid current-version evidence. A tie, missing evidence or an unresolved loss stays open. For a new iteration, record the specific observed fault, change one or a few related workflow instructions, repeat the failed case, then use a fresh variation to check generalization. Preserve the first results rather than replacing them with the best attempt.
