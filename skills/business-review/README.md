# Business Review

Optional, independent assurance for consequential business work, such as investor decks, large financial commitments and complex plans. It re-runs the same acceptance contract [Business Loop](../business-loop) wrote. It recomputes the key numbers itself, opens the real file, sends parallel reviewers (numbers, evidence, feasibility, completeness, artifact, audience), has a skeptic try to disprove each finding, scores them 0–10 and fixes everything at 5 or above. Use `/business-review report` to find problems without changing anything.

Routine work goes straight from Business Loop. Use this when an escaped mistake would be expensive.

Install: `~/.claude/skills/business-review/` (Claude Code), `~/.agents/skills/business-review/` (Codex). It needs `business-loop` installed alongside it for the scripts and scoring guide.

---
Built by [Jerah Siegal](https://www.linkedin.com/in/jerah-siegal-ai-tech/) · MIT License
