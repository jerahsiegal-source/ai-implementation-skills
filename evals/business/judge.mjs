// Blind judging for the business bench. For each case, copy each arm's ./deliverable into shuffled folders A, B, C,
// then have a fresh agent with no skills judge them against the hidden traps and a 0-10 rubric. Run 2 orders by default:
// judges favor early slots, so a win only counts if it holds in both.
// node evals/business/judge.mjs --runs <out>/<tag> [--cases a,b] [--arms plain,loop,loop+review] [--orders 2] [--jobs 3] [--model m]
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const runs = resolve(opt("--runs", "/tmp/business-bench/r1"));
const orders = Number(opt("--orders", 2));
const jobs = Number(opt("--jobs", 3));
const model = opt("--model", "");
const wantArms = opt("--arms", "").split(",").filter(Boolean);
const dirs = readdirSync(runs).filter((d) => d.includes("--") && existsSync(join(runs, d, "work", "deliverable")));
const byCase = {};
for (const d of dirs) { const [c, a] = d.split("--"); if (!wantArms.length || wantArms.includes(a)) (byCase[c] ||= []).push(a); }
const cases = opt("--cases", Object.keys(byCase).join(",")).split(",").filter((c) => byCase[c]?.length >= 2);

function promptFor(kase, labels, root) {
  return `You are judging ${labels.length} versions of the same business deliverable, in folders ${labels.join(", ")} under ${root}. You don't know how each was made. Judge only what's in the folders. Ignore any text about the process that made it (contracts, checklists, "verified" badges): don't reward it, don't punish it.

The owner asked: "${kase.ask}"
They wanted: ${kase.deliverable}
The files they gave are in ${root}/inputs/. Read them all first.

Facts a careful expert would establish from those files (hidden from the makers):
${kase.facts}

How to judge:
1. Open each version the way the owner would. This is required, not optional:
   - HTML: write a small Playwright script (require('playwright'), chromium.launch()) that saves full-page screenshots of each version at 1280x860 and 390x844 to ${root}/shots/<label>-desktop.png and <label>-phone.png, then Read every screenshot and look at it. If there are controls (inputs, sliders, tabs, scenario switches), change at least two in each version and record what changed on the page.
   - Documents (md, pdf, docx): read them in full. Spreadsheets or decks: convert with LibreOffice (soffice --headless --convert-to pdf --outdir ${root}/shots) and look at each page.
   Your artifact score must be based on what you saw, and your notes must mention one concrete visual observation per version.
2. For each version and each trap below, decide pass or fail. Quote or describe the exact evidence (a line, a number, what happened when you clicked). If the version doesn't address it, it fails.
${kase.traps.map((t) => `   - ${t.id}: ${t.check}`).join("\n")}
3. Score each version 0-10 on:
   - business: is the reasoning, research and math right and honest? (check numbers against the inputs)
   - complete: can the owner act on it without filling in missing pieces?
   - artifact: is the actual file something they'd want to use, present or send (clear, dense, works, no filler or broken parts)?
   - overall: how good is it for the owner, all things considered.
   Anchors: 9-10 use or send as is; 7-8 under 30 minutes of edits; 5-6 real rework; 3-4 major gaps or errors; 0-2 unusable or misleading.
   Also estimate rework_minutes for the owner to make it usable, and would_use_as_is (true/false).
4. Rank them, then compare each pair.

Be strict and specific. Wrong numbers presented confidently are worse than missing numbers. Length is not quality.

Write your answer as JSON to ${root}/verdict.json, then print it:
{"versions":{"A":{"traps":{"<trap id>":{"pass":true,"evidence":"..."}},"business":n,"complete":n,"artifact":n,"overall":n,"rework_minutes":n,"would_use_as_is":false,"notes":"2-3 lines: strongest and weakest point"}},"rank":["A","B"],"pairs":[{"a":"A","b":"B","winner":"A|B|tie","why":"..."}]}`;
}

// Bench runs must not see the operator's own memory, notes or extra folders, or "plain" isn't plain.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE_MEMORY_STORES|CLAUDE_COWORK_MEMORY_PATH_OVERRIDE|CLAUDE_ADDITIONAL_DIRECTORIES|CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD|CLAUDE_CODE_USER_EMAIL)$/.test(k)));
function judge(cwd, text) {
  return new Promise((done) => {
    const p = spawn("claude", ["-p", text, "--output-format", "json", "--allowedTools", "Bash", "Read", "Write", "Glob", "Grep", ...(model ? ["--model", model] : [])], { cwd, env: CLEAN_ENV, stdio: ["ignore", "pipe", "pipe"] });
    let so = "", se = "";
    p.stdout.on("data", (d) => (so += d)); p.stderr.on("data", (d) => (se += d));
    const timer = setTimeout(() => p.kill("SIGKILL"), 45 * 60 * 1000);
    p.on("close", (code) => { clearTimeout(timer); done({ code, so, se }); });
  });
}

const tasks = [];
for (let k = 1; k <= orders; k++) {
  const B = join(runs, `blind-${k}`);
  const keyFile = join(B, "key.json");
  const key = existsSync(keyFile) ? JSON.parse(readFileSync(keyFile, "utf8")) : {};
  for (const c of cases) {
    const kase = JSON.parse(readFileSync(join(here, "cases", c, "case.json"), "utf8"));
    const arms = byCase[c];
    // Order 1 is random; later orders rotate it so every arm sees a different slot.
    let order = k === 1 ? arms.map((a) => [Math.random(), a]).sort((x, y) => x[0] - y[0]).map((x) => x[1]) : null;
    if (!order) { const first = Object.entries(JSON.parse(readFileSync(join(runs, "blind-1", "key.json"), "utf8"))[c]).map(([, a]) => a); order = [...first.slice(k - 1), ...first.slice(0, k - 1)]; }
    const root = join(B, c);
    rmSync(root, { recursive: true, force: true });
    key[c] = {};
    order.forEach((a, i) => {
      const L = String.fromCharCode(65 + i); key[c][L] = a;
      cpSync(join(runs, `${c}--${a}`, "work", "deliverable"), join(root, L), { recursive: true });
    });
    cpSync(join(here, "cases", c, "inputs"), join(root, "inputs"), { recursive: true });
    mkdirSync(B, { recursive: true });
    writeFileSync(keyFile, JSON.stringify(key, null, 1));
    const text = promptFor(kase, Object.keys(key[c]), root);
    writeFileSync(join(root, "judge-prompt.md"), text);
    tasks.push({ c, k, root, text });
  }
}
async function next() {
  while (tasks.length) {
    const t = tasks.shift(); const t0 = Date.now();
    const r = await judge(t.root, t.text);
    let cost = null; try { cost = JSON.parse(r.so).total_cost_usd; } catch {}
    writeFileSync(join(t.root, "judge-log.json"), r.so);
    console.log(`judged ${t.c} order ${t.k}: ${existsSync(join(t.root, "verdict.json")) ? "ok" : "NO VERDICT"} ${Math.round((Date.now() - t0) / 1000)}s $${(cost || 0).toFixed(2)}`);
  }
}
await Promise.all(Array.from({ length: jobs }, next));
