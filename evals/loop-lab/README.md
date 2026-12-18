# LoopLab

A local dashboard for your workflow runs: Claude Code, Codex and T3 Code sessions that used a skill (work-loop, t3-loop2, t3-loop-opus, intent-brief and others), plus your past eval folders.

## Start

```powershell
python looplab.py
```

Or double-click `looplab.cmd` (Windows), or run `./looplab.sh` (macOS/Linux). It imports your runs (about 20 s the first time, a few seconds after that), opens http://127.0.0.1:8765, and re-checks for new runs every minute. Python 3.11 or newer, nothing to install.

- `python looplab.py --no-open`: don't open a browser
- `python looplab.py --import`: import once and print the report
- `python looplab.py --full`: re-read every source
- `python looplab.py --share`: also open it on your phone, tablet or another computer on the same Wi-Fi (see below)

## On your phone or tablet

Run `python looplab.py --share` (or `looplab.cmd --share`). The terminal prints a link like `http://10.2.4.95:8765/?key=...`. Open it on the other device; the key is saved as a cookie, so later visits just need `http://10.2.4.95:8765`. The page is laid out for phone width.

- Only devices on your own network can reach it, and only with the key. Public hostnames are refused.
- First time on Windows: if the other device can't connect, allow Python through Windows Firewall for **private** networks.
- The data stays on the computer running LoopLab; the phone only views it. Restart without `--share` to stop sharing.

## What it reads (read-only)

| Source | Where |
|---|---|
| Claude Code | `~/.claude/projects`, `~/.claude-2/projects` |
| Codex | `~/.codex/sessions` |
| T3 Code | `~/.t3/userdata/statev2.sqlite` (opened read-only); Antigravity runs show up here under provider google |
| Eval folders | `~/Documents/Projects/ai-implementation-skills` (codex-eval-*, skill-evaluation-*, ...), or `EVALAPP_EVAL_ROOT` |
| Skill versions | git history of `~/ai-implementation-skills` |

Nothing is sent anywhere. The server listens on 127.0.0.1 only, unless you start it with `--share`. The database in `data/` is rebuilt from the sources; your own ratings are kept separately in `data/ratings.json`.

## Settings

- Prices: `evalapp/pricing.json` (Claude list prices), then T3's own rate table for GPT and Gemini. A model with no price shows "unknown", never $0.
- Subscription share: fill in `monthly_usd` and `api_value_usd_per_month` per provider in `evalapp/pricing.json`.
- Paths: `EVALAPP_HOME`, `EVALAPP_EVAL_ROOT`, `EVALAPP_DATA`, `EVALAPP_PORT`.

## Tests

```powershell
python -m unittest
```
