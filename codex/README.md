# Codex skills

Install the Codex packages with the [repository installers](../README.md#install). Maintain Codex packages in [`codex/skills/`](skills/) and Claude Code packages in [`skills/`](../skills/). Both platforms use the shared Design Kit and Business Kit under `skills/`, so changes to either kit can affect both platforms.

## My preferred Codex setup

I set Codex auto-compaction to **200,000 tokens**. This is the setting in the top level of `~/.codex/config.toml`.

```toml
model_auto_compact_token_limit = 200000
```

## Run Work Loop and Business Loop with `/goal`

For the full workflow in Codex, start each Work Loop or Business Loop run with `/goal` and include the matching skill mention in the same message. State what must be delivered and how Codex should verify it. The goal keeps the objective active across turns, and the loop records progress and evidence in `loop/` so Codex can resume after compaction.

**Work Loop** takes an approved `INTENT.md` through implementation, acceptance checks, review, and a verified handoff. [Work Loop instructions](skills/work-loop/SKILL.md)

```text
/goal Use $work-loop to execute the approved INTENT.md through the verified loop/handoff.md. Keep working while an authorized path can make progress.
```

**Business Loop** takes a clear business request or an approved `BUSINESS-INTENT.md` through a locked acceptance contract, artifact checks, and a verified handoff. [Business Loop instructions](skills/business-loop/SKILL.md)

```text
/goal Use $business-loop to deliver the artifact described in BUSINESS-INTENT.md. Lock the acceptance contract, verify the final artifact, and finish with a passing release gate and loop/handoff.md.
```
