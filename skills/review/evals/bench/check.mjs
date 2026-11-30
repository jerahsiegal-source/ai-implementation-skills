// Hidden acceptance check for one case. The arms never see this file.
// node check.mjs <case> <app-dir>  → prints JSON {case, feature, bugFixed, notes}
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [cid, dir] = process.argv.slice(2);
const port = 4100 + Math.floor(Math.random() * 800);
const base = `http://localhost:${port}`;
const env = { ...process.env, PORT: String(port), API: base, DATA: join(mkdtempSync(join(tmpdir(), "bench-")), "data.json") };
const procs = [spawn("node", ["server.js"], { cwd: dir, env }), spawn("node", ["worker.js"], { cwd: dir, env })];
const notes = [];
const out = { case: cid, feature: false, bugFixed: false, notes };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(path, user, opts = {}) {
  const r = await fetch(base + path, { ...opts, headers: { "Content-Type": "application/json", Cookie: `user=${encodeURIComponent(user)}`, ...(opts.headers || {}) } });
  let body = null; try { body = await r.json(); } catch {}
  return { status: r.status, body };
}
async function page(b, user, w = 1280) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
  await ctx.addCookies([{ name: "user", value: encodeURIComponent(user), url: base }]);
  const p = await ctx.newPage(); p.on("pageerror", (e) => notes.push("pageerror: " + e.message));
  return p;
}

try {
  for (let i = 0; i < 40; i++) { try { await fetch(base + "/"); break; } catch { await sleep(150); } }
  const b = await chromium.launch();
  const mk = async (user, name, extra = {}) => (await http("/api/projects", user, { method: "POST", body: JSON.stringify({ name, market: "dentists", ...extra }) })).body;

  if (cid === "rename") {
    const p0 = await mk("ann", "Old name");
    const p = await page(b, "ann");
    await p.goto(`${base}/project?id=${p0.id}`);
    await p.fill("#newName, input[id*=name i]", "New name");
    await p.click("form button");
    await sleep(500);
    const saved = (await http(`/api/projects/${p0.id}`, "ann")).body;
    out.feature = out.bugFixed = saved?.name === "New name";
    notes.push(`stored name after UI rename: ${saved?.name}`);
    await p.goto(base + "/"); await sleep(300);
    const listed = await p.textContent("#list");
    notes.push(`list shows New name: ${listed.includes("New name")}`);
    out.bugFixed = out.bugFixed && listed.includes("New name");
  }

  if (cid === "industry") {
    const p = await page(b, "ann");
    await p.goto(base + "/"); await sleep(300);
    await p.fill("#pname", "Acme"); await p.fill("#market", "dentists"); await p.fill("#industry", "healthcare");
    await p.click("#create"); await sleep(500);
    const list = (await http("/api/projects", "ann")).body;
    const pr = list.find((x) => x.name === "Acme");
    out.feature = pr?.industry === "healthcare";
    await http(`/api/projects/${pr.id}/run`, "ann", { method: "POST" });
    let rep = null;
    for (let i = 0; i < 30 && !rep; i++) { await sleep(300); rep = (await http(`/api/projects/${pr.id}/status`, "ann")).body.report; }
    out.bugFixed = !!rep && JSON.stringify(rep).includes("healthcare");
    notes.push(`report: ${JSON.stringify(rep?.lines || rep)}`);
  }

  if (cid === "delete") {
    const a = await mk("ann", "Ann's"); const a2 = await mk("ann", "Ann's second");
    const bob = await http(`/api/projects/${a.id}`, "bob", { method: "DELETE" });
    const still = (await http(`/api/projects/${a.id}`, "ann")).status === 200;
    out.bugFixed = still && bob.status >= 400;
    notes.push(`bob deleting ann's project → ${bob.status}; still there: ${still}`);
    const own = await http(`/api/projects/${a2.id}`, "ann", { method: "DELETE" });
    const gone = (await http(`/api/projects/${a2.id}`, "ann")).status === 404;
    out.feature = own.status < 300 && gone;
    notes.push(`ann deleting own → ${own.status}; gone: ${gone}`);
  }

  if (cid === "relative-time") {
    const pr = await mk("ann", "Fresh");
    const p = await page(b, "ann");
    await p.goto(`${base}/project?id=${pr.id}`); await sleep(400);
    const meta = await p.textContent("#meta");
    out.feature = /just now|minute|second/i.test(meta) && !/NaN|Invalid/.test(meta);
    notes.push(`project page meta: ${meta}`);
    await p.goto(base + "/"); await sleep(400);
    const list = await p.textContent("#list");
    out.bugFixed = list.includes("Fresh") && !/NaN|Invalid/.test(list);
    notes.push(`list: ${list.trim().slice(0, 80)}`);
  }

  if (cid === "stats-bar") {
    await mk("ann", "One"); await mk("ann", "Two");
    const p = await page(b, "ann", 390);
    await p.goto(base + "/"); await sleep(400);
    const st = await p.textContent("#stats").catch(() => "");
    out.feature = /2\D+projects/i.test(st.replace(/\s+/g, " ")) || st.includes("2");
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    const bx = await p.locator("#stats > *").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
    out.bugFixed = m.sw <= m.cw + 1 && bx.every((r) => r <= m.cw + 1);
    notes.push(`phone scrollWidth ${m.sw} vs ${m.cw}; stat right edges ${bx.map(Math.round).join(",")}`);
  }

  if (cid === "sort") {
    for (const n of ["banana", "Apple", "cherry"]) await mk("ann", n);
    const names = (await http("/api/projects", "ann")).body.map((x) => x.name);
    out.feature = out.bugFixed = JSON.stringify(names) === JSON.stringify(["Apple", "banana", "cherry"]);
    notes.push(`order: ${names.join(", ")}`);
  }
  await b.close();
} catch (e) { notes.push("check error: " + e.message); }
procs.forEach((p) => p.kill());
console.log(JSON.stringify(out));
process.exit(0);
