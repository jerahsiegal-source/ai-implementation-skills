# T3 Code skills

T3-specific packages live under `t3/skills/`, separate from Claude Code's `skills/` and Codex's `codex/skills/`. The existing installers do not register these packages.

## Install for local T3 testing

Install the `t3/skills/t3-loop/` package under the distinct name `t3-loop` in each provider's skill registry. Codex instances share `~/.agents/skills/`; Claude uses `<Claude configuration home>/skills/` (the default `~/.claude/`, or the T3 instance's configured home); Antigravity uses `~/.gemini/config/skills/`. Copies or directory links must include the references and invocation metadata. Choose the PR branch/ref when testing before merge. The package remains T3-specific even though each provider harness supplies discovery.

Start a fresh T3 turn/session after installing; if an existing session's selector is stale, start a new conversation. The three internal references do not need separate installation.

## Run

To explicitly load [t3-loop](skills/t3-loop/SKILL.md) in a T3 Code conversation, use its skill mention where registered, or give the entrypoint path:

```text
Use t3/skills/t3-loop/SKILL.md to execute the approved <brief-path>/INTENT.md.
```

Keep the main conversation on your chosen economical orchestrator. T3 Loop selects advisors and reviewers through T3 delegation; it does not change the main conversation's model. The three internal subskills are reference files, not separately installed commands.

Discovery and invocation metadata depend on the underlying provider harness; explicit file loading works without assuming a shared T3 skill directory. This package includes Claude-compatible invocation metadata and Codex invocation policy. Live trigger/discovery behavior has not been tested. See [validation](../evals/t3-loop/validation.md) for evidence and limits.
