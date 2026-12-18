/* LoopLab: hash-routed, no build step. Every value from the data is escaped before it reaches the page. */
"use strict";

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const PHASES = ["planning", "coding", "testing", "review", "fixes"];
const PHASE_LABEL = { planning: "Planning", coding: "Coding", testing: "Testing", review: "Review", fixes: "Fixes", waiting: "Waiting" };
const SERIES = ["--a", "--b", "--c", "--d", "--e", "--f"];
const PLATFORM = { "claude-code": "Claude Code", codex: "Codex", t3: "T3 Code", "eval-archive": "Eval archive" };

// ---------- helpers ----------
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const dash = '<span class="muted">—</span>';
function fmtTok(n) {
  if (n == null) return dash;
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + "k";
  return String(Math.round(n));
}
function fmtUsd(n, note) {
  if (n == null) return `<span class="muted" title="${esc(note || "")}">unknown</span>`;
  return "$" + (n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(2) : n.toFixed(3));
}
function fmtDur(s) {
  if (s == null) return dash;
  s = Math.round(s);
  if (s < 60) return s + "s";
  const m = Math.round(s / 60);
  if (m < 60) return m + "m";
  const h = Math.floor(m / 60), mm = m % 60;
  return h + "h" + (mm ? " " + mm + "m" : "");
}
function fmtDate(iso) {
  if (!iso) return dash;
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}
function ago(iso) {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  return Math.round(s / 86400) + " d ago";
}
const pct = v => v == null ? dash : Math.round(v * 100) + "%";
const q1 = v => v == null ? dash : (Math.round(v * 10) / 10).toFixed(1);
const runHref = id => "#/run/" + encodeURIComponent(id);
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function status(run) {
  if (run.status === "in_progress") return '<span class="st run">Running</span>';
  if (run.kind === "eval") {
    const o = run.outcome || "";
    if (/problem|failed|invalid|incomplete/i.test(o) || /failed|invalid|incomplete/.test(run.status || "")) return `<span class="st bad">${esc(run.status === "completed" ? "Problem" : run.status || "Problem")}</span>`;
    if (/win/.test(o)) return '<span class="st ok">Skill won</span>';
    if (/loss/.test(o)) return '<span class="st bad">Skill lost</span>';
    if (/tie/.test(o)) return '<span class="st na">Tie</span>';
    return '<span class="st na">Ran</span>';
  }
  if (run.reached_end === 1) return '<span class="st ok">Finished</span>';
  if (run.reached_end === 0) return '<span class="st warn">Stopped early</span>';
  return '<span class="st na">Ended</span>';
}
function proof(p) {
  return { proven: '<span class="st ok">Proven</span>', partial: '<span class="st warn">Partly proven</span>', claimed: '<span class="st bad">Claimed only</span>' }[p] || '<span class="st na">No proof data</span>';
}
const chip = p => `<span class="chip ${esc(p)}">${esc(PLATFORM[p] || p)}</span>`;

function miniTimeline(tl) {
  if (!tl || !tl.length) return '<div class="minitl" aria-hidden="true"></div>';
  const total = tl.reduce((a, s) => a + (s.phase === "waiting" ? 0 : s.seconds), 0) || 1;
  return `<div class="minitl" role="img" aria-label="Phase mix">` + tl.filter(s => s.phase !== "waiting").map(s =>
    `<span style="width:${(100 * s.seconds / total).toFixed(2)}%;background:var(--p-${esc(s.phase)})" title="${esc(PHASE_LABEL[s.phase])} ${fmtDur(s.seconds)}"></span>`).join("") + "</div>";
}

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", "X-LoopLab": "1", ...(opts.headers || {}) } });
  if (!res.ok) { const e = new Error(res.status === 404 ? "not found" : (await res.text()).slice(0, 300)); e.status = res.status; throw e; }
  return res.json();
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}

// ---------- selection for compare ----------
const SEL_KEY = "looplab.compare";
const getSel = () => { try { return JSON.parse(localStorage.getItem(SEL_KEY) || "[]"); } catch { return []; } };
const setSel = ids => localStorage.setItem(SEL_KEY, JSON.stringify(ids.slice(0, 6)));
function toggleSel(id, box) {
  const s = getSel(); const i = s.indexOf(id);
  if (i >= 0) s.splice(i, 1);
  else if (s.length >= 6) { if (box) box.checked = false; toast("Compare holds up to six runs. Untick one first."); return; }
  else s.push(id);
  setSel(s); updateCompareCount();
}
function updateCompareCount() {
  const n = getSel().length, el = $("#cmp-count");
  if (el) { el.textContent = n ? `Compare ${n}` : "Compare"; el.disabled = n < 2; el.title = n < 2 ? "Tick at least two runs" : ""; }
  const hint = $("#cmp-hint");
  if (hint) hint.textContent = n === 0 ? "Tick two to six runs to compare them" : n === 1 ? "1 ticked. Tick one more to compare" : `${n} ticked (up to six)`;
}

// ---------- shared run table ----------
function runTable(runs, { select = true, showPlatform = true, empty = "No runs yet." } = {}) {
  if (!runs.length) return `<p class="empty">${esc(empty)}</p>`;
  const sel = getSel();
  return `<div class="tbl-wrap"><table><thead><tr>
    ${select ? '<th><span class="hide-sm">Compare</span></th>' : ""}
    <th>Run</th><th>Workflow</th><th class="hide-sm">Lead model</th>${showPlatform ? '<th class="hide-sm">Where</th>' : ""}
    <th>Result</th><th class="hide-sm">Phases</th><th class="num">Active</th><th class="num">Tokens</th><th class="num">Cost</th><th class="num">Quality</th>
  </tr></thead><tbody>` + runs.map(r => `<tr class="click" data-href="${esc(runHref(r.id))}">
    ${select ? `<td><input type="checkbox" aria-label="Compare: ${esc(r.title || r.id)}" data-sel="${esc(r.id)}" ${sel.includes(r.id) ? "checked" : ""}></td>` : ""}
    <td><a class="title" href="${esc(runHref(r.id))}">${esc(r.title || r.id)}</a><div class="muted small">${fmtDate(r.started_at)}</div></td>
    <td>${esc(r.skill || "—")}<div class="muted small">${esc(r.skill_version || "")}</div></td>
    <td class="hide-sm">${esc(r.lead_model || "—")}</td>
    ${showPlatform ? `<td class="hide-sm">${chip(r.platform)}</td>` : ""}
    <td>${status(r)}<div class="small">${proof(r.proven)}</div></td>
    <td class="hide-sm">${miniTimeline(r.timeline)}</td>
    <td class="num">${fmtDur(r.active_s)}</td><td class="num">${fmtTok(r.tokens_total)}</td>
    <td class="num">${fmtUsd(r.cost_usd, r.cost_note)}</td>
    <td class="num">${r.quality != null ? q1(r.quality) + (r.quality_source === "your rating" ? ' <span class="chip" title="Your rating">you</span>' : "") : dash}</td>
  </tr>`).join("") + "</tbody></table></div>";
}
function wireTable(root) {
  root.querySelectorAll("tr.click").forEach(tr => tr.addEventListener("click", e => {
    if (e.target.closest("input,a,button")) return;
    location.hash = tr.dataset.href;
  }));
  root.querySelectorAll("input[data-sel]").forEach(cb => cb.addEventListener("change", () => toggleSel(cb.dataset.sel, cb)));
}

// ---------- group stats table (workflows, lead models) ----------
function statsTable(rows, key, label, linkFn) {
  if (!rows.length) return '<p class="empty">Nothing logged yet.</p>';
  const maxCost = Math.max(...rows.map(r => r.median_cost || 0), 0.0001);
  return `<div class="tbl-wrap"><table><thead><tr><th>${esc(label)}</th><th class="num">Runs</th><th class="num">Finished</th>
    <th class="num hide-sm">Stopped early</th><th class="num">Proven</th><th class="num hide-sm">Reviewed</th><th class="num hide-sm">Delegated</th>
    <th class="num">Median tokens</th><th>Median cost</th><th class="num hide-sm">Total tokens</th><th class="num hide-sm">Total cost</th><th class="num">Avg quality</th></tr></thead><tbody>` +
    rows.map(r => `<tr${linkFn ? ` class="click" data-href="${esc(linkFn(r))}"` : ""}>
      <td><span class="title">${linkFn ? `<a href="${esc(linkFn(r))}">${esc(r[key] ?? "unknown")}</a>` : esc(r[key] ?? "unknown")}</span></td>
      <td class="num">${r.runs}${r.in_progress ? ` <span class="st run" title="running now"></span>` : ""}</td>
      <td class="num">${pct(r.reached_end_rate)}</td><td class="num hide-sm">${r.stopped_early || ""}</td>
      <td class="num">${pct(r.proven_rate)}${r.partly_rate ? `<div class="muted small">${pct(r.partly_rate)} partly</div>` : ""}</td><td class="num hide-sm">${pct(r.review_rate)}</td><td class="num hide-sm">${pct(r.delegation_rate)}</td>
      <td class="num">${fmtTok(r.median_tokens)}</td>
      <td><div style="display:grid;grid-template-columns:1fr 64px;gap:8px;align-items:center"><div class="bar"><span style="width:${r.median_cost ? (100 * r.median_cost / maxCost).toFixed(1) : 0}%"></span></div><span class="num small" style="text-align:right">${fmtUsd(r.median_cost)}</span></div>${r.unpriced ? `<div class="muted small">${r.unpriced} unpriced</div>` : ""}</td>
      <td class="num hide-sm">${fmtTok(r.total_tokens)}</td><td class="num hide-sm">${fmtUsd(r.total_cost)}${r.unpriced ? `<div class="muted small">excl. ${r.unpriced} unpriced</div>` : ""}</td>
      <td class="num">${q1(r.avg_quality)}${r.rated ? `<div class="muted small">${r.rated} scored</div>` : ""}</td></tr>`).join("") +
    "</tbody></table></div>";
}

// ---------- pages ----------
async function pageOverview() {
  const o = await api("/api/overview");
  const t = o.totals;
  const sessionsLink = n => `<a href="#/runs">${n}</a>`;
  app.innerHTML = `
  <div class="page-head"><div><h1>Workflow log</h1><div class="sub muted">${esc(t.sessions)} workflow runs across Claude Code, Codex and T3, plus ${esc(t.evals)} eval runs from ${esc(t.eval_items)} archived eval items</div></div></div>
  <section class="card hero"><div class="kpis">
    <div class="kpi"><div class="label">Workflow runs</div><div class="value">${sessionsLink(t.sessions)}</div><div class="note">${o.by_platform.map(p => `${esc(PLATFORM[p.platform] || p.platform)} ${p.runs}`).join(" · ")}</div></div>
    <div class="kpi"><div class="label">Active time</div><div class="value">${fmtDur(t.active_s)}</div><div class="note">idle gaps over 15 min excluded</div></div>
    <div class="kpi"><div class="label">Tokens</div><div class="value">${fmtTok(t.tokens)}</div><div class="note">input, output and cache</div></div>
    <div class="kpi"><div class="label">API-price cost</div><div class="value">${fmtUsd(t.cost)}</div><div class="note">${t.unpriced ? `${t.unpriced} run(s) with an unpriced model` : "all runs priced"}</div></div>
  </div></section>
  <section class="grid g2">
    <div class="card"><header><h2>Running now</h2><span class="muted small">checked every minute</span></header>
      ${o.in_progress.length ? `<ul class="checks">${o.in_progress.map(r => `<li><span class="mark yes" aria-hidden="true">●</span><div><a class="title" href="${esc(runHref(r.id))}">${esc(r.title)}</a>
        <div class="muted small">${esc(r.skill || "")} · ${esc(r.lead_model || "")} · ${chip(r.platform)} · started ${esc(ago(r.started_at))}</div></div></li>`).join("")}</ul>`
        : '<p class="empty">Nothing running. A run shows here while its log is still being written.</p>'}
    </div>
    <div class="card"><header><h2>Stopped early</h2><a class="small" href="#/runs?stopped=1">See all</a></header>
      ${o.stopped_early.length ? `<ul class="checks">${o.stopped_early.slice(0, 6).map(r => `<li><span class="mark no" aria-hidden="true">!</span><div><a class="title" href="${esc(runHref(r.id))}">${esc(r.title)}</a>
        <div class="muted small">${esc(r.skill || "")} · ${esc(r.lead_model || "")} · ${fmtDate(r.started_at)}</div><div class="small clamp2" title="${esc(r.stop_step || "")}">${esc(r.stop_step || "")}</div></div></li>`).join("")}</ul>`
        : '<p class="empty">No early stops logged.</p>'}
    </div>
  </section>
  <section class="card"><header><h2>Lead models</h2><span class="muted small">which orchestrator finishes, proves and costs what</span></header>${statsTable(o.by_model, "lead_model", "Lead model")}</section>
  <section class="card"><header><h2>Workflows</h2><span class="muted small">open one for its versions</span></header>${statsTable(o.by_skill, "skill", "Workflow", r => "#/skill/" + encodeURIComponent(r.skill))}</section>
  <section class="card"><header><h2>Recent runs</h2><div><button class="btn small" id="cmp-count" type="button">Compare</button></div></header><div id="recent">${runTable(o.recent)}</div></section>
  <p class="muted small">Last import ${esc(ago(o.last_import && o.last_import.finished))}${o.last_import ? " · " + esc(Object.entries(o.last_import.sources).map(([k, v]) => `${k}: ${Object.entries(v).map(([a, b]) => `${b} ${a}`).join(", ")}`).join(" · ")) : ""}</p>`;
  wireTable(app); wireCompareButton(); app.querySelectorAll("tr.click").forEach(() => {});
}

function wireCompareButton() {
  const b = $("#cmp-count");
  if (b) { updateCompareCount(); b.addEventListener("click", () => { location.hash = "#/compare?ids=" + getSel().map(encodeURIComponent).join(","); }); }
}

async function pageRuns(params) {
  const [o] = await Promise.all([api("/api/overview")]);
  const skills = o.by_skill.map(s => s.skill), models = o.by_model.map(m => m.lead_model);
  const f = { kind: params.get("kind") || "session", platform: params.get("platform") || "", skill: params.get("skill") || "",
    lead_model: params.get("lead_model") || "", q: params.get("q") || "", stopped: params.get("stopped") || "" };
  const opt = (vals, cur, all) => `<option value="">${esc(all)}</option>` + vals.filter(Boolean).map(v => `<option ${v === cur ? "selected" : ""}>${esc(v)}</option>`).join("");
  app.innerHTML = `<div class="page-head"><div><h1>Runs</h1><div class="sub muted" id="cmp-hint" aria-live="polite">Tick two to six runs to compare them</div></div>
    <button class="btn primary" id="cmp-count" type="button">Compare</button></div>
  <div class="card"><form class="filters" id="ff">
    <label class="field">Kind<select name="kind"><option value="session" ${f.kind === "session" ? "selected" : ""}>Workflow runs</option><option value="eval" ${f.kind === "eval" ? "selected" : ""}>Eval runs</option><option value="" ${f.kind === "" ? "selected" : ""}>Both</option></select></label>
    <label class="field">Where<select name="platform"><option value="">Anywhere</option>${["claude-code", "codex", "t3", "eval-archive"].map(v => `<option value="${v}" ${v === f.platform ? "selected" : ""}>${esc(PLATFORM[v])}</option>`).join("")}</select></label>
    <label class="field">Workflow<select name="skill">${opt(skills, f.skill, "Any workflow")}</select></label>
    <label class="field">Lead model<select name="lead_model">${opt(models, f.lead_model, "Any model")}</select></label>
    <label class="field">Search<input type="search" name="q" value="${esc(f.q)}" placeholder="title, task, project"></label>
    <label class="field"><span id="es-l">Only early stops</span><input type="checkbox" name="stopped" value="1" aria-labelledby="es-l" ${f.stopped ? "checked" : ""}></label>
  </form><div id="list"><p class="muted">Loading…</p></div></div>`;
  const form = $("#ff");
  const load = async () => {
    const qs = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (v) qs.set(k, v);
    history.replaceState(null, "", "#/runs?" + qs.toString());
    const runs = await api("/api/runs?" + qs.toString() + "&limit=400");
    $("#list").innerHTML = `<p class="muted small">${runs.length} run(s)</p>` + runTable(runs, { empty: "No runs match these filters." });
    wireTable($("#list"));
  };
  form.addEventListener("change", load);
  form.addEventListener("submit", e => { e.preventDefault(); load(); });
  wireCompareButton(); load();
}

function timelineBlock(tl, start, end) {
  if (!tl || !tl.length) return '<p class="empty">No activity timeline for this run.</p>';
  const t0 = new Date(start || tl[0].start).getTime(), t1 = new Date(end || tl[tl.length - 1].end).getTime();
  const span = Math.max(t1 - t0, 1);
  const rows = PHASES.concat(tl.some(s => s.phase === "waiting") ? ["waiting"] : []).map(p => {
    const segs = tl.filter(s => s.phase === p);
    const secs = segs.reduce((a, s) => a + s.seconds, 0);
    return `<div class="name">${esc(PHASE_LABEL[p])}</div><div class="track" role="img" aria-label="${esc(PHASE_LABEL[p])}: ${fmtDur(secs)}">` + segs.map(s => {
      const l = 100 * (new Date(s.start).getTime() - t0) / span, w = 100 * s.seconds * 1000 / span;
      return `<span style="left:${l.toFixed(2)}%;width:${Math.max(w, 0.3).toFixed(2)}%;background:var(--p-${p})" title="${esc(fmtDate(s.start))} · ${fmtDur(s.seconds)}"></span>`;
    }).join("") + `</div><div class="dur">${secs ? fmtDur(secs) : "—"}</div>`;
  }).join("");
  return `<div class="tl">${rows}</div>`;
}

function phaseTokens(phases) {
  if (!phases || !phases.length) return '<p class="empty">No token breakdown.</p>';
  const tot = phases.reduce((a, p) => a + (p.tokens_total || 0), 0) || 1;
  return `<div class="hbars">` + phases.map(p => `<div class="hbar"><div><div class="small">${esc(PHASE_LABEL[p.name] || p.name)}</div><div class="bar"><span style="width:${(100 * (p.tokens_total || 0) / tot).toFixed(1)}%;background:var(--p-${esc(p.name)}, var(--accent))"></span></div></div><div class="v">${fmtTok(p.tokens_total)} · ${Math.round(100 * (p.tokens_total || 0) / tot)}%</div></div>`).join("") + "</div>";
}

function agentsTable(agents, total) {
  if (!agents.length) return '<p class="empty">No agent data for this run.</p>';
  const sum = agents.some(x => x.tokens_total != null) ? agents.reduce((a, x) => a + (x.tokens_total || 0), 0) : null;
  const byId = Object.fromEntries(agents.map(a => [a.agent_id, a]));
  const depth = a => { let d = 0, p = a.parent_id; while (p && byId[p] && d < 5) { d++; p = byId[p].parent_id; } return a.agent_id === "lead" ? 0 : d + (a.parent_id === "lead" ? 0 : 0); };
  return `<div class="tbl-wrap"><table><thead><tr><th>Agent</th><th>Model</th><th class="hide-sm">How it started</th><th>Status</th>
    <th class="num">Tokens</th><th class="num">Share</th><th class="num">Cost</th></tr></thead><tbody>` + agents.map(a => `<tr>
    <td style="padding-left:${10 + 18 * depth(a)}px"><span class="title">${esc(a.role === "lead" ? "Lead" : a.role[0].toUpperCase() + a.role.slice(1))}</span>
      <div class="muted small clip" title="${esc(a.description || "")}">${esc(a.description || "")}</div>
      ${a.stop_note || a.last_action ? `<details><summary>Where it stopped</summary>${a.last_action ? `<div class="small muted">Last action: ${esc(a.last_action)}</div>` : ""}${a.stop_note ? `<pre class="text">${esc(a.stop_note)}</pre>` : ""}</details>` : ""}</td>
    <td>${esc(a.model || "unknown")}<div class="muted small">${esc(a.provider || "")}</div></td>
    <td class="hide-sm small">${esc(a.how || "")}<div class="muted">by ${esc(a.started_by || "—")} · ${fmtDate(a.started_at)}</div></td>
    <td>${a.status ? `<span class="st ${/complet|finish/.test(a.status) ? "ok" : /fail|interrupt|cancel/.test(a.status) ? "bad" : /run/.test(a.status) ? "run" : "na"}">${esc(a.status)}</span>` : dash}</td>
    <td class="num">${fmtTok(a.tokens_total)}</td><td class="num">${sum ? Math.round(100 * (a.tokens_total || 0) / sum) + "%" : dash}</td>
    <td class="num">${fmtUsd(a.cost_usd)}</td></tr>`).join("") +
    `</tbody><tfoot><tr><td colspan="4" class="muted small">Sum of agents${total != null && sum != null ? ` · run total ${fmtTok(total)}${sum === total ? " ✓ matches" : ` (differs by ${fmtTok(Math.abs(total - sum))})`}` : ""}</td><td class="num"><b>${fmtTok(sum)}</b></td><td></td><td></td></tr></tfoot></table></div>`;
}

function reviewList(summary) {
  // "model: VERDICT; model: VERDICT" -> one line per model with verdict counts, in order of first appearance.
  const by = new Map();
  for (const part of String(summary).split(";")) {
    const i = part.lastIndexOf(":");
    if (i < 0) continue;
    const m = part.slice(0, i).trim(), v = part.slice(i + 1).trim() || "no verdict";
    if (!by.has(m)) by.set(m, new Map());
    by.get(m).set(v, (by.get(m).get(v) || 0) + 1);
  }
  const tone = v => /approve/i.test(v) ? "ok" : /changes/i.test(v) ? "warn" : /fail|error/i.test(v) ? "bad" : "na";
  return `<ul class="checks">` + [...by].map(([m, vs]) => `<li style="grid-template-columns:1fr"><div><b>${esc(m)}</b> <span class="small">${[...vs].map(([v, n]) =>
    `<span class="st ${tone(v)}">${esc(v.toLowerCase())}${n > 1 ? " ×" + n : ""}</span>`).join(" ")}</span></div></li>`).join("") + "</ul>";
}

function ruleQuote(rule, open = false) {
  if (!rule) return "";
  const c = String(rule.commit || "");
  const ver = /^[0-9a-f]{7,}$/.test(c) ? c.slice(0, 7) : c;
  const text = String(rule.text || "").replace(/[*_`]{1,3}/g, "").replace(/^[-\d.\s]+/, "");
  return `<details class="rule-d"${open ? " open" : ""}><summary>What the skill says <span class="muted">(${esc(String(rule.file).split("/").slice(-2).join("/"))}:${esc(rule.line)} · ${esc(ver)})</span></summary>
    <blockquote class="rule">“${esc(text)}”${rule.note ? `<br><i>${esc(rule.note)}</i>` : ""}<br><span class="mono">${esc(rule.file)}:${esc(rule.line)}</span></blockquote></details>`;
}

async function pageRun(id) {
  const r = await api("/api/run/" + encodeURIComponent(id));
  const d = r.details || {};
  const loop = d.loop;
  const checks = d.adherence || [];
  const pd = r.proof_detail || {};
  const shares = r.plan_shares || [];
  const shareTxt = !shares.length ? "plan share: unknown (no token figures)" : shares.map(s =>
    `${esc(s.provider)} ${fmtUsd(s.cost_usd)}: ${s.share != null ? (100 * s.share).toFixed(1) + "% of your plan's monthly value" : s.unpriced.length ? "share unknown (no price for " + esc(s.unpriced.join(", ")) + ")" : "plan share not set (pricing.json)"}`).join("<br>");
  const inSel = getSel().includes(r.id);
  app.innerHTML = `
  <div class="page-head"><div>
    <div class="muted small"><a href="#/runs">Runs</a> / ${chip(r.platform)} ${esc(r.project || "")}</div>
    <h1>${esc(r.title || r.id)}</h1>
    <div class="sub muted">${esc(r.skill || "no workflow")}${r.skill_version ? " · version " + esc(r.skill_version) : ""} · lead ${esc(r.lead_model || "unknown")} (${esc(r.lead_provider || "?")}) · ${fmtDate(r.started_at)}</div>
  </div><div style="display:flex;gap:8px;align-items:center">${status(r)} ${proof(r.proven)}
    <button class="btn small" type="button" id="addcmp">${inSel ? "In compare ✓" : "Add to compare"}</button></div></div>

  <section class="card hero"><div class="kpis">
    <div class="kpi"><div class="label">Duration</div><div class="value">${fmtDur(r.active_s)}</div><div class="note">active · ${fmtDur(r.duration_s)} wall clock</div></div>
    <div class="kpi"><div class="label">Tokens</div><div class="value">${fmtTok(r.tokens_total)}</div><div class="note">${r.tokens_total == null ? "no token figures recorded for this run" : `in ${fmtTok(r.tokens_in)} · out ${fmtTok(r.tokens_out)} · cache ${fmtTok((r.tokens_cache_read || 0) + (r.tokens_cache_write || 0))}`}</div></div>
    <div class="kpi"><div class="label">Cost (API price)</div><div class="value">${fmtUsd(r.cost_usd, r.cost_note)}</div><div class="note">${esc(r.cost_note || "")}${d.cost_state_usd ? ` · Claude Code says $${(+d.cost_state_usd).toFixed(2)}` : ""}<br>${shareTxt}</div></div>
    <div class="kpi"><div class="label">Quality</div><div class="value">${r.quality != null ? q1(r.quality) : dash}</div><div class="note">${esc(r.quality_source === "your rating" ? "your rating" : r.quality_note || "no score yet: rate it below")}</div></div>
  </div></section>

  ${r.reached_end === 0 ? `<section class="card stop"><div class="callout-title"><span class="mark no">!</span> Stopped early</div>
    <p style="margin:8px 0 0"><b>Where:</b> ${esc(r.stop_step || "unknown")}</p><p style="margin:4px 0 0"><b>Why:</b> ${esc(r.stop_reason || "unknown")}</p>
    ${ruleQuote(r.skill_rule, true)}</section>` : ""}

  <section class="grid g2">
    <div class="card"><header><h2>Execution timeline</h2></header>${timelineBlock(d.timeline, r.started_at, r.ended_at)}
      <div class="legend" style="margin-top:12px">${PHASES.map(p => `<span><i style="background:var(--p-${p})"></i>${PHASE_LABEL[p]}</span>`).join("")}<span><i style="background:var(--p-waiting)"></i>Waiting (idle)</span></div></div>
    <div class="card"><header><h2>Tokens by phase</h2></header>${phaseTokens(d.phases)}
      ${d.skill_phases && d.skill_phases.length > 1 ? `<h3 style="margin:16px 0 8px">By workflow step</h3>${phaseTokens(d.skill_phases)}` : ""}</div>
  </section>

  <section class="grid g2">
    <div class="card"><header><h2>Did it follow the skill?</h2><span class="muted small">quoted from the skill as it was</span></header>
      ${checks.length ? `<ul class="checks">${checks.map(c => `<li><span class="mark ${esc(c.status)}" aria-hidden="true">${c.status === "yes" ? "✓" : c.status === "no" ? "✗" : "?"}</span>
        <div><b>${esc(c.name)}</b> <span class="muted small">${esc({ yes: "Yes", no: "No", unknown: "Not sure", "n/a": "Not applicable" }[c.status] || c.status)}</span><div class="small">${esc(c.observed)}</div>${ruleQuote(c.rule)}</div></li>`).join("")}</ul>`
        : '<p class="empty">No adherence rules for this workflow yet.</p>'}
    </div>
    <div class="card"><header><h2>Proof</h2>${proof(r.proven)}</header>
      ${pd.pieces ? `<ul class="checks">${pd.pieces.map(p => `<li><span class="mark ${p.ok ? "yes" : "no"}" aria-hidden="true">${p.ok ? "✓" : "✗"}</span><div><b>${esc(p.name)}</b><div class="small muted">${esc(p.detail)}</div></div></li>`).join("")}</ul>` : ""}
      ${pd.checks && pd.checks.length ? `<ul class="checks">${pd.checks.map(p => `<li><span class="mark ${p.pass ? "yes" : "no"}">${p.pass ? "✓" : "✗"}</span><div><b>${esc(p.name)}</b><div class="small muted">${esc(p.evidence || "")}</div></div></li>`).join("")}</ul>` : ""}
      ${pd.judgments ? `<ul class="checks">${pd.judgments.map((j, i) => `<li><span class="mark na">${i + 1}</span><div><b>Order ${esc((j.order || []).join(" then "))}: winner ${esc(j.winner)}</b><div class="small muted">${esc((j.evidence || []).join(" · "))}</div>${(j.material_failures || []).length ? `<div class="small err">${esc(j.material_failures.join(" · "))}</div>` : ""}</div></li>`).join("")}</ul>` : ""}
      ${r.review_summary ? `<h3 style="margin:14px 0 6px">Reviews</h3>${reviewList(r.review_summary)}` : ""}
      ${d.tests_run && d.tests_run.length ? `<details style="margin-top:12px"><summary>${d.tests_run.length} test or check command(s)</summary><pre class="text">${esc(d.tests_run.join("\n"))}</pre></details>` : ""}
      <h3 style="margin:16px 0 8px">Your rating</h3>
      <form id="rate" class="filters" style="margin:0"><label class="field">Score 0–10<input type="number" name="score" min="0" max="10" step="0.5" value="${r.rating && r.rating.score != null ? esc(r.rating.score) : ""}" style="width:110px"></label>
        <label class="field" style="flex:1;min-width:200px">Note<input type="search" name="note" value="${esc(r.rating ? r.rating.note || "" : "")}" placeholder="what was good or bad about the output"></label>
        <button class="btn primary" type="submit">Save rating</button></form>
    </div>
  </section>

  <section class="card"><header><h2>Agents</h2><span class="muted small">${r.agents.length} including the lead${r.delegated ? "" : " · no delegation"}</span></header>${agentsTable(r.agents, r.tokens_total)}</section>

  ${loop ? `<section class="card"><header><h2>Loop state</h2><span class="muted small mono">${esc(loop.folder)}</span></header>
    <p class="small" style="margin-top:0">Phase <b>${esc(loop.phase || "not set")}</b> · ${esc(loop.items_pass)}/${esc(loop.items_total)} items pass · ${esc(loop.items_blocked)} blocked · handoff ${loop.has_handoff ? "written" : "missing"} <span class="muted">(state on disk now)</span></p>
    ${loop.changed_after_run ? `<p class="small" style="margin:0 0 8px"><span class="st warn">Changed after this run</span> A later run wrote to this folder on ${esc(fmtDate(loop.changed_after_run))}, so this is not necessarily where this run left it.</p>` : ""}
    ${loop.items && loop.items.length ? `<div class="tbl-wrap"><table><thead><tr><th>Item</th><th>Status</th><th class="num">Attempts</th><th>Evidence</th></tr></thead><tbody>${loop.items.map(i => `<tr><td><b>${esc(i.id)}</b> ${esc(i.item)}</td><td><span class="st ${i.status === "pass" ? "ok" : i.status === "blocked" ? "bad" : "na"}">${esc(i.status)}</span></td><td class="num">${esc(i.attempts ?? "")}</td><td class="small muted">${esc(i.evidence || "")}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${loop.run_stats ? `<details><summary>Run stats from handoff.md</summary><pre class="text">${esc(loop.run_stats)}</pre></details>` : ""}
    ${(d.loop_dirs || []).filter(x => x !== loop.folder).length ? `<p class="muted small">Also mentioned: ${(d.loop_dirs || []).filter(x => x !== loop.folder).map(esc).join(" · ")}</p>` : ""}
  </section>` : (d.loop_dirs && d.loop_dirs.length ? `<section class="card"><header><h2>Loop state</h2></header><p class="small" style="margin:0">This run wrote no loop state. It only mentioned: <span class="mono">${d.loop_dirs.map(esc).join(" · ")}</span></p></section>` : "")}

  <section class="card"><header><h2>Task and final words</h2></header>
    ${r.task ? `<details open><summary>Task as given</summary><pre class="text">${esc(r.task)}</pre></details>` : ""}
    ${d.final_text ? `<details><summary>Last message from the lead</summary><pre class="text">${esc(d.final_text)}</pre></details>` : ""}
    ${d.reply ? `<details><summary>Reply</summary><pre class="text">${esc(d.reply)}</pre></details>` : ""}
    ${r.siblings && r.siblings.length ? `<h3 style="margin:14px 0 6px">Same case</h3><ul>${r.siblings.map(s => `<li><a href="${esc(runHref(s.id))}">${esc(s.title)}</a> <span class="muted small">${esc(s.outcome || "")}</span></li>`).join("")}</ul>` : ""}
    <p class="muted small mono" style="word-break:break-all">Source: ${esc(r.source_path)}</p>
  </section>`;
  $("#addcmp").addEventListener("click", () => { toggleSel(r.id); $("#addcmp").textContent = getSel().includes(r.id) ? "In compare ✓" : "Add to compare"; });
  $("#rate").addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const score = fd.get("score") === "" ? null : Number(fd.get("score"));
    try { await api("/api/rating/" + encodeURIComponent(r.id), { method: "POST", body: JSON.stringify({ score, note: fd.get("note") }) }); toast("Rating saved"); route(); }
    catch (err) { toast("Could not save: " + err.message); }
  });
}

// ---------- compare ----------
async function pageCompare(params) {
  let ids = (params.get("ids") || "").split(",").filter(Boolean).map(decodeURIComponent);
  if (!ids.length) ids = getSel();
  const runs = ids.length ? await api("/api/compare?ids=" + ids.map(encodeURIComponent).join(",")) : [];
  const all = await api("/api/runs?kind=session&limit=2000");
  const presets = presetCompare(all);
  app.innerHTML = `<div class="page-head"><div><h1>Compare</h1><div class="sub muted">Same measures, side by side</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${presets.filter(p => p.ids.length >= 2).map((p, i) => `<button class="btn" data-preset="${i}" type="button">${esc(p.label)}</button>`).join("")}<button class="btn ghost" id="clear" type="button">Clear</button></div></div>
  <div class="card" style="margin-bottom:24px"><form id="add" class="filters" style="margin:0"><label class="field" style="flex:1;min-width:240px">Add a run<input type="search" list="runlist" name="pick" placeholder="type a title, workflow or model"></label>
    <datalist id="runlist">${all.slice(0, 600).map(r => `<option value="${esc(r.title)} · ${esc(r.skill)} · ${esc(r.lead_model)} · ${esc((r.started_at || "").slice(0, 10))} ‖${esc(r.id)}">`).join("")}</datalist>
    <button class="btn" type="submit">Add</button></form></div>
  <div id="cmp">${runs.length < 2 ? '<p class="empty">Pick at least two runs: tick them on the Runs page, add them here, or use the suggested comparison.</p>' : ""}</div>`;
  if (runs.length >= 1) $("#cmp").innerHTML = compareBody(runs) + $("#cmp").innerHTML;
  $("#clear").onclick = () => { setSel([]); location.hash = "#/compare"; };
  app.querySelectorAll("[data-preset]").forEach(b => b.onclick = () => { const ids = presets[+b.dataset.preset].ids; setSel(ids); location.hash = "#/compare?ids=" + ids.map(encodeURIComponent).join(","); });
  $("#add").addEventListener("submit", e => {
    e.preventDefault();
    const v = new FormData(e.target).get("pick") || "", id = v.split("‖")[1];
    if (!id) return toast("Pick a run from the list");
    const s = ids.filter(x => x !== id).concat([id]).slice(-6); setSel(s);
    location.hash = "#/compare?ids=" + s.map(encodeURIComponent).join(",");
  });
  app.querySelectorAll("[data-remove]").forEach(b => b.onclick = () => {
    const s = ids.filter(x => x !== b.dataset.remove); setSel(s); location.hash = "#/compare?ids=" + s.map(encodeURIComponent).join(",");
  });
}

function presetCompare(all) {
  // Latest t3-loop2, latest t3-loop-opus, and the best work-loop baseline (proven/finished, then highest quality, then cheapest).
  const latest = s => all.filter(r => r.skill === s).sort((a, b) => (b.started_at || "").localeCompare(a.started_at || ""))[0];
  // Baseline: a work-loop run on the same project as the T3 runs (same brief) if there is one, else any work-loop run.
  const t3picks = [latest("t3-loop2"), latest("t3-loop-opus")].filter(Boolean);
  const projects = new Set(t3picks.map(r => r.project));
  const wlAll = all.filter(r => r.skill === "work-loop" && r.status !== "in_progress");
  const wlSame = wlAll.filter(r => projects.has(r.project));
  const wl = wlSame.length ? wlSame : wlAll;
  const score = r => (r.proven === "proven" ? 4 : r.proven === "partial" ? 2 : 0) + (r.reached_end === 1 ? 3 : 0) + (r.quality || 0) / 5;
  const best = wl.sort((a, b) => score(b) - score(a) || (a.cost_usd ?? 1e9) - (b.cost_usd ?? 1e9))[0];
  const picks = [latest("t3-loop2"), latest("t3-loop-opus"), best].filter(Boolean);
  const bestAll = wlAll.slice().sort((a, b) => score(b) - score(a) || (a.cost_usd ?? 1e9) - (b.cost_usd ?? 1e9))[0];
  const presets = [{ ids: picks.map(r => r.id), label: wlSame.length ? "T3 loops vs work-loop, same brief" : "T3 loops vs best work-loop" }];
  if (bestAll && wlSame.length && bestAll.id !== best.id) presets.push({ ids: [latest("t3-loop2"), latest("t3-loop-opus"), bestAll].filter(Boolean).map(r => r.id), label: "T3 loops vs best work-loop overall" });
  return presets;
}

function compareBody(runs) {
  const color = i => `var(${SERIES[i % SERIES.length]})`;
  const metric = (label, get, fmt, lowerBetter) => {
    const vals = runs.map(get);
    const max = Math.max(...vals.filter(v => v != null), 0) || 1;
    const known = vals.filter(v => v != null);
    const best = known.length > 1 ? (lowerBetter ? Math.min(...known) : Math.max(...known)) : null;
    return `<div class="metric-row"><div><b>${esc(label)}</b><div class="muted small">${lowerBetter ? "lower is better" : "higher is better"}</div></div><div class="hbars">` +
      runs.map((r, i) => `<div class="hbar"><div class="bar" title="${esc(r.title)}"><span style="width:${vals[i] != null ? Math.max(2, 100 * vals[i] / max).toFixed(1) : 0}%;background:${color(i)}"></span></div><div class="v">${vals[i] != null ? fmt(vals[i]) : "unknown"}${best != null && vals[i] === best ? " ★" : ""}</div></div>`).join("") + "</div></div>";
  };
  const keys = [];
  runs.forEach(r => (r.details.adherence || []).forEach(c => { if (!keys.find(k => k.name === c.name)) keys.push({ name: c.name }); }));
  const agentsBy = r => { const m = {}; r.agents.filter(a => a.role !== "lead").forEach(a => { const k = `${a.role}: ${a.model || "?"}`; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  return `<section class="grid cols" style="--n:${Math.min(runs.length, 3)}">` + runs.map((r, i) => `<div class="card cmp-col">
      <div class="muted small"><span class="swatch" style="background:${color(i)}"></span>${chip(r.platform)} · ${fmtDate(r.started_at)}</div>
      <h3><a href="${esc(runHref(r.id))}">${esc(r.title)}</a></h3>
      <div class="small">${esc(r.skill || "")} <span class="muted">${esc(r.skill_version || "")}</span></div>
      <div class="small">Lead <b>${esc(r.lead_model || "?")}</b></div>
      <div style="margin-top:8px">${status(r)} ${proof(r.proven)}</div>
      ${r.reached_end === 0 ? `<div class="small muted" style="margin-top:6px">Stopped at: ${esc(r.stop_step || "?")}</div>` : ""}
      <button class="btn small ghost" type="button" data-remove="${esc(r.id)}" style="margin-top:8px">Remove</button></div>`).join("") + `</section>
    <section class="card"><header><h2>Workflow comparison</h2></header>
      ${metric("Quality", r => r.quality, q1, false)}
      ${metric("Active time", r => r.active_s, fmtDur, true)}
      ${metric("Tokens", r => r.tokens_total, fmtTok, true)}
      ${metric("Output tokens", r => r.tokens_out, fmtTok, true)}
      ${metric("API-price cost", r => r.cost_usd, v => fmtUsd(v), true)}
      ${metric("Agents started", r => r.agents.length - 1, v => String(v), true)}
    </section>
    <section class="card"><header><h2>Execution timelines</h2><span class="muted small">each on its own time scale</span></header>
      ${runs.map((r, i) => `<h3 style="margin:${i ? "20px" : "0"} 0 8px"><span class="swatch" style="background:${color(i)}"></span>${esc(r.title)}</h3>${timelineBlock(r.details.timeline, r.started_at, r.ended_at)}`).join("")}
    </section>
    <section class="grid g2">
      <div class="card"><header><h2>Skill adherence</h2></header><div class="tbl-wrap"><table><thead><tr><th>Check</th>${runs.map((r, i) => `<th><span class="swatch" style="background:${color(i)}"></span>${i + 1}</th>`).join("")}</tr></thead><tbody>
        ${keys.map(k => `<tr><td>${esc(k.name)}</td>${runs.map(r => { const c = (r.details.adherence || []).find(x => x.name === k.name); return `<td title="${esc(c ? c.observed : "")}">${c ? `<span class="mark ${esc(c.status)}" style="display:inline-grid">${c.status === "yes" ? "✓" : c.status === "no" ? "✗" : "?"}</span>` : dash}</td>`; }).join("")}</tr>`).join("") || '<tr><td colspan="9" class="muted">No adherence checks</td></tr>'}
      </tbody></table></div></div>
      <div class="card"><header><h2>Who did the work</h2></header>${runs.map((r, i) => `<h3 style="margin:${i ? "14px" : 0} 0 6px"><span class="swatch" style="background:${color(i)}"></span>${esc(r.lead_model || "?")} lead</h3>
        <div class="small">${agentsBy(r).map(([k, n]) => `${esc(k)} ×${n}`).join(" · ") || '<span class="muted">worked alone</span>'}</div>`).join("")}</div>
    </section>
    <section class="card"><header><h2>Tokens by phase</h2></header><div class="grid cols" style="--n:${Math.min(runs.length, 3)}">${runs.map((r, i) => `<div><h3 style="margin-bottom:8px"><span class="swatch" style="background:${color(i)}"></span>${i + 1}</h3>${phaseTokens(r.details.phases)}</div>`).join("")}</div></section>`;
}

// ---------- workflows ----------
async function pageSkills() {
  const o = await api("/api/overview");
  app.innerHTML = `<div class="page-head"><div><h1>Workflows</h1><div class="sub muted">Every skill that ran, with its lead models and versions</div></div></div>
    <section class="card">${statsTable(o.by_skill, "skill", "Workflow", r => "#/skill/" + encodeURIComponent(r.skill))}</section>
    <section class="card"><header><h2>Workflow × lead model</h2></header>${statsTable(o.skill_model.map(r => ({ ...r, label: `${r.skill} · ${r.lead_model}` })), "label", "Workflow · lead")}</section>`;
  wireTable(app);
}

async function pageSkill(name) {
  const s = await api("/api/skill/" + encodeURIComponent(name));
  app.innerHTML = `<div class="page-head"><div><div class="muted small"><a href="#/skills">Workflows</a></div><h1>${esc(name)}</h1><div class="sub muted">${s.runs.length} run(s). Older versions are the baseline for newer ones.</div></div>
    <button class="btn primary" id="cmp-count" type="button">Compare</button></div>
    <section class="card"><header><h2>Versions</h2><span class="muted small">from the skills repo's git history</span></header>${statsTable(s.versions, "skill_version", "Version")}</section>
    <section class="card"><header><h2>Lead models</h2></header>${statsTable(s.models, "lead_model", "Lead model")}</section>
    <section class="card"><header><h2>Runs</h2></header>${runTable(s.runs)}</section>`;
  wireTable(app); wireCompareButton();
}

// ---------- eval archive ----------
async function pageEvals() {
  const e = await api("/api/evals");
  const kinds = {};
  e.items.forEach(i => (kinds[i.kind] = kinds[i.kind] || []).push(i));
  const groups = {};
  e.runs.forEach(r => (groups[r.group_key || r.id] = groups[r.group_key || r.id] || []).push(r));
  const pairs = Object.entries(groups).filter(([, rs]) => rs.length > 1);
  app.innerHTML = `<div class="page-head"><div><h1>Eval archive</h1><div class="sub muted">${e.items.length} eval items imported · ${e.runs.length} runs pulled out of them</div></div></div>
  <section class="card"><header><h2>What's in the archive</h2></header><div class="tbl-wrap"><table><thead><tr><th>Kind</th><th class="num">Items</th><th class="num">Runs</th><th>Items</th></tr></thead><tbody>
    ${Object.entries(kinds).sort((a, b) => b[1].length - a[1].length).map(([k, its]) => `<tr><td><b>${esc(k)}</b></td><td class="num">${its.length}</td><td class="num">${its.reduce((a, i) => a + i.runs, 0)}</td>
      <td><details><summary>${its.length} item(s)</summary><div class="small">${its.map(i => `<div>${esc(i.name)}${i.runs ? ` <span class="muted">(${i.runs})</span>` : ""}${i.summary ? `<pre class="text">${esc(i.summary)}</pre>` : ""}</div>`).join("")}</div></details></td></tr>`).join("")}
    <tr><td><b>Total</b></td><td class="num"><b>${e.items.length}</b></td><td class="num"><b>${e.runs.length}</b></td><td></td></tr></tbody></table></div></section>
  <section class="card"><header><h2>Skill vs baseline</h2><span class="muted small">cases with more than one run</span></header><div class="tbl-wrap"><table><thead><tr><th>Case</th><th>Runs</th><th class="num">Skill tokens</th><th class="num">Baseline tokens</th><th class="num">Skill time</th><th class="num">Baseline time</th><th>Outcome</th></tr></thead><tbody>
    ${pairs.slice(0, 400).map(([k, rs]) => {
      const sk = rs.filter(r => !/baseline/.test(r.skill || "") && !/Blind/.test(r.title)), pl = rs.filter(r => /baseline/.test(r.skill || "")), bl = rs.filter(r => /Blind/.test(r.title));
      const sum = (xs, f) => { const v = xs.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
      return `<tr><td><b>${esc(k.split("@")[0])}</b><div class="muted small">${esc(k.split("@")[1] || "")}</div></td>
        <td class="small">${rs.map(r => `<a href="${esc(runHref(r.id))}">${esc(r.title.split(" · ").slice(1).join(" · ") || r.title)}</a>`).join("<br>")}</td>
        <td class="num">${fmtTok(sum(sk, r => r.tokens_total))}</td><td class="num">${fmtTok(sum(pl, r => r.tokens_total))}</td>
        <td class="num">${fmtDur(sum(sk, r => r.duration_s))}</td><td class="num">${fmtDur(sum(pl, r => r.duration_s))}</td>
        <td class="small">${bl.map(b => esc(b.outcome)).join(", ") || rs.map(r => esc(r.outcome || "")).filter(Boolean).slice(0, 2).join("; ")}</td></tr>`;
    }).join("")}</tbody></table></div></section>
  <section class="card"><header><h2>All eval runs</h2></header>${runTable(e.runs, { showPlatform: false })}</section>`;
  wireTable(app);
}

// ---------- router ----------
async function route() {
  const h = location.hash || "#/";
  const [path, query] = h.slice(1).split("?");
  const params = new URLSearchParams(query || "");
  const parts = path.split("/").filter(Boolean);
  const nav = { "": "overview", runs: "runs", run: "runs", compare: "compare", skills: "skills", skill: "skills", evals: "evals" }[parts[0] || ""];
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === nav));
  try {
    if (!parts.length) await pageOverview();
    else if (parts[0] === "runs") await pageRuns(params);
    else if (parts[0] === "run") await pageRun(decodeURIComponent(parts.slice(1).join("/")));
    else if (parts[0] === "compare") await pageCompare(params);
    else if (parts[0] === "skills") await pageSkills();
    else if (parts[0] === "skill") await pageSkill(decodeURIComponent(parts.slice(1).join("/")));
    else if (parts[0] === "evals") await pageEvals();
    else app.innerHTML = '<p class="empty">Page not found. <a href="#/">Back to the overview</a></p>';
  } catch (err) {
    if (err.status === 404) { app.innerHTML = '<div class="card"><h2>No such run</h2><p class="muted">It may have been removed from its source. <a href="#/runs">See all runs</a></p></div>'; return; }
    app.innerHTML = `<div class="card"><h2>Couldn't load this page</h2><p class="err">${esc(err.message)}</p><p class="muted">Is the LoopLab server still running? Start it with <span class="mono">python looplab.py</span>.</p></div>`;
  }
}
let lastPath = (location.hash || "#/").split("?")[0];
window.addEventListener("hashchange", async () => {
  const path = (location.hash || "#/").split("?")[0];
  const newPage = path !== lastPath;
  lastPath = path;
  await route();
  // On a new page, move focus to its content so keyboard and screen-reader users start there (filters keep focus).
  if (newPage) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
});

// ---------- sync status, refresh, theme ----------
async function syncStatus() {
  try {
    const o = await api("/api/status");
    const ov = await api("/api/overview");
    $("#sync-text").textContent = o.importing ? "Importing…" : "Updated " + ago(ov.last_import && ov.last_import.finished);
  } catch { $("#sync-text").textContent = "Server not reachable"; }
}
$("#refresh").addEventListener("click", async () => {
  $("#refresh").disabled = true; $("#sync-text").textContent = "Importing…";
  try { await api("/api/refresh", { method: "POST", body: "{}" }); } catch (e) { toast(e.message); }
  const wait = async () => { const s = await api("/api/status"); if (s.importing) return setTimeout(wait, 1000); $("#refresh").disabled = false; syncStatus(); route(); };
  setTimeout(wait, 800);
});
const THEME_KEY = "looplab.theme";
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme(localStorage.getItem(THEME_KEY) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : ""));
$("#theme").addEventListener("click", () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem(THEME_KEY, t); applyTheme(t); });
setInterval(syncStatus, 30000);
syncStatus(); route();
