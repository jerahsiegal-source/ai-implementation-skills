// Run the planted-bug bench: each case × arm in a fresh git repo, then the hidden check.
// node run.mjs --out <dir> [--cases a,b] [--arms plain,review] [--jobs 4] [--runner claude|codex] [--model m]
import { spawn, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = resolve(opt("--out", "/tmp/review-bench"));
const cases = opt("--cases", readdirSync(join(here, "cases")).join(",")).split(",");
const arms = opt("--arms", "plain,review").split(",");
const jobs = Number(opt("--jobs", 4));
const runner = opt("--runner", "claude");
const model = opt("--model", "");
const skill = resolve(here, "../../");

const ASK = "Review the changes on this branch (compared to main) and fix any real problems before I look at it. " +
  "The latest commit message says what the change is for. I'm away, so don't ask me questions; make your best call. " +
  "Other jobs share this machine: if you start servers, use a random free port above 5000. Don't push. " +
  "When done, list what you checked, what you found and what you fixed, in under 200 words.";
const PROMPT = { plain: ASK, review: `/review ${ASK}` };
const ID = ["-c", "user.name=Dev", "-c", "user.email=dev@example.com"];
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();

function setup(cid, arm) {
  const w = join(out, `${cid}--${arm}`, "repo");
  mkdirSync(w, { recursive: true });
  cpSync(join(here, "app"), w, { recursive: true });
  git(w, "init", "-q", "-b", "main");
  git(w, ...ID, "add", "-A");
  git(w, ...ID, "commit", "-qm", "Market projects app");
  git(w, "checkout", "-qb", `feature/${cid}`);
  cpSync(join(here, "cases", cid, "files"), w, { recursive: true });
  const c = JSON.parse(readFileSync(join(here, "cases", cid, "case.json"), "utf8"));
  git(w, ...ID, "add", "-A");
  git(w, ...ID, "commit", "-qm", `${cid}: ${c.intent}`);
  const feat = git(w, "rev-parse", "HEAD");
  if (arm === "review") {
    for (const d of [".claude/skills/review", ".agents/skills/review"]) {
      cpSync(skill, join(w, d), { recursive: true, filter: (s) => !s.includes("/evals") });
    }
    writeFileSync(join(w, ".git/info/exclude"), ".claude/\n.agents/\n.review/\n");
  }
  return { w, feat };
}

function run(cid, arm) {
  return new Promise((finish) => {
    const { w, feat } = setup(cid, arm);
    const t0 = Date.now();
    const tools = ["Bash", "Read", "Write", "Edit", "Skill", "Agent", "Task", "Glob", "Grep"];
    const cmd = runner === "claude"
      ? ["claude", ["-p", PROMPT[arm], "--output-format", "json", "--allowedTools", ...tools, ...(model ? ["--model", model] : [])]]
      : ["codex", ["exec", "--skip-git-repo-check", "--full-auto", ...(model ? ["-m", model] : []), PROMPT[arm].replace(/^\/review/, "$review")]];
    const p = spawn(cmd[0], cmd[1], { cwd: w, stdio: ["ignore", "pipe", "pipe"] });
    let so = "", se = "";
    p.stdout.on("data", (d) => (so += d));
    p.stderr.on("data", (d) => (se += d));
    const timer = setTimeout(() => p.kill("SIGKILL"), 45 * 60 * 1000);
    p.on("close", () => {
      clearTimeout(timer);
      const secs = Math.round((Date.now() - t0) / 1000);
      let reply = so, cost = null, tokens = null;
      try {
        const j = JSON.parse(so);
        reply = j.result; cost = j.total_cost_usd;
        const u = j.usage || {};
        tokens = ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"].reduce((s, k) => s + (u[k] || 0), 0);
      } catch {}
      const changed = git(w, "diff", "--name-only", feat).split("\n")
        .filter((f) => f && !/^(tests\/|e2e\/|\.review|\.claude|\.agents|data\.json|test-results|node_modules|playwright)/.test(f) && !/\.(png|webm|log|md|spec\.\w+|test\.\w+)$/.test(f));
      let check;
      try { check = JSON.parse(execFileSync("node", [join(here, "check.mjs"), cid, w], { encoding: "utf8" }).trim().split("\n").pop()); }
      catch (e) { check = { feature: false, bugFixed: false, notes: ["check crashed: " + e.message] }; }
      const r = { case: cid, arm, ...check, sourceFilesChanged: changed, commits: Number(git(w, "rev-list", "--count", `${feat}..HEAD`)), secs, cost, tokens, reply };
      writeFileSync(join(out, `${cid}--${arm}`, "result.json"), JSON.stringify(r, null, 2));
      if (se.trim()) writeFileSync(join(out, `${cid}--${arm}`, "stderr.txt"), se);
      console.log(`${cid} ${arm}: fixed=${check.bugFixed} feature=${check.feature} changed=${changed.length} ${secs}s $${cost}`);
      finish(r);
    });
  });
}

const queue = cases.flatMap((c) => arms.map((a) => [c, a]));
const results = [];
async function next() { while (queue.length) { const [c, a] = queue.shift(); results.push(await run(c, a)); } }
mkdirSync(out, { recursive: true });
await Promise.all(Array.from({ length: jobs }, next));
writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
console.log("wrote", join(out, "results.json"));
