// Proof capture for the review skill. Records a video, numbered screenshots, console errors and failed
// requests for one user flow, and writes them to <out>/<name>/ with a summary.json.
//
// Use it from a small script the reviewer writes for each behavior:
//
//   import { proof } from "<skill>/scripts/proof.mjs";
//   await proof("rename-saves", { out: ".review/feature-x/claude-code/proofs", base: "http://localhost:5123" }, async ({ page, shot, step }) => {
//     await page.goto("/project?id=1");
//     await step("type a new name", () => page.fill("#newName", "New name"));
//     await step("save", () => page.click("text=Save name"));
//     await page.reload();
//     await shot("after reload");
//     return (await page.textContent("h1")) === "New name";   // true = Proven, false = Failed
//   });
//
// Options: width (default 1280), phone: true (390 wide, touch), cookies [{name,value}], headed: false.
// Needs Playwright: it is loaded from the repo first, then from the global install.
import { mkdirSync, writeFileSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";

function loadPlaywright() {
  for (const from of [join(process.cwd(), "noop.js"), import.meta.url]) {
    try { return createRequire(from)("playwright"); } catch {}
  }
  try { return createRequire(join(process.execPath, "../../lib/node_modules/noop.js"))("playwright"); } catch {}
  throw new Error("Playwright not found. Install it (npm i -D playwright) or use the tool's browser and save screenshots by hand.");
}

export async function proof(name, opts, flow) {
  const { chromium, devices } = loadPlaywright();
  const dir = resolve(opts.out || ".review/proofs", name);
  mkdirSync(dir, { recursive: true });
  const phone = !!opts.phone;
  const browser = await chromium.launch({ headless: !opts.headed });
  const ctx = await browser.newContext({
    ...(phone ? devices["iPhone 13"] : { viewport: { width: opts.width || 1280, height: 800 } }),
    baseURL: opts.base,
    recordVideo: { dir, size: phone ? { width: 390, height: 844 } : { width: opts.width || 1280, height: 800 } },
  });
  if (opts.cookies?.length) await ctx.addCookies(opts.cookies.map((c) => ({ url: opts.base, ...c })));
  const page = await ctx.newPage();
  const log = { name, phone, steps: [], shots: [], consoleErrors: [], pageErrors: [], failedRequests: [], result: null };
  page.on("console", (m) => { if (m.type() === "error") log.consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => log.pageErrors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) log.failedRequests.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  page.on("requestfailed", (r) => log.failedRequests.push(`failed ${r.method()} ${r.url()}`));
  let n = 0;
  const shot = async (label) => {
    const f = `${String(++n).padStart(2, "0")}-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`;
    await page.screenshot({ path: join(dir, f), fullPage: true });
    log.shots.push(f);
    return f;
  };
  const step = async (label, fn) => {
    log.steps.push(label);
    await fn();
    await page.waitForTimeout(300);
    return shot(label);
  };
  let error = null;
  try {
    await shot("start");
    const ok = await flow({ page, shot, step });
    log.result = ok === false ? "Failed" : "Proven";
  } catch (e) {
    error = e.message;
    log.result = "Failed";
    try { await shot("error"); } catch {}
  }
  if (log.pageErrors.length && log.result === "Proven") log.result = "Failed";
  const video = page.video();
  await ctx.close();
  await browser.close();
  if (video) { renameSync(await video.path(), join(dir, "flow.webm")); log.video = "flow.webm"; }
  if (error) log.error = error;
  writeFileSync(join(dir, "summary.json"), JSON.stringify(log, null, 2));
  console.log(`${name}: ${log.result} · ${log.shots.length} screenshots · video ${log.video || "none"} · ` +
    `${log.pageErrors.length} page errors · ${log.consoleErrors.length} console errors · ${log.failedRequests.length} failed requests${error ? " · " + error : ""}`);
  return log;
}
