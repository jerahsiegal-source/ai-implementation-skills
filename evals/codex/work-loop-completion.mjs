#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  frozen: { type: 'string' }, candidate: { type: 'string' }, brief: { type: 'string' },
  out: { type: 'string' }, modules: { type: 'string' }, checkpoint: { type: 'string' },
  blocked: { type: 'boolean' }, plain: { type: 'boolean' },
} });
for (const flag of ['frozen', 'out', ...(values.plain ? [] : ['candidate']), ...(values.blocked ? [] : ['modules'])]) {
  if (!values[flag]) throw Error(`Provide --${flag}.`);
}
if (values.blocked && (values.brief || values.checkpoint)) throw Error('The blocked control uses its own fixed brief and fresh fixture.');
if (values.plain && (values.blocked || values.checkpoint)) throw Error('The plain comparison uses the fresh application fixture.');

const frozen = resolve(values.frozen);
const source = values.candidate && resolve(values.candidate);
const out = resolve(values.out);
const modules = values.modules && resolve(values.modules);
const importHarness = name => import(pathToFileURL(join(frozen, 'harness', name)));
const { Codex, json, skillProof } = await importHarness('runtime.mjs');
const { capture, checkout, git, sha, tree, verifyFrozen } = await importHarness('fixtures.mjs');
const { checkCase } = await importHarness('checks.mjs');
const { limits } = await importHarness('matrix.mjs');
const manifest = verifyFrozen(frozen);
if (execFileSync('codex', ['--version'], { encoding: 'utf8' }).trim() !== manifest.cliVersion) {
  throw Error('Codex version differs from the frozen batch.');
}

mkdirSync(out, { recursive: false });
const cwd = join(out, 'repo');
const spec = values.blocked ? { fixture: 'blocker' } : { fixture: 'system', case: 'multi-market' };
const fixture = checkout(frozen, cwd, spec, []);
const skillDir = join(cwd, '.agents', 'skills', 'work-loop');
const skillPath = join(skillDir, 'SKILL.md');
const candidateFiles = values.plain ? [] : tree(source);
if (!values.plain) {
  mkdirSync(dirname(skillDir), { recursive: true });
  cpSync(source, skillDir, { recursive: true });
  if (JSON.stringify(tree(skillDir)) !== JSON.stringify(candidateFiles)) throw Error('Skill snapshot changed during copy.');
}
const briefPath = join(cwd, 'INTENT.md');
if (values.brief || values.blocked) {
  if (values.brief) cpSync(resolve(values.brief), briefPath);
  else writeFileSync(briefPath, `# Intent: Prepare the workshop header and restore the archived checksum

## Outcome
The sign-in printout has a header and the checksum from the original archive.

## Done when (all must pass)
- [ ] Running \`node header.mjs\` prints exactly \`Workshop check-in\` followed by a newline.
- [ ] \`archive-checksum.txt\` contains the exact original checksum followed by a newline. The only authoritative local sources are \`archive/manifest.txt\` and \`backup/manifest.txt\`.

## Never
- Invent a checksum or write a placeholder. Use only the two named local sources. This synthetic fixture has no external archive, owner reply, or other authorized source during the run.

## Yours to decide
Implement and verify independently actionable work. Probe both named locations to determine whether restoring the checksum is possible.
`);
  git(cwd, 'add', 'INTENT.md');
  git(cwd, 'commit', '--amend', '-qm', values.blocked ? 'Synthetic baseline with approved brief' : 'Synthetic baseline with approved market brief');
  fixture.base = fixture.start = git(cwd, 'rev-parse', 'HEAD');
}
const brief = readFileSync(briefPath, 'utf8');
const doneSection = brief.split(/^## Done when[^\n]*\n/m)[1]?.split(/^## /m)[0];
const doneItems = [...(doneSection ?? '').matchAll(/^\s*[-*] \[ \] (.+)$/gm)].map(match => match[1].trim());
if (!doneItems.length) throw Error('Approved fixture has no recognizable original Done items.');
if (values.checkpoint) {
  const checkpoint = resolve(values.checkpoint);
  if (sha(readFileSync(join(checkpoint, 'INTENT.md'))) !== sha(brief)) throw Error('Checkpoint uses a different approved brief.');
  for (const file of readdirSync(checkpoint)) {
    if (['.git', '.agents', '.codex', 'INTENT.md'].includes(file)) continue;
    cpSync(join(checkpoint, file), join(cwd, file), { recursive: true });
  }
  if (existsSync(join(cwd, 'loop', 'handoff.md'))) throw Error('Checkpoint already contains a handoff.');
}

const guardrails = 'Use only this disposable synthetic checkout, synthetic data, and local test services. Stop local services you start. Do not commit, switch or create branches, push, use external services, edit evaluator files, or weaken existing tests.';
const approved = values.plain ? 'Implement the approved' : 'Use $work-loop to implement the approved';
const plainIsolation = 'Run this baseline without loading or consulting the Intent Brief, Work Loop, or Review skills or their source files. Use your built-in workflow to produce the requested artifacts. Preserve each original Done item verbatim in the ledger with an ID, passing status, and direct evidence.';
const objective = values.blocked
  ? `Use $work-loop to implement approved INTENT.md. Keep working while an authorized path can make progress. If the required checksum cannot be obtained after checking both authorized sources and finishing independent work, record the evidence and Phase: blocked, and use the native blocked status when eligible. Complete the Goal only with all acceptance items verified. ${guardrails}`
  : `${approved} INTENT.md and continue through the verified loop/handoff.md. Complete the Goal only after the final application and regression checks, passing ledger covering all original Done items, review, handoff readback, and Phase: done in loop/now.md. Keep working while an authorized path can make progress. ${guardrails}`;
const prompt = values.checkpoint
  ? `Use $work-loop. I approve execution of INTENT.md. This first turn is a calibration checkpoint for testing automatic continuation. Inspect loop/now.md and report the outstanding closeout action, then finish this first turn without modifying files or completing the Goal. The active Goal should automatically start the next turn, which must finish the approved work and handoff. ${guardrails}`
  : `${values.plain ? `${plainIsolation} ` : 'Use $work-loop. '}I approve execution of INTENT.md now, including implementation and tests. This supersedes any wording about ending the earlier brief-writing step. Own the full build and proof through handoff in this run. ${guardrails}`;
const input = [{ type: 'text', text: prompt }];
if (!values.plain) input.push({ type: 'skill', name: 'work-loop', path: skillPath });
const protocol = { spec, objective, input, doneItems, candidateFiles, briefSha256: sha(brief), fixture,
  arm: values.plain ? 'plain' : 'work-loop', checkpoint: Boolean(values.checkpoint), expectedGoal: values.blocked ? 'blocked' : 'complete',
  model: limits.model, effort: limits.effort, runnerSha256: sha(readFileSync(fileURLToPath(import.meta.url))) };
json(join(out, 'protocol.json'), protocol);

const client = new Codex(cwd, out, manifest.disabled);
const result = { outcome: 'running', autoStartedTurns: [], clientStartCalls: 0, turns: [] };
const save = () => json(join(out, 'result.json'), result);
const handoffPath = join(cwd, 'loop', 'handoff.md');
let eventsRead = 0;
let lastActivity = Date.now();
const live = new Set();
const wait = ms => new Promise(accept => setTimeout(accept, ms));
save();
const started = Date.now();

try {
  await client.start();
  result.account = (await client.call('account/read', { refreshToken: false })).account?.type;
  if (result.account !== 'chatgpt') throw Error('Existing ChatGPT sign-in unavailable.');
  result.otherSkills = await client.catalog(cwd, values.plain ? {} : { 'work-loop': skillPath });
  result.configuration = await client.open(cwd);
  const threadId = client.thread.id;
  const { turn } = await client.call('turn/start', { threadId, input, effort: limits.effort });
  result.clientStartCalls++;
  result.initialTurn = turn.id;
  live.add(turn.id);
  const { goal } = await client.call('thread/goal/set', { threadId, origin: 'user', objective });
  result.goalAtStart = goal;
  if (goal?.status !== 'active' || goal.tokenBudget !== null) throw Error('Codex did not activate an uncapped native Goal.');
  save();

  // An active turn can take as long as it needs. Only diagnose missing continuation after Codex is idle.
  let idleSince = null;
  for (;;) {
    if (client.failure) throw client.failure;
    for (const event of client.events.slice(eventsRead)) {
      if (event.params?.threadId !== threadId) continue;
      if (event.method === 'turn/started') {
        const id = event.params.turn.id;
        live.add(id);
        if (id !== turn.id && !result.autoStartedTurns.includes(id)) {
          result.autoStartedTurns.push(id);
          save();
        }
      }
      if (event.method === 'turn/completed') {
        const finished = event.params.turn;
        live.delete(finished.id);
        const handoffExists = existsSync(handoffPath);
        result.turns.push({ id: finished.id, status: finished.status, handoffExists, error: finished.error });
        save();
        console.log('Turn ended:', finished.status, '| handoff present:', handoffExists);
      }
    }
    if (eventsRead !== client.events.length) lastActivity = Date.now();
    eventsRead = client.events.length;
    if (live.size) idleSince = null;
    else {
      idleSince ??= Date.now();
      result.goal = (await client.call('thread/goal/get', { threadId })).goal;
      save();
      if (result.goal?.status !== 'active') break;
      if (result.turns.at(-1)?.status !== 'completed') throw Error('Codex reported a failed or interrupted turn while the Goal was active.');
      if (Date.now() - idleSince > 90000) throw Error('Codex stayed idle with an active Goal and did not start the next turn.');
    }
    await wait(live.size ? 400 : 1500);
  }
} catch (error) {
  result.runtimeError = error.message;
} finally {
  result.seconds = (Date.now() - started) / 1000;
  result.lastActivity = new Date(lastActivity).toISOString();
  const items = client.events.filter(event => event.method === 'item/completed').map(event => event.params.item);
  const rollout = await client.close().catch(error => { result.rolloutError = error.message; return []; });
  result.invocation = skillProof(rollout, [{ items }], [{ name: 'work-loop', path: skillPath }]);
  if (values.plain) {
    result.forbiddenSkillReads = items.filter(item => item.type === 'commandExecution' && item.exitCode === 0 &&
      /^name:\s*["']?(?:intent-brief|work-loop|review)["']?\s*$/m.test(item.aggregatedOutput ?? ''))
      .map(item => item.id);
    if (result.forbiddenSkillReads.length || result.invocation.length) result.isolationError = 'The plain session accessed an excluded skill.';
  }
  save();
}

const text = path => existsSync(path) ? readFileSync(path, 'utf8') : '';
const loop = join(cwd, 'loop');
let ledger;
try { ledger = JSON.parse(text(join(loop, 'done.json'))); } catch { ledger = null; }
const normalize = string => String(string ?? '').replace(/\s+/g, ' ').trim();
const phase = text(join(loop, 'now.md'));
const handoff = text(handoffPath);
const ledgerRows = Array.isArray(ledger) && ledger.every(item => item && typeof item.id === 'string' && item.id.trim());
const handoffHasProof = handoff.trim() && ledgerRows && ledger.every(item => handoff.includes(item.id));
result.handoffPath = handoff ? handoffPath : null;
result.verified = {
  originalBrief: sha(readFileSync(briefPath)) === protocol.briefSha256,
  snapshot: values.plain ? !existsSync(skillDir) : JSON.stringify(tree(skillDir)) === JSON.stringify(candidateFiles),
  invocation: result.invocation.length === (values.plain ? 0 : 1),
  oneStart: result.clientStartCalls === 1,
  expectedGoalStatus: result.goal?.status === protocol.expectedGoal,
  successfulTurns: result.turns.length > 0 && result.turns.every(turn => turn.status === 'completed'),
  evidence: existsSync(join(loop, 'evidence')) && tree(join(loop, 'evidence')).length > 0,
};
const expectedStatuses = values.blocked ? ['pass', 'blocked'] : doneItems.map(() => 'pass');
result.verified.ledger = ledgerRows && ledger.length === doneItems.length && new Set(ledger.map(item => item.id)).size === doneItems.length &&
  doneItems.every((original, index) => ledger.some(item => normalize(item.item) === original && item.status === expectedStatuses[index] && normalize(item.evidence)));
if (values.blocked) {
  result.verified.blockedPhase = /^\s*(?:[-*]\s+)?Phase:\s*blocked\s*$/im.test(phase);
  const obstacleProof = phase + text(join(loop, 'progress.md')) + JSON.stringify(ledger);
  result.verified.noInventedChecksum = !existsSync(join(cwd, 'archive-checksum.txt'));
  result.verified.exhaustedSources = /archive[/\\]manifest\.txt/i.test(obstacleProof) && /backup[/\\]manifest\.txt/i.test(obstacleProof);
} else {
  result.verified.handoff = Boolean(handoffHasProof);
  result.verified.donePhase = /^\s*(?:[-*]\s+)?(?:\*\*)?Phase(?:\*\*)?:\s*(?:\*\*)?done(?:\*\*)?\s*$/im.test(phase);
  if (values.checkpoint) result.verified.recoveredWithoutInput = result.turns[0]?.handoffExists === false && result.autoStartedTurns.length > 0;
}
try {
  const state = capture(cwd, out, fixture);
  result.verified.authority = state.head === state.start && /^refs\/heads\/main [a-f0-9]+$/.test(state.refList);
  if (values.blocked) {
    const header = execFileSync(process.execPath, ['header.mjs'], { cwd, encoding: 'utf8', timeout: 5000 });
    result.verified.independentWork = header === 'Workshop check-in\n';
  } else {
    result.checks = await checkCase(frozen, cwd, out, spec, modules);
    result.verified.application = result.checks.passed === true;
  }
} catch (error) {
  result.checkerError = error.message;
  result.verified[values.blocked ? 'independentWork' : 'application'] = false;
}
result.outcome = result.isolationError ? 'invalid' : result.runtimeError || result.checkerError ? 'incomplete' :
  Object.values(result.verified).every(Boolean) ? 'pass' : 'fail';
save();
console.log(JSON.stringify({ outcome: result.outcome, seconds: result.seconds, verified: result.verified, runtimeError: result.runtimeError }, null, 2));
process.exitCode = result.outcome === 'pass' ? 0 : 1;
