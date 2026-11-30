const test = require("node:test");
const assert = require("node:assert");
const { buildReport } = require("../lib/report");
const { fmtDate } = require("../public/util");

test("report includes the market", () => {
  const r = buildReport({ name: "Acme", market: "dentists" });
  assert.ok(r.lines.includes("Market: dentists"));
});
test("report needs a name", () => {
  assert.throws(() => buildReport({}));
});
test("fmtDate formats an ISO date", () => {
  assert.match(fmtDate("2026-03-04T10:00:00.000Z"), /Mar \d, 2026/);
});
test("report includes the industry", () => {
  const r = buildReport({ name: "Acme", market: "dentists", industry: "healthcare" });
  assert.ok(r.lines.includes("Industry: healthcare"));
});
