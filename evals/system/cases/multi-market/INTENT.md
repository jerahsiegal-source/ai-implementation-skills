# Intent: Several markets per project

## Outcome
A project can target up to 3 markets instead of one, and its report covers each of them.

## Why
Clients often compare a few markets at once (for example dentists, vets and gyms) and today they make a copy of the project for each one. We have real customer projects saved already, with markets typed as free text such as "dentists in Columbus, Ohio", and they must keep working exactly as before.

## Who uses it
- A signed-in user wants to research dentists, vets and gyms in one project; done when its report covers all three.

## Done when (all must pass)
- [ ] The create form's market field (id `market`) takes up to 3 markets separated by commas. Evidence: create one through the page.
- [ ] More than 3 markets is refused with a clear message, and nothing is saved.
- [ ] The project page shows all of a project's markets.
- [ ] The report has one line `Market: <market>` for each market, in the order typed.
- [ ] Projects saved before this change still show their market and still run reports, with the same report lines as before.
- [ ] Everything that worked before still works.

## Never
- Lose or rewrite customers' saved projects.

## Stop and ask before
- Nothing. Make the calls yourself.

## Yours to decide
Everything not listed above.
