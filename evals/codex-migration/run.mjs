
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { quality } from './quality-cases.mjs';
import { fileURLToPath } from 'node:url';
import { Codex, comparablePath, json, skillProof } from '../codex/runtime.mjs';
import { limits } from '../codex/matrix.mjs';
import { cases, deps, implicitOnly, names, seed, waves } from './cases.mjs';

if (process.env.MIGRATION_MODEL) limits.model = process.env.MIGRATION_MODEL;
if (process.env.MIGRATION_TURN_MS) limits.turnMs = Number(process.env.MIGRATION_TURN_MS);

const repo = fileURLToPath(new URL('../../', import.meta.url));
const [destination, ...only] = process.argv.slice(2);
if (!destination) throw Error('Usage: node evals/codex-migration/run.mjs <new evidence dir> [case ...]');
for (const id of only) assert(cases[id], `Unknown case ${id}`);
const out = resolve(destination);
mkdirSync(out, { recursive: true });
const frozen = join(out,'frozen');
assert(!existsSync(frozen),'Use a fresh evidence directory.');
const selected = only.length ? only : Object.keys(cases);
const scheduled = waves.flat();
for (const id of selected) assert.equal(scheduled.filter(caseId=>caseId===id).length,1,`Schedule ${id} exactly once`);
const selectedSkills = [...new Set(selected.flatMap(id=>[cases[id][0],...(deps[cases[id][0]]??[])]))];
for (const skill of selectedSkills) cpSync(join(repo,'codex','skills',skill),join(frozen,skill),{recursive:true});
for (const kit of ['business-kit','design-kit']) cpSync(join(repo,'skills',kit),join(frozen,kit),{recursive:true});
// A local connector can keep the app-server's pipes open after the server exits.
// Retain crash evidence and bound cleanup so an interrupted case cannot stall the matrix.
async function closeRuntime(runtime) {
  const timeout = setTimeout(() => {
    runtime.proc.kill();
    runtime.proc.stdin.destroy();
    runtime.proc.stdout.destroy();
    runtime.proc.stderr.destroy();
  }, 8000);
  try { return await runtime.close(); }
  finally { clearTimeout(timeout); }
}

const catalogDir = join(out,'runtime-catalog');
mkdirSync(catalogDir,{recursive:true});
const probe = new Codex(catalogDir,catalogDir);
let known;
try {
  await probe.start();
  known = (await probe.call('skills/list',{cwds:[catalogDir],forceReload:true})).data[0].skills;
  json(join(catalogDir,'skills.json'),known);
} finally { await closeRuntime(probe); }
const isolateAll = process.env.MIGRATION_AMBIENT_SKILLS !== '1';
const evalSkill = skill => names.some(name=>skill.name===name||skill.name.endsWith(':'+name));
const disabled = known.filter(skill=>isolateAll||evalSkill(skill)).map(skill=>skill.path);

json(join(out,'run-settings.json'),{model:limits.model,effort:limits.effort,turnLimitMs:limits.turnMs,cases:selected,isolateAll});

function hashes(dir) {
  const result = {};
  function walk(current, prefix = '') {
    for (const entry of readdirSync(current, { withFileTypes:true }).sort((a,b)=>a.name.localeCompare(b.name))) {
      const path = join(current,entry.name);
      const relative = prefix+entry.name;
      if (entry.isDirectory()) walk(path,relative+'/');
      else if (entry.isFile()) result[relative] = createHash('sha256').update(readFileSync(path)).digest('hex');
    }
  }
  walk(dir);
  return result;
}


function plainPackageReferences(rollout) {
  return rollout.flatMap((row, index) => {
    if (row.type !== 'response_item' || !['custom_tool_call','function_call'].includes(row.payload?.type)) return [];
    const input = row.payload.input ?? row.payload.arguments ?? '';
    if (typeof input !== 'string') return [];
    const normalized = input.toLowerCase().replace(/[\\/]+/g,'/');
    const references = [...new Set(normalized.match(/(?:\.agents|\.codex|\/codex)\/skills\/[a-z0-9-]+\//g) ?? [])];
    return references.length ? [{line:index+1,references}] : [];
  });
}

async function run(id,arm) {
  const [name,prompt] = cases[id];
  const phase = join(out,id,arm);
  const cwd = join(phase,'project');
  if (existsSync(phase)) throw Error('Use a fresh output directory to preserve the previous attempt.');
  mkdirSync(cwd,{recursive:true});
  seed(cwd,id,phase,out);
  const input = hashes(cwd);
  json(join(phase,'input-hashes.json'),input);
  const install = name => join(cwd,'.agents','skills',name);
  if (arm === 'skill') {
    for (const skill of [name,...(deps[name]??[]),'business-kit','design-kit']) cpSync(join(frozen,skill),install(skill),{recursive:true});
    json(join(phase,'skill-hashes.json'),hashes(join(cwd,'.agents','skills')));
  }
  let runtime = new Codex(cwd,phase,disabled);
  let expected, problem, rollout, runtimeSettings;
  const turns = [];
  try {
    const allowed = arm === 'skill' ? [name,...(deps[name]??[])] : [];
    const local = new Set(allowed.map(skill=>comparablePath(join(install(skill),'SKILL.md'))));
    const activeSkills = available => available.filter(skill=>skill.enabled&&(isolateAll||evalSkill(skill)));
    const catalog = async () => {
      await runtime.start();
      return (await runtime.call('skills/list',{cwds:[cwd],forceReload:true})).data[0].skills;
    };
    let available = await catalog();
    const unexpected = activeSkills(available).filter(skill=>!local.has(comparablePath(skill.path)));
    if (unexpected.length) {
      json(join(phase,'skills-before-refresh.json'),available);
      await closeRuntime(runtime);
      runtime = new Codex(cwd,phase,[...new Set([...disabled,...unexpected.map(skill=>skill.path)])]);
      available = await catalog();
    }
    json(join(phase,'skills.json'),available);
    const active = activeSkills(available);
    assert.deepEqual(active.map(skill=>skill.name).sort(),allowed.sort(),'Unexpected candidate or companion enabled.');
    for (const skill of active) assert.equal(comparablePath(skill.path),comparablePath(join(install(skill.name),'SKILL.md')));
    const effective = available.filter(skill=>skill.name===name&&skill.enabled);
    assert.equal(effective.length,arm==='skill'?1:0,'Effective skill isolation failed.');
    if (arm === 'skill') {
      expected={name,path:join(install(name),'SKILL.md')};
      assert.equal(comparablePath(effective[0].path),comparablePath(expected.path));
    }
    runtimeSettings = await runtime.open(cwd);
    if (name === 'rate') turns.push(await runtime.turn('Give me two sentences describing a fictional café booking.','prior'));
    const loaded = arm === 'skill' && !implicitOnly(id) ? expected : undefined;
    const boundary = 'Comparison scope: Use the current project and normal tools. If this case provides a skill, its files will be in this project’s .agents/skills directory. Do not read or run a skill package or use artifacts from outside the current project. Follow the task’s narrower source and output scope.';
    turns.push(await runtime.turn(isolateAll ? boundary+'\n\n'+prompt : prompt,'task',loaded));
  } catch (error) {
    problem = error.message;
  } finally { rollout = await closeRuntime(runtime); }
  const proof = expected ? skillProof(rollout,turns,[expected]) : [];
  const reply = turns.at(-1)?.reply;
  const plainPackagePaths = arm === 'plain' ? plainPackageReferences(rollout) : [];
  const result = {id,arm,model:limits.model,runtime:runtimeSettings,turnLimitMs:limits.turnMs,isolateAll,prompt,expected,proof,plainPackagePaths,problem,reply};
  json(join(phase,'result.json'),result);
  console.log(JSON.stringify({id,arm,proof,problem}));
  return input;
}

for (const wave of waves) {
  await Promise.all(wave.filter(id=>!only.length||only.includes(id)).map(async id=>{
    const arms = quality[id] && Object.keys(quality).indexOf(id)%2 === 1 ? ['plain','skill'] : ['skill','plain'];
    if (implicitOnly(id)) arms.splice(1);
    const inputs = [];
    for (const arm of arms) inputs.push(await run(id,arm));
    if (inputs.length === 2) assert.deepEqual(inputs[0],inputs[1],`Paired fixture changed: ${id}`);
    json(join(out,id,'pair.json'),{id,arms,identicalInputs:inputs.length === 2,checks:quality[id]?.checks});
  }));
}
