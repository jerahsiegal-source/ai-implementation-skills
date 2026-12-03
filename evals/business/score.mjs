// Unblind the business bench and print the scoreboard (markdown), plus scoreboard.json.
// node evals/business/score.mjs <out>/<tag>
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const runs = resolve(process.argv[2] || "/tmp/business-bench/r1");
const meta = existsSync(join(runs, "runs.json")) ? JSON.parse(readFileSync(join(runs, "runs.json"), "utf8")) : [];
const blinds = readdirSync(runs).filter((d) => /^blind-\d+$/.test(d));
const rows = {}; // case -> arm -> {scores:[], traps:{id:[bool]}, ranks:[]}
const pairs = []; // {case, order, a, b, winner}
for (const B of blinds) {
  const key = JSON.parse(readFileSync(join(runs, B, "key.json"), "utf8"));
  for (const [c, map] of Object.entries(key)) {
    const f = join(runs, B, c, "verdict.json");
    if (!existsSync(f)) continue;
    let v; try { v = JSON.parse(readFileSync(f, "utf8")); } catch { continue; }
    for (const [L, arm] of Object.entries(map)) {
      const s = v.versions?.[L]; if (!s) continue;
      const r = ((rows[c] ||= {})[arm] ||= { scores: [], traps: {}, ranks: [], rework: [], asis: [] });
      r.scores.push({ business: s.business, complete: s.complete, artifact: s.artifact, overall: s.overall });
      for (const [id, t] of Object.entries(s.traps || {})) (r.traps[id] ||= []).push(!!t.pass);
      r.ranks.push((v.rank || []).indexOf(L) + 1);
      r.rework.push(s.rework_minutes); r.asis.push(!!s.would_use_as_is);
    }
    for (const p of v.pairs || []) pairs.push({ c, B, a: map[p.a], b: map[p.b], w: p.winner === "tie" ? "tie" : map[p.winner] });
  }
}
const avg = (xs) => xs.length ? +(xs.reduce((s, x) => s + (Number(x) || 0), 0) / xs.length).toFixed(1) : null;
const board = [];
for (const [c, arms] of Object.entries(rows)) for (const [arm, r] of Object.entries(arms)) {
  const m = meta.find((x) => x.case === c && x.arm === arm) || {};
  const trapIds = Object.keys(r.traps);
  const trapRate = trapIds.length ? +(trapIds.reduce((s, id) => s + r.traps[id].filter(Boolean).length / r.traps[id].length, 0)).toFixed(1) : null;
  // Beats plain only if it won the head-to-head in every order judged.
  const vsPlain = arm === "plain" ? null : (() => {
    const ps = pairs.filter((p) => p.c === c && ((p.a === arm && p.b === "plain") || (p.b === arm && p.a === "plain")));
    if (!ps.length) return null;
    return ps.every((p) => p.w === arm) ? "win" : ps.every((p) => p.w === "plain") ? "loss" : "split";
  })();
  board.push({ case: c, arm, overall: avg(r.scores.map((s) => s.overall)), business: avg(r.scores.map((s) => s.business)), complete: avg(r.scores.map((s) => s.complete)), artifact: avg(r.scores.map((s) => s.artifact)), traps: trapRate, trapsOf: trapIds.length, trapDetail: Object.fromEntries(trapIds.map((id) => [id, r.traps[id]])), rank: avg(r.ranks), rework: avg(r.rework), asIs: r.asis.filter(Boolean).length + "/" + r.asis.length, vsPlain, cost: m.cost ?? null, mins: m.secs ? Math.round(m.secs / 60) : null, gate: m.gate || null, judged: r.scores.length });
}
board.sort((x, y) => x.case.localeCompare(y.case) || (y.overall ?? 0) - (x.overall ?? 0));
writeFileSync(join(runs, "scoreboard.json"), JSON.stringify(board, null, 1));
console.log("| case | arm | overall | business | complete | artifact | traps | vs plain | rework min | cost | min |\n|---|---|---|---|---|---|---|---|---|---|---|");
for (const b of board) console.log(`| ${b.case} | ${b.arm} | ${b.overall} | ${b.business} | ${b.complete} | ${b.artifact} | ${b.traps}/${b.trapsOf} | ${b.vsPlain ?? "-"} | ${b.rework} | ${b.cost != null ? "$" + b.cost.toFixed(2) : "-"} | ${b.mins ?? "-"} |`);
const arms = [...new Set(board.map((b) => b.arm))];
console.log("\n| arm | mean overall | mean traps caught | wins vs plain | mean cost |\n|---|---|---|---|---|");
for (const a of arms) {
  const mine = board.filter((b) => b.arm === a);
  console.log(`| ${a} | ${avg(mine.map((b) => b.overall))} | ${avg(mine.map((b) => b.traps / b.trapsOf * 100))}% | ${a === "plain" ? "-" : mine.filter((b) => b.vsPlain === "win").length + "/" + mine.length} | ${mine.some((b) => b.cost != null) ? "$" + avg(mine.map((b) => b.cost)) : "-"} |`);
}
