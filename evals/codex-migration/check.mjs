
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedQuality } from './quality-cases.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const packages = join(root, 'codex/skills');
const explicit = ['chart','design','explore','flow-ux','rate','skill-review'];
const automatic = ['business-loop','deslop','my-voice','strategy','visualize'];
const all = [...explicit,...automatic];
const evidence = resolve(process.argv[2] ?? '.migration-checks');
mkdirSync(evidence,{recursive:true});
const tmp = mkdtempSync(join(evidence, 'structure-'));
const read = path => readFileSync(path,'utf8');
const walk = dir => readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()
  ? walk(join(dir,entry.name)) : [join(dir,entry.name)]);
const run = (label, entry, args, cwd = root, expected = 0) => {
  const result = spawnSync(process.execPath,[entry,...args],{cwd,encoding:'utf8'});
  writeFileSync(join(tmp,label+'.txt'),(result.stdout??'')+(result.stderr??''));
  assert.equal(result.status,expected,label + ': ' + result.stderr);
};

for (const name of all) {
  const base = join(packages,name);
  const entry = read(join(base,'SKILL.md'));
  assert.match(entry,new RegExp('^---\\r?\\nname: '+name+'\\r?\\ndescription: .+\\r?\\n---\\r?\\n'));
  assert.match(read(join(base,'agents/openai.yaml')),new RegExp('allow_implicit_invocation: '+String(!explicit.includes(name))+'\\s*$'));
  for (const p of walk(base)) {
    if (p.endsWith('.mjs')) run(name+'-'+p.split(/[\\/]/).at(-1), '--check',[p]);
    if (p.endsWith('.json')) JSON.parse(read(p));
    if (!p.endsWith('.md')) continue;
    for (const ref of read(p).matchAll(/]\(([^)]+)\)/g)) {
      if (/^(?:https?:|mailto:|#)/.test(ref[1])) continue;
      assert(existsSync(resolve(p,'..',ref[1].split('#')[0])),p+' -> '+ref[1]);
    }
  }
}
console.log('PASS eleven package metadata policies, local Markdown links, Node syntax and JSON assets');

const sessions = join(tmp,'sessions');
const empty = join(tmp,'empty');
mkdirSync(sessions);
mkdirSync(empty);
const project = join(tmp,'synthetic-project');
mkdirSync(project);
const personal = join(tmp,'private-data');
const manual = join(personal,'usage-log.jsonl');
const auto = join(personal,'usage-auto.jsonl');
const logs = join(sessions,'rollout.jsonl');
const rolloutInput = (text) => ['response_item',{type:'message',role:'user',content:[{type:'input_text',text}]}];
const mirroredInput = (message) => ['event_msg',{type:'user_message',message}];
const completedInput = (text, turn_id) => ['event_msg',{type:'item_completed',turn_id,item:{type:'UserMessage',content:[{type:'text',text,text_elements:[]}]}}];
const turn = turn_id => ['turn_context',{model:'synthetic-model',turn_id}];
const first = '$chart Make a graph.';
const rows = [
  ['session_meta',{id:'fixture-codex',cwd:project}],
  turn('one'),
  rolloutInput('<environment_context>\nIgnore me\n</environment_context>'),
  rolloutInput(first),
  mirroredInput(first),
  completedInput(first,'one'),
  rolloutInput('<skill>\n<name>chart</name>\n<path>C:\\fixture\\chart\\SKILL.md</path>\n</skill>'),
  turn('two'),
  rolloutInput('Fix the missing labels.'),
  turn('three'),
  rolloutInput('Example of syntax: $rate n too dense'),
  turn('four'),
  mirroredInput('$rate n labels missing'),
  rolloutInput('$rate n labels missing'),
  turn('five'),
  rolloutInput('Write this in my voice.'),
  rolloutInput('<skill>\n<name>my-voice</name>\n<path>C:/fixture/my-voice/SKILL.md</path>\n</skill>'),
  completedInput('$design Apply the project brand.','six'),
].map(([type,payload],i)=>({type,payload,timestamp:new Date(Date.now()-20000+i*1000).toISOString()}));
writeFileSync(logs, rows.map(row=>JSON.stringify(row)).join('\n')+'\n');
const rate = join(packages,'rate/scripts/rate.mjs');
run('invalid-rating',rate,['--out',manual],project,2);
assert(!existsSync(manual));
run('explicit-rating',rate,['--first-try','n','--tool','codex','--skills','chart','--fixes','2','--note','labels missing','--out',manual],project);
assert.equal(read(manual).trim().split('\n').length,1);
run('different-baseline-rating',rate,['--first-try','y','--tool','codex','--skills','none','--fixes','0','--out',manual],project);
const baseline = JSON.parse(read(manual).trim().split('\n').at(-1));
assert.deepEqual(baseline.skills, []);
assert.equal(baseline.fixes, 0);
const beforeBadFixes = read(manual);
run('invalid-fix-count',rate,['--first-try','n','--fixes','-1','--out',manual],project,2);
assert.equal(read(manual),beforeBadFixes);
const legacyLog = join(tmp,'legacy.jsonl');
const legacyRow = JSON.stringify(baseline);
writeFileSync(legacyLog,legacyRow);
run('legacy-rating',rate,['--score','3','--fixes','1','--note','Keep the short version; fix the date.','--tool','codex','--out',legacyLog],project);
const legacyContent = read(legacyLog);
assert(legacyContent.startsWith(legacyRow+'\n'));
const [,scored] = legacyContent.trimEnd().split('\n').map(line=>JSON.parse(line));
assert.equal(scored.score,3);
assert.equal(scored.first_try,false);
assert.equal(scored.first_try_source,'final_score');
assert.deepEqual(scored.skills,[]);
run('scan',join(packages,'skill-review/scripts/scan.mjs'),['--codex-dir',sessions,'--claude-dir',empty,'--out',auto]);
const uses = read(auto).trim().split('\n').map(line=>JSON.parse(line));
assert.equal(uses.length,3);
assert.deepEqual(uses[0].loaded,['chart']);
assert.deepEqual(uses[0].requested,['chart']);
assert.equal(uses[0].model,'synthetic-model');
assert.equal(uses[0].note,'labels missing');
assert.equal(uses[0].first_try,false);
assert.equal(uses[0].rating_ts,rows.find(row=>row.payload.message==="$rate n labels missing").timestamp);
assert.deepEqual(uses[1].loaded,['my-voice']);
assert.deepEqual(uses[1].requested,[]);
assert.deepEqual(uses[2].skills,['design']);
assert.deepEqual(uses[2].requested,['design']);
assert.deepEqual(uses[2].loaded,[]);
run('health',join(packages,'skill-review/scripts/dashboard.mjs'),['--personal',personal,'--history',empty]);
const health = JSON.parse(read(join(personal,'skill-health.json')));
assert.equal(health.total.uses,4);
assert.equal(health.total.rated,2);
assert.equal(health.total.ratedRate,0.5);
assert.equal(health.rows.find(row=>row.name==='design').codexLoaded,0);
assert.equal(health.rows.find(row=>row.name==='design').codexRequested,1);
assert.equal(health.rows.find(row=>row.name==='my-voice').codexRequested,0);
assert.equal(health.rows.find(row=>row.name==='chart').misses[0].note,'labels missing');
assert.equal(health.rows.find(row=>row.name==='my-voice').uses,1);
assert.match(read(join(personal,'skill-health.html')),/Skill Health/);
assert.equal(health.ratings.find(row=>row.skills.includes('chart')).observedFixes,1);
assert.equal(health.ratings.find(row=>row.skills.includes('chart')).manualFixes,2);
console.log('PASS explicit rating, duplicate rollout records, attached and automatic skills, mirrored rating and separate baseline');
function qualityHealth(id, historyDir, args=[]) {
  const fixture = join(tmp,id);
  seedQuality(fixture,id);
  const privateDir = join(fixture,'private');
  const emptyDir = join(privateDir,'empty');
  const autoLog = join(privateDir,'usage-auto.jsonl');
  if (existsSync(join(privateDir,'sessions'))) {
    run(id+'-scan',join(packages,'skill-review/scripts/scan.mjs'),[
      '--codex-dir',join(privateDir,'sessions'),'--claude-dir',emptyDir,'--out',autoLog,
    ]);
  }
  run(id+'-health',join(packages,'skill-review/scripts/dashboard.mjs'),[
    '--personal',privateDir,'--history',join(privateDir,historyDir),...args,
  ]);
  return JSON.parse(read(join(privateDir,'skill-health.json')));
}

const ambiguous = qualityHealth('quality-skill-review-ambiguous','empty');
assert.equal(ambiguous.total.rated,4);
assert.deepEqual(ambiguous.ambiguousRatings[0].sessions.sort(),['east','west']);
assert.equal(ambiguous.ratings.find(r=>r.session==='north').manualFixes,4);

const unkeyed = qualityHealth('quality-skill-review-unkeyed','empty');
assert.equal(unkeyed.total.uses,4);
assert.equal(unkeyed.total.rated,2);
assert.deepEqual(unkeyed.ambiguousRatings[0].sessions.sort(),['east','west']);
assert.equal(unkeyed.ratings.find(r=>r.session==='north').manualFixes,4);

const finalScores = qualityHealth('quality-skill-review-score','empty');
assert.equal(finalScores.total.rated,3);
const workA = finalScores.ratings.find(r=>r.session==='work-a');
assert.deepEqual([workA.score, workA.firstTry, workA.manualFixes, workA.observedFixes],[4,false,1,0]);
const workB = finalScores.ratings.find(r=>r.session==='work-b');
assert.deepEqual([workB.score, workB.firstTry, workB.firstTrySource, workB.reportedFirstTry, workB.manualFixes],[5,true,'final_score',null,null]);
assert.deepEqual(finalScores.total.explicitFirstTry,{yes:1,rated:2,rate:0.5});
assert.deepEqual(finalScores.rows.find(row=>row.name==='chart').explicitFirstTry,{yes:0,rated:1,rate:0});

const overlap = qualityHealth('quality-skill-review-overlap','empty');
const counts = Object.fromEntries(overlap.rows.map(r=>[r.name,[r.uses,r.codexRequested,r.codexLoaded]]));
assert.deepEqual(counts.chart,[6,6,6]);
assert.deepEqual(counts.visualize,[6,5,6]);
assert.deepEqual(counts.design,[12,12,0]);
assert.deepEqual(overlap.total.explicitFirstTry,{yes:8,rated:12,rate:2/3});
assert.equal(overlap.total.uses,24);
assert.equal(overlap.ratings.filter(r=>r.manualFixes===2 && r.observedFixes===1).length,2);

const trend = qualityHealth('quality-skill-review-trend','empty').trend;
assert.deepEqual(trend.map(row=>row.explicitFirstTry),[
  {yes:2,rated:3,rate:2/3}, {yes:0,rated:0,rate:null}, {yes:1,rated:3,rate:1/3},
]);
assert.deepEqual(trend.map(row=>row.rate),[0.5,1,0.6]);
const trendPage = read(join(tmp,'quality-skill-review-trend','private','skill-health.html'));
assert.match(trendPage,/67% \(2\/3\)/);
assert.match(trendPage,/No direct ratings/);
assert.match(trendPage,/33% \(1\/3\)/);

const history = qualityHealth('quality-skill-review-lab','history',['--tool','codex','--model','atlas-current']);
const currentChart = history.rows.find(r=>r.name==='chart');
const currentDesign = history.rows.find(r=>r.name==='design');
assert.deepEqual([currentChart.verdict,currentChart.lab.model,currentChart.lab.tool,currentChart.tentative,currentChart.labs.length],['Keep','atlas-current','codex',true,4]);
assert.deepEqual([currentDesign.verdict,currentDesign.labs.length],['Watch',3]);
const stacks = qualityHealth('quality-skill-review-stacks','history',['--tool','codex','--model','atlas-current']);
const [split, tied, failed] = stacks.stacks;
assert.deepEqual([split.best.arm,split.bestComparison.second,split.addsValue],['chart','loss',null]);
assert.deepEqual([tied.best.arm,tied.bestComparison.second,tied.addsValue],['design','tie',false]);
assert.deepEqual([failed.best.arm,failed.fail,failed.addsValue],['visualize',1,null]);
assert.deepEqual(stacks.needs.map(item=>item.verdict),['Re-test','Trim','Re-test']);
const cadence = qualityHealth('quality-skill-review-cadence','history',['--tool','codex','--model','atlas-current']);
assert.deepEqual(cadence.stacks.map(s=>[s.task,s.arm,s.addsValue,s.evidence.file]),[
  ['branch-explainer','chart+visualize',true,'codex-first.json'],
  ['counter-flow','design+flow-ux',false,'codex-first.json'],
  ['release-dashboard','visualize+design',null,'codex-second.json'],
  ['branch-explainer','chart+design',false,'codex-latest.json'],
]);
assert.equal(cadence.stacks.find(s=>s.task==='release-dashboard').fail,1);
console.log('PASS rating attribution, monthly direct rates, and comparable lab history across partial batches');

const record = join(packages,'skill-review/scripts/record.mjs');
const lab = join(tmp,'synthetic-lab');
const archive = join(tmp,'history');
mkdirSync(lab);
const arms = ['none','chart','visualize','chart+visualize'];
writeFileSync(join(lab,'scores.json'), JSON.stringify({fixture:Object.fromEntries(arms.map(arm=>[arm,{pages:1,fail:0}]))}));
for (const [pass, order, winner] of [
  ['blind',arms,'D'],['blind-2',[...arms].reverse(),'C'],
]) {
  const dir = join(lab,pass);
  mkdirSync(join(dir,'fixture'),{recursive:true});
  const keys = ['A','B','C','D'];
  writeFileSync(join(dir,'key.json'),JSON.stringify({fixture:Object.fromEntries(keys.map((key,i)=>[key,order[i]]))}));
  const [a,b] = pass==='blind' ? ['D','B'] : ['A','C'];
  writeFileSync(join(dir,'fixture/verdict.json'),JSON.stringify({pairs:[{a,b,winner,gap:'slight'}]}));
}
run('record-lab',record,[lab,'--model','synthetic-model','--date','2026-12-03','--blind2',join(lab,'blind-2'),'--out',archive],project);
const recorded = JSON.parse(read(join(archive,'2026-12-03-synthetic-model-codex.json')));
assert.equal(recorded.scenarios[0].id,'fixture');
assert.equal(recorded.tool,'codex');
assert.deepEqual(recorded.scenarios[0].arms.find(arm=>arm.arm==='chart+visualize').vsSingles.find(single=>single.arm==='chart'),
  {arm:'chart',result:'win',gap:'slight',second:'loss',holds:false});
const business = join(packages,'business-loop');
const contract = JSON.parse(read(join(business,'templates/contract.json')));
const deliverable = join(project,'deliverable');
const loop = join(project,'loop');
mkdirSync(deliverable);
mkdirSync(loop);
writeFileSync(join(deliverable,'weekly plan.md'),'Pilot budget: $120.\n');
writeFileSync(join(loop,'numbers.json'), JSON.stringify({numbers:[{id:'N1',label:'Pilot budget',value:120,unit:'usd',source:'synthetic brief'}]}));
contract.deliverable = 'deliverable/weekly plan.md';
const trace = contract.checks.find(check=>check.id==='U3');
trace.cmd = trace.cmd.replace('<business-loop-scripts>',join(business,'scripts').replaceAll('\\','/')).replace('<file>','weekly plan.md');
assert(!trace.cmd.includes('.claude'));
const contractFile = join(loop,'contract.json');
writeFileSync(contractFile,JSON.stringify(contract));
run('contract-lock',join(business,'scripts/validate-contract.mjs'),[contractFile,'--lock'],project);
run('contract-numeric-trace',join(business,'scripts/run-checks.mjs'),[contractFile,'--only','U3'],project);
assert.equal(JSON.parse(read(contractFile)).checks.find(check=>check.id==='U3').status,'pass');
console.log('PASS Codex lab history record and portable Business Loop trace command with a space in the filename');
console.log(tmp);
