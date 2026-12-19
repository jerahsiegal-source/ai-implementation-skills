# T3 Code skills

T3-specific packages live under `t3/skills/`, separate from Claude Code's `skills/` and Codex's `codex/skills/`. The existing installers do not register these packages.

Both skills take an approved `INTENT.md` (write one with [Intent Brief](../skills/intent-brief)) to done the way [Work Loop](../skills/work-loop) does: build, check, review, fix, hand off. They add a team of models through T3's `delegate_task`, with parallel builders and independent reviewers from different model families.

| Skill | Lead (the conversation's model) | Premium help |
|---|---|---|
| [t3-loop2](skills/t3-loop2/SKILL.md) | An economical lead you choose, such as Sonnet 5.5 or GPT-6.2 Sol | Opus 5.5 plans, unsticks and designs hard fixes; Fable 5.2 + GPT-6.2 Astra review |
| [t3-loop](skills/t3-loop/SKILL.md) | Opus 5.5, which plans for itself | GPT-6.3 Astra (medium, Codex) does the coding; GPT-6.1 Terra + Gemini Helium + Opus 5.5 review |

`t3-loop` started as the Work Loop text with a team. Since 2026-12-19 it has its own order of work, based on [a review of two real runs](../evals/t3-loop/speed-review-2026-12-19.md): questions asked once at the start, a draft PR and CI from the first integrated commit, code review before slow or paid proof, and evidence kept out of git. Carry Work Loop changes over by hand.

### A brief it can run without you

`t3-loop` opens a draft PR by default and never merges or deploys. To avoid it stopping for you, settle these in `INTENT.md` when they apply:

```markdown
## Pre-approved
- Spending: up to $<amount> in total, including one repeat if a run fails
- Shared environments: may deploy to <staging> and must restore it afterwards
- Sign-ins: <where the test account or key is, never the secret itself>
- Results that vary between runs: "no worse" means <tolerance>
- Left for me: <checks only I can do, such as a voice choice or a clean PC>
```

Keep the laptop lid open, or set Windows to do nothing when the lid closes. A closed lid suspends every agent.

## Install for local T3 use

Link each package folder into every provider's skill registry: `~/.agents/skills/` (shared by the Codex instances), each Claude configuration home's `skills/` (`~/.claude/`, `~/.claude-2/`), and `~/.gemini/config/skills/` for Antigravity. On Windows, from PowerShell:

```powershell
foreach ($name in "t3-loop","t3-loop2") {
  foreach ($reg in "$HOME\.agents\skills","$HOME\.claude\skills","$HOME\.claude-2\skills","$HOME\.gemini\config\skills") {
    New-Item -ItemType Junction -Path "$reg\$name" -Target "<repo>\t3\skills\$name"
  }
}
```

Junctions keep the installed skills in step with edits to this repo. Start a fresh T3 session after installing.

## Run

Pick the lead model for the conversation, then invoke the skill explicitly; neither activates on its own:

```text
Use t3-loop to execute the approved ./INTENT.md.
```

Without a registered skill, give the entry path instead (`t3/skills/t3-loop/SKILL.md`). Start it under `/goal` when the provider offers it, so the loop keeps going across turns.

## Checks

`python evals/t3-loop/check.py` (Python + PyYAML) checks both packages: metadata and explicit-only invocation, references and links (including links that would break once installed), and the model IDs and settings each one uses against the captured T3 catalog. It makes no model calls and says nothing about live behavior. The version of `t3-loop` before 2026-12-19 has had one full live run; the current version has had none yet.

An earlier, different `t3-loop` was retired on 2026-12-11; the current one (briefly named `t3-loop-opus`) took over the name on 2026-12-17. The earlier one's brief is the root `INTENT.md`, and its [validation notes](../evals/t3-loop/validation.md) remain as history.
