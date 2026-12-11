# Shared review standards

## Evidence and materiality

Read the complete approved intent and verify its identity before reviewing; missing or mismatched intent prevents approval. Review the identified artifact state against that contract, not the orchestrator's confidence or the advisor's authority. Independently challenge whether the tests/proofs actually demonstrate its requirements. State identity includes the contract and deliverables: commit plus dirty/untracked-content digest, immutable snapshot, or an equivalent reproducible identity. Both initial reviews use the same state. Do not change reviewed inputs while reviews run; unexpected edits invalidate affected results.

A material finding affects acceptance, correctness, integration, security, data integrity or intended user outcomes. Missing required proof blocks completion. Preferences and unrelated improvements are not material. Mark hypotheses as unverified, with the smallest check that would settle them.

Both reviewers rate each required correction **low**, **medium** or **high**: low is local and understood with straightforward proof; medium involves uncertainty, interacting components or a significant tradeoff; high involves systemic, architectural or high-consequence uncertainty. Rate the correction's uncertainty and consequences, not defect severity or diff size. Give a brief justification and the highest remaining material correction rating for routing; say no correction is needed when none remains.

## Discovery helpers

Reviewer assignments explicitly authorize one level of economical discovery helpers from their designated model sets. Give each helper a bounded question, relevant paths, reviewed-state identity, read-only authority and a stopping condition. Helpers return concise evidence with file/line or source links, search coverage, observed checks and uncertainties; they do not implement, score, issue approvals or delegate further. Parallelize only distinct useful questions, and stop or cancel redundant searches.

Keep the two review teams independent. Reuse the artifact/evidence index and each team's prior discovery where still valid; inspect changes and affected dependencies on re-review. Helpers gather information; the premium reviewer weighs it, verifies decisive claims against primary artifacts and owns the final report. Missing helper access is a reported constraint, not permission for an unannounced premium codebase sweep. Complete or cancel helper work before returning the review.

## Score and report

Use one overall score per review: **10** means no identified gap; **9.5–9.9** means complete, verified and without material defects, with at most nonmaterial improvements; **below 9.5** identifies specific remaining gaps. Scores summarize evidence; they do not replace acceptance checks.

Return a compact report containing:

- Role, reviewed-state identity and scope.
- Every acceptance item: met, unmet, unverifiable or outside this re-review's scope, with evidence pointers. A previously verified item may be carried forward only when its scope and dependencies are demonstrably unaffected.
- Findings: stable ID, materiality, affected criterion/location, impact, observed evidence or reproduction, correction complexity and verification needed.
- Checks actually performed, helper task/model IDs and evidence used, the reviewer's decisive validations, limitations, overall score and concrete gaps supporting it. Explicitly say when there are no findings or limitations.

An incomplete report or a passing score contradicted by a material finding or missing required proof is not an approval. Treat the contradiction and gap as unresolved findings: resolve missing evidence or report defects before independent re-review of affected scope within the remaining allowance. The orchestrator cannot edit a reviewer's score. Unresolved material disputes remain open until evidence settles them or an owner decision is needed.

## Accounting and re-review

The main skill defines the total review cap. Count each strategic or technical review dispatch separately, including re-reviews, failed, cancelled and malformed attempts. Reserve each slot durably before dispatch, attach its task ID immediately, and never reset counts after compaction or a contract revision. Track discovery-helper calls, models and available usage separately; they do not consume premium review slots or supply approvals. Opus strategy/remediation calls are tracked separately and cannot substitute for a required review.

Reserve two slots for the initial parallel pair; with fewer available, stop incomplete. Re-review only affected scopes with fresh delegates, reserving one slot per reviewer needed. If remaining allowance cannot cover required re-reviews, stop incomplete. Process a final allowed result before deciding whether success is achieved; the cap forbids further dispatch, not successful delivery on that result.

An approval remains applicable only while its reviewed scope and dependencies are unchanged. A contract change requires strategy re-verification and invalidates affected evidence and reviews. When impact is uncertain, invalidate both reviews. State/log updates alone do not invalidate artifact reviews. Do not buy another score for unchanged work or pursue unrelated improvements.
