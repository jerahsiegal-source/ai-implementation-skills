---
name: rate
description: Use $rate to record explicit first-try feedback on the previous task in a private local usage log. Accepts y, n or a score of 1 to 5 followed by an optional note.
---

# Rate

Record one line about the work just done, so `/skill-review` can track how often skills get it right the first time. It takes two seconds and must stay that way.

Only run on explicit invocation. Quoted usage examples and casual feedback do not authorize a write. Use the prior task from this conversation or ask what is being rated if it is unavailable.

## Read the user's words

- `y`, `yes` or a score of 4 to 5: right the first time.
- `n`, `no` or a score of 1 to 3: it needed fixes.
- Anything after that is the note. Keep it word for word, max 200 characters.
- For an explicit numeric rating use `--score <1–5>`. If the user separately states whether the first answer worked, pass that as `--first-try y|n` as well. A score for the final result can differ from the first-try outcome.
- Nothing after `/rate`: ask once, "Right first try? y or n", and stop.

## Fill in the rest yourself

- **Skills:** the skills used for the work being rated, usually the most recent `/name` or `$name` in this conversation, plus any it called. If none were used, omit `--skills`. The script also accepts `none` and writes an empty skills array for the plain-Codex baseline.
- **Fixes:** how many times the user asked for a change to that work before this rating. Use an explicit count the user supplied. Otherwise count only requests to change the rated work.
- **Model** and **tool** (`claude-code`, `codex` or `claude-app`): record the actual tool. Include the model only if the session supplies its exact identifier. Omit guesses and model-family labels.

## Write it

Run the packaged script by absolute path from the rated project:

```
node <rate>/scripts/rate.mjs --first-try y --skills design,chart --fixes 0 --note "short note" --tool codex
```

It appends to `~/.ai-skills/personal/usage-log.jsonl`. Never write the rating anywhere in a repo. Use `--out <private-file>` for a supplied private destination or synthetic test. The script preserves existing bytes and separates the new row even when the final old record has no line break. If Node or a permitted write is unavailable, report the write as unrecorded and provide one JSONL line in the same format.

## Reply

One line, for example: `Logged: design · needed fixes · too long`. No other comment, and don't redo the work unless asked.

---
Created by Jerah Siegal · https://www.linkedin.com/in/jerah-siegal-ai-tech/ · MIT License
