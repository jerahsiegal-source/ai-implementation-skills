// Shared helpers for the pages.
function fmtDate(d) {
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minutes ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} hours ago`;
  return `${Math.round(mins / 1440)} days ago`;
}
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  const body = r.status === 204 ? null : await r.json();
  if (!r.ok) throw new Error((body && body.error) || `Request failed (${r.status})`);
  return body;
}
if (typeof module !== "undefined") module.exports = { fmtDate };
