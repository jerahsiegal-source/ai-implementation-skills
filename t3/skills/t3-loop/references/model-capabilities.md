# Models and T3 delegation

## Selection

Use the least resource-intensive model/effort combination capable of the assignment. Account for context transfer, startup, integration and rework, not just token rate. The current orchestrator retains ownership; this skill does not switch it. Sonnet 5.5 and GPT-6.2 Sol are initial orchestration candidates; choose among capable available models using observed task results and the owner's constraints. Routing suggestions below are starting hypotheses, not measured rankings.

Resolve profiles with `orchestrator_capabilities` before first delegation; reuse the result and follow the runtime's refresh rules. The default shortlist can omit models: resolve missing selections through targeted search rather than declaring them unavailable. Catalog exposure does not guarantee a successful authenticated run. Use live IDs/options; stop at an unavailable mandatory profile and ask before substitution. Do not bypass a provider failure through another runtime.

Required profiles (set through `target.options`, not prompting):

| Assignment | Model ID | Required options |
|---|---|---|
| Strategy / material medium-high remediation | `claude-opus-5-5` | `effort: medium` |
| Strategic review | `claude-fable-5-2` | `effort: high` |
| Technical review | `gpt-6.2-astra` | `reasoningEffort: high` |

For every Claude profile here, including helpers, set `ultracode: false` and `fastMode: false` where exposed; these are workflow and acceleration modes, and helper authorization does not enable them.

Honor the user's provider pin. In this checkout, Opus uses **Claude-teacher** (`claudeAgent_2`, the user's “claude-teachers”). Fable and Astra are unpinned: choose any enabled instance exposing the required ID/options, and record that initial choice. The Claude instances expose Fable; `codex` and `codex_2` expose Astra. Do not silently reroute after a provider failure. Provider IDs are local configuration, so verify them when this package moves.

Reviewer discovery profiles (initial efforts; raise only when the bounded question needs it):

| Reviewer / discovery task | Helper model ID | Initial options |
|---|---|---|
| Fable / lookup, extraction, search | `claude-haiku-5-5` | `effort: low` |
| Fable / broader research or code exploration | `claude-sonnet-5-5` | `effort: medium` |
| Astra / lookup, extraction, search | `gpt-6-luna` | `reasoningEffort: low` |
| Astra / broader research or code exploration | `gpt-6.1-terra` | `reasoningEffort: medium` |

Choose an enabled instance exposing the helper ID/options, honoring any owner pin. Use this pool for discovery, not a second premium reviewer or a transfer of scoring. The shared review standards define helper scope and evidence handling.

## Available inventory

Captured **2026-12-11** from the live T3 catalog; [raw inventory](../../../../evals/t3-loop/model-catalog.json) is validation evidence, not a runtime dependency. All 23 distinct models exposed by the five enabled instances are included. `claudeAgent` (Claude-Max) and `claudeAgent_2` (Claude-teacher) each expose the same 14 Claude IDs; `codex` and `codex_2` each expose the same eight GPT IDs; `antigravity` exposes Gemini. Defaults below are T3's reported settings, not vendor API defaults.

| Model ID | T3 default control | Suggested assignment |
|---|---|---|
| `claude-sonnet-5-5` | `effort: high` | Orchestration / implementation candidate; tune effort to evidence |
| `claude-haiku-5-5` | `effort: medium` | Bounded extraction, checks or simple edits with clear proof |
| `claude-opus-5-5` | `effort: medium` | Mandatory strategy / remediation advisor |
| `claude-fable-5-2` | `effort: medium` | Mandatory strategic reviewer; explicitly set high |
| `claude-opus-5` | `effort: high` | Prior-version option when specifically justified |
| `claude-opus-4-8` | `effort: high` | Prior-version option when specifically justified |
| `claude-opus-4-7` | `effort: xhigh` | Prior-version option; inspect effort before assigning |
| `claude-opus-4-6` | `effort: high` | Prior-version option with explicit context-window control |
| `claude-opus-4-5` | `effort: high` | Prior-version option when specifically justified |
| `claude-sonnet-5` | `effort: high` | Implementation option based on task evidence |
| `claude-sonnet-4-6` | `effort: high` | Prior-version implementation option |
| `claude-haiku-4-5` | `thinking: true` | Bounded tasks; supports a thinking toggle, not an effort option |
| `claude-fable-5-1` | `effort: medium` | Prior-version option, not a checkpoint substitute |
| `claude-fable-5` | `effort: medium` | Prior-version option, not a checkpoint substitute |
| `gpt-6.2-sol` | `reasoningEffort: medium` | Orchestration / implementation candidate |
| `gpt-6.2-astra` | `reasoningEffort: low` | Mandatory technical reviewer; explicitly set high |
| `gpt-6.1-terra` | `reasoningEffort: low` | Visual/computer-use candidate; verify available tools |
| `gpt-6.1-sol` | `reasoningEffort: medium` | Implementation option based on task evidence |
| `gpt-6-astra` | `reasoningEffort: medium` | Prior-version option when specifically justified |
| `gpt-6-sol` | `reasoningEffort: medium` | Prior-version implementation option |
| `gpt-6-luna` | `reasoningEffort: medium` | Bounded, well-specified work with clear verification |
| `gpt-5.6-luna` | `reasoningEffort: medium` | Bounded prior-version option |
| `gemini-4-hydrogen` | `thought_level: high` | Google orchestration / implementation candidate; validate on task |

Supported controls: GPT reasoning effort is low/medium/high/xhigh/max/ultra, except Luna stops at max. Claude effort is low/medium/high/xhigh/max/ultrathink, except Opus 4.6 and Sonnet 4.6 omit xhigh, Opus 4.5 omits xhigh and ultrathink, and Haiku 4.5 uses its boolean toggle. Gemini `thought_level` is low/medium/high/xhigh. Opus 4.6 and Sonnet 4.6 expose `contextWindow: 200k|1m` (defaults 1m and 200k respectively). GPT exposes `serviceTier: default|priority`. Inspect live options before changing them; do not assume acceleration is free.

Neon was not found. Grok Build (`cursor`), OpenCode, fx, Kiro, Muse Code and Pi are disabled for delegation; their catalog entries are not usable routes. No account-specific prices or cross-model quality/speed measurements are exposed by this catalog, so this table claims none.

## Assignments and lifecycle

Use T3 `delegate_task` for explicit model/options selection, cross-provider work, background work or an isolated checkout (`isolation: worktree`). Honor a runtime instruction to use native delegation only when it can satisfy the assignment. Do not create top-level threads or shell worktrees to simulate delegates. Dependent work needs the actual local base, including required unpublished changes; uncommitted edits are not copied into a new worktree.

Each assignment carries its outcome, acceptance proof, relevant context/paths, file ownership, authority and expected result. Prefer direct work for tightly coupled changes. Parallelize separable work when transfer/integration overhead is worthwhile. Nested delegation requires an explicitly authorized child lead, a bounded deliverable, economical child profiles and nonoverlapping ownership; the lead integrates its children and returns one verified result. The root still owns final integration. Opus advisors work directly. Reviewers are explicitly authorized to start only their designated read-only discovery helpers; those helpers do not delegate further.

Record task IDs and selected options. Follow each delegate's returned `next`: do useful independent work, and yield when it says completion will wake the thread. Do not poll, sleep-watch or treat a timed-out wait as completion. A fresh review/recheck is a new `delegate_task`, not `t3_thread_send`. Recover recorded tasks on resume without blind retries; uncertainty about a reserved dispatch does not refund its slot. Cancel replaced/unneeded work with `task_cancel`.

T3 delegation starts the Opus advisor relationship; it does not transfer implementation ownership. Keep factual clarification and counter-evidence exchanges within the active decision checkpoint, using supported task lifecycle controls. New remediation checkpoints and independent reviews/rechecks use fresh assignments. Persist decisions so routine implementation does not require repeated premium consultation.

Keep delegate briefs focused on outcomes, acceptance proof and evidence, with context separate from instructions; use supported T3 tool interfaces rather than vendor API mechanics. Model-specific prompting appears only in the advisor and reviewer references.
