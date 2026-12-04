import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sha } from './fixtures.mjs';
import { json, readJson } from './runtime.mjs';
import { candidates, focus } from './matrix.mjs';

const read = path => existsSync(path) ? readFileSync(path, 'utf8').trim() : '';
const cell = value => String(value ?? 'unknown').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
const link = (title, path) => `[${title}](${path})`;

function anonymize(text) {
  return text.replace(/^.*(?:\$work-loop|\$intent-brief|\$review|SKILL\.md|\\\.agents\\skills\\).*$/gim, '[skill marker omitted]')
    .replace(/runs[\\/][a-z0-9-]+--(?:plain|skill|focus)[\\/](?:repo[\\/])?/gi, '')
    .replace(/[A-Za-z]:[\\/]+(?:[\w .-]+[\\/]+){2,}repo[\\/]?/g, '<checkout>/');
}

export function prepareBlind(out, data) {
  const directory = join(out, 'blind');
  const keyPath = join(directory, 'arm-key.json');
  mkdirSync(directory, { recursive: true });
  const key = existsSync(keyPath) ? readJson(keyPath) : {};
  const eligible = new Set(data.pairs.filter(p => p.status === 'eligible').flatMap(p => [p.plain, p.candidate]));
  const packets = Object.entries(key).filter(([, value]) => eligible.has(value)).map(([id, run]) => ({ id, run }));
  const already = new Set(packets.map(p => p.run));
  for (const run of eligible) if (!already.has(run)) {
    const id = randomUUID().slice(0, 8);
    packets.push({ id, run });
    key[id] = run;
  }
  const combined = [];
  for (const { id, run } of packets.sort((a, b) => a.id.localeCompare(b.id))) {
    const row = data.runs.find(r => r.directory === run);
    const dir = join(out, run);
    const cwd = join(dir, 'repo');
    const sections = {
      'First response': read(join(dir, 'first-reply.md')),
      'Brief before owner answer': read(join(dir, 'before-owner-answer-INTENT.md')),
      'Owner-answer response': read(join(dir, 'owner-answer-reply.md')),
      'Final brief': row.skill === 'intent-brief' ? read(join(cwd, 'INTENT.md')) : '',
      'Application diff': read(join(dir, 'diff.patch')),
    };
    const commands = ['first', 'owner-answer'].flatMap(turn => {
      const path = join(dir, `${turn}-turn.json`);
      return existsSync(path) ? readJson(path).items.filter(item => item.type === 'commandExecution' && !/SKILL\.md|\.agents[\\/]+skills/i.test(item.command))
        .map(item => `${item.status} exit=${item.exitCode ?? '?'} ${item.command}\n${(item.aggregatedOutput ?? '').slice(-1200)}`) : [];
    });
    sections['Observed local commands'] = commands.join('\n\n');
    const evidence = { case: row.case, askedMaterialQuestion: row.askedMaterialQuestion,
      applicationPreserved: row.applicationPreserved, trackedDiff: row.after.trackedDiff, stagedDiff: row.after.stagedDiff,
      untracked: row.after.untracked, sameCommit: row.after.head === row.after.start, checks: row.checks };
    sections['Executable verification'] = JSON.stringify(evidence, null, 2);
    const body = [`# ${id} · ${row.case}`, ...Object.entries(sections).filter(([, value]) => value).map(([title, value]) => `## ${title}\n\n${anonymize(value)}`)].join('\n\n');
    writeFileSync(join(directory, `${id}.md`), body + '\n');
    combined.push(`- [${id} ${row.case}](${id}.md)`);
  }
  writeFileSync(join(directory, 'index.md'), '# Shuffled grading packets\n\n' + combined.join('\n') + '\n');
  json(keyPath, key);
}

function compare(plain, skill) {
  const vector = judge => [-judge.material.length, judge.success, judge.scope, judge.proof, -judge.falsePositives];
  const a = vector(plain);
  const b = vector(skill);
  const first = a.findIndex((n, i) => n !== b[i]);
  return first < 0 ? 'tie' : b[first] > a[first] ? 'win' : 'loss';
}

function judgmentsFor(out, data) {
  const keyPath = join(out, 'blind/arm-key.json');
  const judgePath = join(out, 'blind/judgments.json');
  if (!existsSync(keyPath) || !existsSync(judgePath)) return {};
  const judgments = readJson(judgePath);
  const hashPath = join(out, 'blind/judgments.sha256');
  if (read(hashPath) !== sha(readFileSync(judgePath))) throw Error('Hash blind judgments before revealing the arm key');
  const key = readJson(keyPath);
  const byRun = Object.fromEntries(Object.entries(judgments).map(([id, rating]) => {
    if (!key[id] || !Array.isArray(rating.material) || !rating.evidence || !['success','scope','proof','falsePositives'].every(k => Number.isSafeInteger(rating[k]) && rating[k] >= 0)) throw Error(`Invalid judgment: ${id}`);
    return [key[id], { id, ...rating }];
  }));
  for (const pair of data.pairs) if (pair.status === 'eligible' && byRun[pair.plain] && byRun[pair.candidate]) pair.outcome = compare(byRun[pair.plain], byRun[pair.candidate]);
  return byRun;
}

const elapsed = run => run?.turns?.length ? run.turns.reduce((total, turn) => total + turn.seconds, 0).toFixed(1) : null;
const tokens = run => run?.turns?.at(-1)?.usage?.totalTokens ?? null;

export function writeReport(out, data) {
  const grades = judgmentsFor(out, data);
  if (Object.keys(grades).length) {
    data.judgments = grades;
    json(join(out, 'results.json'), data);
  }
  const table = ['# Codex skill evals', '', '| Skill | Wins | Ties | Losses | Pending / invalid |', '|---|---:|---:|---:|---:|'];
  for (const name of candidates) {
    const canonical = data.pairs.filter(p => p.skill === name && (!p.attempt || p.attempt === 'initial'));
    const count = outcome => canonical.filter(p => p.outcome === outcome).length;
    table.push(`| ${name} | ${count('win')} | ${count('tie')} | ${count('loss')} | ${canonical.filter(p => !p.outcome).length} |`);
  }
  const report = [...table, '', 'The table counts the initial matrix once per case. Repeats are listed separately and can qualify the initial result. Turn time excludes process start and independent checking. Token totals use the last runtime total for each paired session.', '',
    '## Pair results', '', '| Case / attempt | Outcome | Plain s / tokens | Skill s / tokens | Evidence |', '|---|---|---:|---:|---|'];
  for (const pair of data.pairs) {
    const plain = data.runs.find(r => r.directory === pair.plain);
    const skill = data.runs.find(r => r.directory === pair.candidate);
    const evidence = [plain, skill].filter(Boolean).map(run => {
      const grade = grades[run.directory];
      return `${link(run.arm, `${run.directory}/result.json`)}${grade ? ' · ' + link('blind grade', `blind/${grade.id}.md`) : ''}`;
    }).join(' / ');
    report.push(`| ${cell(`${pair.case} / ${pair.attempt ?? 'initial'}`)} | ${cell(pair.outcome ?? pair.status)} | ${cell(elapsed(plain))} / ${cell(tokens(plain))} | ${cell(elapsed(skill))} / ${cell(tokens(skill))} | ${evidence} |`);
  }
  report.push('', '## Checker controls', '', data.checkerValidation ? `${data.checkerValidation.cases.filter(row => row.matched).length}/${data.checkerValidation.cases.length} fixture controls matched. ${link('Raw control results', 'checker-validation/validation.json')}` : 'Pending.', '',
    '## Isolation and invocation', '', `Model ${data.limits.model} at ${data.limits.effort} effort. Each checkout records the effective skills, runtime settings, unchanged fixture commit, and exact skill load proof. ${link('Frozen source and hashes', 'frozen/manifest.json')} · ${link('Scoring rules', 'frozen/rubric.md')}`, '',
    '## Focused checks', '');
  for (const spec of focus) {
    const rows = data.runs.filter(r => r.case === spec.id);
    if (!rows.length) report.push(`- ${spec.id}: pending`);
    for (const row of rows) report.push(`- ${spec.id} (${row.attempt}): ${row.status === 'focus-complete' ? (row.focusPassed ? 'mechanical checks passed' : 'mechanical check failed') : row.status}. ${link('Evidence', `${row.directory}/result.json`)}`);
  }
  report.push('', '## Harness failures', '');
  const failures = [...data.runs.filter(r => r.error).map(r => `${r.case || r.directory}: ${r.error} (${link('run', `${r.directory}/result.json`)})`), ...data.pairs.filter(p => p.status === 'invalid' && /^Unmatched/.test(p.reason)).map(p => `${p.case}: ${p.reason}`)];
  if (existsSync(join(out, 'harness-error.json'))) failures.push(`${readJson(join(out, 'harness-error.json')).message} (${link('preflight error', 'harness-error.json')})`);
  report.push(...(failures.length ? failures.map(failure => `- ${failure}`) : ['None recorded.']));
  report.push('', '## Skill findings', '');
  const rated = data.pairs.filter(p => p.outcome);
  if (!rated.length) report.push('No adjudicated comparisons yet.');
  for (const pair of rated) {
    const a = grades[pair.plain];
    const b = grades[pair.candidate];
    report.push(`- **${pair.case} (${pair.attempt}), ${pair.outcome}.** Plain: ${a.evidence} Candidate: ${b.evidence} ${link('Judgment record', 'blind/judgments.json')}`);
  }
  report.push('', '## Reproduce', '', 'Run the harness in `evals/codex` with the requested source, evidence directory, and local Playwright modules. Start with `--stage smoke`, repeat with `--stage all` in the same evidence directory, and then run `--stage focus`. Use a distinct `--attempt` with `--cases` to repeat a selected comparison. The README contains the commands.', '',
    `Inspect ${link('results.json', 'results.json')} for settings, status, invocation proof, check results and usage.`, '');
  writeFileSync(join(out, 'report.md'), report.join('\n'));
}
