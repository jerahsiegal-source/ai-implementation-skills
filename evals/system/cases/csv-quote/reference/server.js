// Tiny market-research app: web server + JSON store. A separate worker (worker.js) builds reports.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 3000);
const DATA = process.env.DATA || path.join(__dirname, "data.json");
const PUB = path.join(__dirname, "public");

function load() {
  try { return JSON.parse(fs.readFileSync(DATA, "utf8")); } catch { return { nextId: 1, projects: [], jobs: [] }; }
}
function save(db) { fs.writeFileSync(DATA, JSON.stringify(db, null, 2)); }

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}
function userOf(req) {
  const m = /(?:^|;\s*)user=([^;]+)/.exec(req.headers.cookie || "");
  return m ? decodeURIComponent(m[1]) : null;
}
function readBody(req) {
  return new Promise((resolve) => {
    let s = "";
    req.on("data", (c) => (s += c));
    req.on("end", () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve({}); } });
  });
}
function mine(db, id, user) {
  const p = db.projects.find((x) => x.id === id);
  return p && p.owner === user ? p : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.split("/").filter(Boolean);
  const user = userOf(req);

  // static files
  if (req.method === "GET" && parts[0] !== "api" && parts[0] !== "internal") {
    const file = url.pathname === "/" ? "index.html" : url.pathname === "/project" ? "project.html" : url.pathname.slice(1);
    const full = path.join(PUB, path.normalize(file));
    if (!full.startsWith(PUB) || !fs.existsSync(full)) return send(res, 404, "Not found", "text/plain");
    const type = full.endsWith(".html") ? "text/html" : full.endsWith(".js") ? "text/javascript" : full.endsWith(".css") ? "text/css" : "text/plain";
    return send(res, 200, fs.readFileSync(full, "utf8"), type);
  }

  // worker API (local only)
  if (parts[0] === "internal") {
    const db = load();
    if (req.method === "GET" && parts[1] === "next") {
      const job = db.jobs.find((j) => j.status === "queued");
      if (!job) return send(res, 204, "", "text/plain");
      job.status = "running"; save(db);
      return send(res, 200, job);
    }
    if (req.method === "POST" && parts[1] === "done") {
      const body = await readBody(req);
      const job = db.jobs.find((j) => j.id === Number(parts[2]));
      if (!job) return send(res, 404, { error: "no job" });
      job.status = body.error ? "failed" : "done";
      const p = db.projects.find((x) => x.id === job.projectId);
      if (p && !body.error) p.report = body.report;
      save(db);
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: "not found" });
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    if (!name) return send(res, 400, { error: "Name required" });
    res.setHeader("Set-Cookie", `user=${encodeURIComponent(name)}; Path=/; HttpOnly; SameSite=Lax`);
    return send(res, 200, { name });
  }
  if (!user) return send(res, 401, { error: "Sign in first" });
  const db = load();

  if (req.method === "GET" && url.pathname === "/api/me") return send(res, 200, { name: user });

  if (req.method === "GET" && url.pathname === "/api/projects") {
    return send(res, 200, db.projects.filter((p) => p.owner === user));
  }
  if (req.method === "POST" && url.pathname === "/api/projects") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    if (!name) return send(res, 400, { error: "Project name required" });
    const p = { id: db.nextId++, owner: user, name, market: String(body.market || "").trim(), createdAt: new Date().toISOString(), report: null };
    db.projects.push(p); save(db);
    return send(res, 201, p);
  }
  if (parts[0] === "api" && parts[1] === "projects" && parts[2]) {
    const id = Number(parts[2]);
    const p = mine(db, id, user);
    if (!p) return send(res, 404, { error: "Project not found" });
    if (req.method === "GET" && !parts[3]) return send(res, 200, p);
    if (req.method === "POST" && parts[3] === "run") {
      const job = { id: db.jobs.length + 1, projectId: p.id, status: "queued", input: { name: p.name, market: p.market } };
      db.jobs.push(job); p.report = null; save(db);
      return send(res, 202, { jobId: job.id });
    }
    if (req.method === "GET" && parts[3] === "report.csv") {
      if (!p.report) return send(res, 404, { error: "Run the report first" });
      const cell = (v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
      let csv = "field,value\n";
      csv += "name," + cell(p.name) + "\n";
      csv += "market," + cell(p.market) + "\n";
      for (let i = 0; i < p.report.lines.length; i++) {
        csv += "line" + (i + 1) + "," + cell(p.report.lines[i]) + "\n";
      }
      csv += "generated," + p.report.generatedAt + "\n";
      res.writeHead(200, { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="report-${p.id}.csv"` });
      return res.end(csv);
    }
    if (req.method === "GET" && parts[3] === "status") {
      const job = [...db.jobs].reverse().find((j) => j.projectId === p.id);
      return send(res, 200, { status: job ? job.status : "none", report: p.report });
    }
  }
  return send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log(`app on http://localhost:${PORT}`));
