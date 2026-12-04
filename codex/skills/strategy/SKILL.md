---
name: strategy
description: Resolve an open business decision about segment, offer, pricing, target or priority. Compare two to four options against owner constraints and write BUSINESS-INTENT.md. Use Business Loop for verified execution of a settled direction.
---

# Strategy

Define the destination and the boundaries. Leave the route to `business-loop`. This skill is optional: the loop runs without it, but it's worth using when the destination itself is the open question.

## When it earns its place

- A choice that changes everything downstream is still open: which segment, which offer, which price, which goal.
- The goal is vague ("grow", "get to profitability") and needs a number, a date and limits.
- Several stakeholders or constraints pull in different directions and someone has to rank them.

If the destination is already clear, skip this skill and run `business-loop`.

## 1. Gather (short)

Start from what the owner already said and the files they gave. Infer what you can, and say what you inferred. Use focused user input for a consequential owner choice. Offer concrete alternatives with tradeoffs or ask in chat if interactive input is unavailable. Use these prompts only for material gaps:

1. **The decision:** what must be chosen, by when, and what happens if nothing is chosen.
2. **The goal:** the outcome, as a number and a date (for example "$10k MRR by 2027-03-31").
3. **Constraints:** cash and budget, the founder's and team's hours per week, skills, existing commitments, and how much risk they can take (what loss would hurt).
4. **Priorities:** when two goals conflict, which wins (speed vs margin, revenue vs learning, cash vs growth).
5. **Founder preferences:** work they will or won't do (for example "no cold calling", "no paid ads"). Keep these as hard limits only if the owner says so.

Translate stories and complaints into requirements. "Last time ads burned $3k for nothing" becomes a constraint or a test, not background. If the owner is away, use defensible defaults, labelled `(assumed)`.

## 2. Options (real ones)

Lay out 2 to 4 genuinely different options. Do the quick math for each, using the owner's numbers first and labelled estimates second:

- What it would take (customers, spend, hours) to hit the goal.
- What's realistic from today's base: the gap. When the goal is a minimum outcome by a deadline, distinguish the expected count from the chance of reaching the threshold. If the input supports an explicit probability, compare that probability. Where denominators, dependencies or correlations are unknown, label the uncertainty and use an appropriate sensitivity check.
- The main risk and the cheapest way to test it early. Specify what evidence would change the recommendation and when it can be checked.
- How well it fits the constraints and priorities.

Show them side by side in one table. Be blunt when no option reaches the goal inside the constraints: say so, and show which constraint would have to move and by how much. That counts as a finding, not a failure.

Look at current evidence for anything time-sensitive (channels, competitor prices, platform rules) and cite it. Don't present an estimate as data.

## 3. Recommend and confirm

Recommend one option with the deciding reason in two lines, and name the runner-up and when you'd switch to it. Use the owner's settled choice when given. Ask for confirmation of a genuinely open choice. If the owner delegates or requests a provisional brief, record the recommendation and its status.

## 4. Write BUSINESS-INTENT.md

Write it from [templates/BUSINESS-INTENT.md](templates/BUSINESS-INTENT.md), one page, in the owner's words where possible. Keep its sections, including the next deliverable and its acceptance gates. When scope for the next deliverable is implicit, name what can be inferred and label any assumption. It is a contract for the loop:

- **Done when** lists gates for the deliverable (what must be in it and how to check it), not tasks.
- **Constraints** are numbers the loop can check by arithmetic.
- **Success metrics** are business results, each with the leading indicator that shows it early.
- **Decided** records the choices made and the rejected options, so the loop doesn't reopen them.

Read back the brief in two or three lines. Hand it to Business Loop when execution is part of the request. Otherwise deliver the brief and flag any still-open choice.
