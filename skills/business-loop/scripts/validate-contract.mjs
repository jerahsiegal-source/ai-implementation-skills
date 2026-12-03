#!/usr/bin/env node
// Validate a business-loop acceptance contract and print the release-gate verdict.
//   node validate-contract.mjs loop/contract.json --lock   after setup: check shape, then lock the original checks
//   node validate-contract.mjs loop/contract.json          any time: shape + lock + per-dimension verdict
// Exit 0 READY, 2 BLOCKED (deliver with a stop report), 1 NOT READY or invalid.
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const LAYERS = ["universal", "domain", "artifact"];
const DIMS = ["business", "complete", "artifact"];
const TYPES = ["deterministic", "evidence", "adversarial", "perceptual", "functional"];
const STATUS = ["pending", "pass", "fail", "blocked", "n/a"];
const UNIVERSAL = ["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8", "U9", "U10", "U11"];
const LOCKED = ["requirement", "method", "expected", "type", "dimension", "layer"];

export function validate(contract, { lock = null, root = ".", locking = false } = {}) {
  const errors = [], warns = [];
  const checks = contract.checks || [];
  if (!contract.deliverable) errors.push("missing deliverable path");
  if (!checks.length) errors.push("no checks");
  const ids = new Set();
  for (const c of checks) {
    const at = c.id || "(no id)";
    if (!c.id) errors.push("a check has no id");
    else if (ids.has(c.id)) errors.push(`${at}: duplicate id`);
    ids.add(c.id);
    if (!LAYERS.includes(c.layer)) errors.push(`${at}: layer must be one of ${LAYERS.join("|")}`);
    if (!DIMS.includes(c.dimension)) errors.push(`${at}: dimension must be one of ${DIMS.join("|")}`);
    if (!TYPES.includes(c.type)) errors.push(`${at}: type must be one of ${TYPES.join("|")}`);
    if (!STATUS.includes(c.status)) errors.push(`${at}: status must be one of ${STATUS.join("|")}`);
    for (const k of ["requirement", "method", "expected"]) if (!String(c[k] || "").trim()) errors.push(`${at}: empty ${k}`);
    if (c.status === "pass" && !String(c.evidence || "").trim()) errors.push(`${at}: pass with no evidence`);
    if (c.status === "pass" && c.evidence && /^(loop|deliverable)\//.test(c.evidence) && !existsSync(join(root, c.evidence))) errors.push(`${at}: evidence file ${c.evidence} not found`);
    if (["n/a", "blocked"].includes(c.status) && !String(c.actual || "").trim()) errors.push(`${at}: ${c.status} needs a reason in actual`);
  }
  for (const u of UNIVERSAL) if (!ids.has(u)) errors.push(`${u}: universal gate missing (add it, or keep it with status n/a and a reason)`);
  for (const d of DIMS) if (!checks.some((c) => c.dimension === d && c.material !== false && c.status !== "n/a")) errors.push(`dimension ${d} has no material checks`);
  if (!checks.some((c) => c.layer === "domain")) warns.push("no domain checks: what would an expert in this field check?");
  if (!checks.some((c) => c.type === "deterministic" && c.cmd)) warns.push("no automated checks (deterministic with cmd)");

  // The lock: original checks may not disappear, be reworded, made optional, or waved through as n/a.
  if (lock && !locking) {
    for (const l of lock.checks) {
      const c = checks.find((x) => x.id === l.id);
      if (!c) { errors.push(`${l.id}: locked check was removed`); continue; }
      for (const k of LOCKED) if (String(c[k] ?? "") !== String(l[k] ?? "")) errors.push(`${l.id}: locked ${k} changed`);
      if (l.material !== false && c.material === false) errors.push(`${l.id}: locked check made non-material`);
      if (l.status !== "n/a" && c.status === "n/a") errors.push(`${l.id}: locked check marked n/a after locking (use blocked + "superseded by <id>")`);
    }
  }

  const summary = {};
  for (const d of DIMS) {
    const mine = checks.filter((c) => c.dimension === d && c.material !== false);
    const n = (s) => mine.filter((c) => c.status === s).length;
    summary[d] = { pass: n("pass"), total: mine.length - n("n/a"), fail: n("fail"), pending: n("pending"), blocked: n("blocked") };
  }
  const optionalOpen = checks.filter((c) => c.material === false && c.status !== "pass" && c.status !== "n/a").map((c) => c.id);

  // The real artifact must have been inspected after its last change.
  let stale = null;
  const deliv = contract.deliverable && join(root, contract.deliverable);
  const u11 = checks.find((c) => c.id === "U11");
  if (deliv && existsSync(deliv) && u11?.status === "pass" && u11.evidence) {
    const ev = String(u11.evidence).split(/[,\s]+/).map((p) => join(root, p)).filter((p) => existsSync(p));
    const newest = Math.max(0, ...ev.map((p) => statSync(p).mtimeMs));
    if (ev.length && newest + 1000 < statSync(deliv).mtimeMs) stale = "deliverable changed after its last inspection (U11): re-inspect";
  }

  let verdict;
  const open = DIMS.some((d) => summary[d].fail || summary[d].pending);
  if (errors.length || open || stale) verdict = "NOT READY";
  else if (DIMS.some((d) => summary[d].blocked)) verdict = "BLOCKED";
  else verdict = "READY";
  return { verdict, errors, warns, summary, optionalOpen, stale };
}

const isMain = process.argv[1]?.endsWith("validate-contract.mjs");
if (isMain) {
  const file = process.argv[2];
  if (!file) { console.error("usage: validate-contract.mjs <contract.json> [--lock]"); process.exit(1); }
  const locking = process.argv.includes("--lock");
  const contract = JSON.parse(readFileSync(file, "utf8"));
  const lockFile = join(dirname(resolve(file)), "contract.lock.json");
  const lock = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, "utf8")) : null;
  // Paths in the contract are relative to the project folder (the parent of loop/).
  const root = resolve(dirname(resolve(file)), "..");
  const r = validate(contract, { lock, root, locking });
  if (locking) {
    if (r.errors.length) { r.errors.forEach((e) => console.log("ERROR " + e)); console.log("not locked: fix the errors first"); process.exit(1); }
    const prev = lock ? lock.checks : [];
    const add = contract.checks.filter((c) => !prev.some((p) => p.id === c.id)).map((c) => ({ id: c.id, ...Object.fromEntries(LOCKED.map((k) => [k, c[k]])), material: c.material !== false, status: c.status }));
    writeFileSync(lockFile, JSON.stringify({ locked: new Date().toISOString(), checks: [...prev, ...add] }, null, 1));
    console.log(`locked ${add.length} new checks (${prev.length + add.length} total) in ${lockFile}`);
    r.warns.forEach((w) => console.log("WARN " + w));
    process.exit(0);
  }
  r.errors.forEach((e) => console.log("ERROR " + e));
  r.warns.forEach((w) => console.log("WARN " + w));
  if (r.stale) console.log("STALE " + r.stale);
  if (!lock) console.log("WARN no contract.lock.json: run with --lock after setup");
  for (const [d, s] of Object.entries(r.summary)) console.log(`${d.padEnd(9)} ${s.pass}/${s.total} pass${s.fail ? ` · ${s.fail} fail` : ""}${s.pending ? ` · ${s.pending} pending` : ""}${s.blocked ? ` · ${s.blocked} blocked` : ""}`);
  if (r.optionalOpen.length) console.log(`optional, not blocking: ${r.optionalOpen.join(", ")}`);
  console.log("VERDICT " + r.verdict);
  process.exit(r.verdict === "READY" ? 0 : r.verdict === "BLOCKED" ? 2 : 1);
}
