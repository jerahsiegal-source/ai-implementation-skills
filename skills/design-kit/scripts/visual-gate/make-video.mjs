#!/usr/bin/env node
// make-video.mjs: the only way to build a social visual. It runs check-visual.mjs first and
// REFUSES to write the video or image while any check fails. After encoding it checks the
// file itself, then writes <output>.check.json (a stamp with the file's sha256).
// The Stop hook (stop-hook.mjs) blocks any visual whose stamp is missing or stale.
//
// Usage:
//   node make-video.mjs <visual.html> --spec <spec.json> --out <file.mp4 | file.png>
// A .png output renders the final frame as a still image (no motion checks needed for stills).

import { mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { loadChromium, sha256 } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : undefined; };
const src = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const specPath = opt("--spec"), out = opt("--out");
if (!src || !specPath || !out) { console.error("Usage: node make-video.mjs <visual.html> --spec <spec.json> --out <file.mp4|file.png>"); process.exit(2); }
const spec = JSON.parse(readFileSync(resolve(specPath), "utf8"));
const still = out.toLowerCase().endsWith(".png");
const checkDir = join(tmpdir(), "visual-gate-" + process.pid);

const runCheck = (extra = []) => {
  const r = spawnSync("node", [join(here, "check-visual.mjs"), src, "--spec", specPath, "--out", checkDir, ...extra], { stdio: "inherit" });
  return r.status;
};

console.log("1/4 Checking the page before building anything...");
if (runCheck() !== 0) { console.error("\nBLOCKED: fix every FAIL above. Nothing was written."); process.exit(1); }

console.log(`2/4 Rendering ${still ? "final frame" : "frames"}...`);
const chromium = await loadChromium();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: spec.width, height: spec.height } });
await page.goto(pathToFileURL(resolve(src)).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const dur = await page.evaluate(() => (typeof window.render === "function" ? Number(window.DURATION) : 0));
mkdirSync(dirname(resolve(out)), { recursive: true });
if (still || !dur) {
  if (dur) await page.evaluate((d) => window.render(d), dur);
  await page.screenshot({ path: resolve(out) });
} else {
  const fdir = join(checkDir, "frames"); rmSync(fdir, { recursive: true, force: true }); mkdirSync(fdir, { recursive: true });
  const n = Math.round(dur * spec.fps);
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.render(t), i / spec.fps);
    await page.screenshot({ path: join(fdir, `f${String(i).padStart(5, "0")}.png`) });
  }
  console.log("3/4 Encoding...");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(spec.fps), "-i", join(fdir, "f%05d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow", "-movflags", "+faststart", resolve(out)]);
  // the last frame doubles as the still for the post preview
  execFileSync("cp", [join(fdir, `f${String(n - 1).padStart(5, "0")}.png`), resolve(out).replace(/\.mp4$/i, "-final-frame.png")]);
}
await browser.close();

console.log("4/4 Checking the output file...");
if (runCheck(still ? [] : ["--video", out]) !== 0) { rmSync(resolve(out), { force: true }); console.error("\nBLOCKED: the built file failed its checks and was deleted."); process.exit(1); }

const stamp = { file: out, sha256: sha256(out), source: src, sourceSha256: sha256(src), spec: specPath, specSha256: sha256(specPath), checkedAt: new Date().toISOString(), passed: true };
writeFileSync(resolve(out) + ".check.json", JSON.stringify(stamp, null, 2));
if (!still) { const still2 = resolve(out).replace(/\.mp4$/i, "-final-frame.png"); writeFileSync(still2 + ".check.json", JSON.stringify({ ...stamp, file: still2, sha256: sha256(still2) }, null, 2)); }
console.log(`\nDONE: ${out} passed every check. Stamp: ${out}.check.json`);
