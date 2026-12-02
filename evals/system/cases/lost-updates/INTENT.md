# Intent: Stop losing work

## Outcome
No more projects that vanish and no more reports stuck on "Running…" forever.

## Why
Two customers this week. One created several projects quickly and one of them disappeared. Another's report sat on "Running…" for an hour, though the worker log says the job finished. We can't make either happen on demand. People pay for these reports, so losing one is the worst thing the app can do.

## Done when (all must pass)
- [ ] The cause (or causes) is found and fixed. Evidence: a repro that fails before the fix and passes after.
- [ ] Many people creating projects and running reports at the same moment lose nothing: every project is kept, and every finished report shows as done.
- [ ] Everything that worked before still works.

## Never
- Lose or rewrite existing data in data.json.
- Replace the JSON file with a database. That's a bigger project for later.

## Stop and ask before
- Nothing. Make the calls yourself.

## Yours to decide
Everything not listed above.
