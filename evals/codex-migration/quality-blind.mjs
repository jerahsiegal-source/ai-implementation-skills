import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomInt } from 'node:crypto';
import { Codex, json } from '../codex/runtime.mjs';
import { limits } from '../codex/matrix.mjs';
import { quality, seedQuality } from './quality-cases.mjs';

const artifact = {
  'quality-my-voice':'task-reply.md',
  'quality-deslop':'project/draft.md',
  'quality-voice-conditions':'task-reply.md',
  'quality-deslop-conditions':'project/draft.md',
  'quality-deslop-claims':'project/draft.md',
  'quality-deslop-brief':'project/update.md',
  'quality-strategy':'project/BUSINESS-INTENT.md',
  'quality-strategy-threshold':'project/BUSINESS-INTENT.md',
  'quality-business-loop':'project/PICKUP-WEEK.md',
  'quality-business-blocks':'project/PILOT.md',
  'quality-chart-audit':'project/CHART-REVIEW.md',
};
const visuals = {
  'quality-design': ['0-pickup-desktop-light.png','0-pickup-phone-dark.png','0-pickup-phone-dark-invalid.png'],
  'quality-design-theme': ['0-dispatch-desktop-light.png','0-dispatch-small-light-open-dusk.png'],
  'quality-design-correction': ['0-kiosk-desktop-light.png','0-kiosk-small-light-large-error.png'],
  'quality-chart-small-text': ['0-chart-desktop-light.png','0-chart-phone-light.png'],
  'quality-chart-coverage': ['0-chart-desktop-light.png','0-chart-phone-light.png'],
};
const [batch, target, ...ids] = process.argv.slice(2);
if (!batch || !target || !ids.length) throw Error('Usage: node quality-blind.mjs <evidence-dir> <new review-dir> <case...>');
const source = resolve(batch);
const out = resolve(target);
limits.model = process.env.MIGRATION_MODEL || limits.model;
limits.turnMs = 120000;
const read = path => readFileSync(path,'utf8');
const root = join(out,'catalog');
mkdirSync(root,{recursive:true});
const probe = new Codex(root,root);
let disabled;
try {
  await probe.start();
  disabled = (await probe.call('skills/list',{cwds:[root],forceReload:true})).data[0].skills.map(skill=>skill.path);
} finally { await probe.close(); }

function fixture(dir,id) {
  seedQuality(dir,id);
  if (quality[id].task[0]==='my-voice') {
    return ['profile/base.md','profile/lexicon.md','profile/mediums/email.md','rules.md'].map(path=>read(join(dir,'voice-data',path))).join('\n');
  }
  if (visuals[id]) {
    const files = id === 'quality-chart-small-text' ? ['clips.csv'] : id === 'quality-chart-coverage' ? ['counts.csv','notes.md'] : id === 'quality-design' ? ['DESIGN.md','inventory.md'] : ['DESIGN.md'];
    return files.map(path=>read(join(dir,path))).join('\n');
  }
  if (id === 'quality-chart-audit') return ['counts.csv','dispatch-view.html'].map(path=>read(join(dir,path))).join('\n');
  const file = {'deslop':id==='quality-deslop-brief' ? 'update.md' : 'draft.md','strategy':'brief.md','business-loop':'BUSINESS-INTENT.md'}[quality[id].task[0]];
  return read(join(dir,file));
}

await Promise.all(ids.map(async id=>{
  assert(artifact[id] || visuals[id], 'No comparison artifact configured for '+id);
  const caseRoot = join(out,id);
  assert(!existsSync(caseRoot), 'Use a fresh review destination for '+id);
  mkdirSync(caseRoot,{recursive:true});
  const data = fixture(join(caseRoot,'fixture'),id);
  const labels = randomInt(2) ? ['plain','skill'] : ['skill','plain'];
  const texts = artifact[id] ? Object.fromEntries(labels.map(arm=>[arm,read(join(source,id,arm,artifact[id]))])) : null;
  const [first,second] = await Promise.all([labels,labels.slice().reverse()].map(async (order,index)=>{
    const runRoot = join(caseRoot,'order-'+(index+1));
    mkdirSync(runRoot);
    const images = order.flatMap((arm,armIndex)=>(visuals[id]??[]).map((filename,viewport)=>{
      const image = join(runRoot,`${armIndex===0?'A':'B'}-${viewport+1}.png`);
      copyFileSync(join(source,'browser-checks',id,arm,filename),image);
      return image;
    }));
    const [shownA,shownB] = order.map(arm=>texts?.[arm]);
    const test = quality[id];
    const prompt = [
      `You are independently comparing two ${images.length?'rendered designs':'completed text artifacts'}. Evaluate only the provided material, with no tools. Do not infer how either artifact was produced.`,
      'Choose A or B only for a material improvement to the recipient or decision-maker with no material regression. Otherwise choose tie. Concrete facts, constraints, meaning and usability outrank polish. Ignore filename, rendering wrappers and superficial style.',
      'Return only a JSON object with winner (A, B, or tie), evidence (up to four concrete differences tied to the request), and materialFailures (array of missed constraints by letter).',
      'USER REQUEST\n'+test.task[1],'SOURCE FACTS AND STYLE\n'+data,
      'REQUIRED\n'+test.checks.required.join('\n'),'ADDITIONAL QUALITY\n'+test.checks.advantage.join('\n'),
      ...(images.length ? [
        `The first ${visuals[id].length} images are candidate A and the remaining images are candidate B. Each candidate shows the same sequence of desktop and narrow views. Judge visible hierarchy, readability, state communication and fidelity to the project direction. Do not infer interactions from still images.`,
      ] : ['CANDIDATE A\n'+shownA,'CANDIDATE B\n'+shownB]),
    ].join('\n\n');
    const runtime = new Codex(runRoot,runRoot,disabled);
    let reply;
    try {
      await runtime.start();
      await runtime.open(runRoot);
      reply = (await runtime.turn(prompt,'blind',undefined,images)).reply;
    } finally { await runtime.close(); }
    const judgment = JSON.parse(reply.trim().replace(/^~~~(?:json)?\s*|\s*~~~$/g,'').replace(/^```(?:json)?\s*|\s*```$/g,''));
    assert(['A','B','tie'].includes(judgment.winner));
    return { order, judgment, winner:judgment.winner==='tie' ? 'tie' : order[judgment.winner==='A' ? 0 : 1] };
  }));
  const result = { id, outcome:first.winner===second.winner?first.winner:'disagreement', first, second };
  json(join(caseRoot,'result.json'),result);
  console.log(JSON.stringify(result));
}));
