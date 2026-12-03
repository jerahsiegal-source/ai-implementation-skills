# Lens: structure

Will the next person, or the next agent, trip on this? Review only. The goal is a codebase that is quick to find your way around and safe to build on, not one that matches your taste.

## Look for

1. **Parallel paths:** a second way to do something the code already does (a new fetch helper beside the existing one, a copy of a function with one line changed, a new store beside the old one).
2. **Wrong home:** code placed where nobody would look for it, by this repo's own layout. Name where its siblings live.
3. **Hard to find:** names you can't search for, magic values used in more than one place, a behavior split across files with nothing linking them.
4. **Special cases:** `if` branches for one customer, one page or one test, that the next feature will have to step around.
5. **Map out of date:** the change adds a module, route, job or command and the repo's map (`CLAUDE.md`, `AGENTS.md`, README) doesn't mention it where similar things are listed.
6. **More than needed:** abstraction, options or layers the intent didn't ask for. A 300-line answer to a 30-line problem is a finding.

## Skip

Naming preferences, formatting, file length on its own, and anything in code the change didn't touch.

## Scores

Most findings here are 3 to 6. Use 5 or 6 only when you can name the concrete next change that will trip on it, or the duplicate that will drift. Taste is 1 or 2 and never fixed in the loop.

Return findings in the shape the orchestrator gave you, scored with the scoring guide.
