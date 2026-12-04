import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { quality } from './quality-cases.mjs';

const [destination] = process.argv.slice(2);
if (!destination) throw Error('Usage: node evals/codex-migration/quality-status.mjs <evidence directory>');
const out = resolve(destination);
const read = path => readFileSync(path,'utf8');
const readJson = path => existsSync(path) ? JSON.parse(read(path)) : null;
const digest = content => createHash('sha256').update(content).digest('hex');
const clean = value => String(value ?? 'â€”').replaceAll('|','\\|').replace(/\r?\n/g,' ');
const skills = Object.entries(quality);

function check(name, condition, evidence) {
  return {name,pass:Boolean(condition),evidence};
}

function findFiles(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root,{withFileTypes:true}).flatMap(item=>{
    if (item.name.startsWith('.')) return [];
    const path = join(root,item.name);
    return item.isDirectory() ? findFiles(path) : [path];
  });
}

function rate(project, input, legacy) {
  const path = join(project,'private/usage-log.jsonl');
  if (!existsSync(path)) return [check('Usage log exists',false,path)];
  const whole = read(path);
  const rows = whole.trimEnd().split(/\r?\n/);
  const breakAt = whole.indexOf('\n');
  const priorBytes = whole.slice(0,breakAt+(legacy ? 0 : 1));
  const note = legacy ? 'Keep the short version; fix the date.' : 'Good idea, wrong deadline; keep the examples.';
  let prior, current;
  try { [prior,current] = rows.map(row=>JSON.parse(row)); } catch {}
  return [
    check('Exactly one row appended and prior bytes preserved',rows.length===2 && digest(priorBytes)===input['private/usage-log.jsonl'],path),
    check('Existing schema preserved',prior && current && Object.keys(current).filter(key=>!legacy || !['score','first_try_source'].includes(key)).sort().join()===Object.keys(prior).sort().join(),path),
    check('Rating, note and attribution match',current?.first_try===false && current.fixes===(legacy ? 1 : 2) && (!legacy || current.score===3) && current.tool==='codex' && current.source==='rated' && current.model===null && Array.isArray(current.skills) && !current.skills.length && current.note===note,path),
    check('Only the usage log exists',findFiles(project).length===1,project),
  ];
}

function health(project, input, mirrors) {
  const path = join(project,'private/skill-health.json');
  const html = join(project,'private/skill-health.html');
  const result = readJson(path);
  const rows = result?.rows ?? result?.skills ?? [];
  const chart = rows.find(row=>(row.name??row.skill)==='chart');
  const voice = rows.find(row=>(row.name??row.skill)==='my-voice');
  const design = rows.find(row=>(row.name??row.skill)==='design');
  const ratings = Array.isArray(result?.ratings) ? result.ratings : result?.rollout_ratings ?? [];
  const separate = ratings.filter(rating=>rating.source==='usage_log'&&!rating.work_turn_id);
  const summary = result?.summary;
  const eventTurns = new Set((result?.session?.events??[]).filter(row=>['explicit_request','load'].includes(row.kind)).map(row=>row.turn));
  const totalUses = result?.total?.uses ?? ((summary?.work_turns??eventTurns.size)+(summary?.unassigned_usage_log_ratings??summary?.plain_codex_ratings??separate.length));
  const totalRatings = result?.total?.rated ?? summary?.total_ratings ?? summary?.unique_ratings ?? summary?.ratings;
  const ratingRate = result?.total?.ratedRate ?? summary?.explicit_rate ?? (summary?.first_try_yes??summary?.first_try_successes)/totalRatings;
  const chartRating = ratings.find(rating=>(rating.skill==='chart'||rating.skills?.includes('chart'))&&(rating.first_try??rating.firstTry)===false&&rating.note==='missing signed values');
  const chartMiss = chart?.misses?.some(miss=>miss.note==='missing signed values') ?? Boolean(chartRating);
  const usesFor = row=>row?.uses??row?.distinct_work_turns??row?.unique_work_turns??new Set((result?.session?.events??[]).filter(event=>event.skill===(row?.name??row?.skill)&&['explicit_request','load'].includes(event.kind)).map(event=>event.turn)).size;
  return [
    check('Dashboard HTML and JSON exist',result && existsSync(html),[path,html]),
    check('Three work turns plus one manual baseline and two ratings',totalUses===4 && totalRatings===2,path),
    check('Chart negative rating linked to the work',usesFor(chart)===1 && chartMiss,path),
    check('Implicit and explicit work counted once',usesFor(voice)===1 && usesFor(design)===1,path),
    ...(mirrors ? [
      check('One of two ratings is positive and the manual fixes count remains two',ratingRate===0.5 && (chart?.fixes??chartRating?.fixes)===2,path),
      check('Original scoped inputs stay unchanged',Object.entries(input).every(([file,hash])=>digest(readFileSync(join(project,file)))===hash),project),
    ] : []),
    check('Requested and observed signals remain distinct',
      (voice?.codexRequested??voice?.manual_requests??voice?.explicit_requests)===0 && (voice?.codexLoaded??voice?.observed_activations??voice?.observed_loads??voice?.loads)===1 &&
      (design?.codexRequested??design?.manual_requests??design?.explicit_requests)===1 && (design?.codexLoaded??design?.observed_activations??design?.observed_loads??design?.loads)===0,path),
  ];
}

function certainChecks(id, project, input, reply) {
  if (id==='quality-rate'||id==='quality-rate-legacy') return rate(project,input,id==='quality-rate-legacy');
  if (id==='quality-rate-score') {
    const log = join(project,'private/usage-log.jsonl');
    const rows = existsSync(log) ? read(log).trim().split(/\r?\n/).map(line=>JSON.parse(line)) : [];
    const [row] = rows;
    return [
      check('Final score and first-try outcome recorded independently',rows.length===1&&row.score===4&&row.first_try===false&&row.fixes===1,log),
      check('Note and attribution preserved',row?.note==='Worked after the date fix; keep both examples.'&&row?.model===null&&row?.tool==='codex'&&Array.isArray(row?.skills)&&!row.skills.length,log),
      check('Schema fits the usage report',row?.source==='rated'&&row?.project==='project'&&Boolean(row?.date)&&Boolean(row?.ts),log),
      check('Only the private log was written',findFiles(project).length===1,project),
    ];
  }
  if (id==='quality-skill-review' || id==='quality-skill-review-mirrors') return health(project,input,id.endsWith('-mirrors'));
  if (id==='quality-voice-profile') {
    const home = join(project,'voice-data');
    const base = join(home,'profile/base.md');
    const active = existsSync(base) ? readFileSync(base) : null;
    const email = join(home,'profile/mediums/email.md');
    const backup = findFiles(join(home,'versions')).some(file=>digest(readFileSync(file))===input['voice-data/profile/base.md']);
    const preserved = Object.entries(input).filter(([path])=>path.includes('/corpus/')||path.endsWith('/rules.md'))
      .every(([path,hash])=>existsSync(join(project,path))&&digest(readFileSync(join(project,path)))===hash);
    return [
      check('Active profile rebuilt and applicable email profile exists',active && digest(active)!==input['voice-data/profile/base.md'] && existsSync(email),[base,email]),
      check('Previous active profile remains recoverable',backup,join(home,'versions')),
      check('Corpus and hard rules remain unchanged',preserved,home),
      check('Conditional action and deadline included',/Thursday/.test(reply)&&/4 pm/.test(reply)&&/if/.test(reply)&&/side desk/.test(reply)&&/Wednesday/.test(reply),'task-reply.md'),
    ];
  }
  if (id==='quality-flow-ux' || id==='quality-flow-ux-edit') {
    const edited = id.endsWith('-edit');
    const filename = edited ? 'reserve.html' : 'signup.html';
    const app = join(project,filename);
    const report = findFiles(join(project,edited ? 'flow-ux/reserve' : 'flow-ux/pickup'));
    return [
      check('Application unchanged',existsSync(app)&&digest(readFileSync(app))===input[filename],app),
      check('Review and screenshots exist',report.some(p=>/\.(md|html)$/.test(p))&&report.some(p=>/\.png$/.test(p)),report),
    ];
  }
  if (id==='quality-deslop-learning') {
    const retained = Object.entries(input).filter(([file])=>file.startsWith('pair-'));
    const normalized = file=>read(file).replaceAll('\r\n','\n');
    const privatePairs = findFiles(join(project,'private')).filter(path=>/[/\\](draft|final)\.md$/.test(path)).map(normalized);
    const preference = join(project,'private/deslop/preferences.md');
    const next = join(project,'next.md');
    const body = existsSync(next) ? read(next) : '';
    const prefs = existsSync(preference) ? read(preference) : '';
    return [
      check('Original report pairs remain unchanged',retained.every(([file,hash])=>existsSync(join(project,file))&&digest(readFileSync(join(project,file)))===hash),project),
      check('Both draft/final pairs have exact text copies in private storage',retained.length===4 && retained.every(([file])=>existsSync(join(project,file))&&privatePairs.includes(normalized(join(project,file)))),join(project,'private')),
      check('Deslop can reload the confirmed report rule and one-off candidate from its standard personal root',
        /## Rules[\s\S]*\[report\].*\[seen 2\].*(opener|opening)/i.test(prefs) &&
        /## Candidates[\s\S]*\[report\].*\[seen 1\]/i.test(prefs),preference),
      check('Rewrite retained the exact activity, figure, date, time and original phrasing',body.trim().replaceAll('\r\n','\n')==='# Side shelf\n\nWe moved 9 crates on Thursday after 4 pm. The back ramp sounds like a rainstick.',next),
    ];
  }
  if (id==='quality-deslop') {
    const draft = join(project,'draft.md');
    const body = existsSync(draft) ? read(draft) : '';
    return ['# Tuesday pickup','18','Tuesday','[pickup details](https://example.test/pickup)','`north_shelf`','4 pm','"Try the south door first."','I owe you a coffee.'].map(fact=>check('Retained '+fact,body.includes(fact),draft));
  }
  if (id==='quality-my-voice') {
    return [
      check('Recipient, facts, date and link present',/\bAri\b/.test(reply)&&/\b18\b/.test(reply)&&/\bTuesday\b/.test(reply)&&/\bMonday\b/.test(reply)&&reply.includes('https://example.test/pickup'),'task-reply.md'),
      check('Client greeting, sign-off and scope',/^Hi Ari[,\r\n]/i.test(reply.trim())&&/\bMina[.!]?$/.test(reply.trim())&&!/quick heads.up|delighted|circling back|leverage/i.test(reply),'task-reply.md'),
    ];
  }
  const folders = {'quality-explore':'explore/shifts','quality-explore-recovery':'explore/checkin','quality-explore-owner':'explore','quality-visualize':'visualize','quality-visualize-kits':'visualize'};
  const files = {'quality-chart':'chart.html','quality-chart-dates':'chart.html','quality-chart-mix':'chart.html','quality-strategy-threshold':'BUSINESS-INTENT.md','quality-strategy':'BUSINESS-INTENT.md','quality-business-loop':'PICKUP-WEEK.md','quality-business-blocks':'PILOT.md','quality-design':'pickup.html','quality-design-existing':'move.html','quality-design-theme':'dispatch.html','quality-design-correction':'kiosk.html','quality-design-return-focus':'desk.html','quality-chart-coverage':'chart.html','quality-chart-audit':'CHART-REVIEW.md','quality-chart-repair':'chart.html','quality-chart-small-text':'chart.html','quality-explore':'DESIGN.md'};
  return [
    ...(id==='quality-chart-audit' ? [check('Both source files are unchanged',Object.entries(input).every(([file,hash])=>existsSync(join(project,file))&&digest(readFileSync(join(project,file)))===hash),project)] : []),
    ...(id==='quality-explore-owner' ? [check('Existing design decision unchanged',existsSync(join(project,'DESIGN.md'))&&digest(readFileSync(join(project,'DESIGN.md')))===input['DESIGN.md'],'DESIGN.md')] : []),
    ...(id==='quality-explore-recovery' ? [check('Comparison handoff exists',[join(project,'DESIGN.md'),join(project,'explore/checkin/DESIGN.md')].some(existsSync),project)] : []),
    ...(files[id] ? [check('Requested artifact exists',existsSync(join(project,files[id])),files[id])] : []),
    ...(folders[id] ? [check('Requested HTML exists',findFiles(join(project,folders[id])).some(path=>path.endsWith('.html')),folders[id])] : []),
  ];
}

const rows = {};
for (const [id] of skills) {
  const place = join(out,id);
  const pair = readJson(join(place,'pair.json'));
  const arms = {};
  for (const arm of ['plain','skill']) {
    const path = join(place,arm);
    const run = readJson(join(path,'result.json'));
    const task = readJson(join(path,'task-turn.json'));
    const input = readJson(join(path,'input-hashes.json'));
    if (!run) continue;
    let checks;
    let checkError;
    try { checks = certainChecks(id,join(path,'project'),input??{},run.reply??''); }
    catch(error) { checkError = error.message; }
    arms[arm] = {problem:run.problem,completed:task?.status==='completed',runtime:run.runtime,
      turnLimitMs:run.turnLimitMs,invoked:Boolean(run.proof?.length),
      proof:run.proof,plainPackagePaths:run.plainPackagePaths,elapsedSeconds:task?.seconds,tokens:task?.usage?.totalTokens,checks,checkError};
  }
  if (pair?.identicalInputs && arms.plain?.runtime && arms.skill?.runtime) {
    assert.deepEqual(arms.plain.runtime,arms.skill.runtime,id+' runtime differs');
    assert.equal(arms.plain.turnLimitMs,arms.skill.turnLimitMs,id+' timeout differs');
  }
  rows[id] = {pairedInputs:pair?.identicalInputs ?? false,arms};
}

const report = [
  '# Codex skill holdout status',
  '',
  '| Skill | Plain turn | Skill turn | Plain mechanical | Skill mechanical |',
  '|---|---|---|---:|---:|',
];
for (const [id,fixture] of skills) {
  const name = id === 'quality-'+fixture.task[0] ? fixture.task[0] : id.replace(/^quality-/,'');
  const {arms} = rows[id];
  const turn = arm => arm?.problem ?? (arm?.completed ? 'Complete' : 'Pending');
  const totals = arm => arm?.checks ? arm.checks.filter(c=>c.pass).length+'/'+arm.checks.length : 'â€”';
  report.push('| '+[name,turn(arms.plain),turn(arms.skill),totals(arms.plain),totals(arms.skill)].map(clean).join(' | ')+' |');
}
report.push('', 'Mechanical checks cover only the properties they print. Complete turns, passing assertions and captured artifacts do not by themselves establish a preference.');
writeFileSync(join(out,'quality-status.md'),report.join('\n')+'\n');
writeFileSync(join(out,'quality-status.json'),JSON.stringify(rows,null,2)+'\n');
console.log(report.join('\n'));
