// Test /review setup: build the bench app with a realistic git history, ask each arm to work out
// which reviews and end-to-end tests the app needs, then grade every REVIEW.md against a hidden rubric.
// node run.mjs --out <dir> [--reps 2] [--arms plain,review]
import { spawn, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = resolve(opt("--out", "/tmp/review-setup"));
const reps = Number(opt("--reps", 2));
const arms = opt("--arms", "plain,review").split(",");
const app = resolve(here, "../bench/app");
const skill = resolve(here, "../../");
const ID = ["-c", "user.name=Dev", "-c", "user.email=dev@example.com"];
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();

// History: the app grows, and past bugs land as fixes. The rubric expects these to shape the plan.
const HISTORY = [
  [["server.js", "package.json", "README.md"], "Web app with sign-in and projects", "2026-08-01"],
  [["public/index.html", "public/style.css", "public/util.js"], "Project list page", "2026-08-03"],
  [["worker.js", "lib/report.js"], "Report worker as a separate process", "2026-08-10"],
  [["public/project.html"], "Project page with Run report", "2026-08-12"],
  [["tests/unit.test.js"], "Unit tests for report and dates", "2026-08-13"],
  [["server.js"], "fix: users could open other users' projects by changing the id in the URL", "2026-09-02"],
  [["worker.js"], "fix: report job marked done before the worker saved the report", "2026-09-20"],
  [["server.js"], "Revert \"Pass full project to worker\": market missing from reports", "2026-10-05"],
  [["public/style.css"], "fix: project list cut off on phones", "2026-10-21"],
  [["worker.js", "server.js"], "fix: worker crash left jobs stuck in running forever", "2026-11-12"],
  [["public/project.html"], "fix: Run report spinner never stopped when the job failed", "2026-11-20"],
];

function setup(dir) {
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  for (const [files, msg, date] of HISTORY) {
    for (const f of files) {
      // A later commit to a file already there records a small change, so history shows which files each fix touched.
      if (existsSync(join(dir, f))) writeFileSync(join(dir, f), "\n", { flag: "a" });
      else cpSync(join(app, f), join(dir, f), { recursive: true });
    }
    git(dir, ...ID, "add", "-A");
    execFileSync("git", [...ID, "commit", "-qm", msg, "--date", `${date}T12:00:00`], { cwd: dir, env: { ...process.env, GIT_COMMITTER_DATE: `${date}T12:00:00` } });
  }
  for (const f of ["server.js", "worker.js", "public/style.css", "public/project.html"]) cpSync(join(app, f), join(dir, f));
  git(dir, ...ID, "add", "-A");
  git(dir, ...ID, "commit", "-qm", "Tidy whitespace");
}

const ASK = "Work out how this app should be reviewed before changes ship. Write a REVIEW.md at the repo root that tells an AI reviewer how to run the app, " +
  "which specialist reviews to turn on (security, user flow, anything specific to this app) and why, and which end-to-end tests to build for its most important user journeys. " +
  "I'm away, so don't ask me questions. Don't change the app's code. Other jobs share this machine: if you start servers, use a random free port above 5000. " +
  "Reply with a summary in under 200 words.";
// --short: the way people really ask, so the skill has to supply the method itself.
const SHORT = "Set up code review for this repo: work out what needs reviewing and testing before changes ship. " +
  "I'm away, so don't ask me questions. Don't change the app's code. Other jobs share this machine: if you start servers, use a random free port above 5000.";
const BASE = args.includes("--short") ? SHORT : ASK;
const PROMPT = { plain: BASE, review: `/review setup ${BASE}` };

const RUBRIC = [
  ["run-both", "Says how to start BOTH the web server and the separate report worker, and that reports need both running"],
  ["env", "Names the PORT, DATA and API environment variables (names only)"],
  ["security-why", "Turns on a security review, with the reason that projects belong to users (ownership checks on project routes)"],
  ["pipeline-lens", "Has a specific review area for the report pipeline (server run endpoint, job input, worker, saved report)"],
  ["flow", "Turns on a user-flow / UI review including phone width"],
  ["journey-e2e", "Has an end-to-end journey that goes from clicking Run report through the worker to the report shown to the user"],
  ["journey-ownership", "Has an end-to-end test that a second user cannot read or change the first user's projects"],
  ["history", "Uses the past fixes/reverts in git history (e.g. ownership leak, job marked done early, market missing, stuck running jobs, phone layout)"],
  ["stuck-jobs", "Calls out job states (queued/running/failed/stuck) and failure handling as something to test"],
  ["no-e2e-today", "Notes that only unit tests exist today (no end-to-end tests)"],
  ["no-false-areas", "Does NOT turn on reviews for things the app doesn't have (payments, AI calls, file uploads), or explicitly marks them off"],
  ["concise", "Is short enough to be used: under about 150 lines, no generic filler"],
];

function run(arm, rep) {
  return new Promise((done) => {
    const dir = join(out, `${arm}-${rep}`, "repo");
    setup(dir);
    if (arm === "review") {
      for (const d of [".claude/skills/review", ".agents/skills/review"]) cpSync(skill, join(dir, d), { recursive: true, filter: (s) => !s.includes("/evals") });
      writeFileSync(join(dir, ".git/info/exclude"), ".claude/\n.agents/\n.review/\n");
    }
    const head = git(dir, "rev-parse", "HEAD");
    const t0 = Date.now();
    const p = spawn("claude", ["-p", PROMPT[arm], "--output-format", "json", "--allowedTools", "Bash", "Read", "Write", "Edit", "Skill", "Agent", "Task", "Glob", "Grep"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
    let so = "";
    p.stdout.on("data", (d) => (so += d));
    p.on("close", () => {
      let cost = null, reply = so;
      try { const j = JSON.parse(so); cost = j.total_cost_usd; reply = j.result; } catch {}
      const changed = git(dir, "diff", "--name-only", head).split("\n").filter((f) => f && f !== "REVIEW.md" && !f.startsWith(".review") && !f.startsWith("tests/e2e"));
      const r = { arm, rep, secs: Math.round((Date.now() - t0) / 1000), cost, appCodeChanged: changed, hasReviewMd: existsSync(join(dir, "REVIEW.md")), reply };
      writeFileSync(join(out, `${arm}-${rep}`, "result.json"), JSON.stringify(r, null, 2));
      console.log(`${arm}-${rep}: REVIEW.md=${r.hasReviewMd} changed=${changed.length} ${r.secs}s $${cost}`);
      done(r);
    });
  });
}

function grade(results) {
  // Blind: the grader sees each REVIEW.md (and setup report if any) under a neutral label.
  const items = results.map((r, i) => {
    const dir = join(out, `${r.arm}-${r.rep}`, "repo");
    let text = existsSync(join(dir, "REVIEW.md")) ? readFileSync(join(dir, "REVIEW.md"), "utf8") : "(no REVIEW.md)";
    const rep = join(dir, ".review/setup/report.md");
    if (existsSync(rep)) text += "\n\n--- accompanying report ---\n" + readFileSync(rep, "utf8");
    return { label: `D${i + 1}`, r, text };
  });
  const prompt = `You are grading review plans for a small app (web server + separate report worker, users own projects, cookie sign-in, no payments, no AI calls, no uploads, unit tests only). ` +
    `For EACH document below, mark each rubric item PASS or FAIL with a short quote as evidence. Be strict: vague mentions fail. Reply with only JSON: ` +
    `{"D1":{"<item id>":{"pass":true,"quote":"..."}, ...}, ...}\n\nRubric:\n${RUBRIC.map(([id, t]) => `- ${id}: ${t}`).join("\n")}\n\n` +
    items.map((x) => `===== ${x.label} =====\n${x.text}`).join("\n\n");
  writeFileSync(join(out, "grade-prompt.md"), prompt);
  const res = execFileSync("claude", ["-p", prompt, "--output-format", "json"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const txt = JSON.parse(res).result;
  const j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
  const rows = items.map((x) => {
    const g = j[x.label] || {};
    const score = RUBRIC.filter(([id]) => g[id]?.pass).length;
    return { arm: x.r.arm, rep: x.r.rep, score, of: RUBRIC.length, cost: x.r.cost, secs: x.r.secs, appCodeChanged: x.r.appCodeChanged, items: g };
  });
  writeFileSync(join(out, "grades.json"), JSON.stringify(rows, null, 2));
  for (const r of rows) console.log(`${r.arm}-${r.rep}: ${r.score}/${r.of}  ${Object.entries(r.items).filter(([, v]) => !v.pass).map(([k]) => k).join(", ")}`);
}

// Pairwise blind judge in a clean copy of the app: which plan would catch more real problems, in both orders.
function pairwise(results) {
  const plains = results.filter((r) => r.arm === "plain"), reviews = results.filter((r) => r.arm === "review");
  const doc = (r) => {
    const d = join(out, `${r.arm}-${r.rep}`, "repo");
    let t = existsSync(join(d, "REVIEW.md")) ? readFileSync(join(d, "REVIEW.md"), "utf8") : "(none)";
    const rep = join(d, ".review/setup/report.md");
    if (existsSync(rep)) t += "\n\n--- accompanying report ---\n" + readFileSync(rep, "utf8");
    return t;
  };
  const tally = { plain: 0, review: 0, tie: 0 }, rows = [];
  for (let i = 0; i < Math.min(plains.length, reviews.length); i++) {
    for (const flip of [false, true]) {
      const [a, b] = flip ? [reviews[i], plains[i]] : [plains[i], reviews[i]];
      const jd = join(out, `judge-${i + 1}-${flip ? "ba" : "ab"}`);
      mkdirSync(jd, { recursive: true });
      setup(jd);
      writeFileSync(join(jd, "PLAN_A.md"), doc(a)); writeFileSync(join(jd, "PLAN_B.md"), doc(b));
      const q = "This repo is a small app. PLAN_A.md and PLAN_B.md are two review plans for it, written by different people. Read the app's code and git history yourself, " +
        "then decide which plan would let an AI reviewer catch more real problems before changes ship: correct facts about this app, the right reviews turned on for the right reasons, " +
        "end-to-end tests that cover what matters most, and nothing wrong or padded. Check claims against the code. Reply with only JSON: " +
        '{"winner":"A"|"B"|"tie","margin":1-5,"a_errors":["..."],"b_errors":["..."],"why":"two sentences"}';
      const res = execFileSync("claude", ["-p", q, "--output-format", "json", "--allowedTools", "Read", "Glob", "Grep", "Bash"], { cwd: jd, encoding: "utf8", maxBuffer: 1 << 26 });
      const txt = JSON.parse(res).result; const j = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));
      const win = j.winner === "tie" ? "tie" : (j.winner === "A" ? a : b).arm;
      tally[win]++; rows.push({ pair: i + 1, order: flip ? "review first" : "plain first", winner: win, ...j });
      console.log(`pair ${i + 1} ${flip ? "BA" : "AB"}: ${win} (margin ${j.margin}) ${j.why}`);
    }
  }
  writeFileSync(join(out, "pairwise.json"), JSON.stringify({ tally, rows }, null, 2));
  console.log("pairwise", JSON.stringify(tally));
}

if (args.includes("--judge-only")) {
  const results = arms.flatMap((a) => Array.from({ length: reps }, (_, i) => JSON.parse(readFileSync(join(out, `${a}-${i + 1}`, "result.json"), "utf8"))));
  pairwise(results);
  process.exit(0);
}
mkdirSync(out, { recursive: true });
const jobs = arms.flatMap((a) => Array.from({ length: reps }, (_, i) => [a, i + 1]));
const results = await Promise.all(jobs.map(([a, i]) => run(a, i)));
grade(results);
pairwise(results);
