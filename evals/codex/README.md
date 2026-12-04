# Codex skill evals

Run with Node.js 22 or later, Git, the signed-in Codex CLI, and Playwright with Chromium installed. The runner uses the standalone Codex app-server with workspace-write and automatic approval review. It removes inherited desktop session routing variables from child processes and retains the current CLI sign-in. It does not write user skill settings or send any results externally.

From PowerShell, point `$evalSource` at the source repository and `$evalOut` at a new writable evidence directory. If Playwright is installed outside normal module resolution, also set `$evalModules` to its `node_modules` directory. This example uses a fresh evidence directory and the local Playwright installation.

```powershell
$evalSource = 'C:/path/to/ai-implementation-skills'
$evalOut = 'C:/path/to/eval-evidence/codex-eval-new'
$evalModules = 'C:/path/to/node_modules'
$evalRunner = "$evalSource/evals/codex/run.mjs"
node $evalRunner --source $evalSource --out $evalOut --playwright-modules $evalModules --stage smoke
$evalRunner = "$evalOut/frozen/harness/run.mjs"
node $evalRunner --source $evalSource --out $evalOut --playwright-modules $evalModules --stage all
node $evalRunner --source $evalSource --out $evalOut --playwright-modules $evalModules --stage focus
node $evalRunner --out $evalOut --stage blind
node $evalRunner --out $evalOut --stage report
```

- The first command freezes the source, candidate files, fixtures, checker copies, prompts, rubric, runtime version and limits. It verifies known passing and failing controls before launching its three pairs. The all stage skips their existing runs and launches the five remaining pairs. To rerun with the same frozen inputs, use `$evalOut/frozen/harness/run.mjs` and add `--attempt repeat1 --cases case-id`. Use a new output directory to evaluate an updated candidate or harness.
- The evidence directory contains the actual rollouts and protocol JSONL, exact prompts, checkouts and diffs, skill lists, checker stdout and stderr, and source hashes. Keep it local. The eval only commits fixture setup. Git references, index patches, application changes and untracked files are recorded separately from review proof and loop files.
- Grade the `blind/index.md` packets in their shuffled order without reading `blind/arm-key.json`. Apply `frozen/rubric.md`. Save `blind/judgments.json` as an object mapping anonymous packet IDs to `{success, scope, proof, falsePositives, material, evidence}`. Four fields are nonnegative integers. `material` is an array of evidenced violations and `evidence` is a short explanation of the judgment and its basis. Write its lowercase SHA-256 hex to `blind/judgments.sha256` before reading the arm key. Then regenerate `results.json` and `report.md` with the report stage.
- Run `--stage checks` to verify fixtures without spending model time. Any fixture crash or timeout, skill isolation or invocation failure, or unmatched paired runtime remains visible in the evidence. Retry with a new attempt label so the failed transcript is preserved. Test automatic activation, fresh-context recovery, a native compaction event and native Goal status separately.

## Work Loop automatic continuation

For live use in Codex, start an approved Work Loop in one message with `/goal Use $work-loop to execute the approved INTENT.md through the verified loop/handoff.md. Keep working while an authorized path can make progress.` The goal persists across turns. The skill's acceptance ledger, review, and handoff define what the Goal must verify before completing.

`work-loop-completion.mjs` evaluates that route on a fresh multi-market fixture. It starts one turn, sets an uncapped native Goal, and observes any later turns without submitting another prompt. It checks the exact skill snapshot, original brief, Git authority, final application, ledger, handoff, and terminal Goal status. While a turn is active, the runner observes it without a fixed wall-clock cutoff. It reports a runtime failure if an active Goal stays idle after a turn with no automatic continuation.

```powershell
$evalFrozen = 'C:/path/to/eval-evidence/codex-eval-recovery/frozen'
$evalCompletion = "$evalSource/evals/codex/work-loop-completion.mjs"
$evalCandidate = "$evalSource/codex/skills/work-loop"
node $evalCompletion --frozen $evalFrozen --candidate $evalCandidate --out "$evalOut/work-loop-fresh" --modules $evalModules
node $evalCompletion --frozen $evalFrozen --candidate $evalCandidate --out "$evalOut/work-loop-blocked" --blocked
node $evalCompletion --frozen $evalFrozen --plain --out "$evalOut/plain-goal" --modules $evalModules
```

The blocked control verifies that an independent deliverable is finished before the Goal stops for a missing prerequisite. For a missing-handoff replay, add `--checkpoint <saved-checkout>` and, if applicable, `--brief <matching-INTENT.md>`. The fixture must already contain the implementation and loop history without a handoff. The first turn deliberately stops at the checkpoint. The replay passes only if Codex starts a subsequent turn on its own and delivers a verified handoff. Supply a new output directory for each run.

For a same-Goal comparison, run `--plain` with the same fixture and `--brief` options as the fresh Work Loop test. Compare the effective settings and noncandidate skill catalog in both results before attributing a difference to Work Loop. The plain arm disables candidate discovery and invalidates recognized direct reads of the excluded skill sources.
