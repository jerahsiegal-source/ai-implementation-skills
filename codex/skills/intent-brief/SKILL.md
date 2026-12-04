---
name: intent-brief
description: Draft a one-page INTENT.md for delegated implementation with the outcome, why, acceptance evidence, limits, and owner decisions. Use when asked to define intent, decide what done looks like, or prepare a handoff to Work Loop or a Codex Goal.
---

# Intent Brief — Codex

Capture what and why, not how. Create a contract that a different agent can execute independently, without further routine input from the owner. Be precise about outcomes, evidence and authority; leave implementation choices open. The brief must work for competing architectures, not describe your preferred solution.

## 1. Extract intent before asking

Read the user's request and any relevant project facts already available. Inspect repository context only when needed to distinguish a real requirement from an assumption. Do not launch implementation, perform an exhaustive audit or draft a technical plan.

Extract these five things:

- **Outcome:** What must exist or be true at the end?
- **Why:** Who benefits, what problem is being solved, and what should guide tradeoffs?
- **Done:** What is the complete scope, and how would the owner verify it? Translate every requested outcome, including integration and regression requirements, into a checkable item.
- **Never:** What actions or outcomes are absolutely forbidden? Preserve real constraints, not incidental preferences.
- **Stop and ask:** Which decisions require the owner because they materially change the outcome, risk, authorization or cost? Everything else is delegated.

Ask only questions that materially change the contract. Use Codex's available user-input tool or ask in chat. Group closely related questions and write the brief directly when the request and project context answer them.

## 2. Translate rather than transcribe

- Generalize examples into the underlying requirement; retain concrete examples when they make useful acceptance cases.
- Convert complaints into gates that would have caught the original failure. If the owner says an agent stopped after slice one, enumerate the complete scope rather than asking for the first slice alone.
- Preserve meaningful distinctions, categories, stages, segments and user journeys. Include every member of a required set or an objective way to count them.
- Treat ordinary dictation hedges as nonbinding unless uncertainty is substantive. Give precedence to later corrections.
- Infer reasonable, reversible defaults from context. Mark material assumptions in the brief and propose a default rather than stopping for trivia. Explicit delegation means decide and move forward.
- If implementation details are mentioned, identify why they matter. Keep genuine interoperability or architectural constraints; leave ordinary choices to the executor.
- Separate independent requests into separate briefs where necessary. Do not expand scope by turning adjacent ideas into commitments.

## 3. Write the contract

Write `INTENT.md` at the requested location, otherwise the active project's working folder. Keep it approximately one page; expand only if complete scope cannot be represented honestly in one page. Keep the following headings compatible with Work Loop. Use the user's terminology.

```markdown
# Intent: <short name>

## Outcome
<observable final state, one or two sentences>

## Why
<reason, audience, and tradeoff guidance>

## Who uses it (only when applicable)
- <user> wants to <task>; done when <observable result>

## Done when (all must pass)
- [ ] <complete outcome or scope item> — evidence: <specific check and expected result>
- [ ] <integration or end-to-end outcome> — evidence: <check>
- [ ] <no-regression requirement, where relevant> — evidence: <check>

Partial implementation, a plan, a progress report and a proposed next step are not completion.

## Never
- <hard limit; write None specified if there are no additional owner limits>

## Stop and ask before
- <material owner gate; write None beyond existing authorization if none applies>

## Yours to decide
Implementation approach, architecture within the stated constraints, tools, sequencing,
reversible defaults and tradeoffs that serve the Why. Decide, record material assumptions,
and continue. Routine technical choices do not require owner approval.
```

If a default would materially affect risk, money or the intended result, ask about it before finalizing. Do not invent budgets, access, credentials or authorization. Owner-delegated choices never override the actual environment's permission policies.

## 4. Make the Done items executable

- Each item must describe a result, not merely an activity. Name a concrete artifact, observed behavior, command and expected output, metric threshold, or specific judgment rubric.
- Cover the entire authorized scope. Include integration when independent slices must work together. A partial result cannot satisfy a full-scope item.
- For existing systems, protect important working behavior with a regression check. For user-facing changes, prove the real journey and resulting data, not just a successful response or mocked test.
- For aesthetic work, name the selected design direction and observable quality requirements. If owner taste is a genuine gate, mark it explicitly; do not choose a style by accident during execution.
- Prefer checks the agent can run independently. Use owner review only for genuinely subjective or inaccessible evidence. Distinguish final owner review of a finished branch from an approval needed to continue work.
- Do not require a particular test framework or implementation unless it is a real project constraint. The executor may select the verification method where no specific method is required; it may not weaken the expected result.

Before handoff, audit the brief against the original request: every material outcome is represented, no accidental implementation mandate exists, and each required gate can fail if the result is incomplete. Fix gaps before presenting it.

## 5. Confirm and hand off

Summarize the outcome, full scope and real owner gates in two or three lines. If the request ends at brief creation, deliver the file for review. If execution was already authorized and the contract is clear, proceed under that authorization.

For confirmed, substantial delegated work, provide the exact Codex invocation (substitute the real brief path):

```text
/goal Use $work-loop to execute the approved ./INTENT.md. Deliver every required outcome with real verification, integration checks, resolved material review findings and loop/handoff.md. Choose the implementation autonomously within the brief. Keep working on actionable items; intermediate milestones and reports are not completion. Complete the Goal only when all required conditions pass. Stop incomplete only at a genuine authorization gate, verified blocker, meaningful-progress stall, interruption or budget limit, and report the remaining work without marking the Goal complete.
```

Use native Goal controls only when the user explicitly requests a Goal and the current surface supports it. Otherwise invoke or hand off to `$work-loop` according to the requested scope. Report activation only after the runtime confirms it.

After confirmation, preserve the original skill's short clarity feedback: mark Outcome, Why, Done, Never and Stop and ask as clear/inferred/defaulted; name one concrete strength and one useful improvement. Keep the feedback outside `INTENT.md`; skip it if the user requests only the artifact.
