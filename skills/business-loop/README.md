# Business Loop

Give it a business ask: a GTM plan, a financial model, a pricing tool, a deck, a content calendar, or something it has never seen. It writes the definition of done first, then builds, checks, challenges, renders and opens the real file until every check passes with evidence. It works alone. [Strategy](../strategy) (picking a direction) and [Business Review](../business-review) (independent assurance) are optional.

## How it works

1. **Understand:** finds the brief, or writes one from your request with its assumptions labelled.
2. **Acquire expertise:** reuses a current capability pack, or researches how experts in the field do it and what they check.
3. **Define done:** writes `loop/contract.json`, a test suite for the deliverable covering three dimensions: business quality, completeness and artifact quality. Each dimension has to pass on its own. Checks come from three layers: universal (11 gates), domain and artifact. The original checks are locked, so they can be added to but never quietly weakened.
4. **Build, verify, refine:** one part at a time. Every number goes in `loop/numbers.json` with a source or a formula, and one model feeds every view.
5. **Challenge:** a fresh agent that didn't build the work plays the founder, the skeptical investor and the CFO, recomputes the key numbers and stress-tests delays and shortfalls.
6. **Render and inspect:** uses `visualize`, `chart`, `my-voice` and `deslop` when they're installed, then opens the real file. It screenshots every slide, recalculates the spreadsheet and drives the interactive tool.
7. **Release gate:** `validate-contract.mjs` says READY, BLOCKED or NOT READY. Then the handoff, with any lessons saved privately as candidates.

## Use it

```
/goal Run the business-loop skill: build a 90-day GTM plan to reach $10k MRR from the files in ./inputs, until the release gate says READY or a stop report is printed.
```

In Codex, use `$business-loop`. Without `/goal`, just say *"Run the business loop on this."*

## Scripts (Node only)

| Script | What it does |
|---|---|
| `validate-contract.mjs <contract> [--lock]` | Checks the contract's shape, locks it, enforces the lock, and prints the per-dimension verdict |
| `run-checks.mjs <contract>` | Runs every check that has a `cmd` and records the actual result and the evidence file |
| `trace-numbers.mjs <deliverable> <numbers.json>` | Flags every number on the page that doesn't trace to the registry. `--conflicts` checks the registry itself |
| `test.mjs` | Self-test (runs in CI) |

## Install

- **Claude Code:** `~/.claude/skills/business-loop/` (plus `business-kit`)
- **Codex:** `~/.agents/skills/business-loop/` (plus `business-kit`)

Or run `./install.sh` / `install.ps1` from the repo root.

---
Built by [Jerah Siegal](https://www.linkedin.com/in/jerah-siegal-ai-tech/) · MIT License
