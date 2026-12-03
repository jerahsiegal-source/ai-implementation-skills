# Capability learning

The loop should get better at business work over time without piling up stale or wrong "lessons". The rule: **learn as candidates, promote only on proof, re-check on a date.**

## Two kinds of knowledge

| Stable, in this skill (authored, versioned) | Evolving, in capability packs (grows from use) |
|---|---|
| Acceptance contract and release gate | GTM methods, channel benchmarks |
| Research and evidence protocol | SaaS cost categories and current prices |
| Modeling and uncertainty standards | Marketing tactics that are working now |
| Artifact inspection standards | Industry-specific checks |
| This learning protocol | Sales methods and successful examples |

## Where packs live

- **Shared seed packs:** `business-kit/capabilities/*.md` in the public skills repo. Generic only, no one's private data.
- **The owner's packs:** `~/.ai-skills/personal/business/capabilities/*.md` (private, never committed). These hold their own numbers, preferences and lessons.
- **Candidates:** `~/.ai-skills/personal/business/candidates/*.md`. New lessons start here.

Each pack starts with a header:

```
---
domain: gtm-b2b-saas
status: candidate | validated
verified: 2026-12-03
refresh_after: 2027-06-03
evidence: <runs or results that showed it helps>
---
```

## After each run

1. Write at most 3 candidate lessons, and only from something concrete: a challenge finding scored 7+ that a domain check should have caught, a source that turned out wrong, a method that clearly worked. Each one is written as a check (requirement / method / expected) plus one line on why. Never save the owner's private numbers into a shared pack.
2. If a matching candidate already exists, add this run to its `evidence` instead of writing a duplicate.

## Promotion (candidate → validated)

Promote a candidate only when **one** of these is true, and record which:

- It caught a real problem in 2 or more separate runs.
- It made a bench case score better (see the repo's `evals/business/`).
- The owner explicitly confirmed it.

When a validated pack is older than `refresh_after`, the research protocol refreshes its time-sensitive parts before reuse. When a pack's check fires as a false alarm twice, demote it to candidate and note why.

Do this quietly. Mention it in the handoff in one line ("Saved 2 candidate lessons to your private pack"). Don't ask the owner about every lesson.
