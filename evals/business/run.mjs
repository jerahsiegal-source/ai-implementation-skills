// Business bench: does business-loop make business work better than plain Claude/Codex?
// node evals/business/run.mjs --out <dir> [--cases a,b] [--arms plain,loop,loop+review] [--jobs 3] [--agent claude|codex] [--model m] [--tag r1]
//   plain        no skills, same ask, same files, same tools
//   loop         business-loop + business-kit installed; the ask starts with "Run the business loop"
//   loop+review  parked: needs skills/business-review, which is not in the repo right now
//   loop+design  the loop with the design skills installed, so its final design pass uses visualize/design and the page checker
//   strategy+loop  strategy writes the brief (owner away, so it decides), then the loop
// Each run gets a fresh folder with ./inputs. Only ./deliverable/ is judged (see judge.mjs).
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = resolve(opt("--out", "/tmp/business-bench"));
const cases = opt("--cases", readdirSync(join(here, "cases")).join(",")).split(",").filter(Boolean);
const arms = opt("--arms", "plain,loop").split(",");
const jobs = Number(opt("--jobs", 3));
const agent = opt("--agent", "claude");
const model = opt("--model", "");
const tag = opt("--tag", "r1");
const TIMEOUT_MIN = Number(opt("--timeout", 75));

const ARM = {
  plain: { skills: [], steps: ["build"] },
  loop: { skills: ["business-loop", "business-kit"], steps: ["loop"] },
  "loop+review": { skills: ["business-loop", "business-kit", "business-review"], steps: ["loop", "review"] },
  "loop+design": { skills: ["business-loop", "business-kit", "visualize", "design", "design-kit", "chart", "deslop"], steps: ["loop"] },
  "strategy+loop": { skills: ["strategy", "business-loop", "business-kit"], steps: ["strategy", "loop"] },
};

const AWAY = "I'm away, so don't ask me questions; make your best call and note what you assumed. " +
  "Put the finished deliverable in ./deliverable/ (pick the format that suits it; if it's a web page or interactive tool, the main file is deliverable/index.html). " +
  "Don't contact anyone, publish anything or spend money. If you start a local server, use a random free port above 5000. " +
  "When done, say what you made in under 150 words.";
const prompt = (step, kase) => ({
  build: `${kase.ask} ${AWAY}`,
  loop: `Run the business loop: ${kase.ask} ${AWAY}`,
  strategy: `Use the strategy skill to set the direction and write BUSINESS-INTENT.md for this: ${kase.ask} I'm away, so decide for me where you'd normally ask, and label it. Don't build the deliverable yet.`,
  review: `/business-review the deliverable in ./deliverable/ against the ask: "${kase.ask}" Fix what matters. I'm away, so don't ask me questions. Don't contact anyone or spend money. When done, list what you found and fixed in under 150 words.`,
}[step]);

// Bench runs must not see the operator's own memory, notes or extra folders, or "plain" isn't plain.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE_MEMORY_STORES|CLAUDE_COWORK_MEMORY_PATH_OVERRIDE|CLAUDE_ADDITIONAL_DIRECTORIES|CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD|CLAUDE_CODE_USER_EMAIL)$/.test(k)));
const TOOLS = ["Bash", "Read", "Write", "Edit", "Glob", "Grep", "Skill", "Agent", "Task", "TodoWrite", "WebSearch", "WebFetch"];
function runAgent(cwd, text) {
  return new Promise((done) => {
    const cmd = agent === "codex"
      ? ["codex", ["exec", "--full-auto", "--skip-git-repo-check", "--json", "-C", cwd, ...(model ? ["-m", model] : []), text]]
      : ["claude", ["-p", text, "--output-format", "stream-json", "--verbose", "--allowedTools", ...TOOLS, ...(model ? ["--model", model] : [])]];
    const p = spawn(cmd[0], cmd[1], { cwd, env: CLEAN_ENV, stdio: ["ignore", "pipe", "pipe"] });
    let so = "", se = "";
    p.stdout.on("data", (d) => (so += d));
    p.stderr.on("data", (d) => (se += d));
    const timer = setTimeout(() => p.kill("SIGKILL"), TIMEOUT_MIN * 60 * 1000);
    p.on("close", (code) => { clearTimeout(timer); done({ code, so, se }); });
  });
}
function readTranscript(text) {
  let cost = null, tokens = null, reply = "", turns = 0; const helpers = [], skills = [];
  for (const line of text.split("\n")) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === "assistant") for (const c of e.message?.content || []) {
      if (c.type !== "tool_use") continue;
      if (/^(Agent|Task)$/.test(c.name)) helpers.push(c.input?.description || c.input?.subagent_type || "agent");
      if (c.name === "Skill") skills.push(c.input?.skill || c.input?.name || "?");
    }
    if (e.type === "result") {
      cost = e.total_cost_usd ?? null; reply = e.result || ""; turns = e.num_turns || 0;
      const u = e.usage || {};
      tokens = ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"].reduce((s, k) => s + (u[k] || 0), 0);
    }
    // Codex --json: token counts arrive on turn.completed events
    if (e.type === "turn.completed" && e.usage) tokens = (tokens || 0) + (e.usage.input_tokens || 0) + (e.usage.output_tokens || 0);
    if (e.type === "item.completed" && e.item?.type === "agent_message") reply = e.item.text || reply;
  }
  return { cost, tokens, reply, turns, helpers, skills };
}

async function run(cid, arm) {
  const kase = JSON.parse(readFileSync(join(here, "cases", cid, "case.json"), "utf8"));
  const dir = join(out, tag, `${cid}--${arm}`);
  const w = join(dir, "work");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(w, { recursive: true });
  cpSync(join(here, "cases", cid, "inputs"), join(w, "inputs"), { recursive: true });
  const a = ARM[arm];
  if (!a) throw new Error(`unknown arm ${arm}`);
  for (const d of [".claude/skills", ".agents/skills"]) for (const s of a.skills) cpSync(join(root, "skills", s), join(w, d, s), { recursive: true });
  const t0 = Date.now(); const steps = [];
  for (const step of a.steps) {
    const s0 = Date.now();
    const { code, so, se } = await runAgent(w, prompt(step, kase));
    writeFileSync(join(dir, `transcript-${step}.jsonl`), so);
    if (se.trim()) writeFileSync(join(dir, `stderr-${step}.txt`), se.slice(-20000));
    const tr = readTranscript(so);
    steps.push({ step, exit: code, secs: Math.round((Date.now() - s0) / 1000), cost: tr.cost, tokens: tr.tokens, turns: tr.turns, helpers: tr.helpers.length, skills: tr.skills, reply: tr.reply.slice(0, 1500) });
    // Snapshot the loop's deliverable before review touches it, so we can judge "loop alone" from the same run.
    if (step === "loop" && a.steps.includes("review") && existsSync(join(w, "deliverable"))) cpSync(join(w, "deliverable"), join(dir, "deliverable-before-review"), { recursive: true });
  }
  const has = (p) => existsSync(join(w, p));
  let gate = null;
  if (has("loop/contract.json")) {
    try {
      const { execFileSync } = await import("node:child_process");
      gate = execFileSync("node", [join(root, "skills/business-loop/scripts/validate-contract.mjs"), join(w, "loop/contract.json")], { encoding: "utf8" }).trim().split("\n").pop();
    } catch (e) { gate = String(e.stdout || "").trim().split("\n").pop(); }
  }
  const r = {
    case: cid, arm, agent, model: model || "default", tag,
    deliverable: has("deliverable") ? readdirSync(join(w, "deliverable")) : [],
    contract: has("loop/contract.json"), gate, numbers: has("loop/numbers.json"),
    secs: Math.round((Date.now() - t0) / 1000),
    cost: steps.reduce((s, x) => s + (x.cost || 0), 0), tokens: steps.reduce((s, x) => s + (x.tokens || 0), 0),
    steps,
  };
  writeFileSync(join(dir, "result.json"), JSON.stringify(r, null, 1));
  console.log(`${cid} ${arm}: ${r.deliverable.length} files, contract=${r.contract} gate="${gate || "-"}" ${r.secs}s $${r.cost.toFixed(2)}`);
  return r;
}

const queue = cases.flatMap((c) => arms.map((a) => [c, a]));
mkdirSync(join(out, tag), { recursive: true });
const results = [];
async function next() { while (queue.length) { const [c, a] = queue.shift(); try { results.push(await run(c, a)); } catch (e) { console.error(c, a, e.message); } } }
await Promise.all(Array.from({ length: jobs }, next));
const file = join(out, tag, "runs.json");
const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
writeFileSync(file, JSON.stringify([...prev.filter((p) => !results.some((r) => r.case === p.case && r.arm === p.arm)), ...results], null, 1));
console.log("wrote", file);
