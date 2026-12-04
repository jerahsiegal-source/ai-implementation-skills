# Codex migration

The 11 packages below live under `codex/skills/`. Intent Brief, Work Loop and Review retain their existing variants. Claude Code continues to load the original packages under `skills/`.

| Skill | Portable behavior and assets | Codex adaptation | Observable smoke result |
|---|---|---|---|
| Business Loop | Contract lock, numeric trace, capability registry, evidence and release scripts | Local or connected artifact tools, file-based resumption and a labelled self-challenge when delegation is unavailable | `WEEK-ONE.md`, locked contract and release verdict for both Strategy handoff and clear standalone ask |
| Chart | Form, palette and truthful data rules, checkers and HTML examples | Explicit metadata and native artifact chart support with accessible exact values, plus HTML checks | Weekly returns chart with counts 2, 4, 3 and 7, source and accessible values |
| Design | Brand hierarchy, tokens, surface guidance and design kit | Explicit metadata, Codex kit resolution and connected browser or local Playwright | Chosen `DESIGN.md` direction carried to the intake page with desktop and phone evidence |
| Deslop | Lint, facts, learning and response modes | Python on Windows with private paths, optional reviewer and manual fact comparison when Python is unavailable | Edited `draft.md` keeps the figure, link and Markdown structure |
| Explore | Reference study, clickable concepts, critique and chosen direction | Explicit metadata, available browser and research tools, self-critique and authorized private writes | Two working concepts for the bounded case and a selected `DESIGN.md` direction |
| Flow UX | Cognitive walkthrough, severity rules, evidence and fix mode | Explicit metadata, safe browser walks on desktop and phone and labelled static fallback | Happy, invalid, keyboard and phone paths with a ranked review and unchanged signup source |
| My Voice | Profile layout, raw sample handling, drafting and edit learning | Windows Python access, same private paths, installed Deslop guidance and a fresh-reader fallback | Profile-led email with the supplied facts and link |
| Rate | Existing JSONL shape, rating scale and optional note | Explicit metadata, Codex tool attribution, scoped private output | One explicit rating and no write from the casual feedback case |
| Skill Review | Health thresholds, reports and benchmark slots | Explicit metadata, Codex response-item and event-message decoding, mirrored rating reconciliation | Synthetic fixture appears once with the accepted miss and local health artifacts |
| Strategy | Feasibility comparison and one-page brief template | Focused input for unresolved owner choices, delegated decisions and direct Business Loop handoff | Local partners selected using resource math and recorded in `BUSINESS-INTENT.md` |
| Visualize | Self-contained HTML and reusable report blocks | Offer gate, offline output, available preview and explicit authorization for external publishing | Interactive report opens detail and preserves the two option costs. Offer-only case creates no page. |

## Structural checks

From the source checkout in PowerShell, run:

```powershell
node evals/codex-migration/check.mjs 'C:/path/to/eval-evidence/codex-migration-structure-rerun'
$env:NODE_PATH = 'C:/path/to/node_modules'
node skills/design-kit/scripts/test-check-page.mjs
node skills/chart/scripts/test-checks.mjs
node skills/skill-review/scripts/test.mjs
node skills/business-loop/scripts/test.mjs
python skills/deslop/tests/run_tests.py --no-runs
```

Use `install.ps1 -InstallHome <unused-path>` for junction isolation and add `-Copy` for copy isolation. Both modes resolve both shared kits from the installed sibling folders. For Bash set `AI_SKILLS_INSTALL_HOME` to an unused directory and run `./install.sh` or `./install.sh --copy`. Run Bash link mode on a host that permits symbolic links.

## Real workflow runs

Use a new writable evidence directory for each run. The runner uses the existing app-server eval runtime and fresh sessions. It records the effective skill catalog and explicit runtime injection or a successful exact-path read when the runtime exposes them. It uses only the synthetic project, profile and session data included with the fixture.

```powershell
node evals/codex-migration/run.mjs 'C:/path/to/eval-evidence/codex-migration-rerun'
```

The CLI runner uses the same cases when the app-server transport stalls. It records command-backed proof from JSON events and the last response. Inspect `stderr.txt` for host policy rejections. A completed turn can report blocked local tools.

```powershell
node evals/codex-migration/cli.mjs 'C:/path/to/eval-evidence/codex-migration-cli-rerun'
```

Set `MIGRATION_MODEL` and `MIGRATION_TURN_MS` to override the model and per-turn timeout in either runner. Append case IDs to rerun a subset. Run upstream cases with their consumers to exercise real handoffs. When the upstream artifact is absent, the runner records that it used a prebuilt fallback in `upstream.json`. `offer`, `rate-near`, `chart-near`, `voice-near`, `deslop-near` and `strategy-near` run without an explicit skill attachment.

## Baseline comparisons

The `plain` arm uses the same task and model with the candidate disabled for the fresh session. Compare each arm's `result.json`, generated project files, per-turn evidence and checker output against the observable result above. A completed turn and loaded path establish execution. The artifacts and observed behavior determine whether a case passed.

Codex documentation covers the local skill layout, symlink discovery and invocation policy. [Build skills](https://learn.chatgpt.com/docs/build-skills)
