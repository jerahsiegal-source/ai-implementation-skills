---
domain: saas-financial-model
status: validated
verified: 2026-12-03
refresh_after: 2027-06-03
---
# SaaS financial model

## Method
1. **Drivers first:** customers (new, churned, active) by month, then revenue (MRR, collections), then variable costs per customer or per usage unit, then fixed costs, then cash.
2. **Expense discovery** across infrastructure, AI and APIs, acquisition, people (including unpaid founder time in hours), operations, delivery (support, payment fees, refunds), one-time costs and an explicit risk reserve. Record included or skipped, with a reason, for each.
3. **Line items:** source, quantity, unit cost, timing, cost driver, low/expected/high, actual vs estimate.
4. **Scenarios:** conservative, standard and bullish, plus a launch-delay case.
5. **Views:** monthly as the base. Weekly and annual views are derived from it.

## Domain checks
- Cash at the end of month N = cash at the end of month N−1 + collections − payments, for every month.
- Revenue is recognized vs collected: annual prepay goes into cash once and into MRR monthly.
- Payment processing fees (~3% for cards, check the provider's current rate) and failed payments are included.
- AI and API costs scale with usage, with a high case for heavy users.
- Payroll costs include employer taxes and benefits where they apply.
- Runway is stated in months for each scenario, along with the month cash goes below a stated floor.
- No cost appears in both a line and the risk reserve.
- Changing any input moves every dependent output (functional test).

## Traps
- A hockey-stick growth rate with no driver behind it.
- Leaving out the founder's salary, or showing profit only because the founder is unpaid, without saying so.
- Gross margin computed without hosting, AI and support costs.
- Monthly and annual tabs typed separately, so they drift apart.
