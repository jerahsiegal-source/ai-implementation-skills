#!/usr/bin/env node
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, widthArg = '320', percentArg = '200', selector] = process.argv.slice(2);
const width = Number(widthArg);
const percent = Number(percentArg);
if (!target || !Number.isSafeInteger(width) || width < 1 || !Number.isFinite(percent) || percent <= 0) {
  console.error('Usage: node check-reflow.mjs <local.html> [width=320] [text-percent=200] [selector]');
  process.exit(2);
}

let chromium;
try {
  chromium = createRequire(resolve('check-reflow.cjs'))('playwright').chromium;
} catch {
  console.error('SKIP reflow checks. Playwright is unavailable.');
  process.exit(2);
}

let browser;
for (const options of [{}, {channel:'chrome'}, {channel:'msedge'}]) {
  try {
    browser = await chromium.launch(options);
    break;
  } catch {}
}
if (!browser) {
  console.error('SKIP reflow checks. Chromium, Chrome and Edge could not start.');
  process.exit(2);
}
try {
  const page = await browser.newPage({viewport:{width,height:844}});
  await page.route(/^https?:/, route=>route.abort());
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.goto(pathToFileURL(resolve(target)).href,{waitUntil:'load',timeout:30000});
  const report = await page.evaluate(({percent,selector}) => {
    const root = document.documentElement;
    const scope = selector ? document.querySelector(selector) : document.querySelector('main') ?? document.body;
    if (!scope) throw Error('Target selector has no matches.');
    const font = parseFloat(getComputedStyle(root).fontSize) * percent / 100;
    root.style.setProperty('font-size', font + 'px', 'important');
    const walker = document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const split = new Set();
    let node;
    while ((node = walker.nextNode())) {
      if (getComputedStyle(node.parentElement).visibility !== 'visible') continue;
      for (const word of node.textContent.matchAll(/\p{L}{2,}/gu)) {
        range.setStart(node,word.index);
        range.setEnd(node,word.index + word[0].length);
        const lines = new Set([...range.getClientRects()].filter(rect=>rect.width > 0).map(rect=>Math.round(rect.top)));
        if (lines.size > 1) split.add(word[0]);
      }
    }
    return {width:innerWidth, textPercent:percent, rootFont:getComputedStyle(root).fontSize,
      overflow:root.scrollWidth>innerWidth, splitWords:[...split]};
  },{percent,selector});
  console.log(JSON.stringify({...report,errors},null,2));
  process.exitCode = report.overflow || report.splitWords.length || errors.length ? 1 : 0;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
} finally {
  await browser.close();
}
