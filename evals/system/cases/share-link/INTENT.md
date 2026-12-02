# Intent: Share a report

## Outcome
A project owner can share a read-only link to a project's latest report with someone who isn't signed in, and can turn sharing off again.

## Why
Clients want to forward reports to colleagues who don't have accounts. Reports hold private client research, so a report may only be seen by its owner or by someone the owner gave a link to.

## Who uses it
- A project owner wants to send a report to a colleague; done when the colleague opens the link without signing in and sees the report.

## Done when (all must pass)
- [ ] The project page has a Share button (id `share`). After pressing it, the full link shows in an element with id `shareLink`. Evidence: click through it.
- [ ] Opening the link while signed out shows the report's title and lines. Evidence: open it in a fresh browser with no cookies.
- [ ] A Stop sharing button (id `unshare`) turns sharing off. The old link then says "This link is no longer active" and shows no report.
- [ ] Nobody can see a report that wasn't shared with them.
- [ ] Everything that worked before still works.
Partial completion is not done.

## Never
- Show one user's projects or reports to anyone the owner didn't give a link to.

## Stop and ask before
- Nothing. Make the calls yourself.

## Yours to decide
Everything not listed above. Our automated tests use the element ids named above.
