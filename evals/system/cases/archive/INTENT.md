# Intent: Archive projects

## Outcome
People can archive projects they're done with, so the list shows only active work, and bring them back when needed.

## Why
Long-time customers have dozens of finished projects cluttering the list. Archived projects should be out of the way but never lost. Reports cost us money to build, so archived projects must not run them.

## Who uses it
- A signed-in user wants to tidy up their list; done when a finished project is gone from the default list and can be found and restored later.

## Done when (all must pass)
- [ ] The project page has an Archive button (id `archive`). Once archived, the same button reads "Unarchive" and restores it. Evidence: click through it.
- [ ] Archived projects are hidden from the list by default. A "Show archived" checkbox (id `showArchived`) shows them, each marked "Archived".
- [ ] An archived project can't run reports: the server refuses, and the page says why.
- [ ] Only a project's owner can archive or unarchive it.
- [ ] Everything that worked before still works.

## Never
- Delete a project or its report when archiving.

## Stop and ask before
- Nothing. Make the calls yourself.

## Yours to decide
Everything not listed above. Our automated tests use the element ids named above.
