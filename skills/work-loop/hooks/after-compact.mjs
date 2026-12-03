// Claude Code SessionStart hook (matcher "compact|clear"): after a compaction or a /clear,
// if a work loop is in progress under this project, put its status card back in front of the model.
// Prints nothing (and costs nothing) when no loop is running.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

let input = {};
try { input = JSON.parse(readFileSync(0, "utf8") || "{}"); } catch {}
const root = input.cwd || process.cwd();
const SKIP = new Set([".git", "node_modules", ".venv", "venv", "dist", "build", ".next", ".review"]);
const DAY = 24 * 60 * 60 * 1000;
const found = [];

function walk(dir, depth) {
  if (depth > 4) return;
  let entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (!e.isDirectory() || SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    // Another checkout or worktree inside this one has its own loops; leave them to their own sessions.
    try { statSync(join(p, ".git")); continue; } catch {}
    if (e.name === "loop") {
      const card = join(p, "now.md");
      try {
        const st = statSync(card);
        const text = readFileSync(card, "utf8");
        // Skip loops that finished or went quiet more than a day ago.
        if (Date.now() - st.mtimeMs < DAY && !/^\W*phase\W*:?\W*(done|finished)\b/im.test(text)) found.push({ card, text, t: st.mtimeMs });
      } catch {}
    }
    walk(p, depth + 1);
  }
}
walk(root, 0);
if (!found.length) process.exit(0);
found.sort((a, b) => b.t - a.t);
const { card, text } = found[0];
const head = input.source === "clear"
  ? "A work loop is in progress in this project and the conversation was just cleared. If the owner wants it to carry on (or asks you to continue), pick it up from its files:"
  : "A work loop was running when this conversation was compacted. Don't work from the summary.";
console.log([
  head,
  "Follow the work-loop skill's \"After compaction\" section now: re-read the skill, INTENT.md, " + card + ", done.json and progress.md, check git status against the card, then do the card's next step.",
  "",
  "Status card (" + card + "):",
  text.trim().slice(0, 4000),
].join("\n"));
