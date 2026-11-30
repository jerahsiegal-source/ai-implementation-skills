# Lens: tests

Will the tests catch it next time this breaks, and were any tests made weaker to get green? Review only.

## Look for

1. **Weakened tests (read these first):** an existing test deleted, skipped, marked flaky, its assertion loosened (`toEqual` to `toBeDefined`, exact to "contains"), a snapshot regenerated to match new wrong output, a timeout raised to hide slowness, or a mock added that bypasses the code under test. Each is 7+ unless the intent clearly required the change.
2. **Fake tests:** new tests that would pass without the change (they assert the mock, or nothing). Check by reading what the assertion depends on, or run it against the base version if cheap.
3. **Missing guard:** a changed user-facing behavior with no test that would fail if it broke. Score 5 if the repo has a test setup for that layer, 3 if it doesn't.
4. **Mocked where it matters:** the new behavior is only tested with the database, API, worker or browser mocked out, so the real wiring is untested. Suggest the one end-to-end or integration test that would cover it, ideally from the proof run.
5. **Run them:** run the tests touching the changed code and report the real output. A test that fails or is flaky on the branch is a finding.

## Skip

Coverage percentages, test style, and tests for rare paths the intent doesn't need.

Return findings in the shape the orchestrator gave you, scored with the scoring guide.
