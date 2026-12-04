
import { spawn } from 'node:child_process';
import { createWriteStream, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases, deps, implicitOnly, names, seed, waves } from './cases.mjs';

const repo = fileURLToPath(new URL('../../',import.meta.url));
const [target,...selection] = process.argv.slice(2);
if (!target) throw Error('Usage: node evals/codex-migration/cli.mjs <new evidence dir> [case ...]');
const out = resolve(target);
if (existsSync(out)) throw Error('Choose a new evidence directory.');
mkdirSync(out,{recursive:true});
const model = process.env.MIGRATION_MODEL || 'gpt-6.2-sol';
const timeoutMs = Number(process.env.MIGRATION_TURN_MS || 150000);
const sourceFiles = names.map(name=>join(repo,'codex','skills',name,'SKILL.md'));
const homePaths = names.flatMap(name=>['.agents','.codex'].map(dir=>join(homedir(),dir,'skills',name,'SKILL.md')));
const disabledPaths = [...sourceFiles,...homePaths];
const bindings = disabledPaths.map(path=>'{path='+JSON.stringify(path)+',enabled=false}');
const cleanEnvironment = Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('CODEX_')||key==='CODEX_HOME'));
const normalize = text => text.toLowerCase().replaceAll('\\','/');

function launch(cwd,args,prompt,phase) {
  return new Promise(accept=>{
    const eventFile=join(phase,'events.jsonl');
    const stderrFile=join(phase,'stderr.txt');
    const proc=spawn('codex',args,{cwd,env:cleanEnvironment,stdio:['pipe','pipe','pipe'],windowsHide:true});
    const events=createWriteStream(eventFile);
    const stderr=createWriteStream(stderrFile);
    proc.stdout.pipe(events);
    proc.stderr.pipe(stderr);
    proc.stdin.on('error',()=>{});
    proc.stdin.end(prompt);
    let timedOut=false;
    const timer=setTimeout(()=>{
      timedOut=true;
      proc.kill();
      proc.stdin.destroy();
      proc.stdout.destroy();
      proc.stderr.destroy();
      events.end();
      stderr.end();
    },timeoutMs);
    proc.once('error',error=>{
      clearTimeout(timer);
      accept({error:error.message,events:[]});
    });
    proc.once('close',(code,signal)=>{
      clearTimeout(timer);
      const finish=()=>{
        const rows=existsSync(eventFile)?readFileSync(eventFile,'utf8').split('\n').flatMap(line=>{
          try { return [JSON.parse(line)]; } catch { return []; }
        }):[];
        accept({code,signal,timedOut,events:rows});
      };
      if (events.writableFinished) finish();
      else events.once('finish',finish);
    });
  });
}

async function run(id,arm) {
  const [skill,task] = cases[id];
  const phase = join(out,id,arm);
  const cwd = join(phase,'project');
  mkdirSync(cwd,{recursive:true});
  seed(cwd,id,phase,out);
  const local = name=>join(cwd,'.agents','skills',name);
  const entry = join(local(skill),'SKILL.md');
  if (arm==='skill') {
    for (const name of [skill,...(deps[skill]??[])]) cpSync(join(repo,'codex','skills',name),local(name),{recursive:true});
    for (const kit of ['design-kit','business-kit']) cpSync(join(repo,'skills',kit),local(kit),{recursive:true});
  }
  const skillOverrides = arm==='plain'
    ? bindings.concat(names.map(name=>'{name='+JSON.stringify(name)+',enabled=false}'))
    : bindings;
  const opts = ['-a','never','exec','--json','--ephemeral','--ignore-user-config','--skip-git-repo-check',
    '-s','workspace-write','-m',model,'-C',cwd,'-c','skills.config=['+skillOverrides.join(',')+']','-'];
  let prompt = task;
  if (arm==='skill' && !implicitOnly(id)) {
    prompt = 'Explicitly use $'+skill+' by reading this exact package first: '+entry+'.\n\n'+task;
  }
  if (id==='rate'||id==='rate-near') prompt='Context: Your prior two-sentence reply about the fictional café was too dense and I requested one revision. No prior skills were used.\n\n'+prompt;
  prompt += '\n\nLocal synthetic test. Work only in this project. Use local tools and skip unavailable optional connectors.';
  writeFileSync(join(phase,'prompt.txt'),prompt+'\n');
  writeFileSync(join(phase,'config.json'),JSON.stringify({arm,model,timeoutMs,entry:arm==='skill'?entry:null,skillOverrides},null,2)+'\n');
  const run=await launch(cwd,opts,prompt,phase);
  const items=run.events.filter(e=>e.type==='item.completed').map(e=>e.item);
  const loaded=items.find(i=>i.type==='command_execution'&&i.exit_code===0&&
    normalize(i.command||'').includes(normalize(entry))&&(i.aggregated_output||'').includes('name: '+skill));
  const reply=items.findLast(i=>i.type==='agent_message')?.text;
  const finished=run.events.some(e=>e.type==='turn.completed');
  const error=run.error||run.events.findLast(e=>e.type==='error'||e.type==='turn.failed')?.message;
  const problem=finished?null:(run.timedOut?'timed out':error||String(run.code??run.signal));
  const result={id,arm,model,finished,problem,proof:loaded?{path:entry,method:'successful exact path read',item:loaded.id}:null,reply};
  writeFileSync(join(phase,'result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({id,arm,model,finished,problem,proof:result.proof}));
}

for (const wave of waves) {
  await Promise.all(wave.filter(id=>!selection.length||selection.includes(id)).map(async id=>{
    await run(id,'skill');
    if (!implicitOnly(id)) await run(id,'plain');
  }));
}
