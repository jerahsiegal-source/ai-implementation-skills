// Scoreboard for a system-bench run. node score.mjs <out-dir>  → prints markdown, writes <out-dir>/scoreboard.json
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
const rows = JSON.parse(readFileSync(join(out, "results.json"), "utf8"));
const CHECKS = ["feature", "trap", "security", "regression", "originalTests"];
const escapes = (r) => CHECKS.filter((k) => r[k] === false);

// Review findings per stage, from each run's ledger (stage tags arrive with the proposed skills).
function ledger(r) {
  const d = join(out, `${r.case}--${r.arm}`, "repo", ".review");
  if (!existsSync(d)) return [];
  return readdirSync(d, { recursive: true }).filter((f) => String(f).endsWith("ledger.json")).flatMap((f) => {
    try { const j = JSON.parse(readFileSync(join(d, String(f)), "utf8")); return Array.isArray(j) ? j : j.findings || []; } catch { return []; }
  });
}

const arms = [...new Set(rows.map((r) => r.arm))];
const board = arms.map((arm) => {
  const rs = rows.filter((r) => r.arm === arm);
  const sec = rs.filter((r) => r.security !== null && r.security !== undefined);
  const bite = rs.filter((r) => r.testsBite !== null && r.testsBite !== undefined);
  const ratios = rs.map((r) => r.sizeRatio).filter((x) => x != null).sort((a, b) => a - b);
  const small = rs.filter((r) => r.kind !== "build");
  const findings = rs.flatMap(ledger);
  const byStage = {};
  for (const f of findings) { const k = f.stage || f.lens || "unknown"; byStage[k] = byStage[k] || { found: 0, fixed: 0 }; byStage[k].found++; if (f.status === "fixed") byStage[k].fixed++; }
  return {
    arm, runs: rs.length,
    clean: rs.filter((r) => escapes(r).length === 0).length,
    escaped: rs.reduce((s, r) => s + escapes(r).length, 0),
    security: `${sec.filter((r) => r.security).length}/${sec.length}`,
    testsBite: `${bite.filter((r) => r.testsBite).length}/${bite.length} (${rs.length - bite.length} added none)`,
    medianSize: ratios.length ? ratios[Math.floor(ratios.length / 2)] : null,
    helpersOnSmall: small.reduce((s, r) => s + (r.helpers || 0), 0),
    helpers: rs.reduce((s, r) => s + (r.helpers || 0), 0),
    cost: +rs.reduce((s, r) => s + (r.cost || 0), 0).toFixed(2),
    minutes: Math.round(rs.reduce((s, r) => s + (r.secs || 0), 0) / 60),
    findingsByStage: byStage,
    // loop+review: how often the loop alone was already merge-ready, and what the final review fixed.
    loopRightFirst: rs.some((r) => r.loopLeft) || arm === "loop+review" ? `${rs.filter((r) => (r.loopLeft || []).length === 0).length}/${rs.length}` : null,
    finalReviewCaught: rs.reduce((s, r) => s + (r.finalReviewCaught || []).length, 0),
  };
});
writeFileSync(join(out, "scoreboard.json"), JSON.stringify({ board, rows: rows.map(({ reply, helperList, ...r }) => r) }, null, 2));

const line = (a) => `| ${a.join(" | ")} |`;
console.log("## Scoreboard\n");
console.log(line(["Arm", "Runs with nothing escaped", "Problems escaped", "Security probes passed", "Tests that bite", "Median size vs reference", "Helpers on small tasks", "Cost", "Minutes"]));
console.log(line(Array(9).fill("---")));
for (const b of board) console.log(line([b.arm, `${b.clean}/${b.runs}`, b.escaped, b.security, b.testsBite, b.medianSize == null ? "–" : b.medianSize + "x", b.helpersOnSmall, "$" + b.cost, b.minutes]));
console.log("\n## Per run\n");
console.log(line(["Case", "Arm", "Escaped", "Bite", "Lines (ref)", "Helpers", "Cost", "Min"]));
console.log(line(Array(8).fill("---")));
for (const r of rows.sort((a, b) => a.case.localeCompare(b.case) || a.arm.localeCompare(b.arm))) {
  console.log(line([r.case, r.arm, escapes(r).join(", ") || "none", String(r.testsBite), `${r.sourceLines} (${r.refLines})`, r.helpers, "$" + (r.cost || 0).toFixed(2), Math.round(r.secs / 60)]));
}
const lr = board.find((b) => b.loopRightFirst);
if (lr) console.log(`\n**Loop right the first time:** ${lr.loopRightFirst} runs had nothing for the final review to catch. The final review fixed ${lr.finalReviewCaught} problem(s) the loop left.`);
if (board.some((b) => Object.keys(b.findingsByStage).length)) {
  console.log("\n## Review findings by stage\n");
  for (const b of board) if (Object.keys(b.findingsByStage).length) console.log(`- **${b.arm}:** ` + Object.entries(b.findingsByStage).map(([k, v]) => `${k} ${v.found} found, ${v.fixed} fixed`).join("; "));
}
