#!/usr/bin/env node
// Test the gate: fixtures/clean.html must pass, fixtures/slop.html must trip every check listed below.
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const run = (f) => spawnSync("node", [join(here, "check-visual.mjs"), join(here, "fixtures", f), "--spec", join(here, "spec.example.json"), "--json", "--out", join(here, ".test-out")], { encoding: "utf8" });
let ok = true;
const clean = JSON.parse(run("clean.html").stdout);
if (!clean.pass) { ok = false; console.log("clean.html should pass:", clean.results.filter((r) => r.status === "FAIL")); }
const slop = JSON.parse(run("slop.html").stdout);
const failed = new Set(slop.results.filter((r) => r.status === "FAIL").map((r) => r.id));
for (const id of ["background", "min-text", "text-fits-shape", "contrast", "banned-words", "palette", "color-pop", "duration", "no-bounce", "no-pop"])
  if (!failed.has(id)) { ok = false; console.log(`slop.html should FAIL ${id}`); }
console.log(ok ? "visual-gate tests passed" : "visual-gate tests FAILED");
process.exit(ok ? 0 : 1);
