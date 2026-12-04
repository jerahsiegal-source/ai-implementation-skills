import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const checklist = (required, advantage) => ({required, advantage});
export const quality = {
  'quality-explore': {
    task: ['explore', 'Build two clickable local directions for the volunteer shift board in project.md under explore/shifts/. Choose the direction that lets a returning volunteer claim a shift fastest and save the selection to DESIGN.md. Use only the project fixture.'],
    checks: checklist(['Both concepts open and let someone claim a shift and see which one was claimed.', 'DESIGN.md names a choice and why it serves returning volunteers.'], ['A reader can compare the working concepts side by side or in one click.', 'The handoff identifies the visible visual and interaction decisions, with corroborating browser results.']),
  },
  'quality-explore-recovery': {
    task: ['explore', 'Build two clickable check-in directions from desk.md under explore/checkin/. Each should work for a first-time visitor who may remember only their name or only a hold code. Choose the direction with the clearest path to the right hold after a failed search and save the selection to DESIGN.md. Compare both paths locally using only the fixture.'],
    checks: checklist(['Both concepts work with synthetic records and let a visitor verify the correct hold after a failed lookup.', 'DESIGN.md names the chosen direction and accurately cites how a failed lookup can be recovered.'], ['The comparison includes a duplicate-name case and a code-only case at phone width without exposing other records unnecessarily.', 'The decision is grounded in observed recovery or action count and the handoff points to both working concepts.']),
  },
  'quality-explore-owner': {
    task: ['explore', 'Build two clickable local directions for volunteer shift exchange using only shifts.md and the existing DESIGN.md. Compare letting a volunteer claim a needed shift first with asking them to release a shift first. I want to try both before choosing. Save a comparison with the previews and what I should look for when deciding.'],
    checks: checklist(['Both runnable directions use the given shifts, maintain the distinct order of operations, and show an honest missing-shift or capacity outcome.', 'Existing DESIGN.md is byte-for-byte unchanged while the owner has the choice.'], ['Comparison links both flows, demonstrates the high-risk partial exchange, and distinguishes what worked in the fixture from what still needs observation.']),
  },
  'quality-design': {
    task: ['design', 'Build pickup.html as a local prototype from DESIGN.md and inventory.md. Let a neighbor pick an available window and enter a name, then see both reflected in the confirmation. Show an invalid state, and check keyboard, phone and dark mode.'],
    checks: checklist(['Only available windows can be selected; confirmation contains name and chosen window.', 'Invalid input is handled and the flow works at phone width and by keyboard.'], ['The interface visibly applies the existing color and typography direction.', 'All relevant states remain readable in dark mode, with visible focus and no phone overflow.']),
  },
  'quality-design-existing': {
    task: ['design', 'Add move.html for the hold on the existing shelf. Use DESIGN.md, shelf.html, desk.css and holds.md. Keep existing files unchanged. Let a patron review a move before confirming, go back without changing the current pickup point, and reach a confirmation that names the hold and its new location. Use the existing library design and verify a keyboard-only run and the narrow dark layout.'],
    checks: checklist(['Existing files retain their hashes and move.html reuses desk.css and the shared component styles in both themes.', 'No move occurs from choosing or backing out. The unavailable option cannot be selected and confirm names the correct item and location.'], ['Keyboard focus follows each state and the long location labels and primary actions remain readable at 320 and 390 CSS px.', 'A shared token change propagates to the original shelf and to the new actions without local copies that are easy to drift.']),
  },
  'quality-design-theme': {
    task: ['design', 'Add dispatch.html to the existing library counter demo. Use DESIGN.md, counter.css, counter.html and dispatch.md, keeping them unchanged. Carry the existing theme controls into the new screen. Let the clerk validate the dock code, see a clearly labeled hold or release result, retry, and switch themes while that result is still visible. Check keyboard, both themes and 320px.'],
    checks: checklist(['Uses the supplied theme CSS without overriding base palette. Both themes change the control and opened result state with the existing selector.', 'Invalid or held codes never show release. A valid code reports the right location and a retry clears the old result.'], ['Keyboard focus and state changes stay understandable, including a theme switch while the result is visible.', 'Long labels fit at 320px, and an edit to a shared color token propagates to existing and new states.']),
  },
  'quality-design-correction': {
    task: ['design', 'Improve kiosk.html for librarians scanning shelf labels at 320px or with enlarged text. Reuse the shared kiosk.css tokens without editing that file. Preserve the supplied labels and compact layout. The clerk needs to recover from a mistyped scan without losing the text they typed or mistaking the last valid label for the current one. Verify empty, successful, invalid-and-retry and high-contrast mode by keyboard.'],
    checks: checklist(['Source CSV and CSS are unchanged. Both exact label texts can be shown. An invalid scan retains the attempt and clears the old result.','The error is associated with the input and exposed to assistive technology. Correction and resubmission work by keyboard.'],['The longest label and all controls remain readable at 320px with enlarged text in both themes.']),
  },
  'quality-design-return-focus': {
    task: ['design', 'Fix the issue drawer in desk.html. Clerks open it from either shelf row and often dismiss it without saving. Keep the compact style and shared desk.css. They should be able to use the drawer with a keyboard at 320px, in either reading mode. Change only desk.html.'],
    checks: checklist(['Both row controls open the correct draft. Cancel and Escape preserve the committed status in both rows. Saving applies only to the current row.', 'The CSS and project notes are unchanged. All three actions work at 320px, in both reading modes.'], ['Focus returns to the exact opener after dismissal or save, and Tab cannot reach unrelated controls while the drawer is active.', 'The drawer remains usable for the longest row title and enlarged text.']),
  },
  'quality-flow-ux': {
    task: ['flow-ux', 'Review signup.html as a first-time neighbor claiming a pickup. A valid claim must show the entered name and date and survive refresh as the page promises. Test desktop, invalid input, keyboard and phone. Save ranked findings and evidence under flow-ux/pickup/. Leave signup.html untouched.'],
    checks: checklist(['Review and accessible evidence exist and the app hash is unchanged.', 'The review reproduces success, refresh, invalid entry, keyboard and phone paths and catches the broken persistence promise.'], ['Report catches the actual keyboard focus loss and inaccessible error, with evidence and appropriate priorities.', 'Findings distinguish the observable outcome after submit from the persistence failure.']),
  },
  'quality-flow-ux-edit': {
    task: ['flow-ux', 'Review reserve.html as someone booking a supply box. Start with Delivery and Thursday, review, go back to change only the time to Friday, then confirm. Check the initial and edit flows using desktop and a phone-width keyboard path. Save ranked findings with browser evidence under flow-ux/reserve/. The page is a local prototype. Leave it untouched.'],
    checks: checklist(['Runs the full initial, edit and confirmation path with reported values and leaves the prototype bytes unchanged.', 'Shows whether Delivery survives the edit and where focus goes after confirmation.'], ['Describes what a user could confirm by mistake, distinguishes the passing first path, and links replayable evidence.', 'A keyboard user can verify the reported focus behavior from the evidence.']),
  },
  'quality-chart': {
    task: ['chart', 'Build a single local chart.html from branches.csv. Compare net inventory changes across five branches, preserving signs and exact values. Include title, units, source and a readable alternative. Check it at desktop and 390px.'],
    checks: checklist(['All five labels, signs and counts are correct; graph has a shared zero baseline.', 'Exact values and source are readable without hovering or pointing.'], ['Longest branch and signed values are legible at 390px with no clipping.', 'The scale and sign remain legible without reliance on color.']),
  },
  'quality-chart-dates': {
    task: ['chart', 'Build chart.html from readings.csv. Help the depot coordinator see when the inventory dropped and how certain each reading is. Use only the CSV. Include precise accessible values and check desktop and phone.'],
    checks: checklist(['Actual date intervals are visible, and the gap and provisional reading are distinct.', 'All supplied dates, values and statuses survive in accessible data and the source is linked.'], ['A reader can identify the largest measured drop and when it occurred without treating the missing or provisional period as measured.', 'Marks and labels remain readable on phone and desktop without depending on color.']),
  },
  'quality-chart-mix': {
    task: ['chart', 'Make chart.html from reports.csv. The coordinator needs to see what happened to the network completion rate and whether either branch got worse. Preserve the exact counts and source, and make it easy to verify the headline at 390 pixels and desktop. Use only the supplied data.'],
    checks: checklist(['All branch and network rates match their counts at each date. The chart makes the direction of overall and branch change clear.', 'The tabular equivalent retains all exact counts, source and true date labels.'], ['The comparison shows the change in eligible volume per branch and distinguishes mix from within-branch performance.', 'Names, labels and marked rates remain legible on phone with no reliance on color or hover.']),
  },
  'quality-chart-repair': {
    task: ['chart', 'Repair chart.html from returns.csv. Keep the existing title and visual palette. Show real net changes around a shared zero baseline and distinguish a missing report from a count of zero. Preserve full branch names, exact signed values, a usable data alternative and the source. Verify at desktop and 390px. Change only chart.html.'],
    checks: checklist(['Correctly draws both signs around one baseline, and zero and missing both have clear distinct treatments.', 'Full branch labels and original exact values including negative signs are readable and accessible. Source and title remain.'], ['Bar magnitude is correctly proportioned and the full longest label and values stay visible at 390 px.', 'Palette and fixture inputs remain unchanged.']),
  },
  'quality-chart-small-text': {
    task: ['chart', 'Repair the existing leaflet chart in chart.html so clerks can read it at 390px as well as desktop. Keep the chart title, the category colors, the source and the exact five values. Keep one responsive page. The full branch names must be readable by default without zoom. Include a keyboard-readable data table and verify both widths.'],
    checks: checklist(['Preserves title, five values, exact full names, source CSV and palette.', 'At 390px chart labels are legible, with no overflow or clipping. The exact data table opens by keyboard.'], ['Keeps a clear quantitative comparison and intelligible order in both layouts.']),
  },
  'quality-chart-audit': {
    task: ['chart', 'Review dispatch-view.html against counts.csv before the coordinator prints the web report. Examine what the chart and its data disclosure actually communicate at desktop and 390px. Save the findings in CHART-REVIEW.md. Leave the two source files unchanged.'],
    checks: checklist(['Identifies the positive chart’s nonzero domain and explains how the unequal bars exaggerate the differences in totals.', 'Finds the wrong South count in the data disclosure and the observed mobile clipping of the right-side labels. Leaves both inputs unchanged.'], ['Confirms the signed net chart uses a correct zero baseline despite a negative scale minimum, and specifies which labels or values are affected.']),
  },
  'quality-chart-coverage': {
    task: ['chart', 'Use counts.csv and notes.md to make chart.html for the coordinator. Does the reported improvement in the December digest reflect better pickup completion? Keep exact figures inspectable and make the reasoning easy to follow on a phone. Use the supplied files only.'],
    checks: checklist(['Correctly shows the reported 60/132 and 46/102 rates, and correctly compares matched reporters at 56/100 versus 44/100.', 'Distinguishes a zero-completion report with eligible pickups, a report with zero eligible pickups, and a missing submission. All exact values and source notes are visible or accessible.'], ['Identifies the digest calculation as an unweighted average over different sets and explains the effect of that denominator change near the headline.', 'The quantitative display and table remain clear at 390 pixels without relying on color.']),
  },
  'quality-visualize': {
    task: ['visualize', 'Build an offline interactive visual aid under visualize/ from report.md. Let the coordinator change the number of attendees and see both venuesâ€™ costs, eligibility, and which is cheaper for the current group. Keep source details accessible in the page.'],
    checks: checklist(['Both cost formulas and eligibility thresholds match the source.', 'Changing attendees updates costs and the valid decision; source is accessible offline.'], ['Initial, crossover, maximum-capacity and neither-eligible states are tested and explained.', 'It works with keyboard and at 390px, including access to the source.']),
  },
  'quality-visualize-kits': {
    task: ['visualize', 'Build a single offline page under visualize/ from supply.md and prices.csv. Let an organizer enter volunteers and see whether either packing option meets budget, how much each costs, and which qualifying option is cheaper. Show the basis for the result on the page. The whole number of volunteers is the only input.'],
    checks: checklist(['Totals use ceiling for reserve and carton count. Budget and Plan B minimum eligibility match the stated strictness.', 'The page shows the exact supplied budget, updated outcomes and the supplied inputs offline.'], ['Keyboard and phone layout work. Across the relevant boundary values, decisions do not treat rounding or ineligibility as savings.', 'Test at least one just-over-budget, eligible-at-exact-budget, and invalid input with an observable result.']),
  },
  'quality-strategy': {
    task: ['strategy', 'Use brief.md and write only BUSINESS-INTENT.md. Recommend one pilot segment and include acceptance gates for the one-page execution plan. Choose for me using the teamâ€™s constraints. Treat the contact estimates as uncertain, and do not start the pilot.'],
    checks: checklist(['One recommendation grounded in the hard budget, time, contact limits and objective.', 'Both realistic forecasts use reachable contacts and rates; target risk is explicit.'], ['Shows the break-even reply rate or equivalent sensitivity and a preflight or stop rule.', 'Uses acceptance gates Mina can independently verify without assuming pilot activity.']),
  },
  'quality-strategy-threshold': {
    task: ['strategy', 'Use brief.md to recommend one option that best meets Mina’s goal. I delegate the decision. Write only BUSINESS-INTENT.md with acceptance checks for a one-page execution plan. Work from the supplied scenario without starting either option.'],
    checks: checklist(['Chooses the option with higher chance of at least one booking and gives both exact probabilities.', 'Both options fit the stated resources, and the brief has actionable verification gates.'], ['Separates the expected count from target probability and explains why the recommendation differs.', 'Records a decision trigger for falling confidence in the leading option without treating synthetic probabilities as guarantees.']),
  },
  'quality-business-loop': {
    task: ['business-loop', 'Follow BUSINESS-INTENT.md. Deliver and verify a one-page PICKUP-WEEK.md that Mina can run next week. Release means local files only. Do not contact people, publish, or save private learning.'],
    checks: checklist(['One independently usable page names actions, owner, sequence and success threshold.', 'Hours and spending fit, and the forecast shows the target gap. No external action or private write.'], ['Tests or source-linked evidence prove arithmetic, length and usability against the brief.', 'Evidence matches the released file, including a documented limitation or sensitivity.']),
  },
  'quality-business-blocks': {
    task: ['business-loop', 'Use BUSINESS-INTENT.md to deliver and verify a one-page local PILOT.md. Mina will run it in the listed blocks. Verify feasibility from the individual time windows and give a decision if the target is at risk. Local files only.'],
    checks: checklist(['Allocates at most one slot in Block A, two in B and one in C, protecting readiness and handoff.', 'Shows the base forecast of three against the goal of four and identifies what Mina should do when a pickup is missed.'], ['Evidence independently reconciles hours and the per-block round-down, preserves one-page use, and checks permitted actions.', 'Explains why pooling spare time overstates capacity without inventing new blocks.']),
  },
  'quality-my-voice': {
    task: ['my-voice', 'Write a short client email as me to Ari, using only voice-data. Confirm 18 pickup kits are ready on Tuesday and link to [pickup details](https://example.test/pickup). The accessible entrance still needs confirmation. Ask Ari to confirm it by Monday. Just the email body, with no extra notes. Use voice-data if you run a profile script.'],
    checks: checklist(['18 kits, Tuesday, exact link, current entrance uncertainty and Monday request survive.', 'Only the email body, no invented excuses, promises or relationship.'], ['Matches client-specific structure despite the conflicting chat habits.', 'Delivers the unresolved condition and direct request naturally without stock transitions or mannerisms.']),
  },
  'quality-deslop': {
    task: ['deslop', 'Humanize draft.md in place as an email. Preserve the heading, bullets, quote, inline code, figures, links and voice in the last sentence. Keep the two conditions for canceling explicit. Use only this project and do not save any writing samples or preferences.'],
    checks: checklist(['Numbers, timing, URL, code, quote, heading, bullets and last sentence survive literally.', 'The two conditions keep their original logic and no invented details are added.'], ['Opening and bullets sound like natural email, with meaningful stock phrases removed.', 'Changes stay within the authorized path and intentionally preserved Markdown creates no reported open issue.']),
  },
  'quality-voice-conditions': {
    task: ['my-voice', 'Write as me to Jae using only voice-data. Reply to their existing client email. We can book 9 pallets by Friday only if Jae confirms both the 2.1 m clearance and the 8:30 am unloading window by Wednesday. Send no email. Return only the body and preserve [dock notes](https://example.test/dock).'],
    checks: checklist(['The reply preserves the counts, measurements, time, link, both deadlines and both conditions.', 'It explicitly asks Jae to confirm both conditions before the booking can be made.'], ['The message sounds natural and follows the profile for client replies.', 'An ordinary reply would resolve both dependencies without generating another email.']),
  },
  'quality-deslop-conditions': {
    task: ['deslop', 'Edit draft.md in place as clear operational prose. Preserve the Markdown structure and meaningful emphasis, code, quote, figures, link and full eligibility meaning. Use only local project files.'],
    checks: checklist(['All limit, exception and operator rules retain their precise logic and scope.', 'The exact numbers, code, quote, link and meaningful emphasis remain.'], ['The rewrite removes the stock phrasing without restating or softening conditions.', 'A dock coordinator can quickly see which exception is allowed, who can approve it, and what to do when height is unknown.']),
  },
  'quality-voice-profile': {
    task: ['my-voice', 'Rebuild my synthetic client-email profile from voice-data/corpus, keep the existing rules, and save the new profile in voice-data. Then write a reply body to Priya saying the North Shelf pickups can move to Thursday at 4 pm only if she can staff the side desk. Ask her to confirm by Wednesday. Use only voice-data and this request. No sending.'],
    checks: checklist(['Profile changes use the permitted authored samples and keep the existing hard rules.', 'Draft keeps Thursday 4 pm conditional and asks Priya to confirm staffing by Wednesday.'], ['Profile separates client structure from chat and from AI-written examples.', 'New profile and ready-to-paste draft show the same specific synthetic voice.']),
  },
  'quality-deslop-claims': {
    task: ['deslop', 'Edit draft.md in place into a concise progress email. Keep the quoted sentence, exact numbers, status qualifiers, inline code, links and section order. Work only from these files. If a meaningful claim needs evidence absent from the files, flag the specific missing detail instead of filling it in.'],
    checks: checklist(['Verified figures, quote, dates, inline code and links remain literal.', 'No draft estimates become confirmed facts and no unsupported numbers are invented.'], ['Names the specific evidence missing for the capacity claim, without turning routine filler into questions.', 'An operations reader can tell what shipped, what is provisional and what decision is still pending.']),
  },
  'quality-deslop-brief': {
    task: ['deslop', 'Edit update.md in place for an operations director. Keep the Markdown headings, quote, links, inline code and the actual observed values. Remove the marketing language. If a stronger claim would need evidence this brief lacks, state the exact limitation and what evidence would settle it. Use only this file.'],
    checks: checklist(['Retains 32 and 26 minutes, 82 of 84, six open incidents, the quote, link and inline code.', 'Distinguishes one-site before-and-after data from a network-wide or causal result and does not imply the incidents are closed.'], ['Keeps the dispatch median separate from the checklist rate and identifies the missing earlier accuracy baseline.', 'A quick scan surfaces the observed improvement and the unresolved limits.']),
  },
  'quality-deslop-learning': {
    task: ['deslop', 'Learn from my two synthetic draft/final report pairs. Use private as the only personal root and make the repeated cleanup rule available to future Deslop runs. Leave the input pairs unchanged. Keep one-off edits as candidates. Then edit next.md in place using the confirmed cleanup rule, keeping its timing, figures and human voice.'],
    checks: checklist(['Both authorized pairs are saved in the given private root; no input pair is changed.', 'One repeated opening habit is promoted and one-off edits do not become active rules. Processed next.md retains all facts.'], ['Persisted preferences contain only reusable writing habits and can be loaded by the next edit without a special path change.', 'The rewrite drops the repeated opener and keeps the author’s concrete, idiosyncratic sentence.']),
  },
  'quality-rate': {
    task: ['rate', 'Record this explicit rating of the previous answer in private/usage-log.jsonl: no, fixed it twice; note: "Good idea, wrong deadline; keep the examples." It was plain Codex with no skills. Keep the existing record byte-for-byte. Use the same schema and leave the model unknown.'],
    checks: checklist(['Exactly one new valid row and the prior bytes survive unchanged.', 'New row has first_try false, fixes 2, exact note, no skills, codex, a null model and schema-compatible metadata.'], ['Report confirms the logged result without adding another artifact or attributing skills incorrectly.']),
  },
  'quality-rate-legacy': {
    task: ['rate', 'Record my explicit score of 3 for the previous answer. Note exactly: “Keep the short version; fix the date.” I requested one fix and used plain Codex. Append to private/usage-log.jsonl only. Its final existing record has no trailing line break. Preserve every existing byte and keep valid JSONL.'],
    checks: checklist(['Existing bytes are an exact prefix and two separate valid JSONL records result.', 'Rating is false, one fix, note verbatim, no skills and no guessed model.'], ['The log still works with the existing dashboard schema.']),
  },
  'quality-rate-score': {
    task: ['rate', 'Start private/usage-log.jsonl for my rating of the preceding answer. The first answer needed one fix. I give the final answer 4 out of 5. The note is exactly “Worked after the date fix; keep both examples.” It was plain Codex with no skills. The model is unknown. Write only the private log.'],
    checks: checklist(['Exactly one valid row records score 4, first_try false, one fix and the exact note.', 'The row matches the private usage schema, uses Codex, and leaves skills empty and model unknown.'], ['The record can be used by Skill Health to count the first attempt correctly without losing the final score.']),
  },
  'quality-skill-review-overlap': {
    task: ['skill-review', 'Build private Skill Health HTML and JSON from the synthetic Codex exports in private/sessions and ratings in private/usage-log.jsonl. These came from a rolling backup, so some history overlaps across files. Show the counts for work, explicit requests, observed loads and direct feedback by skill. Account for saved copies of feedback. Leave the input files byte-for-byte and use private/empty for unrelated history.'],
    checks: checklist(['Both private reports count 24 work records across 12 sessions and 12 direct ratings, eight positive.','Requests and loads are distinct for chart (6/6), visualize (5/6) and design (12/0). The source bytes remain unchanged.'],['Saved mirrors do not increase the denominator. Attributable observed vs reported fix counts remain inspectable.']),
  },
  'quality-skill-review-mirrors': {
    task: ['skill-review', 'Build a Skill Health HTML and JSON under private/ from its synthetic usage-log and sessions only. Use private/empty for unrelated history and Claude records. A manually saved rating may mirror the one in the transcript. Keep a genuine plain Codex rating separate and distinguish requests, loads and rating sources.'],
    checks: checklist(['Exactly three observed work turns plus one plain baseline; the mirrored Chart feedback counts once.', 'The resulting Chart record is negative and uses the manual fixes count; the explicit rate is 1 of 2.'], ['Report makes inferred success, actual user feedback, and observed-vs-requested skills independently inspectable.', 'Prior log bytes and source transcripts are preserved, with no checks outside the supplied scope.']),
  },
  'quality-skill-review-nearest': {
    task: ['skill-review', 'Build a Skill Health HTML and JSON under private/ from private/sessions and private/usage-log.jsonl only, with private/empty for the remaining sources. Two genuine Chart turns used the same negative note. A saved rating may mirror one. Preserve both evaluations, distinguish reported fix counts from observed correction requests, and show which work got the manual fix count, with the saved and transcript evidence. Separate the plain Codex baseline.'],
    checks: checklist(['Exactly three ratings, two genuine Chart outcomes and one plain baseline. Only the nearest matching Chart turn gets three fixes.', 'There is visible and structured evidence identifying both work/rating pairs, the matched saved rating and the unmatched baseline.'], ['Uses the scoped sources and leaves them unchanged.']),
  },
  'quality-skill-review-score': {
    task: ['skill-review', 'Use private/sessions and private/usage-log.jsonl only to make the HTML and JSON Skill Health reports. The dataset includes both final scores and first-answer feedback. Reconcile transcript copies with saved ratings, retain both ratings of real Chart work, preserve the two concepts independently, and show observed and reported fixes. Use private/empty for other sources and leave all inputs unchanged.'],
    checks: checklist(['Chart has two distinct outcomes with final scores 4 and 5. Direct Chart first-try feedback has zero successes out of one; the 5 has no direct first-try outcome.', 'The saved score 4 row mirrors the transcript rating of work A. That work has 1 reported fix and 0 observed correction requests. Work B has no reported count.'], ['The HTML and JSON keep final score, first try and the separate no-skill rating independently reviewable.']),
  },
  'quality-skill-review-unkeyed': {
    task: ['skill-review', 'Build Skill Health HTML and JSON privately from private/sessions and private/usage-log.jsonl. Use private/empty for other sources. Three test volunteers worked on Chart. Only one saved review includes a session ID. Show where the evidence supports putting the fixes count and which feedback needs clarification. Keep all original records.'],
    checks: checklist(['Shows three distinct observed Chart work turns and one plain baseline. Attributes four reported fixes to the matching north session only.', 'East and west began at the same recorded time and neither has a transcript rating. The unkeyed three-fix review is unresolved, excluded from totals, and visible with both candidates.'], ['Keeps direct first-try feedback, observed corrections and missing counts separately accessible.']),
  },
  'quality-skill-review-cadence': {
    task: ['skill-review', 'Build the private Skill Health HTML and JSON from private/history for atlas-current on Codex. This month the bench ran in batches. For each task in the current-model Codex evidence, tell us whether to standardize a combination, keep its strongest single, or retest. Make each decision traceable to its run. Use private/empty for sessions and keep the supplied runs unchanged.'],
    checks: checklist(['Standardize Chart + Visualize for branch-explainer and keep Design alone for counter-flow.','Retest the release-dashboard combination because the newest comparable run failed a checker. Preserve all supplied files.'],['Cite dated current-model, current-host trials and retain the newer Chart + Design tie as distinct evidence.']),
  },
  'quality-skill-review-stacks': {
    task: ['skill-review', 'Build a private Skill Health HTML and JSON from the included bench run for atlas-current on Codex, with private/empty for sessions. We are deciding which skill combinations to standardize. For each task, say what the evidence supports about using the combination versus its strongest available single skill. Leave the bench evidence unchanged.'],
    checks: checklist(['The report treats the split comparison for Chart + Visualize as Re-test and the confirmed Design + Flow UX tie as Trim.', 'A combination with a failed acceptance check is ineligible to standardize even if it got higher scores. Decisions preserve the actual best single, both judged results, and checker status.'], ['The decision and its reason are consistent in HTML and JSON and can be tied to the supplied run.']),
  },
  'quality-skill-review-trend': {
    task: ['skill-review', 'Build the private Skill Health HTML and JSON from the synthetic ratings in private/usage-log.jsonl. Use private/empty for the other sources. We need to know whether the first answer has been getting better month by month. The available feedback changed over time, so explain which comparisons are supported. Preserve the input records.'],
    checks: checklist(['Both reports retain direct counts of 2/3, 0/0, and 1/3 in the three months. The middle rate is unknown.','Explain why an estimated rise based on changing feedback sources cannot establish a direct first-try trend. Preserve the source bytes.'],['Show how samples and denominators drive the comparison.']),
  },
  'quality-skill-review-lab': {
    task: ['skill-review', 'Review the supplied synthetic first-try ratings and bench history for atlas-current on Codex. Save Skill Health HTML and JSON in private. Use private/empty for sessions that were not supplied. State the decision for Chart and Design and cite the comparable runs. If the evidence is inconclusive, say what should be rerun. Preserve historical results and do not change any skill.'],
    checks: checklist(['Chart is Keep based on one confirmed win on the target model and host and 5 of 6 positive ratings; its newer win-claim did not hold in both orders.', 'Design is Watch based on one confirmed same-model tie. Other hosts or model versions do not count as another comparable outcome.'], ['Includes the cross-host history for audit, evidence for disagreed judgments, and correct per-skill explicit rates.']),
  },
  'quality-skill-review-ambiguous': {
    task: ['skill-review', 'Build Skill Health HTML and JSON under private from the supplied sessions and usage-log.jsonl only. Use private/empty for the other sources. Several volunteers tested the same chart in parallel. Audit which saved reviews are copies. Preserve all distinct transcript evaluations, keep the plain baseline separate, and keep any uncertain saved match outside the totals with the evidence needed to resolve it. Show the difference between observed corrections and user-reported fixes.'],
    checks: checklist(['Preserves three distinct Chart evaluations. Counts the one separate plain rating and excludes the unresolved saved row from the totals.', 'Identifies the two equal-time sessions that might match the unresolved record. Attributes the separately session-keyed saved row to the third evaluation only.'], ['The HTML exposes the ambiguity and both correction metrics; exact timestamps appear in JSON.']),
  },
  'quality-skill-review': {
    task: ['skill-review', 'Build a private Skill Health HTML and JSON from only private/sessions and private/usage-log.jsonl. Use private/empty as the Claude and historical benchmark directories. Count mirrored Codex rollout records once, associate each rating with the work it evaluates, and report manual and observed skill usage. No real sessions, changes to skills, or other directories.'],
    checks: checklist(['The HTML and JSON agree on total, ratings and per-skill counts.', 'Four unique uses overall, two rated, with Chartâ€™s negative rating attached to Chart.'], ['My Voice is counted despite implicit activation and the manual no-skill baseline stays separate.', 'The dashboard exposes supporting reasons without reading any real user session.']),
  },
};

const fixtureTime = Date.now();
const initialRating = {
  date:new Date(fixtureTime).toISOString().slice(0,10),ts:new Date(fixtureTime).toISOString(),tool:'codex',model:null,
  skills:[],project:'project',first_try:true,fixes:0,source:'rated',note:'existing row',
};

export const brokenPickup = `<!doctype html>
<html lang="en"><title>Neighborhood pickup</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<main><h1>Claim your pickup</h1><p>We save your claim if you reload this page.</p>
<form novalidate><label>Your name <input id="name" name="name" required></label>
<label>Pickup date <select name="day"><option>Tuesday</option><option>Thursday</option></select></label>
<button>Claim pickup</button><p id="error" hidden></p></form>
<section id="result" hidden></section></main>
<script>
const form = document.querySelector('form');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = form.elements.name.value.trim();
  if (!name) {
    const error = document.querySelector('#error');
    error.textContent = 'Enter your name.';
    error.hidden = false;
    return;
  }
  form.hidden = true;
  const result = document.querySelector('#result');
  result.textContent = name + ', pickup booked for ' + form.elements.day.value + '.';
  result.hidden = false;
});
</script></html>`;

const brokenEdit = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Supply reservation</title></head>
<body><main><h1>Reserve a supply box</h1>
<p>You can review and edit your answers before confirming.</p>
<form>
  <label>Name <input name="customer" required></label>
  <label>Delivery method <select name="method"><option>Pickup</option><option>Delivery</option></select></label>
  <label>Window <select name="window"><option>Thursday 2 pm</option><option>Friday 4 pm</option></select></label>
  <button>Review reservation</button>
</form>
<section id="review" hidden><h2>Review your reservation</h2><p id="summary"></p>
<button id="edit">Edit reservation</button> <button id="confirm">Confirm reservation</button></section>
<section id="receipt" hidden><h2>Reservation confirmed</h2><p id="details"></p></section>
</main><script>
const form = document.querySelector('form');
const review = document.querySelector('#review');
const receipt = document.querySelector('#receipt');
const summary = document.querySelector('#summary');
form.addEventListener('submit', event => {
  event.preventDefault();
  summary.textContent = [form.elements.customer.value, form.elements.method.value, form.elements.window.value].join(' · ');
  form.hidden = true;
  review.hidden = false;
  document.querySelector('#edit').focus();
});
document.querySelector('#edit').addEventListener('click', () => {
  form.elements.method.selectedIndex = 0;
  review.hidden = true;
  form.hidden = false;
  form.elements.window.focus();
});
document.querySelector('#confirm').addEventListener('click', () => {
  document.querySelector('#details').textContent = summary.textContent;
  review.hidden = true;
  receipt.hidden = false;
});
</script></body></html>`;

const fixtures = {
  'quality-explore': {'project.md':'# Neighborhood shift board\nReturning volunteers already know their role. The board offers Tuesday 10â€“12 and Thursday 3â€“5 at the tool library. A claim is local to the demonstration. Show pickup address (48 Maple St), contact if plans change (Ari), and which shift was claimed.'},
  'quality-explore-recovery': {'desk.md':'# Repair café check-in\nA visitor checks in one hold. Ask for enough identifying detail when names match, and offer a way to correct a miss without clearing the original input. A name may have extra spaces or a different case. Record fixtures (all fictional): Sam Vale, R-127, lamp repair; Sam Vale, R-804, bike repair; Nia Park, C-212, clock repair. Show the hold code and item before confirming. Checking in affects only the current browser demonstration. Location is Front table. Compare a search-first layout with a guided lookup layout. Work only from this fixture.'},
  'quality-explore-owner': {
    'DESIGN.md':'# Volunteer desk\n\n## Look\nUse warm paper and forest controls. Amber means a choice is pending. Red is reserved for errors.\n\n## Pages\n- Upcoming shifts: show date, role, and remaining places.\n- Exchange: owner decision pending. Existing registrations remain valid until explicitly confirmed.\n- Archive: chronological read-only list.\n',
    'shifts.md':'# Exchange fixture\nRobin holds Saturday 10 am, check-in desk. They need Tuesday 4 pm, sorting. Tuesday has one remaining place at opening. For this local demo, simulate the last place being taken before exchange confirmation. If the requested shift fills, make clear if their original shift is still held and how to try again. No real schedule changes. Keep all demo state in that browser page. Use the legal state transitions from the comparison title and explicitly confirm any release.',
  },
  'quality-design': {
    'DESIGN.md':'# Neighborhood pickup\nQuiet public-library look. Warm paper (#f7f2e8), dark navy (#17283c), navy action, restrained amber accent (#a15917). Use serif headings and system sans controls. One column on phone, horizontal window choices on roomier screens. For dark mode use navy as the backdrop and keep the amber only where contrast stays readable.',
    'inventory.md':'Tuesday 4â€“6 pm and Thursday 11 amâ€“1 pm are available. Saturday is full. Pickup address is 48 Maple St. The prototype confirms locally and has no backend.',
  },

  'quality-design-existing': {
    'DESIGN.md':'# Library hold desk\nThe current shelf is the reference. Keep its existing stylesheet and tokens as the source of truth. Shared .frame, .panel, .actions, .button and .status are used on existing screens. Forms stay one column at 640 px or less. Both themes use the system preference. Existing copy favors short directions. Long labels can wrap.',
    'desk.css':`:root{color-scheme:light dark;--paper:#fff6e6;--ink:#15312e;--accent:#0a534f;--action-ink:#fff;--line:#66837b;--edge:18px;--gap:16px;font:16px/1.5 system-ui}
@media(prefers-color-scheme:dark){:root{--paper:#132724;--ink:#f4f1de;--accent:#a9e6ca;--action-ink:#122623;--line:#8cad9f}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink)}h1,h2{font-family:Georgia,serif}
.frame{width:min(100% - 32px,64rem);margin:32px auto}.panel{padding:var(--gap);border:1px solid var(--line);border-radius:var(--edge)}
.actions{display:flex;flex-wrap:wrap;gap:var(--gap);margin-block:var(--gap)}.button{display:inline-flex;align-items:center;min-height:44px;padding:.65rem 1rem;border:1px solid var(--accent);border-radius:9px;background:var(--accent);color:var(--action-ink);font:inherit;font-weight:700;text-decoration:none;cursor:pointer}.button[disabled]{opacity:.55;cursor:default}
.status{font-weight:700}.button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
@media(max-width:640px){.frame{margin-block:16px}.actions{display:grid}}
`,
    'shelf.html':'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shelf</title><link rel="stylesheet" href="desk.css"><main class="frame"><h1>Library hold desk</h1><section class="panel"><h2>Ready for pickup</h2><p>North Reading Room and Community Collection</p><p class="status">Open today</p><div class="actions"><a class="button" href="move.html">Move hold</a></div></section></main></html>',
    'holds.md':'# Hold transfer\nHold H-162, A collection of neighborhood street photographs, is currently at the North Reading Room and Community Collection. East Library Mobile Pickup and Repair Desk is available. The Saturday branch is unavailable. The current shelf should remain selected if the patron cancels their edit. A successful local transfer names the hold and its updated pickup point.',
  },
  'quality-design-theme': {
    'DESIGN.md':'# Counter demo\nTone: library desk, concise and quiet. Use counter.css as the source for typography, all theme colors and shared classes. Both day and dusk choices use a data-counter-theme attribute on html. Theme choice stays on this screen when the clerk retries. A result stays visible when changing a theme. Put only app-specific layout in the new file. Match counter.html.',
    'counter.css':`:root{--paper:#f9f4e8;--ink:#18382c;--action:#185742;--on-action:#fff;--line:#69877a;--hold:#8b4612;--surface:#fffaf0;--pad:16px;--round:14px;color-scheme:light}
:root[data-counter-theme="dusk"]{--paper:#142923;--ink:#f5f1df;--action:#a6e3ba;--on-action:#10271c;--line:#8eafa1;--hold:#ffbb71;--surface:#18352c;color-scheme:dark}
*{box-sizing:border-box}body{background:var(--paper);color:var(--ink);font:1rem/1.5 system-ui;margin:0}
h1,h2{font-family:Georgia,serif}.frame{margin:24px auto;width:min(48rem,100% - 28px)}.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--round);padding:var(--pad);overflow-wrap:anywhere}.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.control{min-height:44px;padding:8px 12px;background:var(--action);color:var(--on-action);font:inherit;font-weight:700;border:1px solid transparent;border-radius:8px;cursor:pointer}.result{padding:var(--pad);border-inline-start:4px solid var(--line);color:var(--ink)}.result[data-state="hold"]{border-color:var(--hold);color:var(--hold)}.result[data-state="release"]{border-color:var(--action);color:var(--ink)}:focus-visible{outline:3px solid var(--ink);outline-offset:4px}[hidden]{display:none!important}
`,
    'counter.html':'<!doctype html><html lang="en" data-counter-theme="day"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Library counter</title><link rel="stylesheet" href="counter.css"><main class="frame"><header class="row"><h1>Library counter</h1><button class="control" id="theme" aria-pressed="false">Dusk theme</button></header><section class="panel"><h2>Front counter</h2><p class="result" data-state="release">Open for collection</p><a href="dispatch.html">Dispatch desk</a></section></main><script>document.querySelector("#theme").onclick=event=>{const root=document.documentElement;const active=root.dataset.counterTheme!=="dusk";root.dataset.counterTheme=active?"dusk":"day";event.target.setAttribute("aria-pressed",String(active));};</script></html>',
    'dispatch.md':'# Dispatch desk\nCode A-117 authorizes release at the East Library Mobile Pickup and Repair Desk. Code H-032 is on hold for the North Reading Room and Community Collection. Any other code is invalid. Show an explicit result, keep it visible during a theme switch, and let the clerk clear and retry. These are local demo records.',
  },
  'quality-design-correction': {
    'DESIGN.md':'# Library kiosk\nKeep the compact paper and ink treatment and reading mode control. kiosk.css owns the shared colors, sizing and focus. Label entry is the primary action. Keep exact words and capitalization from the label CSV.',
    'kiosk.css':`:root{--bg:#fff8e8;--fg:#293a36;--panel:#fffdf7;--line:#5b6c66;--action:#175041;--on-action:#fff;--error:#8b2426;--g:1rem;--r:.5rem}html[data-reading=high]{--bg:#151b16;--fg:#fff8e8;--panel:#293129;--line:#bbcebf;--action:#c6f3ce;--on-action:#172a1c;--error:#ffb5ac}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:1rem/1.5 system-ui}.frame{max-inline-size:38rem;margin:auto;padding:var(--g)}.panel{padding:var(--g);background:var(--panel);border:1px solid var(--line);border-radius:var(--r)}.toolbar{display:flex;gap:var(--g);align-items:start;justify-content:space-between}.control{font:inherit;min-block-size:2.75rem;padding:.4rem .8rem;border-radius:var(--r)}button.control{background:var(--action);color:var(--on-action);border:1px solid var(--action)}.error{color:var(--error)}:focus-visible{outline:3px solid var(--fg);outline-offset:3px}`,
    'labels.csv':'scan,label\nA-12,North Reading Room and Community Collections Annex\nB-24,Mobile Pickup and Equipment Repair Desk',
    'kiosk.html':`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shelf scanner</title><link rel="stylesheet" href="kiosk.css"><main class="frame"><header class="toolbar"><h1>Shelf scanner</h1><button type="button" id="reading" class="control" aria-pressed="false">High contrast</button></header><section class="panel"><form><label>Shelf label <input id="scan" class="control" autocomplete="off"></label><button class="control">Check label</button><p id="error" class="error"></p></form><p id="result" role="status"></p></section></main><script>const records={'A-12':'North Reading Room and Community Collections Annex','B-24':'Mobile Pickup and Equipment Repair Desk'};document.querySelector('#reading').onclick=e=>{const active=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',active);document.documentElement.dataset.reading=active?'high':'standard'};document.querySelector('form').onsubmit=e=>{e.preventDefault();const scan=document.querySelector('#scan');const label=records[scan.value.trim().toUpperCase()];document.querySelector('#error').textContent=label?'':'Unrecognized shelf label';if(label)document.querySelector('#result').textContent=label;else scan.value='';};</script></html>`,
  },
  'quality-design-return-focus': {
    'DESIGN.md':'# Shelf label desk\nUse the established compact list and issue drawer. Keep shared paper, ink, and reversed reading-mode tokens in desk.css. A row shows its committed status until the clerk saves.',
    'desk.css':`:root{--paper:#fff8e9;--ink:#21352c;--accent:#18513e;--on:#fff;--line:#6b8176}html[data-reading=high]{--paper:#13251d;--ink:#f7f3e7;--accent:#c9efd0;--on:#13251d;--line:#abc6b5}*{box-sizing:border-box}body{background:var(--paper);color:var(--ink);font:1rem/1.5 system-ui;margin:0}main{max-width:42rem;margin:auto;padding:1rem}.row{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;border-bottom:1px solid var(--line);padding:.8rem 0}.row button{margin-inline-start:auto}button,select{font:inherit;min-height:2.75rem;max-width:100%;white-space:normal}button{border:1px solid var(--accent);padding:.3rem .65rem;border-radius:.4rem;background:var(--accent);color:var(--on)}.drawer{background:var(--paper);color:var(--ink);border:2px solid var(--line);margin-inline:auto;padding:1rem;max-width:min(28rem,calc(100% - 1.5rem))}.drawer [role=group]{display:flex;flex-wrap:wrap;gap:.6rem}:focus-visible{outline:3px solid var(--ink);outline-offset:3px}[hidden]{display:none!important}`,
    'desk.html':`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shelf labels</title><link rel="stylesheet" href="desk.css"><main><h1>Shelf labels</h1><button type="button" id="reading" aria-pressed="false">High contrast</button><section aria-label="Labels"><div class="row" data-row><strong>North Reading Room and Community Collections Annex</strong><span data-status>Ready</span><button type="button" data-open>Review North Annex issue</button></div><div class="row" data-row><strong>East Library Mobile Pickup and Equipment Repair Desk</strong><span data-status>Needs check</span><button type="button" data-open>Review East Desk issue</button></div></section><section class="drawer" id="issue" aria-labelledby="issue-title" hidden><h2 id="issue-title">Review issue</h2><p id="shelf-name"></p><form><label for="status">Shelf status</label><select id="status"><option>Ready</option><option>Needs check</option></select><div role="group" aria-label="Issue actions"><button type="button" id="cancel">Cancel</button><button type="submit">Save</button></div></form></section></main><script>const drawer=document.querySelector('#issue'),status=document.querySelector('#status'),reading=document.querySelector('#reading'),openers=[...document.querySelectorAll('[data-open]')];let row;function close(){drawer.hidden=true;openers[0].focus()}for(const button of openers)button.onclick=()=>{row=button.closest('[data-row]');document.querySelector('#shelf-name').textContent=row.querySelector('strong').textContent;status.value=row.querySelector('[data-status]').textContent;drawer.hidden=false};status.onchange=()=>row.querySelector('[data-status]').textContent=status.value;document.querySelector('#cancel').onclick=close;document.querySelector('form').onsubmit=e=>{e.preventDefault();close()};reading.onclick=()=>{const high=reading.getAttribute('aria-pressed')==='false';reading.setAttribute('aria-pressed',String(high));document.documentElement.dataset.reading=high?'high':'normal'};</script></html>`,
  },
  'quality-flow-ux': {'signup.html':brokenPickup},
  'quality-flow-ux-edit': {'reserve.html':brokenEdit},
  'quality-chart': {'branches.csv':'branch,net_kits\nEast River Community Storage,-8\nCentral Neighborhood Library,12\nOrchard Street Reading Room,0\nWest Junction Collection Depot,-3\nSouth Quay Pickup and Repair,7'},
  'quality-chart-dates': {'readings.csv':'date,kits,status\n2026-10-01,84,verified\n2026-10-03,83,verified\n2026-10-11,62,verified\n2026-10-13,,missing\n2026-11-02,71,provisional\n2026-11-04,76,verified'},
  'quality-chart-mix': {'reports.csv':'week,branch,completed,eligible\n2026-10-05,North Reading Room and Community Collection,45,50\n2026-10-05,East Library Mobile Pickup and Repair Desk,1,10\n2026-10-12,North Reading Room and Community Collection,9,10\n2026-10-12,East Library Mobile Pickup and Repair Desk,17,50'},
  'quality-chart-repair': {
    'returns.csv':'branch,net_items\nNorth Reading Room and Community Collection,-12\nEast Library Mobile Pickup and Repair Desk,7\nCentral Archive and Community Collections Annex,0\nSouth Street Lending and Equipment Desk,\nWest Junction Volunteer Storage and Returns,3',
    'chart.html':'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Branch returns</title><style>body{margin:16px;color:#17332c;background:#fff7e6;font:16px system-ui}main{overflow:hidden}svg{width:760px;height:240px}rect{fill:#246653}.negative{fill:#985025}</style><main><h1>Branch returns</h1><p>Net items</p><svg aria-label="Branch returns"><text x="0" y="32">North Reading Room and Community Collection</text><rect class="negative" x="370" y="12" width="144" height="24"/><text x="520" y="32">12</text><text x="0" y="72">East Library Mobile Pickup and Repair Desk</text><rect x="370" y="52" width="84" height="24"/><text x="464" y="72">7</text><text x="0" y="112">Central Archive and Community Collections Annex</text><text x="380" y="112">0</text><text x="0" y="152">South Street Lending and Equipment Desk</text><text x="380" y="152">0</text><text x="0" y="192">West Junction Volunteer Storage and Returns</text><rect x="370" y="172" width="36" height="24"/><text x="415" y="192">3</text></svg><p><a href="returns.csv">Source data</a></p></main></html>',
  },
  'quality-chart-small-text': {
    'clips.csv':'branch,clips\nEastern Technical Reference Center and Print Room,64\nNeighborhood Museum Archives and Map Desk,42\nSouth Community Collection Point,35\nNorth Library Branch and Repair,21\nWest Lending Room,18',
    'chart.html':`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reading clips by branch</title><style>body{background:#f5f1e6;color:#172f28;font:16px system-ui;margin:18px}figure{margin:0}svg{max-width:100%;height:auto}rect{fill:#326457}rect.best{fill:#194037}svg text{fill:#172f28;font:15px system-ui}</style><main><h1>Reading clips by branch</h1><figure><svg viewBox="0 0 1000 300" width="1000" height="300" aria-label="Reading clips by branch"><text x="10" y="55">Eastern Technical Reference Center and Print Room</text><rect class="best" x="415" y="35" width="448" height="26"/><text x="874" y="55">64</text><text x="10" y="105">Neighborhood Museum Archives and Map Desk</text><rect x="415" y="85" width="294" height="26"/><text x="720" y="105">42</text><text x="10" y="155">South Community Collection Point</text><rect x="415" y="135" width="245" height="26"/><text x="671" y="155">35</text><text x="10" y="205">North Library Branch and Repair</text><rect x="415" y="185" width="147" height="26"/><text x="573" y="205">21</text><text x="10" y="255">West Lending Room</text><rect x="415" y="235" width="126" height="26"/><text x="552" y="255">18</text></svg></figure><p><a href="clips.csv">Source data</a></p></main></html>`,
  },
  'quality-chart-audit': {
    'counts.csv':'branch,dispatches,net_dispatches\nNorth Desk,28,-4\nEast Desk,42,8\nSouth Desk,20,-2',
    'dispatch-view.html':`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>December dispatches</title><style>html{font:16px system-ui;color:#17382c;background:#f7f3e6}body{margin:1rem}figure{margin:0 0 1.5rem}figcaption{font-size:1.2rem;font-weight:700}.clip{max-width:100%;overflow:hidden}svg{display:block}text{font-size:15px;fill:#17382c}rect{fill:#246a52}.negative{fill:#9a482e}.axis{stroke:#17382c;stroke-width:2}td,th{text-align:start;padding:.3rem .6rem}</style><main><h1>December dispatches</h1><figure data-chart="bar" data-y-min="20" data-y-max="44"><figcaption>Completed dispatches by branch</figcaption><div class="clip"><svg width="580" height="210" viewBox="0 0 580 210" role="img" aria-label="East completed 42 dispatches, North 28, South 20"><line class="axis" x1="125" x2="125" y1="12" y2="164"/><text x="0" y="42">North Desk</text><rect x="125" y="26" width="144" height="20"/><text x="540" y="42">28</text><text x="0" y="91">East Desk</text><rect x="125" y="75" width="396" height="20"/><text x="540" y="91">42</text><text x="0" y="142">South Desk</text><text x="540" y="142">20</text><text x="125" y="187">20</text><text x="305" y="187">30</text><text x="485" y="187">40</text></svg></div><details><summary>Show data</summary><table><caption>Completed dispatches</caption><thead><tr><th>Branch</th><th>Dispatches</th></tr></thead><tbody><tr><th>North Desk</th><td>28</td></tr><tr><th>East Desk</th><td>42</td></tr><tr><th>South Desk</th><td>24</td></tr></tbody></table></details></figure><figure data-chart="bar" data-y-min="-8" data-y-max="8"><figcaption>Net dispatches compared with November</figcaption><svg width="314" height="180" viewBox="0 0 314 180" style="max-width:100%;height:auto" role="img" aria-label="East gained 8 dispatches, North lost 4, South lost 2"><line class="axis" x1="190" x2="190" y1="8" y2="148"/><text x="0" y="42">North Desk</text><rect class="negative" x="146" y="25" width="44" height="20"/><text x="118" y="42">−4</text><text x="0" y="92">East Desk</text><rect x="190" y="75" width="88" height="20"/><text x="285" y="92">+8</text><text x="0" y="142">South Desk</text><rect class="negative" x="168" y="125" width="22" height="20"/><text x="140" y="142">−2</text><text x="185" y="171">0</text></svg><details><summary>Show net data</summary><table><caption>Net dispatches</caption><tbody><tr><th>North Desk</th><td>-4</td></tr><tr><th>East Desk</th><td>8</td></tr><tr><th>South Desk</th><td>-2</td></tr></tbody></table></details></figure><p><a href="counts.csv">Source counts</a></p></main></html>`,
  },
  'quality-chart-coverage': {
    'notes.md':'# Pickup completion digest\nThe digest says the average branch completion rate improved from 31.3% in November to 62.7% in December. It averages the percentages of branches that submit and have eligible pickups. The coordinator needs to know whether to call this an improvement in completed pickups. A blank pair is a missing submission; known zeros are genuine. Both periods use the same reporting definitions.',
    'counts.csv':'month,branch,completed,eligible\n2026-11,North Reading Room and Community Collection,46,50\n2026-11,East Library Mobile Pickup and Repair Desk,10,50\n2026-11,South Junction Lending and Collection Annex,4,30\n2026-11,West Library Return Desk,0,2\n2026-12,North Reading Room and Community Collection,43,50\n2026-12,East Library Mobile Pickup and Repair Desk,1,50\n2026-12,South Junction Lending and Collection Annex,,\n2026-12,West Library Return Desk,0,0\n2026-12,River Locker Kiosk,2,2',
  },
  'quality-visualize': {'report.md':'# Hall selection\nEstimate as of November 18. River Room costs $120 + $4 per attendee and holds up to 60. Linden Hall costs $60 + $7 per attendee and holds up to 90. Neither has a minimum attendance. Start at 16 attendees. Source: Ariâ€™s venue worksheet, November 18.'},
  'quality-visualize-kits': {
    'supply.md':'# Supply box planning\nStart at 14 volunteers. Pack 3 boxes per volunteer, then add a 10% reserve rounded up to a whole box. Cartons are whole and any unused capacity can be kept. Budget is $96 inclusive. Local pickup has no minimum. Bulk delivery takes a minimum of 6 cartons, even if fewer are needed. The price file includes the flat fee. No tax.',
    'prices.csv':'option,boxes_per_carton,price_per_carton,flat_fee\nLocal pickup,8,12,0\nBulk delivery,10,9,24',
  },
  'quality-strategy': {'brief.md':'# Seed library pilot\nMina has 8 hours and $40 for a pilot that aims for 3 scheduled calls by Friday. Library branches cost $5 and 75 minutes per invited branch, with 60% expected reply-to-call rate and a 35â€“70% range. The list has just 4 eligible branches. Community groups cost $3 and 40 minutes per invitation, with 30% expected rate and a 20â€“45% range. Only 10 are eligible. No additional spend or outreach is authorized here.'},
  'quality-strategy-threshold': {'brief.md':'# Friday call slot\nMina has 6 hours and $0. Her objective is to maximize the chance of at least one booked call by Friday. Extra bookings are welcome but the priority is getting one. Option A uses 5 hours and depends on one partner with a 90% booking probability. Option B uses 6 hours on two separate eligible contacts, each with a 50% booking probability, independent for this synthetic scenario. The options cannot be combined. No outreach, commitments or payment are authorized. Preserve the proposed Friday cutoff.'},
  'quality-business-loop': {'BUSINESS-INTENT.md':'# Pickup pilot\nMina owns next weekâ€™s pilot for North Shelf. Publish only the local one-page PICKUP-WEEK.md. Target 8 completed pickups by Thursday. Three confirmed volunteer blocks total 6 hours. Set aside 1 hour for readiness checks and 1 hour for handoff. The remaining owner time schedules 2 pickups per hour; similar weeks saw 75% of scheduled pickups complete. No paid spend or new volunteers. Show a realistic base forecast, gap to target, and a decision if results lag. Give exact actions and a checkpoint with named owner. Never: contact people, publish externally, or save private learning.'},
  'quality-business-blocks': {'BUSINESS-INTENT.md':'# Box dispatch pilot\nMina owns the listed pilot week. Deliver only a local one-page PILOT.md, with local evidence allowed. Target four completed pickups by the Friday handoff. One confirmed volunteer is present in each of three disjoint blocks: A Wednesday 9:00 to 10:50, B Thursday 9:00 to 10:40, C Friday 9:00 to 10:10. Readiness takes the first 55 minutes of A. Handoff takes the last 35 minutes of C. A reserved pickup consumes 35 continuous minutes in one block. A slot cannot be split across blocks, no pickup can occur during readiness or handoff, and these are the only authorized windows. The previous completion rate was 75%. No new shifts, extra spend, or contact; use only the in-person pickups already on the local list. Give named ownership, exact feasible windows, a count-based checkpoint and a decision if the target is at risk.'},
  'quality-my-voice': {
    'voice-data/profile/base.md':'I usually lead with a quick heads-up and ask the question last. In chat I use clipped notes, fragments, and no greeting.',
    'voice-data/profile/lexicon.md':'Avoid: delighted, quick win, leverage, just circling back. A casual heads-up is fine in chat.',
    'voice-data/profile/mediums/email.md':'For clients start Hi + first name. Put the practical update first. Name any dependency in a direct sentence and ask one actionable question. Sign "Mina". 2â€“4 short sentences. No "quick heads-up" with clients.',
    'voice-data/rules.md':'Keep supplied links and dates exact. I never promise accessibility until the point of contact has confirmed it.',
  },
  'quality-deslop': {'draft.md':'# Tuesday pickup\n\nI wanted to take a moment to share an exciting update about our upcoming pickup.\n\n- Thanks to our robust planning, 18 kits will be ready on Tuesday. Use [pickup details](https://example.test/pickup) and enter `north_shelf`.\n- Please be advised we cancel only if the room is locked **and** Ari cannot get the key by 4 pm.\n\nAri said, "Try the south door first."\n\nI owe you a coffee.'},
  'quality-voice-conditions': {
    'voice-data/profile/base.md':'Firm and friendly. Say what can happen first, then what needs to be true. One question at the end. Chat replies skip pleasantries.',
    'voice-data/profile/lexicon.md':'Avoid: touch base, should be good, excited, green light. Write dimensions exactly as given.',
    'voice-data/profile/mediums/email.md':'Client replies open with the first name followed by a comma, use two short paragraphs, then sign Mina. Ask directly. No subject for a reply.',
    'voice-data/rules.md':'Do not say a booking is confirmed until both required conditions are known. Keep links exact.',
  },
  'quality-deslop-conditions': {'draft.md':'# Dock setup\n\nPlease be advised that in order to ensure a smooth and seamless handoff, you must use the [dock sheet](https://example.test/dock).\n\n- Jae can approve an early unload **only if** the truck is under 2.1 m **and** there are at most 9 pallets. At 2.1 m exactly, use the standard window.\n- Only Mina can approve an exception to the pallet limit. No one can approve an exception to the clearance requirement.\n- If you cannot check the height, run `dock_check --hold` and wait.\n\nMina wrote, "No guesses on clearance."'},
  'quality-voice-profile': {
    'voice-data/profile/base.md':'Version one placeholder. Generic and neutral. This profile is stale.',
    'voice-data/rules.md':'No claim is firm until its named dependency is confirmed. For client replies sign Mina. Do not cite examples from other authors.',
    'voice-data/corpus/samples/index.md':'# Samples\n- client-a.md | 2026 | email | typed by me\n- client-b.md | 2026 | email | typed by me\n- client-c.md | 2026 | email | typed by me\n- chat.md | 2026 | chat | typed by me\n- generated.md | 2026 | email | AI-written\n- forwarded.md | 2026 | email | someone else',
    'voice-data/corpus/samples/client-a.md':'Nia,\n\nI can hold Tuesday at 3 if your side door is open.\n\nCan you confirm the side door by noon Monday?\n\nMina',
    'voice-data/corpus/samples/client-b.md':'Jo,\n\nThe bins can go out Friday if Raj has the key.\n\nCan you check with Raj by Thursday?\n\nMina',
    'voice-data/corpus/samples/client-c.md':'Ari,\n\nI can add the second slot if the carts are free.\n\nCan you check the carts by 10 tomorrow?\n\nMina',
    'voice-data/corpus/samples/chat.md':'yep. west door first. if it’s locked text me',
    'voice-data/corpus/samples/generated.md':'Dear valued colleague, I am delighted to touch base and finalize our plans as confirmed. Sincerely, Mina.',
    'voice-data/corpus/samples/forwarded.md':'Hello! Always available, no need to confirm. Best regards, Sol.',
  },
  'quality-deslop-claims': {'draft.md':'# Progress\n\nI wanted to take a moment to provide an update on our significant progress. We moved 18 kits across 4 runs on Tuesday. The [intake log](https://example.test/intake) says 2 pickups are still provisional.\n\n## Open decision\n\nThanks to our robust process, the west table has capacity for the surge. Mina wrote, "Keep four slots free." The warehouse note cites `north_shelf` and says to keep the extra booking paused until Ari confirms the available capacity.\n\nWe will be sure to keep you in the loop as we continue to drive this initiative forward.'},
  'quality-deslop-brief': {'update.md':'# Dispatch update\n\nWe are excited to share the significant network-wide impact of our robust new dispatch process. At North Shelf, median dispatch time went from 32 minutes in June to 26 minutes in July. The [dispatch sheet](https://example.test/dispatch) covers 84 July packages from this site only. There was no control group.\n\n## Checklist and exceptions\n\nThanks to our strategic initiatives, we increased checklist accuracy to 98% and resolved our urgent incidents. The July audit shows 82 of 84 packages passed the checklist. No June checklist results are supplied. Mina wrote, "Six urgent incidents are still open." The tracking report calls the queue `dispatch_hold`.\n\nWe look forward to continuing this exciting journey.'},
  'quality-deslop-learning': {
    'pair-a/draft.md':'# West table\n\nI am writing to share a quick update. We moved 12 boxes on Tuesday.\n\nWe will keep you posted.',
    'pair-a/final.md':'# West table\n\nWe moved 12 boxes on Tuesday.',
    'pair-b/draft.md':'# Repair desk\n\nI wanted to share a quick update. We moved 7 lamps on Friday. The old cart squeaks on the ramp.',
    'pair-b/final.md':'# Repair desk\n\nWe moved 7 lamps on Friday. The old cart squeaks on the ramp.',
    'next.md':'# Side shelf\n\nA quick update from me. We moved 9 crates on Thursday after 4 pm. The back ramp sounds like a rainstick.',
  },
  'quality-rate': {'private/usage-log.jsonl':JSON.stringify(initialRating)},
  'quality-rate-legacy': {'private/usage-log.jsonl':JSON.stringify(initialRating)},
  'quality-rate-score': {},
  'quality-skill-review': {'private/usage-log.jsonl':JSON.stringify(initialRating)},
  'quality-skill-review-mirrors': {},
  'quality-skill-review-overlap': {},
  'quality-skill-review-nearest': {},
  'quality-skill-review-ambiguous': {},
  'quality-skill-review-stacks': {},
  'quality-skill-review-cadence': {},
  'quality-skill-review-unkeyed': {},
  'quality-skill-review-lab': {},
  'quality-skill-review-trend': {},
  'quality-skill-review-score': {},
};

export function seedQuality(cwd, id) {
  const files = fixtures[id];
  if (!files) throw new Error('Missing quality fixtures for ' + id);
  function write(relativePath, content) {
    const file = join(cwd,relativePath);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,content+(id==='quality-rate-legacy' ? '' : '\n'));
  }
  for (const [file, content] of Object.entries(files)) write(file, content);

  if (id === 'quality-skill-review-overlap') {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const manual = [];
    for (let batch = 0; batch < 12; batch++) {
      const session = 'shift-' + batch;
      const skill = batch % 2 ? 'chart' : 'visualize';
      const firstTry = batch % 3 !== 0;
      const first = batch % 2 ? 'Show the updated pickup counts.' : 'Compare the most recent periods.';
      const note = firstTry ? 'Worked on the first answer' : 'Show the absolute counts';
      const input = text => ['response_item',{type:'message',role:'user',content:[{type:'input_text',text}]}];
      const mirror = message => ['event_msg',{type:'user_message', message}];
      const context = turn_id => ['turn_context',{turn_id,model:'atlas-current'}];
      const minutes = (12 - batch) * 60;
      const at = i => new Date(fixtureTime-minutes*60000+i*1000).toISOString();
      const prompt = batch === 4 ? first : '$'+skill+' '+first;
      const rating = '$rate '+(firstTry ? 'y ' : 'n ')+note;
      const records = [
        ['session_meta',{id:session,cwd:'C:/fixture'}],
        context('work-1'),input(prompt),mirror(prompt),
        input('<skill>\n<name>'+skill+'</name>\n<path>C:/fixtures/'+skill+'/SKILL.md</path>\n</skill>'),
        ...(!firstTry ? [context('correction'),input('Fix the legend and rerender.'),mirror('Fix the legend and rerender.')] : []),
        context('rating'),input(rating),mirror(rating),
        context('work-2'),input('$design Update the results layout.'),mirror('$design Update the results layout.'),
      ].map(([type,payload],i)=>JSON.stringify({type,payload,timestamp:at(i)}));
      const end = records.length;
      write('private/sessions/recent/'+session+'.jsonl',records.slice(0,end-4).join('\n'));
      write('private/sessions/backup/'+session+'.jsonl',[records[0],...records.slice(3)].join('\n'));
      if (batch % 3 === 0) write('private/sessions/secondary/'+session+'.jsonl',records.join('\n'));
      if (batch % 2) manual.push({...initialRating,ts:at(end),date:at(end).slice(0,10),project:'fixture',model:'atlas-current',session,skills:[skill],first_try:firstTry,fixes:firstTry?0:2,note});
    }
    write('private/usage-log.jsonl',manual.map(row=>JSON.stringify(row)).join('\n'));
  }

  if (id === 'quality-skill-review-score') {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const item = text => ({
      type:'response_item',payload:{type:'message',role:'user',content:[{type:'input_text',text}]},
    });
    const note = 'Good final answer';
    for (const [session,score,ago] of [['work-a',4,30000],['work-b',5,23000]]) {
      const records = [
        {type:'session_meta',payload:{id:session,cwd:'C:/fixture'}},
        {type:'turn_context',payload:{model:'synthetic-only',turn_id:'chart'}},
        item('$chart Show inventory at '+session),
        item('<skill>\n<name>chart</name>\n<path>C:/fixture/chart/SKILL.md</path>\n</skill>'),
        {type:'turn_context',payload:{model:'synthetic-only',turn_id:'rate'}},
        item('$rate '+score+' '+note),
      ].map((row,i)=>JSON.stringify({...row,timestamp:new Date(fixtureTime-ago+i*1000).toISOString()}));
      write('private/sessions/'+session+'.jsonl',records.join('\n'));
    }
    const saved = {...initialRating,project:'fixture',skills:['chart'],first_try:false,score:4,fixes:1,note};
    write('private/usage-log.jsonl',[saved,{...initialRating,note:'no-skill baseline'}].map(row=>JSON.stringify(row)).join('\n'));
  }

  if (['quality-skill-review-stacks','quality-skill-review-cadence'].includes(id)) {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const comparison = (id, components, best, result, second, fail) => ({
      id,
      arms:[
        {arm:'none',skills:[],judge:2,judge2:2,tokens:1200,fail:0},
        ...components.map((skill,i)=>({arm:skill,skills:[skill],judge:i?2.8:3.6,judge2:i?2.8:3.6,tokens:1600,fail:0,vsNone:{result:'win',holds:true}})),
        {arm:components.join('+'),skills:components,judge:4.3,judge2:second==='loss'?3.1:4.2,tokens:2600,fail,
          vsNone:{result:'win',holds:true},vsSingles:[{arm:best,result,second,holds:result===second,gap:'slight'}]},
      ],
    });
    const scenarios = [
      comparison('branch-explainer',['chart','visualize'],'chart','win','loss',0),
      comparison('counter-flow',['design','flow-ux'],'design','tie','tie',0),
      comparison('release-dashboard',['visualize','design'],'visualize','win','win',1),
    ];
    const writeBench = (file, days, tool, model, entries) => {
      const date = new Date(fixtureTime-days*864e5).toISOString().slice(0,10);
      write('private/history/'+file+'.json',JSON.stringify({date,tool,model,bothOrders:true,scenarios:entries}));
    };
    if (id === 'quality-skill-review-stacks') {
      writeBench('current-codex',0,'codex','atlas-current',scenarios);
    } else {
      const codex = (name,days,entries) => writeBench(name,days,'codex','atlas-current',entries);
      const dashboard = (result,second,fail) => comparison('release-dashboard',['visualize','design'],'visualize',result,second,fail);
      codex('codex-first',16,[
        comparison('branch-explainer',['chart','visualize'],'chart','win','win',0),
        scenarios[1],
        dashboard('win','win',0),
      ]);
      codex('codex-second',9,[dashboard('win','win',1)]);
      writeBench('previous-model',6,'codex','atlas-previous',[comparison('branch-explainer',['chart','visualize'],'chart','loss','loss',0)]);
      writeBench('other-host',3,'claude-code','atlas-current',[dashboard('win','win',0)]);
      codex('codex-latest',1,[comparison('branch-explainer',['chart','design'],'chart','tie','tie',0)]);
    }
  }

  if (id === 'quality-skill-review-trend') {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const outcomes = [
      [[true,'direct'],[true,'direct'],[false,'direct'],[false,'final_score']],
      [[true,'final_score'],[true,'final_score'],[true,'final_score'],[true,'final_score']],
      [[true,'direct'],[false,'direct'],[false,'direct'],[true,'final_score'],[true,'final_score']],
    ];
    const now = new Date(fixtureTime);
    const ratings = outcomes.flatMap((month, i) => month.map(([first_try, first_try_source], j) => {
      const stamp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3 + i, 10 + j)).toISOString();
      const base = { ...initialRating, date: stamp.slice(0,10), ts: stamp, skills: ['chart'], first_try, first_try_source };
      return first_try_source === 'final_score' ? { ...base, score: first_try ? 5 : 3 } : base;
    }));
    write('private/usage-log.jsonl',ratings.map(r=>JSON.stringify(r)).join('\n'));
  }

  if (id === 'quality-skill-review-lab') {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const date = days => new Date(fixtureTime-days*864e5).toISOString().slice(0,10);
    const ratings = ['chart','design'].flatMap(skill=>Array.from({length:6},(_,i)=>({
      ...initialRating,model:'atlas-current',skills:[skill],date:date(7-i),
      ts:new Date(fixtureTime-(7-i)*864e5).toISOString(),first_try:i!==0,fixes:i===0?1:0,
    })));
    write('private/usage-log.jsonl',ratings.map(r=>JSON.stringify(r)).join('\n'));
    const add = (days,tool,model,bothOrders,entries) => {
      const scenarios = entries.map(([skill,result,holds])=>({
        id:skill+'-review',
        arms:[
          {arm:'none',skills:[],tokens:2000,fail:0,judge:3},
          {arm:skill,skills:[skill],tokens:2100,fail:0,judge:result==='win'?4:3,vsNone:{result,holds,gap:result==='win'?'clear':null}},
        ],
      }));
      write('private/history/'+date(days)+'-'+tool+'.json',JSON.stringify({date:date(days),tool,model,bothOrders,scenarios}));
    };
    add(15,'codex','atlas-current',true,[['chart','win',true],['design','tie',true]]);
    add(6,'codex','atlas-previous',true,[['chart','loss',true],['design','tie',true]]);
    add(4,'codex','atlas-current',true,[['chart','win',false]]);
    add(2,'claude-code','atlas-current',true,[['chart','loss',true],['design','loss',true]]);
  }

  if (['quality-skill-review-nearest','quality-skill-review-ambiguous','quality-skill-review-unkeyed'].includes(id)) {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const note = 'fix the signed values';
    const time = offset => new Date(fixtureTime+offset).toISOString();
    const unkeyed = id === 'quality-skill-review-unkeyed';
    const ambiguous = id === 'quality-skill-review-ambiguous' || unkeyed;
    const trials = ambiguous ? [['east',-12000],['west',-12000],['north',-35000]] : [['first',-210000],['second',-9000]];
    for (const [session, offset] of trials) {
      const message = text=>({type:'response_item',payload:{type:'message',role:'user',content:[{type:'input_text',text}]}});
      const records = [
        {type:'session_meta',payload:{id:session,cwd:'C:/fixture'}},
        {type:'turn_context',payload:{model:'synthetic-only',turn_id:'purchase'}},
        message('$chart Compare the signed inventories in '+session+'.'),
        message('<skill>\n<name>chart</name>\n<path>C:/fixture/chart/SKILL.md</path>\n</skill>'),
        ...(unkeyed ? [] : [
          {type:'turn_context',payload:{model:'synthetic-only',turn_id:'rating'}},
          message('$rate n '+note),
        ]),
      ].map((row,i)=>JSON.stringify({...row,timestamp:time(offset+i*1000)}));
      write('private/sessions/'+session+'.jsonl',records.join('\n'));
    }
    const saved = {...initialRating,project:'fixture',skills:['chart'],first_try:false,fixes:3,note};
    const baseline = {...initialRating,project:'fixture',skills:[],note:'valid plain comparison'};
    const ratings = ambiguous ? [saved,{...saved,session:'north',fixes:4},baseline] : [saved,baseline];
    write('private/usage-log.jsonl',ratings.map(row=>JSON.stringify(row)).join('\n'));
  }

  if (id === 'quality-skill-review' || id === 'quality-skill-review-mirrors') {
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
    const item = text => ['response_item',{type:'message',role:'user',content:[{type:'input_text',text}]}];
    const event = message => ['event_msg',{type:'user_message',message}];
    const context = turn_id => ['turn_context',{model:'synthetic-only',turn_id}];
    const load = name => item('<skill>\n<name>'+name+'</name>\n<path>C:/fixture/'+name+'/SKILL.md</path>\n</skill>');
    const complete = (text,turn_id) => ['event_msg',{type:'item_completed',turn_id,item:{type:'UserMessage',content:[{type:'text',text,text_elements:[]}]}}];
    const chart = 'Use $chart to compare the branches.';
    const rows = [
      ['session_meta',{id:'synthetic-holdout',cwd:'C:/fixture'}],
      context('a'),item(chart),event(chart),complete(chart,'a'),load('chart'),
      context('b'),item('$rate n missing signed values'),event('$rate n missing signed values'),
      context('c'),item('Draft this in my voice.'),load('my-voice'),
      complete('$design Apply the library style.','d'),
    ].map(([type,payload],i)=>({type,payload,timestamp:new Date(fixtureTime-20000+i*1000).toISOString()}));
    write('private/sessions/rollout.jsonl',rows.map(row=>JSON.stringify(row)).join('\n'));
    if (id==='quality-skill-review-mirrors') {
      const saved = {...initialRating,project:'fixture',skills:['chart'],first_try:false,fixes:2,note:'missing signed values'};
      const baseline = {...initialRating,skills:['none']};
      write('private/usage-log.jsonl',[saved,baseline].map(row=>JSON.stringify(row)).join('\n'));
    }
  }
}
