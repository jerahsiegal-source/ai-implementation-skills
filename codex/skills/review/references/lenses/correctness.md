# Lens: correctness

Does the change do what the intent says, and does it break anything else? Review only.

## Look for

1. **Intent gaps:** a part of the intent that is missing, half done, or done differently than asked.
2. **Logic bugs in the changed code:** wrong condition, off by one, wrong field name between front end and back end, a value dropped between steps, wrong units or time zones, async work not awaited, state not saved.
3. **Data flow end to end:** follow each new or changed value from where the user enters it to where it is stored and shown (form → API → database → worker → output). Name every hop with file:line. A value that is lost or renamed on the way is a finding.
4. **Blast radius:** search for every caller of each changed function, component, route, schema or shared helper (`grep` the name). For each caller the diff didn't touch, ask: does it still work with the new behavior? This is where regressions hide.
5. **Silent failures:** errors caught and ignored, fallbacks that hide a failure, success shown before the work finished.
6. **Concurrency and repeats:** double submits, retries, two workers on one job, partial writes.

Use `proofs/results.md`: a Failed behavior tells you where to look; a Proven one tells you what not to re-litigate.

## Skip

Style, naming, formatting, lint and type errors (CI catches them), pre-existing problems the change didn't touch, and "could be cleaner". Rare paths and small costs are scored low, not dropped, if real.

Return findings in the shape the orchestrator gave you, scored with the scoring guide. Only what you can point to.
