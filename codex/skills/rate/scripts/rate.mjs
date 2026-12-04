// Add one rating line to your private usage log. Never writes inside the repo.
//   node rate.mjs --first-try y|n --skills design,chart [--fixes 2] [--note "too long"] [--model X] [--tool claude-code|codex|claude-app]
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const ft = String(opt("--first-try", "")).toLowerCase();
const scoreArg = opt("--score");
const score = scoreArg === undefined ? null : Number(scoreArg);
if ((!ft && scoreArg === undefined) || (ft && !/^(y|yes|n|no)$/.test(ft)) ||
    (scoreArg !== undefined && !/^[1-5]$/.test(scoreArg))) {
  console.error("usage: rate.mjs (--first-try y|n and/or --score 1..5) [--skills a,b] [--fixes N] [--note text] [--model X] [--tool T]");
  process.exit(2);
}
const out = resolve(opt("--out", join(process.env.AI_SKILLS_PERSONAL || join(homedir(), ".ai-skills", "personal"), "usage-log.jsonl")));
const skills = String(opt("--skills", "")).split(",").map((s) => s.trim().replace(/^[/$]/, "")).filter(Boolean);
const fixesArg = opt("--fixes");
const fixes = fixesArg === undefined ? null : Number(fixesArg);
if (fixesArg !== undefined && (!/^\d+$/.test(fixesArg) || !Number.isSafeInteger(fixes))) {
  console.error("--fixes must be a nonnegative integer");
  process.exit(2);
}
const now = new Date();
const row = {
  date: now.toISOString().slice(0, 10), ts: now.toISOString(),
  tool: opt("--tool", "unknown"), model: opt("--model", null),
  skills: skills.length === 1 && skills[0] === "none" ? [] : skills,
  project: basename(process.cwd()),
  first_try: ft ? /^y/.test(ft) : score >= 4, fixes,
  source: "rated", note: String(opt("--note", "")).slice(0, 200),
  ...(score === null ? {} : { score, first_try_source: ft ? "direct" : "final_score" }),
};
mkdirSync(dirname(out), { recursive: true });
const fd = openSync(out, "a+");
try {
  const size = fstatSync(fd).size;
  const lastByte = Buffer.alloc(1);
  const missingLineBreak = size > 0 && readSync(fd, lastByte, 0, 1, size - 1) === 1 && lastByte[0] !== 10;
  appendFileSync(fd, (missingLineBreak ? "\n" : "") + JSON.stringify(row) + "\n");
} finally {
  closeSync(fd);
}
const outcome = ft ? (row.first_try ? "right first try" : "needed fixes") : `final score ${score}/5`;
console.log(`Logged: ${row.skills.join("+") || "no skill"} · ${outcome}${row.note ? ` · ${row.note}` : ""}`);
