## 2. Pick the blocks

Formats are building blocks, not templates. Pick by the question the page must answer. Working examples live in [blocks/](../blocks/); open them, copy their structure, and replace the data.

| Question | Block | File |
|---|---|---|
| Where are we? (one project, short update) | Health Brief | `blocks/health-brief.html` |
| What is moving, what is stuck? (many workstreams) | Pulse Board | `blocks/pulse-board.html` |
| What did the research find? | Insight Tabs | `blocks/insight-tabs.html` |
| What do you recommend, and why? (argued write-up, comparison) | Margin Notes | `blocks/margin-notes.html` |
| How does it connect? (systems, complex workflows, multi-step updates, dependencies) | Mission Map | `blocks/mission-map.html` |
| What do you need from me? | Decision Desk | `blocks/decision-desk.html` |

- **One question:** one block.
- **A big or many-sided project:** combine. Use the [combined page](../blocks/project.html): one header, one Needs-you list, then each block as a tab. Pick only the tabs the project needs.
- **Complex workflows and systems:** lead with the Mission Map.
- **Nothing fits** (a deck, a timeline, a calendar, a funnel): invent a new block. It must reuse the family: the tokens and components in `blocks/family.css`, the icons and status words in `blocks/ui.js`, the Needs-you panel and the drawer. Decks are full-screen sections with arrow-key paging; timelines are the Pulse Board's time axis or the dated list in its Tonight card.
