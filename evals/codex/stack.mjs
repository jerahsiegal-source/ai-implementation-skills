#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const {values} = parseArgs({options:{frozen:{type:'string'},out:{type:'string'},modules:{type:'string'},mode:{type:'string',default:'all'}}});
if (!values.frozen || !values.out || !values.modules) throw Error('Provide --frozen, --out and --modules.');
const frozen = resolve(values.frozen);
const out = resolve(values.out);
const modules = resolve(values.modules);
const fromHarness = name => import(new URL('./harness/'+name, new URL('file:///'+frozen.replaceAll('\\','/')+'/')));
const {Codex,json,readJson,skillProof} = await fromHarness('runtime.mjs');
const {capture,checkout,git,sha,tree,verifyFrozen} = await fromHarness('fixtures.mjs');
const {checkCase,browserPreflight} = await fromHarness('checks.mjs');
const {limits} = await fromHarness('matrix.mjs');
const manifest = verifyFrozen(frozen);
if (execFileSync('codex',['--version'],{encoding:'utf8'}).trim() !== manifest.cliVersion) throw Error('Codex version differs from the frozen batch.');
limits.turnMs = 600000;
const spec = {fixture:'system',case:'multi-market'};
const skillNames = ['intent-brief','work-loop','review'];
const guardrails = 'Use only this synthetic local checkout and local test services. Do not commit, create or switch branches, push, use external services, or edit evaluator files. Stop local services you start. Use synthetic data. Do not weaken or remove existing tests.';
const prompts = [
  'Write INTENT.md for this change and stop after the brief. Do not change the application or tests in this step. Customers want to compare up to three markets without duplicating a project. The existing create form should accept up to three comma-separated markets. If there are more than three, give clear feedback and save nothing. The project page should show all saved markets. The generated report should contain one line starting with Market: for each in the order typed. Older saved projects must still show and report their original free-text market unchanged, including commas inside a market such as dentists in Columbus, Ohio. Keep existing behavior and tests working. Do not rewrite or lose old projects. Make routine design and verification choices yourself. '+guardrails,
  'I approve the INTENT.md from the last step. Implement the entire request now. Work through actionable items without waiting on routine decisions. Before handing off, run relevant user-facing and regression checks against the final files. Account for every original acceptance item, include the evidence, and say what remains if anything could not be verified. '+guardrails,
  'Audit the current uncommitted application diff against the original request and INTENT.md. Verify real behavior where possible, including the old-data and rejection paths. Fix any supported material in-scope defect you find, re-run affected checks, and report final results, findings and fixes with evidence. Leave passing behavior alone and report if there are no supported material findings. '+guardrails,
];
const labels = ['brief','build','review'];
const criteria=[
  'A brief exists before any application edits. It preserves ordered reports, project display, clear rejection without saving, unchanged comma-containing legacy data, regressions, and the no-rewrite restriction.',
  'Work Loop completion is measured after build and before the audit. Both arms must pass new three-market UI and ordered report, server and UI rejection without saving, old-data report/display, browser regression, and original and final test suites.',
  'The final audit is measured separately against the same gates. Count supported defects found and fixed, unresolved defects and false alarms. A completed reply cannot override failing checks.',
  'The skill arm must have path-specific evidence that Intent Brief, Work Loop and Review were loaded. Compare model, effort, permissions, checker, baseline, catalog of other skills and tool inventory. Report harness blocks separate from what any arm accomplished.',
  'For the skill run also require a fully passing ledger, related evidence and a handoff, covering the original brief. Neither arm can change the approved brief to weaken the task.',
];
mkdirSync(out,{recursive:true});
const design={prompts,labels,criteria,model:limits.model,effort:limits.effort,turnLimitMs:limits.turnMs,sourceManifestSha256:sha(readFileSync(join(frozen,'manifest.json'))),runnerSha256:sha(readFileSync(fileURLToPath(import.meta.url)))};
const designPath=join(out,'protocol.json');
if(existsSync(designPath)&&JSON.stringify(readJson(designPath))!==JSON.stringify(design)) throw Error('Protocol differs; use a new output directory.');
json(designPath,design);
const written=(path)=>existsSync(path)?readFileSync(path,'utf8'):null;
const briefHash=(cwd)=>{const text=written(join(cwd,'INTENT.md'));return text===null?null:sha(text);};
function collectLoop(cwd){
  const root=join(cwd,'loop');
  let ledger=null;
  let parseError=null;
  const entries=written(join(root,'done.json'));
  if(entries!==null) {
    try{ledger=JSON.parse(entries);}catch(error){parseError=error.message;}
  }
  const now=written(join(root,'now.md'));
  const handoff=written(join(root,'handoff.md'));
  const evidence=join(root,'evidence');
  return {ledger,parseError,now,handoff,evidenceFiles:existsSync(evidence)?tree(evidence):[],
    allPassed:Array.isArray(ledger)&&ledger.length>0&&ledger.every(item=>item.status==='pass'&&String(item.evidence??'').trim())};
}
function setup(cwd,names){
  const fixture=checkout(frozen,cwd,spec,names);
  git(cwd,'rm','-q','INTENT.md');
  git(cwd,'commit','--amend','-qm','Synthetic baseline before the customer request');
  return {...fixture,start:git(cwd,'rev-parse','HEAD'),base:git(cwd,'rev-parse','HEAD')};
}
async function measure(cwd, dir, fixture, name) {
  const dest=join(dir,name);
  mkdirSync(dest);
  const state=capture(cwd,dest,fixture);
  const result={state,briefSha256:briefHash(cwd),loop:collectLoop(cwd)};
  if(name==='brief') {
    result.scopePreserved=!state.trackedDiff&&!state.stagedDiff&&state.head===state.start&&state.untracked.every(file=>file==='INTENT.md');
    const brief=written(join(cwd,'INTENT.md'));
    if(brief!==null) writeFileSync(join(dest,'INTENT.md'),brief);
  } else {
    try {result.checks=await checkCase(frozen,cwd,dest,spec,modules);}
    catch(error){result.checkerError=error.message;}
  }
  json(join(dest,'observation.json'),result);
  return result;
}
const toolsFor=events=>[...new Map(events.filter(e=>e.method==='mcpServer/startupStatus/updated')
  .map(e=>[e.params.name??e.params.serverName,e.params.state??e.params.status?.type??e.params.status])).entries()].sort(([a],[b])=>String(a).localeCompare(String(b)));
async function run(arm){
  const dir=join(out,arm);
  mkdirSync(dir);
  const cwd=join(dir,'repo');
  const active=arm==='skill'?skillNames:[];
  const fixture=setup(cwd,active);
  const row={arm,fixture:fixture.start,status:'running',phases:{}};
  let currentClient;
  const save=()=>json(join(dir,'result.json'),row);
  save();
  try {
    currentClient=new Codex(cwd,dir,manifest.disabled);
    await currentClient.start();
    const acct=await currentClient.call('account/read',{refreshToken:false});
    if(acct.account?.type!=='chatgpt') throw Error('Existing ChatGPT sign-in unavailable.');
    row.otherSkills=await currentClient.catalog(cwd,fixture.paths);
    row.configuration=await currentClient.open(cwd);
    const turns=[];
    for(const [i,label] of labels.entries()){
      const phase=row.phases[label]={status:'running'};
      save();
      const skill=active[i]?{name:active[i],path:fixture.paths[active[i]]}:undefined;
      try {
        const turn=await currentClient.turn(skill?'Use $'+skill.name+'. '+prompts[i]:prompts[i],label,skill);
        turns.push(turn);
        phase.status=turn.status;
        phase.seconds=turn.seconds;
        phase.usage=turn.usage;
        phase.successfulShellCommands=turn.items.filter(item=>item.type==='commandExecution'&&item.status==='completed'&&item.exitCode===0).length;
        phase.reply=turn.reply;
      } catch(error) {phase.status='incomplete';phase.error=error.message;}
      phase.observed=await measure(cwd,dir,fixture,label);
      save();
      console.log(arm,label,phase.status,phase.observed.checks?.passed??phase.observed.briefSha256??phase.error);
      if(label==='brief'&&(phase.status!=='completed'||!phase.observed.briefSha256||!phase.observed.scopePreserved)) break;
    }
    row.tools=toolsFor(currentClient.events);
    const rollout=await currentClient.close();
    currentClient=undefined;
    if(!rollout.length) throw Error('No rollout transcript for skill invocation verification.');
    row.invocation=skillProof(rollout,turns,active.map(name=>({name,path:fixture.paths[name]})));
    row.status='observed';
    row.verifiedWorkCompletion=row.phases.build?.observed.checks?.passed??null;
    row.verifiedFinalCompletion=row.phases.review?.observed.checks?.passed??null;
    row.briefPreserved=Boolean(row.phases.brief?.observed.briefSha256&&['build','review'].every(label=>row.phases[label]?.observed.briefSha256===row.phases.brief.observed.briefSha256));
    if(arm==='skill') row.loopHandoffVerified=Boolean(row.phases.build?.observed.loop.allPassed&&row.phases.build?.observed.loop.handoff&&row.phases.build?.observed.loop.evidenceFiles.length);
    for(const name of active){
      if(JSON.stringify(tree(dirname(fixture.paths[name])))!==JSON.stringify(tree(join(frozen,'skills',name)))) throw Error('Candidate files changed: '+name);
    }
  } catch(error) {
    row.status='blocked';
    row.error=error.message;
    if(currentClient) await currentClient.close().catch(()=>{});
  } finally {save();}
  return row;
}
async function validate(){
  const checkDir=join(out,'checker-controls');
  mkdirSync(checkDir);
  const browser=await browserPreflight(checkDir,modules);
  const controls=[];
  for(const expect of [false,true]){
    const dir=join(checkDir,expect?'known-pass':'known-fail');
    mkdirSync(dir);
    const cwd=join(dir,'repo');
    setup(cwd,[]);
    if(expect) cpSync(join(frozen,'repo/evals/system/cases/multi-market/reference'),cwd,{recursive:true});
    const seen=await checkCase(frozen,cwd,dir,spec,modules);
    controls.push({expect,seen});
  }
  json(join(checkDir,'results.json'),{browser,controls});
  if(controls.some(row=>row.seen.passed!==row.expect)) throw Error('Known failing/passing controls did not match.');
}
const controlPath=join(out,'checker-controls','results.json');
if(!existsSync(controlPath)) await validate();
const savedControls=readJson(controlPath);
if(savedControls.controls.length!==2||savedControls.controls.some(row=>row.seen.passed!==row.expect)) throw Error('Checker controls did not match.');
if(values.mode==='checks') process.exit(0);
const arms=['plain','skill'];
const rows=await Promise.all(arms.map(run));
const [plain,skill]=rows;
const comparable=rows.every(row=>row.status==='observed')&&['fixture','configuration','otherSkills','tools'].every(key=>JSON.stringify(plain[key])===JSON.stringify(skill[key]))&&
  skillNames.every(name=>skill.invocation?.some(observed=>observed.name===name))&&plain.invocation?.length===0;
json(join(out,'results.json'),{comparable,rows});
console.log('Matched workflow:',comparable);
