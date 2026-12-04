# Research protocol

Research is how the loop gets expertise it doesn't have yet. It is also the most common way business work goes wrong quietly: a benchmark nobody opened, a price from 2021, a "typical conversion rate" that came from nowhere.

## Research or reuse?

| Situation | Do this |
|---|---|
| Routine task, and a capability is validated and inside its `refresh_after` date | Reuse it. Spot-check one key figure. |
| Familiar task, but the capability is past its refresh date or the market moved | Refresh only the time-sensitive parts (prices, platform rules, benchmarks) |
| New kind of problem | Find out how practitioners in that field do it and what they check, then write the method into `progress.md` before you build |
| Methods conflict | Compare them on evidence, fit to this owner's constraints, and cost, then pick one and log why |
| A new tactic or tool is getting attention | Look for demonstrated results from someone other than the vendor. Mark it as unproven if there are none. |
| The same failure keeps coming back | Write a check for it, then follow [capability-learning.md](capability-learning.md) |

Where to look for capabilities, in order: the owner's private pack (`~/.ai-skills/personal/business/capabilities/`), then the shared `business-kit/registry.json` and its matching capability (see [Codex resources](../SKILL.md#codex-resources)), then research.

## Order of trust

1. **The owner's own data** (their files, metrics, contracts). It beats any benchmark for their business. When two of their files disagree, say which one you used and why, and add a check for it.
2. **Primary sources:** pricing pages, official docs, filings, the original study.
3. **Reputable secondary sources** that name their method and sample.
4. **Your own estimate**, labelled as an assumption with a range and the reasoning behind it.

Vendor marketing and "average conversion rate" listicles go at the bottom, and only with their sample stated.

## Recording sources

Each source gets one line in `loop/sources.md`:

```
S7 | https://example.com/pricing | opened 2026-12-03 | "Pro plan $49/mo billed monthly" | used for: N12 tool cost
```

- Quote the exact line that supports the use. If you can't quote it, you didn't verify it.
- Note the date the source was published, if you can see it, as well as the date you opened it.
- For a number, link its `numbers.json` id to the source id.

## Evidence checks

For each material claim, an evidence check asks: Does the source say this? Is it recent enough? Is it about a comparable business (stage, market, price point)? Does it support the recommendation, or only something next to it? A B2C e-commerce conversion benchmark does not support a B2B SaaS funnel.

## No web access?

Say so in `progress.md`, use the owner's data plus clearly labelled estimates with ranges, and add a handoff item: "Figures marked (estimate) were not checked against current sources."
