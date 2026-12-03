#!/usr/bin/env node
// Run every contract check that has a `cmd`, record what happened, and save the output as evidence.
//   node run-checks.mjs loop/contract.json [--only U6,D3] [--all]
// By default it skips checks already passing (use --all to re-run them, e.g. before the release gate).
// Commands run from the project folder (the parent of loop/). Exit 0 = pass.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const file = process.argv[2];
if (!file) { console.error("usage: run-checks.mjs <contract.json> [--only ids] [--all]"); process.exit(1); }
const args = process.argv.slice(3);
const i = args.indexOf("--only");
const only = i >= 0 ? args[i + 1].split(",") : null;
const all = args.includes("--all");
const path = resolve(file);
const root = resolve(dirname(path), "..");
const contract = JSON.parse(readFileSync(path, "utf8"));
mkdirSync(join(dirname(path), "evidence"), { recursive: true });

let ran = 0, failed = 0;
for (const c of contract.checks) {
  if (!c.cmd || c.status === "n/a") continue;
  if (only && !only.includes(c.id)) continue;
  if (!only && !all && c.status === "pass") continue;
  let out = "", ok = true;
  try { out = execSync(c.cmd, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300000 }); }
  catch (e) { ok = false; out = (e.stdout || "") + (e.stderr || "") + (e.status != null ? `\n(exit ${e.status})` : `\n${e.message}`); }
  const ev = `loop/evidence/${c.id}.txt`;
  writeFileSync(join(root, ev), `$ ${c.cmd}\n# expected: ${c.expected}\n# ran: ${new Date().toISOString()}\n${out}`);
  const tail = out.trim().split("\n").slice(-3).join(" | ").slice(0, 300);
  if (ok) { c.status = "pass"; } else { c.status = "fail"; failed++; }
  c.actual = tail || (ok ? "exit 0" : "failed");
  c.evidence = ev;
  ran++;
  console.log(`${ok ? "PASS" : "FAIL"} ${c.id} ${c.requirement.slice(0, 70)}${ok ? "" : `\n     ${tail}`}`);
}
writeFileSync(path, JSON.stringify(contract, null, 1));
console.log(`${ran} automated checks run, ${failed} failed. Contract updated.`);
process.exit(failed ? 1 : 0);
