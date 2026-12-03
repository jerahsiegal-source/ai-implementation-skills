#!/usr/bin/env node
// Every number a reader sees must come from the numbers registry (a source or a formula), not be typed onto the page.
//   node trace-numbers.mjs <deliverable.html|md|txt|csv> <numbers.json> [--ignore 2026,30] [--json]
//   node trace-numbers.mjs --conflicts <numbers.json>     registry hygiene: missing source/formula, same label with two values
// Exit 0 when everything traces, 1 when something doesn't.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--ignore"].includes(args[i - 1])));

export function loadRegistry(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.numbers || [];
  return list.filter((n) => typeof n.value === "number" && Number.isFinite(n.value));
}

export function conflicts(list) {
  const out = [];
  for (const n of list) if (!n.source && !n.formula) out.push(`${n.id}: no source or formula`);
  const byLabel = new Map();
  for (const n of list) {
    const k = String(n.label || "").trim().toLowerCase();
    if (!k) continue;
    if (byLabel.has(k) && byLabel.get(k).value !== n.value && (n.scenario || "") === (byLabel.get(k).scenario || "")) out.push(`"${n.label}": ${byLabel.get(k).id}=${byLabel.get(k).value} vs ${n.id}=${n.value}`);
    else byLabel.set(k, n);
  }
  return out;
}

// Pull human-readable text out of a deliverable.
export function textOf(src, name = "") {
  if (/\.html?$/i.test(name) || /<html|<body|<div/i.test(src)) {
    return src
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#36;|&dollar;/g, "$").replace(/&ndash;|&mdash;/g, "-");
  }
  return src;
}

const MULT = { k: 1e3, K: 1e3, m: 1e6, M: 1e6, mm: 1e6, b: 1e9, B: 1e9, bn: 1e9 };
// A number as a reader sees it: optional currency, digits with separators, optional decimals, optional suffix, optional %.
const RE = /(?<![\w.\-\/:#])([$€£])?\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(k|K|mm|m|M|bn|b|B)?(?![\w])\s?(%|x\b)?/g;

export function extract(text, ignore = []) {
  const found = [];
  for (const m of text.matchAll(RE)) {
    const [whole, cur, int, dec = "", suf, tail] = m;
    const intN = Number(int.replace(/,/g, ""));
    const decimals = dec ? dec.length - 1 : 0;
    const mult = suf ? MULT[suf] : 1;
    const value = (intN + (dec ? Number(dec) : 0)) * mult;
    const pct = tail === "%";
    const before = text.slice(Math.max(0, m.index - 1), m.index);
    // Skip things that aren't quantities: years, dates/times, ids, list numbers, and tiny bare counts.
    if (!cur && !suf && !pct && !dec && intN >= 1900 && intN <= 2100) continue;
    if (/[-\/:]/.test(text[m.index + whole.length] || "") && !pct && !cur) continue;
    if (before === "-" && /\d/.test(text[m.index - 2] || "")) continue;
    if (!cur && !suf && !pct && !dec && intN <= 12) continue;
    if (ignore.includes(whole.trim()) || ignore.includes(String(value))) continue;
    const step = Math.pow(10, -decimals) * mult;
    const ctx = text.slice(Math.max(0, m.index - 40), m.index + whole.length + 40).replace(/\s+/g, " ").trim();
    found.push({ shown: whole.trim(), value, pct, step, ctx });
  }
  return found;
}

// Does a shown number match a registry value, allowing for how it was rounded on the page?
export function matches(f, n) {
  const cands = [n.value];
  if (f.pct) { cands.push(n.value * 100); }
  for (const v of cands) {
    const tol = Math.max(f.step / 2 + 1e-9, Math.abs(v) * 0.005);
    if (Math.abs(Math.abs(v) - f.value) <= tol) return true;
  }
  return false;
}

export function trace(text, list, ignore = []) {
  const found = extract(text, ignore);
  const untraced = found.filter((f) => !list.some((n) => matches(f, n)));
  return { total: found.length, traced: found.length - untraced.length, untraced };
}

const isMain = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("trace-numbers.mjs");
if (isMain) {
  if (flag("--conflicts")) {
    const c = conflicts(loadRegistry(pos[0]));
    console.log(c.length ? c.map((x) => "CONFLICT " + x).join("\n") : "registry clean");
    process.exit(c.length ? 1 : 0);
  }
  if (pos.length < 2) { console.error("usage: trace-numbers.mjs <deliverable> <numbers.json> [--ignore a,b] [--json]"); process.exit(1); }
  const [file, reg] = pos;
  const ignore = (opt("--ignore", "") || "").split(",").filter(Boolean);
  const r = trace(textOf(readFileSync(file, "utf8"), file), loadRegistry(reg), ignore);
  if (flag("--json")) console.log(JSON.stringify(r, null, 1));
  else {
    for (const u of r.untraced) console.log(`UNTRACED ${u.shown.padEnd(10)} …${u.ctx}…`);
    console.log(`${r.traced}/${r.total} numbers trace to ${reg}${r.untraced.length ? `; ${r.untraced.length} untraced: add them to the registry with a source or formula, or remove them` : ""}`);
  }
  process.exit(r.untraced.length ? 1 : 0);
}
