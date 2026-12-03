# AI Implementation Skills

**Practical, open source Claude skills and AI workflows from real implementation work.**
Built and maintained by [Jerah Siegal](https://www.linkedin.com/in/jerah-siegal-ai-tech/), AI implementation consultant and founder of Market Fit AI.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Jerah%20Siegal-0A66C2?logo=linkedin)](https://www.linkedin.com/in/jerah-siegal-ai-tech/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Why this repo exists

I spend a lot of my week using AI to do real work: research, marketing for startups, automation, and shipping product. When a workflow keeps paying off, I turn it into a reusable skill and publish it here so anyone can use it, fork it, or improve it.

Each skill is tested on my own work first. Many of them come with a LinkedIn post explaining the problem it solves and what I learned building it.

## Skills

| Skill | What it does | Write-up |
|---|---|---|
| [intent-brief](skills/intent-brief) | A short interview that turns what you want into a one-page `INTENT.md` (outcome, why, done-when gates, hard limits) an agent can execute against | _LinkedIn post coming_ |
| [work-loop](skills/work-loop) | Takes an `INTENT.md` and works, checks, reviews and fixes until every done item passes with real evidence | _LinkedIn post coming_ |
| [design](skills/design) | Applies one consistent design taste to any UI, page, mockup or visual HTML, while following each project's brand | _LinkedIn post coming_ |
| [explore](skills/explore) | Researches standout examples, shortlists concepts with you, then builds and critiques the best directions side by side | _LinkedIn post coming_ |
| [visualize](skills/visualize) | Turns a big answer (status, research, a system, decisions) into one interactive page: verdict first, detail on click, sources on every claim | _LinkedIn post coming_ |
| [flow-ux](skills/flow-ux) | Walks through a user flow like a real person, ranks what blocks them with a screenshot for each, and fixes the worst on request | _LinkedIn post coming_ |
| [chart](skills/chart) | Makes honest, readable charts and dashboards: picks the right chart for the point, uses accessible colors, and checks every chart before handing it back | _LinkedIn post coming_ |
| [rate](skills/rate) | Two-second rating after a skill runs: was it right the first time? Saved privately on your computer | _LinkedIn post coming_ |
| [skill-review](skills/skill-review) | Monthly check: right-first-try rate from real use plus blind lab tests, then keep, fix or cut each skill | _LinkedIn post coming_ |
| [deslop](skills/deslop) | Removes the patterns that make writing read as AI-generated, flags vague claims with `[NEEDS SPECIFIC]` instead of inventing details, and keeps every fact. Works alone or as the last pass of another writing skill | _LinkedIn post coming_ |
| [my-voice](skills/my-voice) | Learns how you write from a short interview and your real messages, then drafts emails, texts and posts that sound like you. Your profile stays private on your computer | _LinkedIn post coming_ |
| [review](skills/review) | Code review that proves the change works for a user: runs the app and records video and screenshots, sends parallel reviewers (correctness, tests, security, user flow, plus your repo's own), scores findings 0–10 and fixes everything at 5 or above. Tailor it per repo with a `REVIEW.md` | _LinkedIn post coming_ |
| [business-loop](skills/business-loop) | Turns a business ask (GTM plan, financial model, deck, pricing tool, event plan) into a finished deliverable: writes a locked acceptance contract first, traces every number to a source, challenges it with a fresh agent, opens the real file, and stops only when the release gate passes. Beat plain Claude in 8 of 10 blind matchups | _LinkedIn post coming_ |
| [strategy](skills/strategy) | Optional first step: frames the decision, compares 2–4 real options against your constraints, and writes a one-page `BUSINESS-INTENT.md` for business-loop | _LinkedIn post coming_ |

**The two work as a pair:** Intent Brief defines *what* and *why*, and Work Loop gets it to done. They run in Claude Code and Codex.

**Rate and Skill Review keep the rest honest.** Real use tells you how often a skill gets it right the first time, the lab tests tell you whether it still beats plain Claude, and a skill that stops earning its place gets fixed or cut. See [evals](evals/README.md).

**The design skills share one kit.** `design`, `explore`, `visualize` and `flow-ux` read from [design-kit](skills/design-kit) (readability floor, copy and anti-slop rules, styles, brand intake, screenshot check), so the rules are written once. Every one of them, and Work Loop, runs the kit's check, critique and fix round before calling visual work done. `chart` (data viz) uses the kit too and adds its own chart and color checks.

## Which skill when

Start with one skill. Add Work Loop when the work ships or someone else will check it.

```mermaid
flowchart LR
  Q{What do you need?}

  Q --> O[See an output]
  O -->|just for me| V1[visualize]
  O -->|lots of numbers| V2[visualize + chart]
  O -->|sharing it| V3[visualize + work-loop]

  Q --> S[Change a screen]
  S -->|I'll check it| D1[design]
  S -->|must be proven| D2[design + work-loop]

  Q --> B[Build something new]
  B --> I[intent-brief]
  I -->|look is set| D3[design + work-loop]
  I -->|look is open| E[explore] --> D3

  Q --> F[Review a flow] --> FX[flow-ux]
  Q --> C[Make one chart] --> CX[chart]

  Q --> W[Write something]
  W -->|clean up AI text| DS[deslop]
  W -->|sound like me| MV[my-voice]

  Q --> K[Check the skills]
  K -->|after a result| R[rate]
  K -->|new model or a miss| SR[skill-review]
```

What the blind-judged tests showed (scores out of 25):

| Rule of thumb | Evidence |
|---|---|
| `visualize` beats plain Claude for everyday pages | 23 vs 21 on a numbers report |
| `design` + `work-loop` is best for builds | 24 vs 19.5 plain on a client tracker |
| `work-loop` raised the score every time it was added | +1 to +3 points, for 14 to 26% more tokens |
| Stacks of 3 or 4 skills didn't beat the best one or two | 21 vs 24 on the tracker |
| `explore` only helps when the look is still open | 20 vs 21 for `design` alone on a clear spec |
| `flow-ux` is for reviewing flows that exist | Found 11 of 11 planted problems; no gain on a fresh build |
| `deslop` in rewrite mode beats plain Claude on AI text | Picked on 13 of 19 samples; no real number, URL or code lost |

One task each, one to three judges, so treat these as a guide. Details: [Using the skills together](workflows/design-skills-workflow.md) and [deslop's results](skills/deslop/README.md).

**Not sure which to use, or whether Work Loop is worth it?** See [Using the skills together](workflows/design-skills-workflow.md), with test results.
For an interactive version, with a "what do you need?" chooser and how I use them day to day, see [Which skill when](https://www.automaitioninnovations.com/skills).

How they fit together on a big design job:

```
intent-brief  ->  explore (you pick a look)  ->  work-loop builds it with design  ->  visualize the handoff
```

All of them are called by name (`/design` in Claude Code, `$design` in Codex). Two exceptions: `deslop` also starts on its own when you ask to humanize or de-slop text, and `visualize` offers itself in one line when an answer runs long ("Want this as a visual page?") and only builds the page if you say yes.

<!-- Add one row per skill, e.g.
| [linkedin-post-drafter](skills/linkedin-post-drafter) | Turns rough notes into a LinkedIn post in your voice | [Post](https://www.linkedin.com/posts/...) |
-->

## Install

Clone the repo once, then run the install script. It links every skill into both Claude Code (`~/.claude/skills/`) and Codex (`~/.agents/skills/`, where current Codex looks for personal skills), so they work in all your projects and a `git pull` updates them everywhere.

```bash
git clone https://github.com/jerahsiegal-source/ai-implementation-skills.git
cd ai-implementation-skills
./install.sh            # Mac / Linux
.\install.ps1           # Windows PowerShell
```

The design skills must sit next to `design-kit/`, which the script handles. To copy instead of link, use `./install.sh --copy` or `.\install.ps1 -Copy`.

**Claude.ai / Claude app:** zip a skill folder and upload it under Settings, Capabilities, Skills. For design skills, put a copy of `design-kit/` inside the zip.

### Your personal layer stays private

The install script also creates `~/.ai-skills/personal/taste.md` on your computer. Put your own design taste and approved styles there. Both Claude Code and Codex read it, and it is never part of this repo. Each project's brand lives in that project's own `DESIGN.md`.

Every skill folder has a `SKILL.md` with its instructions and a short README with examples.

## Repo layout

```
skills/            one folder per skill (SKILL.md + README + any scripts or templates)
skills/design-kit/ shared rules and styles the design skills read (not a command)
install.sh / .ps1  link the skills into Claude Code and Codex
workflows/         longer how-tos and prompts that are not packaged as skills
posts/             notes and source material behind my LinkedIn posts and videos
```

## Work with me

I help teams figure out where AI actually fits, then implement it.

- **LinkedIn:** [Jerah Siegal](https://www.linkedin.com/in/jerah-siegal-ai-tech/) (I post about how I use AI, new model releases, and what is working)
- **Consulting:** Autom-AI-tion Innovations
- **Product:** Market Fit AI

If a skill helped you, a star on this repo or a comment on the related LinkedIn post means a lot.

## Contributing

Issues and pull requests are welcome. If you have improved a skill or adapted it to a new use case, open a PR and tell me what you changed and why.

## License

[MIT](LICENSE). Use these freely, including commercially. Credit is appreciated but not required.
