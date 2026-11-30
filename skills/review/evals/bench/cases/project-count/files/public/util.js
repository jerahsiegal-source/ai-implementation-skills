// Shared helpers for the pages.
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = r.status === 204 ? null : await r.json();
  if (!r.ok) throw new Error((data && data.error) || `Request failed (${r.status})`);
  return { data, count: Number(r.headers.get("X-Total-Count") || 0) };
}
if (typeof module !== "undefined") module.exports = { fmtDate };
