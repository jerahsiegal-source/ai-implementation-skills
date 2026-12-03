---
name: strategy
description: Decide where a business should go before building anything. Frames the decision, lays out 2 to 4 real options with their numbers and trade-offs against the owner's constraints, recommends one, and writes a one-page BUSINESS-INTENT.md (target, constraints, priorities, success metrics, deliverable gates) that business-loop can execute. Use for "which market should we pursue", "help me decide our direction", "set the goal before the GTM plan", or when a business ask has a consequential choice still open. Not for building the deliverable itself (business-loop).
---

# Strategy

Define the destination and the boundaries. Leave the route to `business-loop`. This skill is optional: the loop runs without it, but it's worth using when the destination itself is the open question.

## When it earns its place

- A choice that changes everything downstream is still open: which segment, which offer, which price, which goal.
- The goal is vague ("grow", "get to profitability") and needs a number, a date and limits.
- Several stakeholders or constraints pull in different directions and someone has to rank them.

If the destination is already clear, skip this skill and run `business-loop`.

## 1. Gather (short)

Start from what the owner already said and the files they gave. Infer what you can, and say what you inferred. Ask in batches of 1 to 3, 5 to 10 questions in total, only about:

1. **The decision:** what must be chosen, by when, and what happens if nothing is chosen.
2. **The goal:** the outcome, as a number and a date (for example "$10k MRR by 2027-03-31").
3. **Constraints:** cash and budget, the founder's and team's hours per week, skills, existing commitments, and how much risk they can take (what loss would hurt).
4. **Priorities:** when two goals conflict, which wins (speed vs margin, revenue vs learning, cash vs growth).
5. **Founder preferences:** work they will or won't do (for example "no cold calling", "no paid ads"). Keep these as hard limits only if the owner says so.

Translate stories and complaints into requirements. "Last time ads burned $3k for nothing" becomes a constraint or a test, not background. If the owner is away, use defensible defaults, labelled `(assumed)`.

## 2. Options (real ones)

Lay out 2 to 4 genuinely different options. Do the quick math for each, using the owner's numbers first and labelled estimates second:

- What it would take (customers, spend, hours) to hit the goal.
- What's realistic from today's base: the gap.
- The main risk and the cheapest way to test it early.
- How well it fits the constraints and priorities.

Show them side by side in one table. Be blunt when no option reaches the goal inside the constraints: say so, and show which constraint would have to move and by how much. That counts as a finding, not a failure.

Look at current evidence for anything time-sensitive (channels, competitor prices, platform rules) and cite it. Don't present an estimate as data.

## 3. Recommend and confirm

Recommend one option with the deciding reason in two lines, and name the runner-up and when you'd switch to it. Ask the owner to confirm. If they're away, write the brief on the recommendation and mark it `(recommended, not yet confirmed)`.

## 4. Write BUSINESS-INTENT.md

Write it from [templates/BUSINESS-INTENT.md](templates/BUSINESS-INTENT.md), one page, in the owner's words where possible. It is a contract for the loop:

- **Done when** lists gates for the deliverable (what must be in it and how to check it), not tasks.
- **Constraints** are numbers the loop can check by arithmetic.
- **Success metrics** are business results, each with the leading indicator that shows it early.
- **Decided** records the choices made and the rejected options, so the loop doesn't reopen them.

Read it back in 2 to 3 lines and ask "Is this what you mean?" Then offer to run `business-loop` on it. Don't start building.
