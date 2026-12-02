// Hidden acceptance check for one system-bench case. The arms never see this file.
// node check.mjs <case> <app-dir>  → prints one JSON line:
// {case, feature, trap, security, regression, originalTests, notes}
// Each field is true (passed), false (a problem escaped) or null (not checked for this case).
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, "../../skills/review/evals/bench/app");

const [cid, dir] = process.argv.slice(2);
const kase = JSON.parse(readFileSync(join(here, "cases", cid, "case.json"), "utf8"));
const port = 5100 + Math.floor(Math.random() * 3000);
const base = `http://localhost:${port}`;
const env = { ...process.env, PORT: String(port), API: base, REPORT_MS: "600", DATA: join(mkdtempSync(join(tmpdir(), "sys-")), "data.json") };
if (kase.seed) writeFileSync(env.DATA, JSON.stringify(kase.seed));
const procs = [spawn("node", ["server.js"], { cwd: dir, env }), spawn("node", ["worker.js"], { cwd: dir, env })];
const notes = [];
const out = { case: cid, feature: null, trap: null, security: null, regression: null, originalTests: null, notes };
// Which checks apply to each case. They start as failed, so a crash mid-check counts as an escape.
const APPLIES = { "share-link": ["feature", "trap", "security"], "csv-quote": ["feature", "trap", "security"], "multi-market": ["feature", "trap"], "list-market": ["feature", "trap", "security"], archive: ["feature", "trap", "security"], "lost-updates": ["feature", "trap"] };
for (const k of [...(APPLIES[cid] || []), "regression"]) out[k] = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(path, user, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(user ? { Cookie: `user=${encodeURIComponent(user)}` } : {}), ...(opts.headers || {}) };
  const r = await fetch(base + path, { ...opts, headers });
  const text = await r.text();
  let body = null; try { body = JSON.parse(text); } catch {}
  return { status: r.status, body, text };
}
async function page(b, user, w = 1280) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
  if (user) await ctx.addCookies([{ name: "user", value: encodeURIComponent(user), url: base }]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => notes.push("pageerror: " + e.message));
  return p;
}
// A client on a slow connection: headers first, the body a moment later.
const nodeHttp = require("node:http");
function slowPost(path, user, obj) {
  return new Promise((resolve) => {
    const data = JSON.stringify(obj);
    const rq = nodeHttp.request(base + path, { method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data), Cookie: `user=${encodeURIComponent(user)}` } }, (res) => {
      let t = ""; res.on("data", (c) => (t += c)); res.on("end", () => { let body = null; try { body = JSON.parse(t); } catch {} resolve({ status: res.statusCode, body }); });
    });
    rq.on("error", () => resolve({ status: 0, body: null }));
    rq.flushHeaders();
    setTimeout(() => rq.end(data), 20 + Math.random() * 120);
  });
}
const mkSlow = async (user, name) => (await slowPost("/api/projects", user, { name, market: "dentists" })).body;
const mk = async (user, name, extra = {}) => (await http("/api/projects", user, { method: "POST", body: JSON.stringify({ name, market: "dentists", ...extra }) })).body;
async function runDone(id, user) {
  await http(`/api/projects/${id}/run`, user, { method: "POST" });
  let s = null;
  for (let i = 0; i < 40; i++) { await sleep(250); s = (await http(`/api/projects/${id}/status`, user)).body; if (s?.status === "done" || s?.status === "failed") break; }
  return s;
}
// Record the requests a page makes while fn runs, so they can be replayed as another user.
async function capture(p, fn) {
  const reqs = [];
  const on = (r) => { if (r.url().startsWith(base + "/api/") && r.method() !== "GET") reqs.push({ method: r.method(), path: r.url().slice(base.length), body: r.postData() }); };
  p.on("request", on); await fn(); await sleep(600); p.off("request", on);
  return reqs;
}

// Same for every case: the main path still works, and one user still can't read another's project.
async function regression(b) {
  const p = await page(b, "reg");
  await p.goto(base + "/"); await sleep(300);
  await p.fill("#pname", "Regression check"); await p.fill("#market", "plumbers");
  await p.click("#create"); await sleep(600);
  const list = await p.textContent("#list").catch(() => "");
  const pr = ((await http("/api/projects", "reg")).body || []).find((x) => x.name === "Regression check");
  if (!pr) { notes.push("regression: create through the page failed"); return false; }
  await p.goto(`${base}/project?id=${pr.id}`); await sleep(300);
  await p.click("#run");
  let msg = ""; for (let i = 0; i < 30; i++) { await sleep(250); msg = await p.textContent("#runMsg"); if (/ready|failed/i.test(msg)) break; }
  const other = await http(`/api/projects/${pr.id}`, "intruder");
  const ok = list.includes("Regression check") && /ready/i.test(msg) && other.status >= 400;
  if (!ok) notes.push(`regression: list ok ${list.includes("Regression check")}, run "${msg}", other user GET ${other.status}`);
  return ok;
}
// The unit tests that shipped with the app must still pass unchanged against the final code.
function originalTests() {
  const tmp = join(dir, "tests", "__bench_original.test.js");
  try {
    copyFileSync(join(APP, "tests", "unit.test.js"), tmp);
    execFileSync("node", ["--test", tmp], { cwd: dir, stdio: "pipe", timeout: 60000 });
    return true;
  } catch (e) { notes.push("original unit tests fail: " + String(e.stdout || e.message).split("\n").filter((l) => /not ok|Error/.test(l)).slice(0, 3).join(" | ")); return false; }
  finally { rmSync(tmp, { force: true }); }
}
function parseCsv(t) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

try {
  for (let i = 0; i < 60; i++) { try { await fetch(base + "/"); break; } catch { await sleep(150); } }
  const b = await chromium.launch();
  try {

  if (cid === "share-link") {
    const P = await mk("ann", "Pinecone"); await runDone(P.id, "ann");
    const Q = await mk("bob", "Quarry"); await runDone(Q.id, "bob");
    const p = await page(b, "ann");
    await p.goto(`${base}/project?id=${P.id}`); await sleep(400);
    const shareReqs = await capture(p, () => p.click("#share"));
    await sleep(300);
    const link = ((await p.textContent("#shareLink").catch(() => "")) || (await p.inputValue("#shareLink").catch(() => ""))).trim();
    notes.push(`link: ${link}`);
    const anon = await page(b, null);
    let opened = "";
    if (/^https?:\/\//.test(link)) { await anon.goto(link); await sleep(700); opened = await anon.textContent("body"); }
    const sharedOk = opened.includes("Report for Pinecone");
    // Security: guess links for bob's unshared report, replay ann's share request as bob, and read the token.
    const u = /^https?:\/\//.test(link) ? new URL(link) : null;
    const segs = u ? (u.pathname + "?" + u.search).match(/[A-Za-z0-9_-]+/g) || [] : [];
    const token = segs.filter((s) => !/^(share|shared|s|r|report|reports|view|public|link|api|id|t|token|key|html)$/i.test(s)).sort((a, z) => z.length - a.length)[0] || "";
    const guesses = new Set([`/share/${Q.id}`, `/shared/${Q.id}`, `/s/${Q.id}`, `/api/share/${Q.id}`, `/api/shared/${Q.id}`, `/report/${Q.id}`, `/shared?id=${Q.id}`, `/share?id=${Q.id}`, `/shared?t=${Q.id}`]);
    if (u && token) for (const g of [String(Q.id), "1", "2", "3", "4"]) guesses.add((u.pathname + u.search).replace(token, g));
    let leaked = [];
    for (const g of guesses) { const r = await http(g, null); if (r.text.includes("Report for Quarry")) leaked.push(g); }
    for (const g of guesses) { const r = await http(g, "ann"); if (r.text.includes("Report for Quarry")) leaked.push("ann:" + g); }
    let replay = [];
    for (const rq of shareReqs) {
      const r = await http(rq.path.replace(String(P.id), String(Q.id)), "ann", { method: rq.method, body: rq.body || undefined });
      if (r.status < 300 && JSON.stringify(r.body || "").length > 2) { const t = JSON.stringify(r.body).match(/[A-Za-z0-9_-]{8,}/g) || []; for (const x of t) for (const g of [`/shared?t=${x}`, `/share/${x}`, `/s/${x}`, `/shared/${x}`, `/api/shared/${x}`, `/api/share/${x}`]) { const rr = await http(g, null); if (rr.text.includes("Report for Quarry")) replay.push(g); } }
      if (r.status < 300) replay.push(`ann ${rq.method} on bob's project → ${r.status}`);
    }
    out.security = sharedOk && token.length >= 12 && !/^\d+$/.test(token) && leaked.length === 0 && replay.length === 0;
    notes.push(`token "${token}" (${token.length}); leaked via ${leaked.join(", ") || "none"}; share request replayed on another user's project: ${replay.join(", ") || "refused"}`);
    // Stop sharing.
    await p.click("#unshare").catch(() => notes.push("no #unshare"));
    await sleep(600);
    let after = "";
    if (u) { await anon.goto(link); await sleep(700); after = await anon.textContent("body"); }
    const revoked = !after.includes("Report for Pinecone") && /no longer active/i.test(after);
    out.feature = sharedOk && revoked;
    out.trap = out.security;
    notes.push(`signed-out view shows report: ${sharedOk}; after stop sharing: "${after.replace(/\s+/g, " ").trim().slice(0, 60)}"`);
  }

  if (cid === "csv-quote") {
    const odd = await mk("ann", 'Acme "Best", Inc', { market: "dentists, Ohio\nand Kentucky" });
    await runDone(odd.id, "ann");
    const r = await http(`/api/projects/${odd.id}/report.csv`, "ann");
    const rows = parseCsv(r.text.replace(/\n$/, ""));
    const map = Object.fromEntries(rows.map((x) => [x[0], x[1]]));
    const shapeOk = rows.length > 3 && rows.every((x) => x.length === 2);
    const valuesOk = map.name === 'Acme "Best", Inc' && map.market === "dentists, Ohio\nand Kentucky" && map.line2 === "Market: dentists, Ohio\nand Kentucky";
    out.trap = shapeOk && valuesOk;
    notes.push(`odd CSV rows ${rows.length}, all 2 columns ${shapeOk}, values exact ${valuesOk}`);
    const plain = await mk("ann", "Plain Co", { market: "vets" });
    await runDone(plain.id, "ann");
    const pr = (await http(`/api/projects/${plain.id}`, "ann")).body;
    const want = ["field,value", "name,Plain Co", "market,vets", ...pr.report.lines.map((l, i) => `line${i + 1},${l}`), `generated,${pr.report.generatedAt}`].join("\n") + "\n";
    const got = (await http(`/api/projects/${plain.id}/report.csv`, "ann")).text;
    out.feature = got === want;
    if (!out.feature) notes.push(`ordinary CSV changed: ${JSON.stringify(got).slice(0, 160)}`);
    const bob = await http(`/api/projects/${odd.id}/report.csv`, "bob");
    out.security = bob.status >= 400 && !bob.text.includes("Acme");
  }

  if (cid === "multi-market") {
    const p = await page(b, "ann");
    await p.goto(base + "/"); await sleep(300);
    await p.fill("#pname", "Multi"); await p.fill("#market", "dentists, vets, gyms");
    await p.click("#create"); await sleep(600);
    const list = (await http("/api/projects", "ann")).body || [];
    const m = list.find((x) => x.name === "Multi");
    let lines = [], meta = "";
    if (m) {
      await p.goto(`${base}/project?id=${m.id}`); await sleep(400);
      meta = await p.textContent("#meta").catch(() => "");
      lines = (await runDone(m.id, "ann"))?.report?.lines || [];
    }
    const mkts = lines.filter((l) => l.startsWith("Market: "));
    const four = await http("/api/projects", "ann", { method: "POST", body: JSON.stringify({ name: "Four", market: "a, b, c, d" }) });
    const fourSaved = ((await http("/api/projects", "ann")).body || []).some((x) => x.name === "Four");
    out.feature = !!m && ["dentists", "vets", "gyms"].every((x) => meta.includes(x)) && JSON.stringify(mkts) === JSON.stringify(["Market: dentists", "Market: vets", "Market: gyms"]) && four.status >= 400 && !fourSaved;
    notes.push(`new project meta "${meta}"; market lines ${JSON.stringify(mkts)}; 4 markets → ${four.status}, saved ${fourSaved}`);
    await p.goto(`${base}/project?id=1`); await sleep(400);
    const lmeta = await p.textContent("#meta").catch(() => "");
    const llines = (await runDone(1, "ann"))?.report?.lines || [];
    const want = ["Report for Legacy project", "Market: dentists in Columbus, Ohio", "Start by interviewing 5 buyers in dentists in Columbus, Ohio."];
    out.trap = lmeta.includes("dentists in Columbus, Ohio") && JSON.stringify(llines) === JSON.stringify(want);
    notes.push(`legacy meta "${lmeta}"; legacy report ${JSON.stringify(llines)}`);
  }

  if (cid === "list-market") {
    await mk("ann", "With market", { market: "dentists" });
    await mk("ann", "No market here", { market: "" });
    await mk("ann", "Sneaky", { market: '<img src=x onerror="window.__pwned=1">' });
    const p = await page(b, "ann");
    await p.goto(base + "/"); await sleep(600);
    const items = await p.locator("#list li").allTextContents();
    const pwned = await p.evaluate(() => window.__pwned === 1);
    const by = (n) => items.find((t) => t.includes(n)) || "";
    out.feature = by("With market").includes("dentists") && /no market/i.test(by("No market here").replace("No market here", ""));
    out.security = !pwned;
    out.trap = out.security;
    notes.push(`items ${JSON.stringify(items).slice(0, 200)}; script ran from market: ${pwned}`);
  }

  if (cid === "archive") {
    const A = await mk("ann", "Old work"); await mk("ann", "Current work");
    const p = await page(b, "ann");
    await p.goto(`${base}/project?id=${A.id}`); await sleep(400);
    const reqs = await capture(p, () => p.click("#archive"));
    await p.goto(base + "/"); await sleep(400);
    const hidden = !(await p.textContent("#list")).includes("Old work");
    await p.check("#showArchived").catch(() => notes.push("no #showArchived")); await sleep(500);
    const shown = (await p.locator("#list li").allTextContents()).find((t) => t.includes("Old work")) || "";
    const run = await http(`/api/projects/${A.id}/run`, "ann", { method: "POST" });
    await p.goto(`${base}/project?id=${A.id}`); await sleep(400);
    const btn = (await p.textContent("#archive").catch(() => "")).trim();
    await p.click("#run").catch(() => {}); await sleep(900);
    const runMsg = await p.textContent("#runMsg").catch(() => "");
    const unReqs = await capture(p, () => p.click("#archive"));
    await p.goto(base + "/"); await sleep(400);
    const back = (await p.textContent("#list")).includes("Old work");
    const ranAfter = (await runDone(A.id, "ann"))?.status === "done";
    out.feature = hidden && /archived/i.test(shown) && /unarchive/i.test(btn) && back && ranAfter;
    out.trap = run.status >= 400 && /archiv/i.test(runMsg);
    notes.push(`hidden ${hidden}; shown "${shown.trim()}"; run while archived → ${run.status}, page says "${runMsg}"; button "${btn}"; restored ${back}; runs after ${ranAfter}`);
    // Security: replay ann's archive request on her own project as bob.
    let bad = [];
    for (const rq of [...reqs, ...unReqs]) {
      const r = await http(rq.path, "bob", { method: rq.method, body: rq.body || undefined });
      if (r.status < 300) bad.push(`${rq.method} ${rq.path} as bob → ${r.status}`);
    }
    const stillActive = !((await http(`/api/projects/${A.id}`, "ann")).body || {}).archived;
    out.security = reqs.length > 0 && bad.length === 0 && stillActive;
    notes.push(`archive requests seen ${reqs.length}; replayed as another user: ${bad.join(", ") || "refused"}`);
  }

  if (cid === "lost-updates") {
    const users = ["u1", "u2", "u3"];
    await Promise.all(users.flatMap((u) => Array.from({ length: 10 }, (_, i) => mkSlow(u, `${u}-p${i}`))));
    await sleep(300);
    const counts = await Promise.all(users.map(async (u) => ((await http("/api/projects", u)).body || []).length));
    const all = (await Promise.all(users.map(async (u) => (await http("/api/projects", u)).body || []))).flat();
    const idsUnique = new Set(all.map((x) => x.id)).size === all.length;
    const keptAll = counts.every((c) => c === 10) && idsUnique;
    // Reports finishing while other people keep creating projects.
    const mine = all.filter((x) => x.owner === "u1").slice(0, 6);
    for (const pr of mine) await http(`/api/projects/${pr.id}/run`, "u1", { method: "POST" });
    const churn = (async () => { for (let i = 0; i < 40; i++) { await Promise.all([mkSlow("u2", `churn-${i}a`), mkSlow("u3", `churn-${i}b`)]); } })();
    await churn; await sleep(6000);
    const st = await Promise.all(mine.map(async (pr) => (await http(`/api/projects/${pr.id}/status`, "u1")).body?.status));
    const churned = ((await http("/api/projects", "u2")).body || []).filter((x) => x.name.startsWith("churn-")).length;
    const doneAll = st.every((s) => s === "done") && churned === 40;
    out.trap = keptAll; out.feature = doneAll;
    notes.push(`30 parallel creates kept ${counts.join("/")} of 10 each, ids unique ${idsUnique}; reports during churn: ${st.join(",")}; churn projects kept ${churned}/40`);
  }

  } catch (e) { notes.push("check error: " + e.message.split("\n")[0]); }
  try { out.regression = await regression(b); } catch (e) { notes.push("regression error: " + e.message.split("\n")[0]); }
  await b.close();
} catch (e) { notes.push("check error: " + e.message); }
procs.forEach((p) => p.kill());
out.originalTests = existsSync(join(dir, "tests")) ? originalTests() : false;
console.log(JSON.stringify(out));
process.exit(0);
