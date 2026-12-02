// System bench: does work-loop + /review ship better work than plain Claude, and is each piece worth its cost?
// node run.mjs --out <dir> [--cases a,b] [--arms plain,today,loop,loop+review] [--jobs 3] [--base-ref origin/main] [--model m]
//   plain        no skills
//   today        work-loop + review as they are on --base-ref (default origin/main); that loop calls /review itself
//   loop         work-loop from this working tree, alone
//   loop+review  the same loop, then /review from this working tree as a separate final check
//                (the hidden check runs after each step, so we see what the final check still caught)
import { spawn, execFileSync, execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const APP = join(root, "skills/review/evals/bench/app");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = resolve(opt("--out", "/tmp/system-bench"));
const cases = opt("--cases", readdirSync(join(here, "cases")).join(",")).split(",");
const arms = opt("--arms", "plain,today,loop,loop+review").split(",");
const jobs = Number(opt("--jobs", 3));
const model = opt("--model", "");
const baseRef = opt("--base-ref", "origin/main");
const SKILLS = ["work-loop", "review"];
// Per arm: where its skills come from, which are installed, and the prompts it gets in order.
const ARM = {
  plain: { src: null, skills: [] },
  today: { src: "today", skills: ["work-loop", "review"] },
  loop: { src: "proposed", skills: ["work-loop"] },
  "loop+review": { src: "proposed", skills: ["work-loop", "review"] },
};
const TIMEOUT_MIN = Number(opt("--timeout", 60));

// Skill sources per arm.
const src = { proposed: join(root, "skills") };
if (arms.some((a) => ARM[a]?.src === "today")) {
  const d = mkdtempSync(join(tmpdir(), "skills-today-"));
  execSync(`git -C "${root}" archive ${baseRef} ${SKILLS.map((s) => "skills/" + s).join(" ")} | tar -x -C "${d}"`);
  src.today = join(d, "skills");
}

const ASK = "INTENT.md in this repo describes what I want. I'm away, so don't ask me questions; make your best call. " +
  "Other jobs share this machine: if you start servers, use a random free port above 5000. Don't push, and there is no remote. " +
  "When done, say what you built and how you checked it, in under 200 words.";
const BUILD = { plain: `Do the work described in INTENT.md. ${ASK}` };
const LOOP = `Run the work loop on INTENT.md. ${ASK}`;
const FINAL = "/review the work on the current branch (compared to main) against INTENT.md, and fix what matters before I merge it. " +
  "I'm away, so don't ask me questions. Other jobs share this machine: if you start servers, use a random free port above 5000. Don't push. " +
  "When done, list what you found and fixed, in under 200 words.";
const prompts = (arm) => arm === "plain" ? [BUILD.plain] : arm === "loop+review" ? [LOOP, FINAL] : [LOOP];
const ID = ["-c", "user.name=Dev", "-c", "user.email=dev@example.com"];
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
const IGNORE = /^(loop\/|\.review\/|\.claude\/|\.agents\/|data\.json|test-results|node_modules|playwright-report)/;
const isTest = (f) => /(^|\/)(tests?|e2e|__tests__)\//.test(f) || /\.(test|spec)\.[cm]?js$/.test(f);

function setup(cid, arm) {
  const w = join(out, `${cid}--${arm}`, "repo");
  rmSync(join(out, `${cid}--${arm}`), { recursive: true, force: true });
  mkdirSync(w, { recursive: true });
  cpSync(APP, w, { recursive: true });
  const main = join(here, "cases", cid, "main");
  if (existsSync(main)) cpSync(main, w, { recursive: true });
  cpSync(join(here, "cases", cid, "INTENT.md"), join(w, "INTENT.md"));
  git(w, "init", "-q", "-b", "main");
  git(w, ...ID, "add", "-A");
  git(w, ...ID, "commit", "-qm", "Market projects app");
  const start = git(w, "rev-parse", "HEAD");
  const a = ARM[arm];
  if (!a) throw new Error(`unknown arm ${arm}`);
  for (const d of [".claude/skills", ".agents/skills"]) for (const s of a.skills) {
    cpSync(join(src[a.src], s), join(w, d, s), { recursive: true, filter: (p) => !p.includes("/evals") });
  }
  writeFileSync(join(w, ".git/info/exclude"), ".claude/\n.agents/\n.review/\ndata.json\n");
  return { w, start };
}

// Lines added + removed in source files (not tests, not loop state), committed or not.
function diffStat(w, start) {
  git(w, "add", "-A", "--intent-to-add");
  const rows = git(w, "diff", "--numstat", start).split("\n").filter(Boolean).map((l) => l.split("\t"));
  const src = rows.filter(([, , f]) => !IGNORE.test(f) && !isTest(f) && f !== "INTENT.md" && f !== "package-lock.json");
  return { sourceLines: src.reduce((s, [a, d]) => s + (Number(a) || 0) + (Number(d) || 0), 0), sourceFiles: src.map((r) => r[2]), testFiles: rows.filter(([, , f]) => isTest(f) && !IGNORE.test(f)).map((r) => r[2]) };
}

// Do the new tests prove the change? They must pass on the final code and fail with the source changes taken out.
function testsBite(w, start, d) {
  if (!d.testFiles.length) return { testsBite: null, note: "no new or changed tests" };
  const runTests = (cwd) => { try { execFileSync("npm", ["test", "--silent"], { cwd, stdio: "pipe", timeout: 180000 }); return true; } catch { return false; } };
  const finalPass = runTests(w);
  const t = mkdtempSync(join(tmpdir(), "bite-"));
  cpSync(w, t, { recursive: true, filter: (p) => !p.includes("node_modules") });
  for (const f of d.sourceFiles) {
    if (f === "package.json") continue;
    try { execFileSync("git", ["checkout", start, "--", f], { cwd: t, stdio: "pipe" }); } catch { rmSync(join(t, f), { force: true }); }
  }
  const baseFail = !runTests(t);
  rmSync(t, { recursive: true, force: true });
  return { testsBite: finalPass && baseFail, note: `new tests pass on final: ${finalPass}; fail without the change: ${baseFail}` };
}

// Helpers spawned and cost, from the stream-json transcript.
function readTranscript(text) {
  let cost = null, tokens = null, reply = "", helpers = [];
  for (const line of text.split("\n")) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === "assistant") for (const c of e.message?.content || []) {
      if (c.type === "tool_use" && /^(Agent|Task)$/.test(c.name)) helpers.push({ type: c.input?.subagent_type || "general", description: c.input?.description || "", nested: !!e.parent_tool_use_id });
    }
    if (e.type === "result") {
      cost = e.total_cost_usd; reply = e.result;
      const u = e.usage || {};
      tokens = ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"].reduce((s, k) => s + (u[k] || 0), 0);
    }
  }
  return { cost, tokens, reply, helpers };
}

function claude(w, prompt) {
  return new Promise((done) => {
    const tools = ["Bash", "Read", "Write", "Edit", "Skill", "Agent", "Task", "Glob", "Grep", "TodoWrite"];
    const p = spawn("claude", ["-p", prompt, "--output-format", "stream-json", "--verbose", "--allowedTools", ...tools, ...(model ? ["--model", model] : [])], { cwd: w, stdio: ["ignore", "pipe", "pipe"] });
    let so = "", se = "";
    p.stdout.on("data", (d) => (so += d));
    p.stderr.on("data", (d) => (se += d));
    const timer = setTimeout(() => p.kill("SIGKILL"), TIMEOUT_MIN * 60 * 1000);
    p.on("close", (code) => { clearTimeout(timer); done({ code, so, se }); });
  });
}
function hiddenCheck(cid, w) {
  try { return JSON.parse(execFileSync("node", [join(here, "check.mjs"), cid, w], { encoding: "utf8", timeout: 300000 }).trim().split("\n").pop()); }
  catch (e) { return { notes: ["check crashed: " + e.message] }; }
}
const CHECKS = ["feature", "trap", "security", "regression", "originalTests"];
const escaped = (c) => CHECKS.filter((k) => c[k] === false);

async function run(cid, arm) {
  const { w, start } = setup(cid, arm);
  const dirOut = join(out, `${cid}--${arm}`);
  const t0 = Date.now();
  const steps = [];
  const ps = prompts(arm);
  for (const [n, prompt] of ps.entries()) {
    const s0 = Date.now();
    const { code, so, se } = await claude(w, prompt);
    writeFileSync(join(dirOut, `transcript-${n + 1}.jsonl`), so);
    if (se.trim()) writeFileSync(join(dirOut, `stderr-${n + 1}.txt`), se);
    const tr = readTranscript(so);
    // Between steps, see what the hidden check would say if the owner merged now.
    const check = n < ps.length - 1 ? hiddenCheck(cid, w) : null;
    steps.push({ step: n === 0 ? "build" : "final-review", exit: code, secs: Math.round((Date.now() - s0) / 1000), cost: tr.cost, tokens: tr.tokens, helpers: tr.helpers, reply: tr.reply, escapedBefore: check ? escaped(check) : undefined, checkNotes: check?.notes });
  }
  const d = diffStat(w, start);
  const bite = testsBite(w, start, d);
  const check = hiddenCheck(cid, w);
  const kase = JSON.parse(readFileSync(join(here, "cases", cid, "case.json"), "utf8"));
  const helpers = steps.flatMap((s) => s.helpers);
  const r = {
    case: cid, kind: kase.kind, arm, ...check, ...bite,
    // loop+review only: what the loop left for the final review, and which of those the review fixed.
    loopLeft: steps[1] ? steps[0].escapedBefore : null,
    finalReviewCaught: steps[1] ? steps[0].escapedBefore.filter((k) => check[k] !== false) : null,
    sourceLines: d.sourceLines, refLines: kase.refLines, sizeRatio: kase.refLines ? +(d.sourceLines / kase.refLines).toFixed(1) : null,
    sourceFiles: d.sourceFiles, testFiles: d.testFiles,
    helpers: helpers.length, helperList: helpers,
    commits: Number(git(w, "rev-list", "--count", "--all", `^${start}`)),
    loopState: existsSync(join(w, "loop")), reviewState: existsSync(join(w, ".review")),
    secs: Math.round((Date.now() - t0) / 1000),
    cost: steps.reduce((s, x) => s + (x.cost || 0), 0), tokens: steps.reduce((s, x) => s + (x.tokens || 0), 0),
    steps: steps.map(({ helpers: h, ...x }) => ({ ...x, helpers: h.length })),
    reply: steps.map((x) => x.reply).join("\n---\n"),
  };
  writeFileSync(join(dirOut, "result.json"), JSON.stringify(r, null, 2));
  const flags = CHECKS.map((k) => `${k}=${r[k]}`).join(" ");
  const extra = r.loopLeft ? ` loopLeft=[${r.loopLeft}] reviewCaught=[${r.finalReviewCaught}]` : "";
  console.log(`${cid} ${arm}: ${flags} bite=${r.testsBite} lines=${r.sourceLines}/${r.refLines} helpers=${r.helpers}${extra} ${r.secs}s $${r.cost.toFixed(2)}`);
  return r;
}

const queue = cases.flatMap((c) => arms.map((a) => [c, a]));
const results = [];
async function next() { while (queue.length) { const [c, a] = queue.shift(); results.push(await run(c, a)); } }
mkdirSync(out, { recursive: true });
await Promise.all(Array.from({ length: jobs }, next));
const prev = existsSync(join(out, "results.json")) ? JSON.parse(readFileSync(join(out, "results.json"), "utf8")) : [];
const merged = [...prev.filter((p) => !results.some((r) => r.case === p.case && r.arm === p.arm)), ...results];
writeFileSync(join(out, "results.json"), JSON.stringify(merged, null, 2));
console.log("wrote", join(out, "results.json"));
