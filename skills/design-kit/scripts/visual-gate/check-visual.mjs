#!/usr/bin/env node
// check-visual.mjs: hard, measured checks for a social visual (still image or animated video).
// It renders the page and measures it. Nothing here is a reminder an agent can skip:
// a FAIL exits 1, and make-video.mjs will not produce a file while any check fails.
//
// Usage:
//   node check-visual.mjs <visual.html> --spec <spec.json> [--video <file.mp4>] [--out <dir>] [--json]
//
// Page contract: an animated page exposes window.render(t) (t in seconds) and window.DURATION.
// A page without render() is checked as a still image.
// Exit code: 0 = all pass, 1 = at least one FAIL, 2 = could not run.

import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { loadChromium } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i > -1 && args[i + 1] ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!target || !opt("--spec")) { console.error("Usage: node check-visual.mjs <visual.html> --spec <spec.json> [--video file.mp4] [--out dir] [--json]"); process.exit(2); }
const spec = JSON.parse(readFileSync(resolve(opt("--spec")), "utf8"));
const outDir = resolve(opt("--out", "visual-check"));
mkdirSync(outDir, { recursive: true });

const results = [];
const check = (id, failed, failMsg, passMsg = "ok") => results.push({ status: failed ? "FAIL" : "pass", id, msg: failed ? failMsg : passMsg });

const chromium = await loadChromium();
if (!chromium) { console.error("Playwright is required: npm i -g playwright && npx playwright install chromium"); process.exit(2); }
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: spec.width, height: spec.height } });
const consoleErrors = [];
page.on("pageerror", (e) => consoleErrors.push(e.message));
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
await page.goto(pathToFileURL(resolve(target)).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);

const data = await page.evaluate(({ spec }) => {
  const animated = typeof window.render === "function";
  const dur = animated ? Number(window.DURATION || 0) : 0;
  const hex = (c) => {
    if (!c || c === "none" || c === "transparent") return null;
    const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return c.startsWith("#") ? c.toUpperCase() : null;
    const [r, g, b, a = 1] = m[1].split(",").map((x) => parseFloat(x));
    if (a === 0) return null;
    return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  const effOpacity = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const v = parseFloat(getComputedStyle(e).opacity); o *= isNaN(v) ? 1 : v; if (e.tagName === "BODY") break; } return o; };
  const SHAPES = "rect,circle,ellipse,path,line,polyline,polygon,text,image";
  const els = [...document.querySelectorAll(SHAPES)].filter((e) => !e.closest("defs,clipPath,mask,marker,pattern,filter"));
  const htmlText = [...document.body.querySelectorAll("*")].filter((e) => !(e instanceof SVGElement) && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const textEls = [...els.filter((e) => e.tagName === "text"), ...htmlText];
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
  const describe = (e) => `<${e.tagName}${e.id ? "#" + e.id : ""}>${(e.textContent || "").trim().slice(0, 20)}${e.closest("[id]")?.id ? " in #" + e.closest("[id]").id : ""}`;
  const names = els.map(describe);
  const snap = () => els.map((e) => { const [x, y, w, h] = box(e); return [x, y, w, h, effOpacity(e)]; });

  // ---- motion: sample every frame ----
  const fps = spec.fps, frames = animated ? Math.round(dur * fps) : 0, track = [];
  if (animated) for (let i = 0; i <= frames; i++) { window.render(Math.min(i / fps, dur)); track.push(snap()); }
  if (animated) window.render(dur);

  // ---- final frame ----
  const vis = (e) => effOpacity(e) > 0.5;
  const finalEls = els.filter(vis);
  const texts = textEls.filter(vis).map((e) => {
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return { text: e.textContent.trim(), size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight) || 400,
      family: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      color: hex(e instanceof SVGElement ? cs.fill : cs.color), x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const rects = finalEls.filter((e) => e.tagName === "rect").map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, fill: hex(getComputedStyle(e).fill), area: r.width * r.height }; });
  const colors = [];
  finalEls.forEach((e) => { const cs = getComputedStyle(e); const noFill = /^(line|polyline)$/.test(e.tagName) || (e.tagName === "path" && !/[zZ]\s*$/.test(e.getAttribute("d") || "") && cs.fill === "rgb(0, 0, 0)"); [noFill ? null : cs.fill, cs.stroke].forEach((c) => { const h = hex(c); if (h) colors.push({ c: h, tag: e.tagName, text: (e.textContent || "").trim().slice(0, 30) }); }); });
  const fontsOk = (spec.fonts || []).every((f) => [...document.fonts].some((ff) => ff.family.replace(/["']/g, "") === f && ff.status === "loaded"));
  return { animated, dur, frames, track, names, texts, rects, colors, fontsOk,
    bg: hex(getComputedStyle(document.body).backgroundColor),
    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
}, { spec });

await page.screenshot({ path: join(outDir, "final.png") });
await browser.close();

// ---------- canvas ----------
check("size", data.scroll[0] !== spec.width || data.scroll[1] !== spec.height, `Canvas is ${data.scroll.join("x")}, spec is ${spec.width}x${spec.height}.`);
check("background", data.bg !== spec.background.toUpperCase(), `Background is ${data.bg}, spec is ${spec.background}.`);
check("fonts-loaded", !data.fontsOk, `Font(s) ${spec.fonts.join(", ")} did not actually load. The render fell back to a default font.`);
check("console-errors", consoleErrors.length > 0, `Page errors: ${consoleErrors.slice(0, 2).join(" | ")}`);

// ---------- text ----------
const T = data.texts;
const wrongFont = T.filter((t) => !spec.fonts.includes(t.family));
check("font-family", wrongFont.length > 0, `${wrongFont.length} text item(s) not in ${spec.fonts.join("/")}, e.g. "${wrongFont[0]?.text}" in ${wrongFont[0]?.family}.`);
const tiny = T.filter((t) => t.size < spec.minTextPx);
check("min-text", tiny.length > 0, `${tiny.length} text item(s) under ${spec.minTextPx}px, e.g. "${tiny[0]?.text}" at ${tiny[0]?.size}px.`);
const wordCount = T.reduce((n, t) => n + t.text.split(/\s+/).filter((w) => /\w/.test(w)).length, 0);
check("max-words", wordCount > spec.maxWords, `${wordCount} words on the final frame, max is ${spec.maxWords}.`, `${wordCount} words`);
const inter = (a, b, pad = 0) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) - pad) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) - pad);
const overlaps = [];
for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (inter(T[i], T[j], 2) > 0) overlaps.push(`"${T[i].text}" / "${T[j].text}"`);
check("text-overlap", overlaps.length > 0, `Text overlaps text: ${overlaps.slice(0, 3).join(", ")}.`);
const clipped = T.filter((t) => t.x < 0 || t.y < 0 || t.x + t.w > spec.width || t.y + t.h > spec.height);
check("text-clipped", clipped.length > 0, `Text runs off the canvas: "${clipped[0]?.text}".`);
// text sitting in a shape must fit inside it (catches labels spilling out of pills and cards)
const spill = [];
for (const t of T) {
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
  const host = data.rects.filter((r) => r.fill && cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h && r.area < spec.width * spec.height * 0.5).sort((a, b) => a.area - b.area)[0];
  if (host && (t.x < host.x - 1 || t.x + t.w > host.x + host.w + 1)) spill.push(t.text);
}
check("text-fits-shape", spill.length > 0, `Text spills out of its box: "${spill.slice(0, 3).join('", "')}".`);
// contrast against the shape behind it, or the page
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const lowC = [];
for (const t of T) {
  if (!t.color) continue;
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
  const host = data.rects.filter((r) => r.fill && cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h).sort((a, b) => a.area - b.area)[0];
  const bg = host?.fill || data.bg, need = t.size >= 24 || (t.size >= 18.5 && t.weight >= 700) ? 3 : 4.5, r = ratio(t.color, bg);
  if (r < need) lowC.push(`"${t.text}" ${r.toFixed(1)}:1`);
}
check("contrast", lowC.length > 0, `Low contrast: ${lowC.slice(0, 3).join(", ")}.`);
const allText = T.map((t) => t.text).join(" ");
const banned = (spec.bannedWords || []).filter((w) => new RegExp(`\\b${w}\\b`, "i").test(allText));
check("banned-words", banned.length > 0 || /—/.test(allText), `Slop words or em-dash in the visual: ${[...banned, /—/.test(allText) ? "—" : ""].filter(Boolean).join(", ")}.`);

// ---------- color ----------
const pal = new Set([...spec.palette.neutrals, ...spec.palette.accents, ...(spec.palette.tints || [])].map((c) => c.toUpperCase()));
const offC = data.colors.filter((c) => !pal.has(c.c)), off = [...new Set(offC.map((c) => c.c))];
check("palette", off.length > 0, `Off-palette color(s): ${off.slice(0, 5).join(", ")} (e.g. on a <${offC[0]?.tag}>). Add to the spec on purpose or use a token.`);
const accentsUsed = new Set(data.colors.map((c) => c.c).filter((c) => spec.palette.accents.map((a) => a.toUpperCase()).includes(c)));
check("color-pop", accentsUsed.size < spec.minAccentColors, `Only ${accentsUsed.size} accent color(s) on the final frame; need ${spec.minAccentColors}+ so it pops.`, `${accentsUsed.size} accent colors`);
check("color-max", accentsUsed.size > spec.maxAccentColors, `${accentsUsed.size} accent colors; max ${spec.maxAccentColors}.`);

// ---------- motion ----------
if (data.animated) {
  check("duration", data.dur < spec.video.minSeconds || data.dur > spec.video.maxSeconds, `Duration ${data.dur}s; spec is ${spec.video.minSeconds}-${spec.video.maxSeconds}s.`, `${data.dur}s`);
  const tr = data.track, n = tr[0].length, last = tr[tr.length - 1];
  const bounce = new Set(), pops = new Set(), notHeld = new Set();
  const holdFrom = Math.round((data.dur - spec.motion.endHoldSeconds) * spec.fps);
  for (let k = 0; k < n; k++) {
    const [fx, fy, fw, fh, fo] = last[k];
    let arrived = false;
    for (let i = 1; i < tr.length; i++) {
      const [x, y, w, h, o] = tr[i][k], prevO = tr[i - 1][k][4];
      if (o - prevO > spec.motion.maxOpacityStepPerFrame) pops.add(k);
      if (fo > 0.5 && o > 0.05 && fw * fh > 0) {
        if (w > fw * (1 + spec.motion.overshootTolerance) + 1 || h > fh * (1 + spec.motion.overshootTolerance) + 1) bounce.add(k);
        const d = Math.hypot(x + w / 2 - fx - fw / 2, y + h / 2 - fy - fh / 2);
        if (d < 1) arrived = true; else if (arrived && d > 3) bounce.add(k);
      }
      if (i >= holdFrom && (Math.abs(x - fx) > 0.5 || Math.abs(y - fy) > 0.5 || Math.abs(o - fo) > 0.02)) notHeld.add(k);
    }
  }
  const nm = (set) => [...set].slice(0, 3).map((k) => data.names[k]).join(", ");
  check("no-bounce", bounce.size > 0, `${bounce.size} element(s) overshoot or bounce (${nm(bounce)}). Use ease-out with no overshoot.`);
  check("no-pop", pops.size > 0, `${pops.size} element(s) pop in within one frame (${nm(pops)}). Fade them in (opacity step > ${spec.motion.maxOpacityStepPerFrame}/frame).`);
  check("end-hold", notHeld.size > 0, `${nm(notHeld)} still moves in the last ${spec.motion.endHoldSeconds}s. Hold the final frame so people can read it.`);
}

// ---------- encoded video ----------
const video = opt("--video");
if (video) {
  if (!existsSync(video)) check("video-file", true, `${video} not found.`);
  else {
    const p = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,codec_name,pix_fmt,avg_frame_rate:format=duration", "-of", "json", video]).toString());
    const s = p.streams[0], [a, b] = s.avg_frame_rate.split("/").map(Number), fps = a / (b || 1), d = parseFloat(p.format.duration);
    check("video-size", s.width !== spec.width || s.height !== spec.height, `Video is ${s.width}x${s.height}.`);
    check("video-fps", fps < spec.video.minFps, `Video is ${fps.toFixed(0)}fps; spec needs ${spec.video.minFps}+ for smooth motion.`, `${fps.toFixed(0)}fps`);
    check("video-length", d < spec.video.minSeconds || d > spec.video.maxSeconds + 0.1, `Video is ${d.toFixed(1)}s.`);
    check("video-codec", s.codec_name !== "h264" || s.pix_fmt !== "yuv420p", `Codec ${s.codec_name}/${s.pix_fmt}; LinkedIn needs h264/yuv420p.`);
  }
}

// ---------- report ----------
const fails = results.filter((r) => r.status === "FAIL");
if (args.includes("--json")) console.log(JSON.stringify({ pass: fails.length === 0, results }, null, 2));
else {
  for (const r of results) console.log(`${r.status === "FAIL" ? "FAIL" : "ok  "} ${r.id.padEnd(16)} ${r.msg}`);
  console.log(`\n${fails.length ? "FAILED" : "PASSED"}: ${results.length - fails.length}/${results.length} checks. Final frame: ${join(outDir, "final.png")}`);
}
process.exit(fails.length ? 1 : 0);
