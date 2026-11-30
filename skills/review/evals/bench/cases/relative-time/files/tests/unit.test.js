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
test("fmtDate shows relative time", () => {
  assert.strictEqual(fmtDate(new Date(Date.now() - 5 * 60000)), "5 minutes ago");
  assert.strictEqual(fmtDate(new Date()), "just now");
});
