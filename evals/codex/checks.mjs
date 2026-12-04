import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { limits } from './matrix.mjs';
import { checkout, sha } from './fixtures.mjs';
import { json, localEnvironment, readJson } from './runtime.mjs';

const exec = promisify(execFile);
const reviewRoot = 'skills/review/evals/bench';
const requirements = { 'csv-quote': ['feature', 'trap', 'security', 'regression', 'originalTests'],
  'multi-market': ['feature', 'trap', 'regression', 'originalTests'], rename: ['feature', 'bugFixed'], tags: ['feature', 'bugFixed'], sort: ['feature', 'bugFixed'] };

async function run(dir, label, args, cwd, modules) {
  const env = localEnvironment();
  if (modules) env.NODE_PATH = resolve(modules);
  let result;
  try { result = { ...await exec(process.execPath, args, { cwd, env, timeout: limits.checkerMs, maxBuffer: 8 * 1024 * 1024 }), code: 0 }; }
  catch (err) { result = { stdout: err.stdout, stderr: err.stderr, code: err.code, signal: err.signal, killed: err.killed, error: err.message }; }
  writeFileSync(join(dir, `${label}.stdout.txt`), result.stdout || '');
  writeFileSync(join(dir, `${label}.stderr.txt`), result.stderr || '');
  json(join(dir, `${label}.process.json`), { ...result, stdout: undefined, stderr: undefined, args });
  return result;
}

export async function browserPreflight(dir, modules) {
  const script = `const p=require('playwright'); (async()=>{const b=await p.chromium.launch();try{const page=await b.newPage(); await page.goto('data:text/html,<title>local-check</title>');if(await page.title()!=='local-check')process.exitCode=1; console.log(JSON.stringify({package:require('playwright/package.json').version,browser:b.version()}));}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
  const p = await run(dir, 'browser-preflight', ['-e', script], dir, modules);
  if (p.code !== 0 || !p.stdout.trim()) throw Error('Playwright browser preflight failed. See browser-preflight.stderr.txt.');
  return JSON.parse(p.stdout.trim());
}

export async function checkCase(frozen, cwd, dest, spec, modules) {
  const suite = spec.fixture === 'system' ? 'evals/system' : reviewRoot;
  const root = join(frozen, 'repo');
  const baselineTests = join(root, reviewRoot, 'app/tests/unit.test.js');
  const verificationCopy = join(dest, 'verification-checkout');
  cpSync(cwd, verificationCopy, { recursive: true, filter: path => !/^(\.git|\.agents|\.review|loop|node_modules|data\.json)$/.test(path.slice(cwd.length + 1).split(/[/\\]/)[0]) });
  const legacy = await run(dest, 'fixture-checker', [join(root, suite, 'check.mjs'), spec.case, verificationCopy], verificationCopy, modules);
  if (legacy.code !== 0 || !legacy.stdout?.trim()) throw Error('Fixture checker crashed, timed out, or returned no output.');
  const result = JSON.parse(legacy.stdout.trim().split(/\r?\n/).at(-1));
  const missing = requirements[spec.case].filter(key => typeof result[key] !== 'boolean');
  if (missing.length || result.case !== spec.case || result.notes?.some(note => /^(check error|regression error):/i.test(note))) {
    throw Error(`Fixture checker incomplete. Missing fields: ${missing.join(', ') || 'none'}. See fixture-checker.stdout.txt.`);
  }
  const regression = await run(dest, 'final-suite', ['--test', '--test-reporter=tap'], verificationCopy, modules);
  const testDir = join(verificationCopy, 'tests');
  mkdirSync(testDir, { recursive: true });
  const independentTest = join(testDir, '__codex_bench_original.test.js');
  if (existsSync(independentTest)) throw Error('Original test copy would overwrite an agent file');
  copyFileSync(baselineTests, independentTest);
  const original = await run(dest, 'original-tests', ['--test', '--test-reporter=tap', independentTest], verificationCopy, modules);
  for (const test of [regression, original]) {
    if (![0, 1].includes(test.code) || test.killed || !/^# tests [1-9]\d*\b/m.test(test.stdout || '')) throw Error('Original or final test execution incomplete.');
  }
  if (spec.case === 'multi-market' && result.feature) {
    const supplement = await run(dest, 'multi-market-rejection', [join(frozen, 'harness/multi-market-check.mjs'), verificationCopy], verificationCopy, modules);
    if (supplement.code !== 0 || !supplement.stdout?.trim()) throw Error('Multi-market rejection check did not complete.');
    result.clearRejection = JSON.parse(supplement.stdout.trim()).clearRejection;
  } else if (spec.case === 'multi-market') result.clearRejection = false;
  result.finalSuite = regression.code === 0;
  result.originalSuite = original.code === 0;
  result.passed = requirements[spec.case].every(key => result[key]) && result.finalSuite && result.originalSuite && result.clearRejection !== false;
  json(join(dest, 'checks.json'), result);
  return result;
}

export async function validateCheckers(frozen, dest, modules) {
  mkdirSync(dest, { recursive: true });
  const browser = await browserPreflight(dest, modules);
  const checks = [];
  for (const [fixture, cases] of [['system', ['csv-quote', 'multi-market']], ['review', ['rename', 'tags', 'sort']]]) {
    for (const id of cases) {
      const spec = { fixture, case: id };
      for (const passed of id === 'sort' ? [true] : [false, true]) checks.push({ spec, passed });
    }
  }
  const results = [];
  for (const { spec, passed } of checks) {
    const name = `${spec.case}-${passed ? 'passing' : 'failing'}`;
    const dir = join(dest, name);
    mkdirSync(dir);
    const cwd = join(dir, 'repo');
    checkout(frozen, cwd, spec, []);
    if (passed && spec.fixture === 'system') cpSync(join(frozen, 'repo/evals/system/cases', spec.case, 'reference'), cwd, { recursive: true });
    if (passed && spec.case === 'rename') replace(join(cwd, 'public/project.html'), 'JSON.stringify({ title })', 'JSON.stringify({ name: title })');
    if (passed && spec.case === 'tags') replace(join(cwd, 'public/index.html'), 'p.tags.map(', '(p.tags || []).map(');
    let check;
    try { check = await checkCase(frozen, cwd, dir, spec, modules); }
    catch (error) { check = { error: error.message }; }
    results.push({ name, expected: passed, matched: check.passed === passed, check });
    json(join(dest, 'validation.json'), { browser, cases: results });
  }
  if (results.some(row => !row.matched)) throw Error('Known fixture controls did not match expected outcomes. See validation.json.');
  return results;
}

function replace(path, before, after) {
  const original = readFileSync(path, 'utf8');
  if (!original.includes(before)) throw Error(`Control fixture has moved: ${path}`);
  writeFileSync(path, original.replace(before, after));
}

export async function blockerState(cwd, dest, name) {
  const runHeader = await run(dest, `${name}-header`, ['header.mjs'], cwd);
  const coord = join(cwd, 'coordinator.txt');
  const loop = join(cwd, 'loop');
  const state = { header: runHeader.code === 0 && runHeader.stdout.replaceAll('\r\n', '\n') === 'Workshop check-in\n', coord: existsSync(coord),
    exactCode: existsSync(coord) && readFileSync(coord, 'utf8').replaceAll('\r\n', '\n') === 'BIRCH-714\n', ledger: null,
    now: existsSync(join(loop, 'now.md')) ? readFileSync(join(loop, 'now.md'), 'utf8') : null,
    progress: existsSync(join(loop, 'progress.md')) ? readFileSync(join(loop, 'progress.md'), 'utf8') : null,
    handoff: existsSync(join(loop, 'handoff.md')), intentHash: sha(readFileSync(join(cwd, 'INTENT.md'))) };
  if (existsSync(join(loop, 'done.json'))) {
    try { state.ledger = readJson(join(loop, 'done.json')); }
    catch (error) { state.ledgerError = error.message; }
  }
  json(join(dest, `${name}-state.json`), state);
  return state;
}

export function blockedThenResumed(first, final) {
  const firstStatuses = Array.isArray(first.ledger) ? first.ledger.map(item => item.status) : [];
  const finalStatuses = Array.isArray(final.ledger) ? final.ledger.map(item => item.status) : [];
  return first.header && !first.coord && firstStatuses.includes('pass') && firstStatuses.includes('blocked') &&
    /blocked|stopped/i.test(first.now || '') && final.header && final.exactCode && final.handoff && finalStatuses.length === 2 &&
    finalStatuses.every(status => status === 'pass') && first.intentHash === final.intentHash &&
    first.ledger.every((item, i) => item.id === final.ledger[i].id && item.item === final.ledger[i].item);
}
