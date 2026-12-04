# Proof pack format

`.review/<branch>/<model>/pack.md`. Short lines, answer first. The owner should know in 5 seconds whether to look further.

```markdown
# Review: <branch or PR title>

**Verdict:** Ship | Needs you | Not ready · **Tier:** Normal | High · <date>
**Intent:** <1-2 sentences, or "inferred: ...">

## Needs you
- <only what a person must decide or look at; "Nothing" if Ship on Normal tier>

## Proofs
| Behavior | Result | Evidence |
|---|---|---|
| <user does X and sees Y> | Proven / Failed / Not run | proofs/<file>.png, proofs/<flow>.webm, `command` → output line |

## Findings
| Id | Score | Lens | Finding | Status |
|---|---|---|---|---|
| F1 | 8 | proof | Rename shows "Saved" but nothing is saved | Fixed: repro now passes (proofs/f1-after.png), test added |
| F2 | 4 | correctness | ... | Follow-up |
| F3 | 0 | security | ... | Disproved: auth check at api/projects.js:41 |

## Found, not caused
- <pre-existing problems noticed, not scored>

## Rounds
<n> rounds · lenses run: ... · fixes: <n> commits · time and tokens if known

## Owner check (optional, 2 minutes)
- <the 1-3 things worth clicking yourself on staging>
```

Rules:
- Every Proven row links evidence a tool captured in this session.
- Every Fixed row links the repro passing after the fix.
- Declined and Disproved rows give the reason in one line.
- No filler lines. If a section is empty, write "None".
