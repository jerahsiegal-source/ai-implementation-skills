// Add (or with --remove, take out) the work loop's after-compaction hook in ~/.claude/settings.json.
// node install.mjs            node install.mjs --remove
// Safe to run twice. Leaves every other setting and hook as it was, and keeps a backup next to the file.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const settingsPath = join(homedir(), ".claude", "settings.json");
const script = join(dirname(fileURLToPath(import.meta.url)), "after-compact.mjs").replaceAll("\\", "/");
const remove = process.argv.includes("--remove");
const isOurs = (h) => /after-compact\.mjs/.test(h?.command || "");

let s = {};
if (existsSync(settingsPath)) {
  s = JSON.parse(readFileSync(settingsPath, "utf8"));
  copyFileSync(settingsPath, settingsPath + ".bak");
} else mkdirSync(dirname(settingsPath), { recursive: true });

s.hooks ??= {};
const groups = (s.hooks.SessionStart ?? []).map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !isOurs(h)) })).filter((g) => g.hooks.length);
if (!remove) groups.push({ matcher: "compact|clear", hooks: [{ type: "command", command: `node "${script}"`, timeout: 10 }] });
if (groups.length) s.hooks.SessionStart = groups; else delete s.hooks.SessionStart;
if (!Object.keys(s.hooks).length) delete s.hooks;
writeFileSync(settingsPath, JSON.stringify(s, null, 2) + "\n");
console.log(remove ? `removed the after-compaction hook from ${settingsPath}` : `after-compaction hook -> ${script} in ${settingsPath}`);
