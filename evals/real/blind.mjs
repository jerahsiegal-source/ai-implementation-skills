// Blind copies of real-repo runs for a judge who must not know which setup made which.
// node evals/real/blind.mjs --base <commit> --intent <INTENT.md> --out <dir> [--tag 2] name=<run-folder> name=<run-folder> ...
//   base     the commit every run started from
//   run      a git checkout or worktree holding that run's final state (committed or not)
// Writes <out>/blind[-tag]/{A,B,...}/ (the code as it ended, minus skill work folders and git history),
// each with changes.patch (everything changed since base), plus judge-prompt.md and key.json.
// Your repo and the runs are only read, never changed. Keep key.json away from the judge.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
const base = opt("--base"), intentPath = opt("--intent"), out = resolve(opt("--out") || "judge"), tag = opt("--tag") || "";
const runs = argv.map((a) => a.split("=")).filter((x) => x.length === 2).map(([name, dir]) => ({ name, dir: resolve(dir) }));
if (!base || !intentPath || runs.length < 2) {
  console.error("usage: node blind.mjs --base <commit> --intent <INTENT.md> --out <dir> name=<run-folder> name=<run-folder> ...");
  process.exit(1);
}
// Folders that would reveal how a run was made, or are too big to copy.
const HIDE = /(^|[\\/])(\.git|loop|\.review|\.claude|\.agents|\.codex|node_modules|\.venv|venv|__pycache__|dist|build|\.next|test-results|playwright-report)([\\/]|$)/;
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const B = join(out, tag ? `blind-${tag}` : "blind");
mkdirSync(B, { recursive: true });
const order = runs.map((r) => [Math.random(), r]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const key = {};
order.forEach((r, i) => {
  const L = String.fromCharCode(65 + i);
  key[L] = r.name;
  const dst = join(B, L);
  cpSync(r.dir, dst, { recursive: true, filter: (src) => !HIDE.test(relative(r.dir, src)) });
  // Everything changed since base, committed or not, without commit messages. New files are listed with their content.
  const pathspec = [".", ":(exclude)loop", ":(exclude).review", ":(exclude).claude", ":(exclude).agents"];
  let patch = git(r.dir, "diff", base, "--", ...pathspec);
  for (const f of git(r.dir, "ls-files", "--others", "--exclude-standard", "--", ...pathspec).split("\n").filter(Boolean)) {
    try { patch += git(r.dir, "diff", "--no-index", "/dev/null", f); } catch (e) { patch += e.stdout || ""; }
  }
  writeFileSync(join(dst, "changes.patch"), patch);
  const stat = git(r.dir, "diff", "--shortstat", base, "--", ...pathspec).trim();
  console.log(`${L}: ${stat || "no committed or tracked changes"}`);
});
writeFileSync(join(B, "key.json"), JSON.stringify(key, null, 1));
const labels = Object.keys(key);
const intent = readFileSync(intentPath, "utf8");
const checks = existsSync(join(out, "acceptance.md")) ? readFileSync(join(out, "acceptance.md"), "utf8") : "";
const brief = readFileSync(join(here, "JUDGE.md"), "utf8")
  .replaceAll("{{LABELS}}", labels.join(", ")).replaceAll("{{COUNT}}", String(labels.length))
  .replaceAll("{{FOLDER}}", B).replaceAll("{{INTENT}}", intent)
  .replaceAll("{{ACCEPTANCE}}", checks || "None were written for this task. Derive the checks yourself from the Done items.");
writeFileSync(join(B, "judge-prompt.md"), brief);
console.log(`\nWrote ${labels.length} blind copies and ${join(B, "judge-prompt.md")}.`);
console.log(`Give that prompt to a fresh session with no skills. Keep ${join(B, "key.json")} away from it.`);
console.log("Then run again with --tag 2 for a second shuffle and a second fresh judge; count only what holds in both.");
