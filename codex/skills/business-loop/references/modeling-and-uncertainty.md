# Modeling and uncertainty

Most bad business plans fail because of the math they never did, not the math they got wrong. Before calculating anything, work out **what needs to be calculated**.

## One model, one registry

- `loop/numbers.json` holds every number: inputs with a `source`, and outputs with a `formula`. See [templates/numbers.json](../templates/numbers.json).
- One model computes every output from the inputs. That's `loop/model.mjs`, the spreadsheet's formulas, or the interactive tool's own logic. Change an input and everything downstream moves.
- Weekly, monthly and annual views are all derived from the same model, never written up separately. Add a deterministic check that they agree.
- Each line item records: source, quantity, unit cost, timing (start and end period), cost driver (what makes it go up), low/expected/high, and `actual` vs `estimate`.

## Discover what belongs in the model

Walk the categories that apply to this business and ask what's missing. For a SaaS company, for example:

- **Infrastructure:** hosting, database, storage, bandwidth, monitoring, backups
- **AI and APIs:** inference per user action, embeddings, search, retries, usage spikes
- **Acquisition:** ads, outreach tools, CRM, commissions, partner fees, content production
- **People:** salaries, contractors, payroll taxes, recruiting, the founder's own time (in hours, if it isn't paid)
- **Operations:** software seats, accounting, legal, insurance, compliance
- **Delivery:** support, onboarding, payment processing fees, refunds, chargebacks
- **One-time:** launch, setup fees, migrations, equipment
- **Risk reserve:** an explicit line for the unplanned, never hidden inside other lines

That isn't a list every company must have. It's the discovery pass. Other businesses get their own categories from research (see the domain capability). Record each category you included or skipped, with a reason.

## Target work: backward, forward, gap

When the brief has a target (for example "$10k MRR in 90 days"):

1. **Backward (required):** what must be true to hit it. For example: new customers needed per month after churn, then trials or calls needed at the owner's real conversion rates, then leads or touches per channel, then hours and spend.
2. **Forward (forecast):** what the owner's current resources produce at realistic rates, using their own data first and benchmarks second.
3. **Gap:** required minus forecast, in the target's unit. The strategy has to close this gap, or the plan has to say plainly that it can't be closed within the constraints, and what would close it (more spend, more time, a different price, a different segment).

Include churn, ramp-up time, sales-cycle lag and the fact that payments arrive after signups. Annual plans paid up front are not extra MRR in the month they're paid: count MRR as the monthly value.

## Scenarios

Material quantitative work gets **conservative, standard and bullish** cases:

- **Standard** is the most defensible expectation given the evidence. It is not the case that hits the goal.
- **Conservative** uses the low end of each uncertain input that matters, not every input at its worst at once.
- **Bullish** is plausible with good execution, not a fantasy.
- Show which 2 or 3 inputs move the result most (a sensitivity table or a tornado chart).

## Uncertainty by type, not a blanket buffer

Don't add 20% to everything. Match the treatment to the type of uncertainty:

| Type | Treatment |
|---|---|
| Known subscription | The contracted price, plus renewal and seat-growth assumptions |
| Variable usage (APIs, hosting) | Low, expected and high consumption, driven by user count |
| Uncertain effort (build, launch) | Optimistic, expected and pessimistic durations |
| Customer acquisition | A range for conversion, plus the sales-cycle delay |
| The unexpected | An explicit risk reserve line |
| Collections | Payment delays, failed payments and refunds |

Don't double-count: if the conservative case already uses the high cost, don't also add a reserve for the same risk.

## Delays and overruns

For launches and plans with dependencies, model what a slip does, not only the planned date. A 4-week delay moves acquisition, revenue, staffing cost and cash runway. Add an adversarial check: "Launch slips 4 weeks: show the effect on month-3 revenue and cash."

## Capacity

Founder and team time is a resource just like money. Sum the hours each week the plan needs and compare them with the hours available, including the work that's already being done (support, product, sales calls). If the plan needs 30 hours a week from a founder who has 15, it fails U7.

## Leading indicators

Every target plan names 3 to 5 indicators that show early whether it's working. Each one gets the value you expect by a date and a threshold for changing course. For example: "Week 3: 20 demo calls booked. Below 12, switch budget from ads to outbound."

## Example checks to add to the contract

- `model.mjs --check reconcile`: weekly, monthly and annual views agree; each scenario's funnel reconciles.
- Backward and forward are both computed, and the gap is shown on page one.
- Spend in each scenario ≤ budget. Hours needed per week ≤ hours available.
- No input appears with two different values (`trace-numbers.mjs --conflicts`).
- Delay case: run and shown.
