---
domain: pricing
status: validated
verified: 2026-12-03
refresh_after: 2027-06-03
---
# Pricing and packaging

## Method
1. **Value metric:** what the customer pays per unit (seat, project, usage), tied to the value they get.
2. **Reference points:** the customer's alternatives (competitors, an agency, doing it by hand) and their prices, from current pricing pages with dates.
3. **Unit economics per tier:** price − variable cost to serve (including AI or usage costs at heavy usage) = contribution margin.
4. **Impact model:** current customers by tier → migration assumptions → MRR change, churn risk, and new-customer conversion under low/expected/high cases.

## Domain checks
- Every tier has a positive contribution margin at the high-usage case.
- Competitor prices are cited with the date they were checked.
- Existing customers have an explicit plan (grandfathered, migrated, or notified with a date).
- The simulator's outputs equal the model for at least 3 input sets (functional test).
- Annual discount math is correct, and annual plans count as MRR at their monthly value.

## Traps
- Assuming no customers churn after a price rise.
- Usage-based AI costs not capped or priced in, so heavy users lose money.
- A free tier that eats the paid conversion.
