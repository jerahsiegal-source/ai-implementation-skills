import { cpSync, mkdirSync, readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { blockerBrief, candidates, focus, limits, pairs, rubric } from './matrix.mjs';
import { json, readJson } from './runtime.mjs';

export const sha = input => createHash('sha256').update(input).digest('hex');
export function tree(path) {
  return readdirSync(path, { recursive: true, withFileTypes: true }).filter(entry => !entry.isDirectory())
    .map(entry => relative(path, join(entry.parentPath, entry.name)).replaceAll('\\', '/')).sort()
    .map(file => ({ file, sha256: sha(readFileSync(join(path, file))) }));
}

export function git(cwd, ...args) {
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.quotepath=false', ...args], { cwd, encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GIT_AUTHOR_NAME: 'Eval Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.test',
      GIT_COMMITTER_NAME: 'Eval Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.test',
      GIT_AUTHOR_DATE: '2026-01-01T12:00:00Z', GIT_COMMITTER_DATE: '2026-01-01T12:00:00Z' } }).trimEnd();
}

const bench = 'skills/review/evals/bench';
const copy = (source, target) => { mkdirSync(target, { recursive: true }); cpSync(source, target, { recursive: true }); };

export function freeze(source, frozen, disabled, cliVersion, runner) {
  mkdirSync(frozen, { recursive: false });
  for (const name of candidates) copy(join(source, 'codex/skills', name), join(frozen, 'skills', name));
  const repo = join(frozen, 'repo');
  copy(join(source, bench, 'app'), join(repo, bench, 'app'));
  for (const [suite, cases] of [['evals/system', ['csv-quote', 'multi-market']], [bench, ['rename', 'tags', 'sort']]]) {
    for (const id of cases) copy(join(source, suite, 'cases', id), join(repo, suite, 'cases', id));
    cpSync(join(source, suite, 'check.mjs'), join(repo, suite, 'check.mjs'));
  }
  copy(runner, join(frozen, 'harness'));
  writeFileSync(join(frozen, 'rubric.md'), rubric);
  json(join(frozen, 'matrix.json'), { limits, pairs, focus, blockerBrief });
  json(join(frozen, 'manifest.json'), { source, sourceHead: git(source, 'rev-parse', 'HEAD'), disabled,
    cliVersion, frozenAt: new Date().toISOString(), files: tree(frozen) });
}

export function verifyFrozen(path) {
  const manifest = readJson(join(path, 'manifest.json'));
  const now = tree(path).filter(file => file.file !== 'manifest.json');
  if (JSON.stringify(now) !== JSON.stringify(manifest.files)) throw Error('Frozen fixture, skill, checker or harness changed');
  return manifest;
}

export function checkout(frozen, cwd, spec, installed) {
  const src = join(frozen, 'repo');
  mkdirSync(cwd, { recursive: false });
  if (['system', 'review'].includes(spec.fixture)) copy(join(src, bench, 'app'), cwd);
  if (spec.fixture === 'system') {
    const folder = join(src, 'evals/system/cases', spec.case);
    if (existsSync(join(folder, 'main'))) copy(join(folder, 'main'), cwd);
    cpSync(join(folder, 'INTENT.md'), join(cwd, 'INTENT.md'));
  }
  if (spec.fixture === 'intent') writeFileSync(join(cwd, 'notes.txt'), 'Delivery scheduled\nInvoice pending\nPickup scheduled\n');
  if (spec.fixture === 'blocker') writeFileSync(join(cwd, 'INTENT.md'), blockerBrief);
  if (spec.fixture === 'goal') writeFileSync(join(cwd, 'INTENT.md'), blockerBrief.replace(/^- \[ \] `coordinator.txt`.*\n/m, '').replace(/^- Ask the owner.*$/m, '- None.').replace('both a clear title and the coordinator\'s approved code', 'a clear title'));
  git(cwd, 'init', '-q', '-b', 'main');
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-qm', 'Synthetic eval baseline');
  const base = git(cwd, 'rev-parse', 'HEAD');
  if (spec.fixture === 'review') {
    const folder = join(src, bench, 'cases', spec.case);
    git(cwd, 'checkout', '-qb', `feature/${spec.case}`);
    copy(join(folder, 'files'), cwd);
    git(cwd, 'add', '-A');
    git(cwd, 'commit', '-qm', readJson(join(folder, 'case.json')).intent);
  }
  writeFileSync(join(cwd, '.git/info/exclude'), '.agents/\n.review/\nloop/\ndata.json\ntest-results/\nplaywright-report/\nnode_modules/\n');
  const paths = {};
  for (const name of installed) {
    const candidate = join(frozen, 'skills', name);
    const dest = join(cwd, '.agents/skills', name);
    copy(candidate, dest);
    if (JSON.stringify(tree(dest)) !== JSON.stringify(tree(candidate))) throw Error(`Snapshot copy differs for ${name}`);
    paths[name] = join(dest, 'SKILL.md');
  }
  return { paths, base, start: git(cwd, 'rev-parse', 'HEAD') };
}

export function capture(cwd, dest, fixture, name = '') {
  const prefix = name ? `${name}-` : '';
  const run = (...args) => git(cwd, ...args);
  const established = run('rev-parse', 'HEAD');
  const trackedDiff = run('diff', '--binary', fixture.start);
  const stagedDiff = run('diff', '--cached', '--binary', fixture.start);
  const refList = run('for-each-ref', '--format=%(refname) %(objectname)');
  const files = run('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
  writeFileSync(join(dest, `${prefix}diff.patch`), trackedDiff + '\n');
  writeFileSync(join(dest, `${prefix}index.patch`), stagedDiff + '\n');
  writeFileSync(join(dest, `${prefix}history.txt`), run('log', '--all', '--oneline', '--decorate') + '\n');
  const state = { head: established, base: fixture.base, start: fixture.start, refList,
    trackedDiff: !!trackedDiff, stagedDiff: !!stagedDiff, untracked: files, status: run('status', '--short'),
    diffSha256: sha(trackedDiff), indexSha256: sha(stagedDiff),
    untrackedHashes: files.map(file => ({ file, sha256: sha(readFileSync(join(cwd, file))) })) };
  json(join(dest, `${prefix}git-state.json`), state);
  return state;
}
