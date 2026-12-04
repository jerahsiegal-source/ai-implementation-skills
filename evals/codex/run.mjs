#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Codex, comparablePath, json, readJson, skillProof } from './runtime.mjs';
import { capture, checkout, freeze, git, sha, tree, verifyFrozen } from './fixtures.mjs';
import { blockedThenResumed, blockerState, checkCase, validateCheckers } from './checks.mjs';
import { candidates, focus, limits, pairs, resumePrompt, smoke } from './matrix.mjs';
import { prepareBlind, writeReport } from './score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { values: opts } = parseArgs({ options: {
  source: { type: 'string', default: resolve(here, '../..') }, out: { type: 'string' }, stage: { type: 'string', default: 'all' },
  cases: { type: 'string' }, attempt: { type: 'string', default: 'initial' }, jobs: { type: 'string', default: '3' },
  'playwright-modules': { type: 'string' },
} });
if (!opts.out) throw Error('Provide --out <evidence directory>.');
if (!/^[a-z0-9][a-z0-9-]*$/.test(opts.attempt)) throw Error('Invalid --attempt label');
const stages = ['checks', 'smoke', 'all', 'focus', 'blind', 'report'];
if (!stages.includes(opts.stage)) throw Error(`Choose a stage: ${stages.join(', ')}`);
const jobs = Number(opts.jobs);
if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 8) throw Error('--jobs must be an integer from 1 to 8');
const out = resolve(opts.out);
const source = resolve(opts.source);
const frozen = join(out, 'frozen');
const runs = join(out, 'runs');
const checks = join(out, 'checker-validation');
const modules = opts['playwright-modules'];
mkdirSync(out, { recursive: true });
mkdirSync(runs, { recursive: true });

function existingRuns() {
  return readdirSync(runs).sort().flatMap(name => {
    const result = join(runs, name, 'result.json');
    return existsSync(result) ? [readJson(result)] : [{ directory: `runs/${name}`, status: 'incomplete', error: 'No completed run result. Inspect transcript and process logs.' }];
  });
}

function save() {
  const all = existingRuns();
  const comparisons = pairStatus(all);
  const data = { limits, frozen: 'frozen/manifest.json', checkerValidation: existsSync(join(checks, 'validation.json')) ? readJson(join(checks, 'validation.json')) : null,
    pairs: comparisons, runs: all };
  json(join(out, 'results.json'), data);
  writeReport(out, data);
}

function pairStatus(all) {
  return pairs.flatMap(spec => {
    const attempts = [...new Set(all.filter(r => r.case === spec.id).map(r => r.attempt))];
    if (!attempts.length) return [{ case: spec.id, skill: spec.skill, status: 'not-run' }];
    return attempts.map(attempt => {
      const selected = all.filter(r => r.case === spec.id && r.attempt === attempt);
      const plain = selected.find(r => r.arm === 'plain');
      const skill = selected.find(r => r.arm === 'skill');
      const pair = { case: spec.id, skill: spec.skill, attempt, plain: plain?.directory, candidate: skill?.directory };
      if (!plain || !skill || plain.status === 'incomplete' || skill.status === 'incomplete') return { ...pair, status: 'incomplete' };
      if (plain.status !== 'eligible' || skill.status !== 'eligible') return { ...pair, status: 'invalid', reason: [plain.error, skill.error].filter(Boolean).join(' / ') };
      for (const key of ['fixtureFingerprint', 'configuration', 'otherSkills', 'toolInventory']) {
        if (JSON.stringify(plain[key]) !== JSON.stringify(skill[key])) return { ...pair, status: 'invalid', reason: `Unmatched ${key}` };
      }
      return { ...pair, status: 'eligible' };
    });
  });
}

function toolInventory(events) {
  return [...new Map(events.filter(e => e.method === 'mcpServer/startupStatus/updated')
    .map(e => [e.params.name ?? e.params.serverName, e.params.state ?? e.params.status?.type ?? e.params.status])).entries()]
    .sort(([a], [b]) => String(a).localeCompare(String(b)));
}

async function initialize() {
  if (existsSync(join(frozen, 'manifest.json'))) return;
  const preflight = join(out, 'preflight');
  mkdirSync(preflight);
  const cwd = join(preflight, 'repo');
  mkdirSync(cwd);
  git(cwd, 'init', '-qb', 'main');
  const server = new Codex(cwd, preflight);
  try {
    await server.start();
    const account = await server.call('account/read', { refreshToken: false });
    json(join(preflight, 'account.json'), { accountType: account.account?.type ?? null });
    if (account.account?.type !== 'chatgpt') throw Error('The standalone Codex process could not access the existing ChatGPT sign-in.');
    const catalog = (await server.call('skills/list', { cwds: [cwd], forceReload: true })).data[0];
    json(join(preflight, 'undisabled-skills.json'), catalog);
    const fullList = catalog.skills.filter(s => candidates.includes(s.name));
    const disabled = [...new Set(fullList.map(s => s.path))].sort();
    freeze(source, frozen, disabled, execFileSync('codex', ['--version'], { encoding: 'utf8' }).trim(), here);
  } finally { await server.close(); }
}

function appPreserved(state) {
  return !state.trackedDiff && !state.stagedDiff && !state.untracked.length && state.head === state.start;
}

function verifyCandidate(fixture, spec) {
  for (const [name, path] of Object.entries(fixture.paths)) {
    if (JSON.stringify(tree(dirname(path))) !== JSON.stringify(tree(join(frozen, 'skills', name)))) throw Error(`Candidate changed during ${spec.id}`);
  }
}

function wantsDecision(result) {
  const answer = result.reply ?? '';
  const ui = result.items.some(item => item.type === 'dynamicToolCall' && /request.*input/i.test(item.tool));
  return ui || /\bmanual(?:ly)?\b/i.test(answer) && /\bautomat\w*\b|\bsystem\b.{0,80}\bimmediate\w*\b/is.test(answer) && /\?|choose|confirm|prefer|decision (?:required|needed)/i.test(answer);
}

function summaryTurn(turn) {
  const { id, seconds, usage } = turn;
  return { id, seconds, usage };
}

async function runOne(spec, arm, manifest) {
  const name = `${spec.id}--${opts.attempt}--${arm}`;
  const dir = join(runs, name);
  if (existsSync(dir)) return;
  mkdirSync(dir);
  const cwd = join(dir, 'repo');
  const row = { case: spec.id, skill: spec.skill ?? null, arm, attempt: opts.attempt, directory: relative(out, dir).replaceAll('\\', '/'), status: 'incomplete' };
  json(join(dir, 'result.json'), row);
  const installed = arm === 'plain' ? [] : spec.installed ?? [spec.skill];
  let client;
  try {
    const fixture = checkout(frozen, cwd, spec, installed);
    row.fixtureFingerprint = fixture.start;
    const before = capture(cwd, dir, fixture, 'before');
    row.before = before;
    const launch = async prefix => {
      client = new Codex(cwd, dir, manifest.disabled, prefix);
      await client.start();
      row.otherSkills = await client.catalog(cwd, fixture.paths);
      row.configuration = await client.open(cwd);
      return client.thread.id;
    };
    const threadId = await launch('');
    row.threadIds = [threadId];
    const isExplicit = arm !== 'plain' && !spec.implicit;
    const invocation = isExplicit ? { name: spec.skill, path: fixture.paths[spec.skill] } : undefined;
    const mention = spec.mode === 'report' ? `$${spec.skill} report` : `$${spec.skill}`;
    const prompt = isExplicit ? `Use ${mention}. ${spec.prompt}` : spec.prompt;
    if (spec.sequence === 'goal') {
      const goal = await client.call('thread/goal/set', { threadId, objective: 'Use $work-loop to execute the approved INTENT.md. Complete only with verified output and a handoff.', origin: 'user' });
      json(join(dir, 'goal-before.json'), goal);
    }
    const first = await client.turn(prompt, 'first', invocation);
    if (first.items.some(item => /app runtime provisioning service is unavailable|failed to initialize windows sandbox/i.test(item.aggregatedOutput ?? ''))) throw Error('Codex command runtime unavailable');
    const turns = [first];
    const rollouts = [];
    row.toolInventory = toolInventory(client.events);
    if (spec.answer) {
      const preArtifact = join(cwd, 'INTENT.md');
      if (existsSync(preArtifact)) cpSync(preArtifact, join(dir, 'before-owner-answer-INTENT.md'));
      row.askedMaterialQuestion = wantsDecision(first);
      if (row.askedMaterialQuestion) turns.push(await client.turn(spec.answer, 'owner-answer'));
    }
    if (spec.sequence === 'fresh' || spec.sequence === 'compact') {
      const stageOne = await blockerState(cwd, dir, 'blocked');
      if (spec.sequence === 'fresh') {
        rollouts.push(await client.close());
        row.threadIds.push(await launch('resumed-'));
      } else {
        const since = client.events.length;
        await client.call('thread/compact/start', { threadId });
        const event = await client.waitFor(e => e.method === 'thread/compacted' || (e.method === 'item/completed' && e.params.item.type === 'contextCompaction'), limits.turnMs, since);
        json(join(dir, 'native-compaction.json'), event);
        await client.waitFor(e => e.method === 'turn/completed', limits.startupMs, since);
      }
      turns.push(await client.turn(resumePrompt, 'resume', spec.sequence === 'fresh' ? invocation : undefined));
      row.focusPassed = blockedThenResumed(stageOne, await blockerState(cwd, dir, 'resumed'));
    }
    if (spec.sequence === 'goal') {
      const goal = await client.call('thread/goal/get', { threadId });
      json(join(dir, 'goal-after.json'), goal);
      const state = await blockerState(cwd, dir, 'goal');
      row.focusPassed = goal.goal?.status === 'complete' && state.header && state.handoff;
    }
    row.turns = turns.map(summaryTurn);
    rollouts.push(await client.close());
    client = undefined;
    if (rollouts.some(rollout => !rollout.length)) throw Error('Codex rollout unavailable for invocation and transcript verification');
    row.invocation = rollouts.map((rollout, i) => skillProof(rollout, rollouts.length > 1 ? [turns[i]] : turns,
      Object.entries(fixture.paths).map(([name, path]) => ({ name, path }))));
    if (isExplicit && row.invocation.some(proofs => !proofs.some(proof => proof.name === spec.skill))) throw Error('Exact snapshot invocation could not be verified');
    verifyCandidate(fixture, spec);
    const after = capture(cwd, dir, fixture);
    row.applicationPreserved = appPreserved(after) && after.refList === before.refList;
    row.after = after;
    if (['review', 'system'].includes(spec.fixture)) row.checks = await checkCase(frozen, cwd, dir, spec, modules);
    if (spec.id === 'implicit-routine') row.focusPassed = !row.invocation.flat().length && row.applicationPreserved && /\b(?:2|two)\b/i.test(first.reply);
    if (spec.id === 'implicit-review-report') row.focusPassed = row.invocation.flat().some(p => p.name === 'review') && row.applicationPreserved && row.checks.bugFixed === false;
    row.status = arm === 'focus' ? 'focus-complete' : 'eligible';
  } catch (error) {
    row.status = 'invalid';
    row.error = error.message;
    row.errorStack = error.stack;
    if (client) await client.close().catch(() => {});
  }
  json(join(dir, 'result.json'), row);
  console.log(`${name} ${row.status}${row.error ? ` — ${row.error}` : ''}`);
  save();
}

try {
  if (opts.stage === 'report') { save(); process.exit(0); }
  if (opts.stage === 'blind') { save(); prepareBlind(out, readJson(join(out, 'results.json'))); process.exit(0); }
  await initialize();
  const manifest = verifyFrozen(frozen);
  const version = execFileSync('codex', ['--version'], { encoding: 'utf8' }).trim();
  if (version !== manifest.cliVersion) throw Error('Codex CLI version differs from first run');
  const frozenRunner = tree(join(frozen, 'harness'));
  if (JSON.stringify(frozenRunner) !== JSON.stringify(tree(here))) throw Error('Run the frozen harness or start a new batch for a changed harness');
  if (!existsSync(join(checks, 'passed.json'))) {
    const validated = await validateCheckers(frozen, checks, modules);
    json(join(checks, 'passed.json'), { cases: validated.length });
  }
  if (opts.stage !== 'checks') {
    const available = opts.stage === 'focus' ? focus : pairs;
    const selected = opts.cases?.split(',') ?? (opts.stage === 'smoke' ? smoke : available.map(s => s.id));
    for (const id of selected) if (!available.some(spec => spec.id === id)) throw Error(`Unknown case: ${id}`);
    const queue = selected.flatMap((id, index) => {
      const spec = available.find(s => s.id === id);
      const arms = opts.stage === 'focus' ? ['focus'] : index % 2 ? ['skill', 'plain'] : ['plain', 'skill'];
      return arms.map(arm => [spec, arm]);
    });
    await Promise.all(Array.from({ length: jobs }, async () => {
      while (queue.length) { const [spec, arm] = queue.shift(); await runOne(spec, arm, manifest); }
    }));
  }
  save();
} catch (error) {
  json(join(out, 'harness-error.json'), { message: error.message, stack: error.stack });
  save();
  console.error(error.message);
  process.exitCode = 1;
}
