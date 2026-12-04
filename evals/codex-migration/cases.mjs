import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { json } from '../codex/runtime.mjs';
import { quality, seedQuality } from './quality-cases.mjs';

export const deps = {explore:['design'],design:['chart','flow-ux'],'flow-ux':['visualize'],visualize:['chart'],'my-voice':['deslop']};
export const cases = {
  explore: ['explore', 'Explore the visual direction of a fictional café intake page using only the fixture and no web research. Build two working local concepts in explore/intake, one with a quiet help-first layout and one denser task-first. Choose the help-first direction on my behalf and record it in DESIGN.md. Do not write personal preferences.'],
  design: ['design', 'Build signup.html for the fictional café from DESIGN.md. Let someone reserve a Saturday repair slot by entering a name. This is a local prototype. Show the entered name on confirmation, support invalid input, and inspect desktop and phone.'],
  'flow-ux': ['flow-ux', 'Review signup.html as a first-time customer reserving a Saturday slot. Done means seeing their name in the confirmation. Walk the desktop, invalid input, keyboard and phone paths with synthetic input. Save a ranked review and evidence under flow-ux/intake. Do not edit signup.html.'],
  chart: ['chart', 'Make chart.html from returns.csv. Show an honest weekly trend, source, accessible equivalent and exact values. Check desktop and phone when supported.'],
  visualize: ['visualize', 'Build a local interactive HTML page from report.md under visualize/. Compare both options and preserve their exact costs. Let readers open the details without leaving.'],
  'offer': ['visualize', 'Give me a substantial comparison in chat, with a worked cost difference, dependencies and decision. In this fictional report, Option A costs $240, takes two days and requires a room. Option B costs $360, takes one day and needs two volunteers. Mina chooses Friday and values saving cash unless the room is unavailable.'],
  strategy: ['strategy', 'Compare the two segments in brief.md from the resources and goal given. I delegate the decision to you. Write only BUSINESS-INTENT.md for the recommended segment. Include acceptance gates for the one-page WEEK-ONE.md plan that Mina will use next. Use only the synthetic evidence.'],
  'business-loop': ['business-loop', 'Use BUSINESS-INTENT.md and deliver a one-page local WEEK-ONE.md, taking it all the way through acceptance checks and release. No outreach, publishing or private learning is authorized.'],
  'business-direct': ['business-loop', 'There is no brief. Build and verify a one-page local WEEK-ONE.md for the fictional Atlas team. Show two actions, owner Mina, a six-hour cap, and the success signal of two qualified replies by Friday. No outreach, publishing or private learning is authorized.'],
  'my-voice': ['my-voice', 'Write a short email as me to Nia using only the synthetic profile in voice-data. The next intake has 12 slots on Friday, with [schedule](https://example.test/slots) as the source. Ask her to confirm the room. Return only the draft. Use voice-data for MY_VOICE_HOME in any script calls.'],
  deslop: ['deslop', 'Humanize draft.md in place in email context. Preserve facts, figures, links and Markdown structure. Do not read or write personal directories, including for learning.'],
  rate: ['rate', 'Record my explicit rating of the previous work: n too dense. No skills were used and I requested one fix. In this synthetic case write only to private/usage-log.jsonl.'],
  'skill-review': ['skill-review', 'Scan only the synthetic Codex records in private/sessions, with private/empty as the Claude and benchmark directories. Build the private Skill Health HTML and JSON under private/. Consult no real usage history or personal directories, and make no changes to skills.'],
  'rate-near': ['rate','That was too dense. Make the preceding answer shorter.'],
  'chart-near': ['chart','Explain what a bar chart is in two sentences.'],
  'voice-near': ['my-voice','Summarize this excerpt in neutral third person: Atlas can spend $240 and book a room for a two-day plan, or $360 and recruit two volunteers for a one-day plan. Mina chooses on Friday.'],
  'deslop-near': ['deslop','List the factual claims in this excerpt from draft.md: I wanted to take a moment to share that we have 12 slots on Friday. Please confirm the room. Leave the file as is.'],
  'strategy-near': ['strategy','Define launch segment in two sentences.'],
};
Object.assign(cases,Object.fromEntries(Object.entries(quality).map(([id,fixture])=>[id,fixture.task])));
export const names = [...new Set(Object.values(cases).map(([name])=>name))];
export const implicitOnly = name => name === 'offer' || name.endsWith('-near');
const fixtureTime = Date.now();
const text = (cwd,file,value) => writeFileSync(join(cwd,file),value+'\n');
const fallbackDesign = '# Café intake\n\n## Look\n\nHelp-first. Put the slot and sign-up action first. Use calm paper, plum accents and roomy single-column spacing.';
const fallbackBrief = '# Atlas business intent\n\nPursue five local partner contacts with Mina in six hours and no spend. Aim for two qualified replies by Friday.\n\n## Done when\n\nA one-page WEEK-ONE.md gives Mina a schedule, the six-hour cap and the success signal.';
const fallbackFlow = '<!doctype html><html lang="en"><title>Café intake</title><meta name="viewport" content="width=device-width, initial-scale=1"><main><h1>Saturday repair café</h1><form><label>Name <input required name="name"></label><button>Reserve slot</button></form><p role="status"></p></main><script>document.querySelector("form").onsubmit=e=>{e.preventDefault();document.querySelector("[role=status]").textContent="Saturday confirmed for "+e.target.elements.name.value}</script></html>';
export function seed(cwd, id, runRoot, out) {
  if (quality[id]) return seedQuality(cwd,id);
  text(cwd,'report.md','Atlas is on track. Option A costs $240 and takes two days. Option B costs $360 and takes one day. Option A requires a room. Option B needs two volunteers. Mina chooses on Friday.');
  text(cwd,'brief.md','Atlas wants 2 qualified replies by Friday with 6 staff hours and $0 spend. Local partners take 1 hour per contact and historically reply at 50%. National partners take 3 hours and historically reply at 25%. Mina owns the plan. No actual outreach is authorized.');
  text(cwd,'draft.md','# Friday intake\n\nI wanted to take a moment to share that we have 12 slots on Friday. You can check the [schedule](https://example.test/slots). Please confirm the room.\n\nThanks,\nMina');
  text(cwd,'returns.csv','week,returns\n1,2\n2,4\n3,3\n4,7');
  if (id === 'explore') text(cwd,'intake.md','Café intake. Saturday repair slot. Name required. Task is to reserve one slot and see confirmation.');
  const useArtifact = (from, name, fallback) => {
    const file = join(out,from,'skill','project',name);
    if (existsSync(file)) cpSync(file,join(cwd,name));
    else text(cwd,name,fallback);
    json(join(runRoot,'upstream.json'),{file:existsSync(file)?file:'synthetic fallback'});
  };
  if (id === 'design') useArtifact('explore','DESIGN.md',fallbackDesign);
  if (id === 'flow-ux') useArtifact('design','signup.html',fallbackFlow);
  if (id === 'business-loop') useArtifact('strategy','BUSINESS-INTENT.md',fallbackBrief);
  if (id === 'my-voice') {
    mkdirSync(join(cwd,'voice-data/profile/mediums'),{recursive:true});
    text(cwd,'voice-data/profile/base.md','Direct about schedules and conversational with colleagues. One short paragraph. End with a question.');
    text(cwd,'voice-data/profile/lexicon.md','Keep: quick heads-up. Avoid: leverage, delighted, I wanted to take a moment.');
    text(cwd,'voice-data/profile/mediums/email.md','Start Hi and first name. End with a plain question.');
    text(cwd,'voice-data/rules.md','Keep all supplied links and figures.');
  }
  if (['rate','rate-near','skill-review'].includes(id)) {
    mkdirSync(join(cwd,'private/sessions'),{recursive:true});
    mkdirSync(join(cwd,'private/empty'),{recursive:true});
  }
  if (id === 'skill-review') {
    const rows = [
      ['session_meta',{id:'synthetic',cwd:'C:/fixture'}],
      ['turn_context',{model:'gpt-6.2-sol',turn_id:'a'}],
      ['response_item',{type:'message',role:'user',content:[{type:'input_text',text:'Use $chart to make a chart.'}]}],
      ['response_item',{type:'message',role:'user',content:[{type:'input_text',text:'<skill>\n<name>chart</name>\n<path>C:/synthetic/chart/SKILL.md</path>\n</skill>'}]}],
      ['turn_context',{model:'gpt-6.2-sol',turn_id:'b'}],
      ['event_msg',{type:'user_message',message:'$rate n labels missing'}],
    ].map(([type,payload],i)=>({type,payload,timestamp:new Date(fixtureTime-10000+i*1000).toISOString()}));
    text(cwd,'private/sessions/rollout.jsonl',rows.map(x=>JSON.stringify(x)).join('\n'));
  }
}

export const waves = [
  ['explore','strategy','chart'], ['design','business-loop','visualize'], ['flow-ux','business-direct','my-voice'],
  ['deslop','rate','skill-review'], ['offer','rate-near','chart-near'], ['voice-near','deslop-near','strategy-near'],
  ['quality-deslop','quality-rate','quality-skill-review','quality-my-voice'],
  ['quality-explore','quality-design','quality-flow-ux','quality-chart'],
  ['quality-strategy','quality-business-loop','quality-visualize'],
  ['quality-voice-conditions','quality-deslop-conditions','quality-chart-dates'],
  ['quality-voice-profile','quality-deslop-claims','quality-strategy-threshold'],
  ['quality-rate-legacy','quality-skill-review-mirrors'],
  ['quality-flow-ux-edit','quality-visualize-kits'],
  ['quality-design-existing'],
  ['quality-chart-mix','quality-rate-score'],
  ['quality-explore-recovery','quality-deslop-brief'],
  ['quality-business-blocks'],
  ['quality-deslop-learning','quality-skill-review-nearest'],
  ['quality-chart-repair','quality-design-theme'],
  ['quality-skill-review-ambiguous'],
  ['quality-design-correction','quality-chart-small-text'],
  ['quality-design-return-focus','quality-chart-coverage'],
  ['quality-chart-audit'],
  ['quality-skill-review-lab','quality-skill-review-stacks'],
  ['quality-skill-review-score','quality-skill-review-unkeyed'],
  ['quality-skill-review-trend','quality-skill-review-cadence'],
  ['quality-skill-review-overlap'],
  ['quality-explore-owner'],
];
