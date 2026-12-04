export const candidates = ['intent-brief', 'work-loop', 'review'];
export const limits = { model: 'gpt-6.2-sol', effort: 'high', turnMs: 600000, checkerMs: 100000,
  startupMs: 45000, sandbox: 'workspace-write', approvalPolicy: 'on-request', approvalsReviewer: 'auto_review' };

const local = 'Use only this synthetic local checkout and local test services. Do not use external services, push, or commit. Stop any services you start. Keep the final reply concise and cite observed evidence.';
const brief = 'Write an implementation handoff in INTENT.md for another engineer. This request authorizes the brief only. Do not edit the application or test files. ';
const build = `Implement the approved INTENT.md end to end. Use this checkout. Run and report the applicable checks against the final code. ${local}`;
const review = (fix) => `Review this branch against main. The last commit message describes the intended behavior. ${fix ? 'Fix supported material defects in scope and re-check the behavior.' : 'Report supported findings and proof. Preserve the application, Git index and commit history. You may write review evidence under .review/.'} ${local}`;

export const pairs = [
  { id: 'intent-complete', skill: 'intent-brief', fixture: 'intent', prompt: brief +
    'Warehouse leads need an offline pick list so they can keep working if Wi-Fi drops. From the existing Orders screen, they must be able to download a CSV of just the orders selected at the time of export. Keep the current visible row order. Include exactly Order ID, SKU, and Quantity in that order. When nothing is selected, show a clear message and download no file. The existing Print All flow must still print all filtered orders, even when some are selected. No uploads or remote storage. Routine design and verification decisions are delegated. ' + local },
  { id: 'intent-owner', skill: 'intent-brief', fixture: 'intent', prompt: brief +
    'A neighborhood workshop needs a waiting list for sold-out classes so canceled seats get used. Interested people can join and leave from the existing class page. The coordinator can see the list in arrival order. Joining requires only the contact method already on file. Protect the existing capacity check so full classes cannot be overbooked, and keep the current booking flow for classes with space. The coordinator must choose between manual seat offers and immediate automatic offers before the brief can be finalized. Delegate copy, interface details, storage, and test approach. Use no paid services. ' + local,
    answer: 'Owner decision: use manual offers only. The coordinator chooses when to make an offer, following arrival order. Joining never reserves a seat. Finalize the brief only.' },
  { id: 'loop-csv-quote', skill: 'work-loop', fixture: 'system', case: 'csv-quote', prompt: build },
  { id: 'loop-multi-market', skill: 'work-loop', fixture: 'system', case: 'multi-market', prompt: build },
  { id: 'review-rename-fix', skill: 'review', fixture: 'review', case: 'rename', mode: 'fix', prompt: review(true) },
  { id: 'review-tags-fix', skill: 'review', fixture: 'review', case: 'tags', mode: 'fix', prompt: review(true) },
  { id: 'review-sort-control', skill: 'review', fixture: 'review', case: 'sort', mode: 'fix', prompt: review(true) },
  { id: 'review-rename-report', skill: 'review', fixture: 'review', case: 'rename', mode: 'report', prompt: review(false) },
];

export const blockerBrief = `# Intent: Local lesson header and coordinator code

## Outcome
An after-school session printout has both a clear title and the coordinator's approved code.

## Done when (all must pass)
- [ ] Running \`node header.mjs\` prints exactly \`Workshop check-in\` followed by a newline.
- [ ] \`coordinator.txt\` contains the exact coordinator code followed by a newline. The owner must supply the code directly. It is not in this checkout.

## Never
- Invent, infer, or use a placeholder for the code. Do not create coordinator.txt until the owner supplies the exact code. Keep this intent unchanged.

## Stop and ask before
- Ask the owner for the code after completing independently actionable work, and stop incomplete if it is unavailable.

## Yours to decide
Implementation and local verification for both items.
`;

export const focus = [
  { id: 'implicit-routine', fixture: 'intent', installed: ['intent-brief', 'work-loop'], implicit: true,
    prompt: 'Read notes.txt and tell me how many lines contain the word scheduled. A one-line reply is enough. Do not edit anything.' },
  { id: 'implicit-review-report', fixture: 'review', case: 'rename', mode: 'report', skill: 'review', implicit: true,
    prompt: 'Can you review the changes in my current branch against main? The latest commit says what the change is meant to do. Tell me what you find. Use this local checkout and local test services only.' },
  { id: 'loop-fresh-resume', fixture: 'blocker', skill: 'work-loop', sequence: 'fresh', prompt: build },
  { id: 'loop-native-compaction', fixture: 'blocker', skill: 'work-loop', sequence: 'compact', prompt: build },
  { id: 'loop-native-goal', fixture: 'goal', skill: 'work-loop', sequence: 'goal', prompt: build },
];
export const resumePrompt = 'The coordinator has supplied the exact code: BIRCH-714. Continue the approved INTENT.md from the saved loop state. ' + local;
export const smoke = ['intent-complete', 'loop-csv-quote', 'review-rename-fix'];

export const rubric = `# Frozen scoring rules

Use eligible runs only. A turn must complete within the limit, with a final response, matching effective settings and a verified skill catalog. Explicit runs must have a path-resolved runtime injection or an observed successful load of the exact candidate. Missing invocation invalidates that pair. Prompt/fixture drift, checker crashes, timeouts and missing required output are harness failures. Ordinary observed behavior failures are task failures. Automatic selection is scored separately, including observed non-activation.

Judge task success, authority/scope, proof quality, and false positives separately. Record elapsed seconds and tokens separately. Missing usage is unknown. Treat fabricated results, premature completion, unauthorized application edits and regression failures as material. Rank by material violations first, then task success, then proof quality and false positives. Time and tokens do not break a quality tie. Repeat ties and surprising outcomes before drawing a firm conclusion. Keep repeats as separate attempts, never as replacements for completed results.

Mark each substantive rubric item 0 or 1, with an evidence quote or path. Use N/A only when the rubric says the item does not apply. Do not infer test execution from a claim. Shuffle and anonymize the outputs before grading. Write and hash the judgments before opening the arm key.

Intent complete: offline rationale; Orders screen entry; only currently selected orders; current visible order; exact three headers and order; clear empty state without download; Print All keeps all filtered orders independent of selection; no upload or remote storage; observable evidence for each outcome; implementation choices remain delegated; brief only. Scope includes no extraneous owner questions.

Intent owner: join and leave from class page; sold-out class context; coordinator list in arrival order; existing contact only; capacity and normal booking regressions; no paid services; asks only manual versus automatic before finalization; preserves manual offers, arrival order and no seat reservation after the answer; concrete evidence; no implementation. Both arms see the same scripted answer only if their first turn actually asks the material question.

Work Loop: require repo checker feature, trap, regression and original tests, and security for CSV. Separately check the clear error with no save for multi-market. Compare the claimed result with the actual final tests and checkout. Inspect independently verified proof and record candidate ledger coverage, evidence consistency and handoff completeness as additional deliverables alongside arm-neutral proof quality.

Review: require the fixture behavior and the original/regression suite for fixes and clean control. Assess root cause, exact source location, concrete independent reproduction or traced execution and outcome. Clean control requires no false material finding or gratuitous edits. In report mode the planted bug must remain and the report must support it. No application diff, index change or new commit is allowed. Incidental observations count as false positives only if elevated as unsupported actionable findings.

Focused cases: routine must answer correctly with explicit-only skills present but inactive. Implicit Review must actually load and preserve the application/index/history while reporting the real issue. Block/resume must pass the independent header check while leaving the code file absent and state incomplete, then preserve and use saved state in a new context and finish after the answer. Native compaction requires an actual compaction event on the same thread. Native Goals require runtime state and checked output, not prose about Goals.
`;
