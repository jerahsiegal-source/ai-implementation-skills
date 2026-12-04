# Repo lenses

A repo can add its own lenses in `REVIEW.md`, under `## Lenses`. Each one is a short brief the orchestrator runs as its own subagent, in parallel with the built-in lenses, whenever its paths change.

```markdown
## Lenses

### pipeline
paths: pipeline/, worker/, api/jobs/
check:
- Follow a job from the button to the worker to the saved report. Every field the form sends must reach the report.
- A failed step must mark the job failed and show the user why. Never "complete" with an empty report.
- Retries must not create a second job or charge twice.
proof: full staging run from the UI, worker log for the job id, open the report
```

Rules for writing one:
- **paths:** when it runs. Keep it narrow.
- **check:** 3 to 7 lines, each a failure that has really happened or would really hurt in this repo. Not general advice.
- **proof:** what the proof run must show for these paths. The orchestrator adds it to the proof plan.
- A repo lens uses the same scoring guide, skeptic and fix line as every other lens.

Keep a repo lens only while it earns its place: if it hasn't produced a real finding in a while and the built-in lenses catch the same things, remove it.
