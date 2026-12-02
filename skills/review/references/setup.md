# /review setup

Study an app and write its `REVIEW.md`: how to run it, which reviewers to turn on and why, and the end-to-end tests that prove its most important journeys. Run it once per repo, and again when the app grows a new area.

Change no app code. The only files you write are the draft `REVIEW.md` and, if asked, test files in step 6. Never touch production, real customer data, or paid services past a few cents.

## 1. Explore (read, then run)

Read before guessing. Write down each fact with the file it came from.

- **Stack and shape:** languages, frameworks, package files, how many processes (web, API, worker, cron, queue), and how they talk to each other.
- **Entry points users touch:** pages and routes, forms, buttons that start work, API endpoints, CLI commands, emails or webhooks.
- **Data:** where it is stored, the main records, who owns each record, migrations, deletes.
- **Sensitive surfaces** (each becomes a reason to turn on a reviewer):

| Look for | Signs in the code |
|---|---|
| Accounts and access | login, sessions, tokens, roles, "owner", "team", middleware, row-level rules |
| Money | Stripe or other payments, plans, credits, invoices |
| Background work | queues, workers, cron, retries, webhooks, long jobs, status fields |
| AI calls | model SDKs, prompts, tool use, user text sent to a model, model output used as code or HTML |
| Outside services | API keys in env files, HTTP clients, third-party SDKs |
| Files and shell | uploads, file paths from input, exec or spawn |
| Screens | page and component folders, forms, mobile layouts |

- **How it runs:** README, scripts, Docker and env example files, CI workflows, deploy config. Find the start command for every process, required env vars (names only, never values), seed data, staging or preview URLs, and how test accounts sign in.
- **What has broken before:** read `git log` for fixes, reverts and hotfixes (`git log --oneline -300 | grep -iE "fix|revert|hotfix|bug|broke"`). Group them by area. Repeated breakage marks the riskiest areas and becomes the "Failure here looks like" list.
- **Existing tests:** what kinds exist (unit, integration, end-to-end), what they cover, what CI runs, and what is mocked that matters.
- **Run it:** try to start the app locally the way the repo documents, and click through the main screens with [scripts/proof.mjs](../scripts/proof.mjs) (screenshots of each, desktop and phone). If it won't start, record exactly what is missing. That is the first gap to fix, because no review can prove anything until the app runs.

## 2. Map the risks

List every **surface**: something a user does, or a boundary between systems. For each, give:

- **Harm if it breaks:** 1 (cosmetic) to 5 (data loss, security, money, main task impossible).
- **Change rate:** how often its files changed in the last 90 days (`git log --since=90.days --name-only`).
- **Past breakage:** fixes and reverts that touched it.

Sort by harm first, then change rate. The top 3 to 7 are the **critical journeys**.

## 3. Pick the reviewers

Always on: proof, correctness, tests. Turn on the rest only with a reason from step 1, and say the reason in one line with the file it came from:

| Reviewer | Turn on when |
|---|---|
| security | accounts, multi-user data, payments, uploads, outside input reaching queries, shell or files, AI tools with actions |
| flow | any screen a person uses to finish a task |
| repo lens | a high-harm area with its own failure patterns: pipelines and workers, billing, AI output quality, data migrations, sync with an outside system |

Write each repo lens in the [repo lens format](lenses/repo-lens.md): narrow paths, 3 to 7 checks taken from this app's real failure patterns and past fixes, and the proof it needs. Don't write a lens for an area the built-in reviewers already cover well. Fewer, sharper lenses beat many vague ones.

### Security floor

If the security reviewer is on, check that CI also runs checks that don't depend on a model: secret scanning, the package manager's audit, and one static scanner that fits the stack (for example Semgrep or CodeQL). Model reviewers miss things in patterns; these don't get tired. List what's missing under Gaps, with the smallest workflow that adds it, and record what runs under **Security floor** in `REVIEW.md`.

## 4. Pick the end-to-end tests

For each critical journey, write one test plan a person could follow by hand and a tool could automate:

```
J1 <journey in the user's words>          harm 5 · changes often · broke 3x (abc123, def456, ...)
steps: <the clicks or calls, start to finish, across every process it touches>
proves: <what must be true at the end, checked in the data or output, not just on screen>
runs on: local | preview | staging        needs: <test account, seed data, fixtures for paid calls, worker running>
cost: <time, and any paid calls per run>
exists today: yes (<file>) | partly | no
```

Prefer a few journeys that cross the whole system (button → API → worker → saved output → shown to the user) over many small ones. These become the proof map rows and the first saved end-to-end tests.

## 5. Write the draft

Write `REVIEW.md` at the repo root from [the template](../templates/REVIEW.md), filled with what you found. Mark every guess `(guess: confirm)`. Then write `.review/setup/report.md` for the owner:

- **Verdict:** ready to review now, or what must exist first (staging, a test account, seed data, a cheap fixture for paid calls).
- **Reviewers on**, each with its one-line reason, and **off**, each with why.
- **Critical journeys**, each with its test plan and whether a test exists.
- **Gaps** in order of what to fix first, each with the smallest step that closes it.
- **Questions only the owner can answer** (budget, staging access, which account to use), at most 5.

If `visualize` is installed, offer to turn the report into a page.

## 6. Build the first tests (only when asked)

When the owner says yes, turn the top journeys into saved end-to-end tests in the repo's existing test setup (or Playwright if there is none), one commit per journey. Each must pass on the current main branch and fail if its journey breaks. Then add their commands to `REVIEW.md` under the proof map.

## Keep it current

During a normal `/review`, if the change touches an area the proof map doesn't cover, say so in the pack and offer the one row to add. Re-run `/review setup` after big new features, or every few months.
