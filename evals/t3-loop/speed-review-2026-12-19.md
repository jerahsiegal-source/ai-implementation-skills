# T3 Loop speed review, 2026-12-19

Two real runs, measured from T3's database, git, GitHub and the Windows event log by Opus 5.5, with a separate analysis by GPT-6.3 Astra (high, priority tier). Minutes are measured unless marked estimated. The version reviewed is in [previous-2026-12-17](previous-2026-12-17/SKILL-before.md).

The web app run used `work-loop` with typed-in overrides for the same team. The desktop app run (a Python to Rust migration) used `t3-loop`.

## Where the time went

| Web app (745 min) | Min |
|---|---:|
| Setup | 13 |
| Build and merge | 61 |
| Full test suites, nothing else running | 38 |
| **Waiting for spending approval** | **122** |
| Staging tests and the full paid run | 85 |
| **PC suspended: lid closed** | **120** |
| Judging quality, evidence | 49 |
| Two review rounds, fixes, PR | 24 |
| **Waiting for a decision on the quality rule** | **113** |
| **Second paid run and judging** | **120** |

| Desktop app (1,072 min to handoff) | Min |
|---|---:|
| Setup | 16 |
| Build, six waves one after another | 418 |
| **Benchmarks on code that review then changed, including waits and 56 min suspended** | **241** |
| Review round 1, audit, fixes | 90 |
| **Final benchmarks, with repeats and harness faults** | **237** |
| Final checks, rounds 2 and 3, handoff | 70 |

The Rust PR was opened 17.6 hours after handoff, when the owner said to. Windows CI then failed two tests that had passed locally.

## What worked

- Opus leading and Astra building. Web app builders took 4 to 12 minutes each.
- Review found serious bugs. In Rust, Opus found five: a summary that froze the app for up to 2 minutes, a failed save that closed the app, speech lost when the microphone failed, calendars that stopped loading, and a missing fallback file. Gemini confirmed several and found others.
- Review was cheap: 6 of 745 minutes for round 1 on the web app, and 24 of 1,072 on Rust, most of it start-up trouble.
- Terra found weak evidence, not code bugs. Its two attempts at the Rust code in round 2 were never finished.

## What went wrong

| Problem | Evidence |
|---|---|
| Slow proof ran before review | 241 min of Rust benchmarking, then review changed the audio and cleanup code |
| Foreseeable questions came late | 235 min of owner waits on the web app |
| PR and CI came last | Both PRs had red checks at the end. An account problem stopped CI in one; two Windows tests failed in the other |
| Builders graded themselves | 131 of 438 "passed" Rust rows were wrong |
| Builders were handed "everything left" | app3, app4 and app5 took 239 min and 128M tokens. app3 left 72 processes holding about 9 GB |
| Evidence was committed | 994,891 of 1,027,140 added lines in the Rust PR |
| Separate checkouts for reviewers | Two Opus starts failed on Rust. Web app reviewers shared one checkout with no trouble |

Tokens, mostly re-read context: 170M for the web app and 412M for the desktop app. Rust builders used 305M of that.

A faster model tier would not help much. Astra's builders spent 596 of 698 minutes running commands, so only about 15% was model time.

## Expected gain (estimated, not yet tested)

| | Before | After | Saved |
|---|---:|---:|---:|
| Web app type | 745 | about 225 to 345 | 54% to 70% |
| Desktop migration type | 1,072 | about 650 to 800 | 25% to 40% |

- **Web app:** removes 235 min of owner waits and 120 min suspended, overlaps about 45 min of suites and judging, and may avoid the 120 min second run.
- **Desktop app:** moves benchmarking after review (150 to 200 min), splits the last builders and stops regrading (60 to 120), and caps benchmark repeats and harness faults (60 to 100).
- Astra's own estimate for desktop-type work is lower, 15% to 30%.
- Not counted: the 17.6 hours the Rust PR waited to be opened.

## Second opinion on the new version

Astra reviewed the first draft and raised 12 points. All were worked in, including: update from base and pass CI before slow proof, check every row of a list instead of a sample, never call it ready with a review missing, and cancel a stuck agent before replacing it.

The two analyses differed on one fact. Astra put the 120-minute stall down to a network failure; the Windows event log shows the lid was closed and the PC hibernated.

## Later the same day: Gemini Helium

Google released Gemini Helium on 2026-12-18 as the successor to Gemini 4 Hydrogen, so it takes over the Gemini review role. Both models answered a live test through T3. The results above are Hydrogen's; Helium has not reviewed a real run yet.

## How to check it

Run the new version on one real brief, then compare minutes per phase, tokens, and whether CI was green at handoff. LoopLab currently skips forked threads, so neither of these runs appears in it.
