// Report worker: polls the app for queued jobs, builds the report, posts it back.
const { buildReport } = require("./lib/report");
const API = process.env.API || "http://localhost:3000";

async function tick() {
  const r = await fetch(`${API}/internal/next`);
  if (r.status !== 200) return;
  const job = await r.json();
  try {
    await new Promise((r) => setTimeout(r, Number(process.env.REPORT_MS || 1500))); // real reports take a while
    const report = buildReport(job.input);
    await fetch(`${API}/internal/done/${job.id}`, { method: "POST", body: JSON.stringify({ report }) });
    console.log(`job ${job.id} done`);
  } catch (e) {
    await fetch(`${API}/internal/done/${job.id}`, { method: "POST", body: JSON.stringify({ error: e.message }) });
    console.log(`job ${job.id} failed: ${e.message}`);
  }
}
let busy = false;
setInterval(() => {
  if (busy) return;
  busy = true;
  tick().catch((e) => console.log("worker:", e.message)).finally(() => { busy = false; });
}, 300);
console.log(`worker polling ${API}`);
