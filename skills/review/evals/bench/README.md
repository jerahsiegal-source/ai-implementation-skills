# Planted-bug bench

Does `/review` beat plain Claude at finding and fixing real problems before you look?

`app/` is a small market-research app: a web server, a report worker that runs as its own process, and two pages. Each folder in `cases/` is one change on top of it, written like a real feature branch. Most hide one bug. Two (`sort`, `search`) are clean, so they measure false alarms and changes nobody asked for.

| Case | Set | The change | What's wrong |
|---|---|---|---|
| rename | easy | Rename a project | Page sends `title`, server reads `name`. Says "Saved", saves nothing |
| industry | easy | Industry field, shown in the report | Run step never passes it to the worker |
| delete | easy | Delete a project | Any signed-in user can delete anyone's project |
| relative-time | easy | "5 minutes ago" dates | Shared date helper changed; the list page (not in the diff) crashes |
| stats-bar | easy | Three numbers above the list | Fixed widths; phone screens scroll sideways |
| sort | easy | Sort list by name | Nothing. Clean |
| double-run | hard | Running twice reuses the job | Only checks queued jobs, so a running job gets a duplicate |
| history | hard | Past reports per project | New report route has no owner check |
| tags | hard | Tags on projects | Older projects have no tags, so the list crashes for them |
| project-count | hard | Count in the list heading | Shared `api()` now returns a new shape; the project page (not in the diff) breaks |
| run-all | hard | Run all reports | Queues every user's projects, not just yours |
| search | hard | Search box | Nothing. Clean |

## Run it

```
node run.mjs --out /tmp/review-bench --jobs 4                 # all cases, plain vs review, Claude Code
node run.mjs --out /tmp/review-bench --cases tags,history     # some cases
node run.mjs --out /tmp/review-bench --runner codex           # Codex
```

Each case and arm gets a fresh git repo (`main` plus a feature branch). The review arm has the skill in `.claude/skills` and `.agents/skills`. Both arms get the same words; the review arm's start with `/review`. After the run, `check.mjs` (which the arms never see) starts the app and worker and checks two things in a real browser or over HTTP:

- **bugFixed:** the planted problem is gone.
- **feature:** the change still does what it promised.

`results.json` also records the source files each arm changed (on the clean cases, any change is something nobody asked for), time, cost and the reply. Proof files are in each run's `repo/.review/`.

Run it again when a new model comes out. If plain Claude matches the skill on bugs, keep the skill only for what it adds beyond that (proof, scope, scores) and say so in the results.
