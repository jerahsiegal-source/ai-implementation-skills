#!/usr/bin/env node
// stop-hook.mjs: Claude Code / Codex Stop hook. Blocks the agent from finishing while any
// visual deliverable (.mp4 / .png / .gif) in the watched folders lacks a passing stamp from
// make-video.mjs, or the file changed after it was stamped.
//
// Watched folders: command-line args, plus VISUAL_GATE_DIRS (separated by ";"). Files whose path
// contains /src/, /v1/, /v2/... (old versions) or /unused/ are ignored.
// Exit 2 + a reason on stderr = Claude Code keeps working and sees the reason.

import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256 } from "./lib.mjs";

const dirs = [...process.argv.slice(2), ...(process.env.VISUAL_GATE_DIRS || "").split(";")].filter(Boolean);
const maxAgeH = Number(process.env.VISUAL_GATE_HOURS || 24);
const skip = /[\\/](src|unused|old[^\\/]*|v\d+|visual-check)[\\/]/i;
const bad = [];
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name), s = statSync(p);
    if (s.isDirectory()) { if (!skip.test(p + "/")) walk(p); continue; }
    if (!/\.(mp4|png|gif)$/i.test(name) || skip.test(p)) continue;
    if (Date.now() - s.mtimeMs > maxAgeH * 3600e3) continue; // only work from this session
    const stampP = p + ".check.json";
    if (!existsSync(stampP)) { bad.push(`${p}: no check stamp (build it with make-video.mjs)`); continue; }
    try { const st = JSON.parse(readFileSync(stampP, "utf8")); if (!st.passed || st.sha256 !== sha256(p)) bad.push(`${p}: changed after it was checked`); }
    catch { bad.push(`${p}: unreadable stamp`); }
  }
};
for (const d of dirs) if (existsSync(d)) walk(d);
if (bad.length) {
  console.error("Visual gate: these visuals have not passed check-visual.mjs. Rebuild them with make-video.mjs and fix every FAIL:\n- " + bad.join("\n- "));
  process.exit(2);
}
process.exit(0);
