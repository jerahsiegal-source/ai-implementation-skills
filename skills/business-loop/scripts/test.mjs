#!/usr/bin/env node
// Self-test for the business-loop scripts. node skills/business-loop/scripts/test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extract, trace, conflicts, textOf } from "./trace-numbers.mjs";
import { validate } from "./validate-contract.mjs";

const here = dirname(fileURLToPath(import.meta.url));
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };

// trace-numbers
const reg = [
  { id: "N1", label: "Target MRR", value: 10000, source: "brief" },
  { id: "N2", label: "Price", value: 49, source: "pricing" },
  { id: "N3", label: "Churn", value: 0.05, source: "metrics" },
  { id: "N4", label: "Customers needed", value: 204.08, formula: "N1/N2" },
  { id: "N5", label: "Ad budget", value: 1500000, source: "plan" },
];
t("reads currency, k/M suffixes, percents and rounding", () => {
  const r = trace("Hit $10k MRR (10,000) at $49 per seat with 5% churn: about 204 customers, $1.5M budget.", reg);
  assert.equal(r.untraced.length, 0, JSON.stringify(r.untraced));
  assert.equal(r.total, 6);
});
t("flags a number that isn't in the registry", () => {
  const r = trace("Expect a 4.2% reply rate and $12,500 MRR.", reg);
  assert.deepEqual(r.untraced.map((u) => u.shown), ["4.2%", "$12,500"]);
});
t("skips years, dates, list numbers and small counts", () => {
  assert.equal(extract("In 2026, on 2026-12-03 at 10:30, step 3 of 7, see section 4.").length, 0);
});
t("strips html tags, scripts and styles", () => {
  const txt = textOf("<html><style>.a{width:340px}</style><script>var x=999</script><p>$49&nbsp;per seat</p></html>", "a.html");
  assert.ok(!/999|340/.test(txt));
  assert.equal(trace(txt, reg).untraced.length, 0);
});
t("finds registry conflicts and unsourced numbers", () => {
  const c = conflicts([...reg, { id: "N9", label: "churn", value: 0.08, source: "deck" }, { id: "N10", label: "x", value: 1 }]);
  assert.equal(c.length, 2, c.join("; "));
});

// validate-contract
const U = Array.from({ length: 11 }, (_, i) => `U${i + 1}`);
const dimOf = (id) => (["U1", "U9"].includes(id) ? "complete" : ["U10", "U11"].includes(id) ? "artifact" : "business");
const mk = (status = "pass") => ({
  deliverable: "deliverable/plan.md",
  checks: [
    ...U.map((id) => ({ id, layer: "universal", dimension: dimOf(id), type: id === "U6" ? "deterministic" : "evidence", requirement: id + " req", method: "m", expected: "e", material: true, status, actual: "a", evidence: "proof" })),
    { id: "D1", layer: "domain", dimension: "business", type: "deterministic", cmd: "true", requirement: "gap shown", method: "m", expected: "e", material: true, status, actual: "a", evidence: "proof" },
    { id: "A1", layer: "artifact", dimension: "artifact", type: "functional", requirement: "switch works", method: "m", expected: "e", material: true, status, actual: "a", evidence: "proof" },
  ],
});
const lockOf = (c) => ({ checks: c.checks.map(({ id, requirement, method, expected, type, dimension, layer, material, status }) => ({ id, requirement, method, expected, type, dimension, layer, material, status })) });
t("all passing is READY", () => assert.equal(validate(mk()).verdict, "READY"));
t("pending is NOT READY", () => assert.equal(validate(mk("pending")).verdict, "NOT READY"));
t("each dimension gates on its own", () => {
  const c = mk(); c.checks.find((x) => x.id === "A1").status = "fail";
  const r = validate(c);
  assert.equal(r.verdict, "NOT READY"); assert.equal(r.summary.business.fail, 0); assert.equal(r.summary.artifact.fail, 1);
});
t("blocked with a reason is BLOCKED, not READY", () => {
  const c = mk(); Object.assign(c.checks.find((x) => x.id === "D1"), { status: "blocked", actual: "no CRM export" });
  assert.equal(validate(c).verdict, "BLOCKED");
});
t("missing universal gate is invalid", () => {
  const c = mk(); c.checks = c.checks.filter((x) => x.id !== "U4");
  assert.ok(validate(c).errors.some((e) => e.startsWith("U4")));
});
t("pass without evidence is invalid", () => {
  const c = mk(); c.checks[0].evidence = "";
  assert.equal(validate(c).verdict, "NOT READY");
});
t("lock: removing, rewording, softening or n/a-ing a locked check fails", () => {
  const base = mk("pending"); const lock = lockOf(base);
  const removed = mk(); removed.checks = removed.checks.filter((x) => x.id !== "D1");
  assert.ok(validate(removed, { lock }).errors.some((e) => /D1: locked check was removed/.test(e)));
  const reworded = mk(); reworded.checks.find((x) => x.id === "D1").expected = "something easier";
  assert.ok(validate(reworded, { lock }).errors.some((e) => /D1: locked expected changed/.test(e)));
  const soft = mk(); soft.checks.find((x) => x.id === "A1").material = false;
  assert.ok(validate(soft, { lock }).errors.some((e) => /A1: locked check made non-material/.test(e)));
  const na = mk(); Object.assign(na.checks.find((x) => x.id === "A1"), { status: "n/a", actual: "skip" });
  assert.ok(validate(na, { lock }).errors.some((e) => /A1: locked check marked n\/a/.test(e)));
});
t("lock: adding new checks is fine", () => {
  const base = mk("pending"); const lock = lockOf(base);
  const more = mk(); more.checks.push({ id: "C1", layer: "domain", dimension: "business", type: "adversarial", requirement: "r", method: "m", expected: "e", status: "pass", actual: "a", evidence: "p", added_by: "challenge" });
  assert.equal(validate(more, { lock }).verdict, "READY");
});

// CLI end to end: lock, run checks, stale artifact detection
t("CLI: lock, run-checks, stale inspection, READY", () => {
  const d = mkdtempSync(join(tmpdir(), "bl-")); mkdirSync(join(d, "loop/evidence"), { recursive: true }); mkdirSync(join(d, "deliverable"));
  writeFileSync(join(d, "deliverable/plan.md"), "Target $10k MRR at $49.");
  writeFileSync(join(d, "loop/numbers.json"), JSON.stringify({ numbers: reg }));
  const c = mk("pending");
  const u3 = c.checks.find((x) => x.id === "U3"); u3.type = "deterministic"; u3.cmd = `node "${join(here, "trace-numbers.mjs")}" deliverable/plan.md loop/numbers.json`;
  c.checks.find((x) => x.id === "U6").cmd = "node -e \"process.exit(1)\"";
  for (const x of c.checks) x.evidence = "";
  writeFileSync(join(d, "loop/contract.json"), JSON.stringify(c));
  const run = (s, a) => { try { return { code: 0, out: execFileSync("node", [join(here, s), ...a], { encoding: "utf8" }) }; } catch (e) { return { code: e.status, out: e.stdout }; } };
  assert.equal(run("validate-contract.mjs", [join(d, "loop/contract.json"), "--lock"]).code, 0);
  const rc = run("run-checks.mjs", [join(d, "loop/contract.json")]);
  assert.equal(rc.code, 1); assert.match(rc.out, /PASS U3/); assert.match(rc.out, /FAIL U6/);
  const after = JSON.parse(readFileSync(join(d, "loop/contract.json"), "utf8"));
  for (const x of after.checks) if (x.status !== "pass") { x.status = "pass"; x.evidence = "loop/evidence/U3.txt"; }
  const u11 = after.checks.find((x) => x.id === "U11"); u11.evidence = "loop/evidence/shot.txt";
  writeFileSync(join(d, "loop/evidence/shot.txt"), "looked at it");
  writeFileSync(join(d, "loop/evidence/U6.txt"), "ok");
  writeFileSync(join(d, "loop/contract.json"), JSON.stringify(after));
  const old = new Date(Date.now() - 60000); utimesSync(join(d, "loop/evidence/shot.txt"), old, old);
  const stale = run("validate-contract.mjs", [join(d, "loop/contract.json")]);
  assert.equal(stale.code, 1); assert.match(stale.out, /STALE/);
  writeFileSync(join(d, "loop/evidence/shot.txt"), "looked again");
  const ok = run("validate-contract.mjs", [join(d, "loop/contract.json")]);
  assert.equal(ok.code, 0, ok.out); assert.match(ok.out, /VERDICT READY/);
});
console.log(`${n} tests passed`);
