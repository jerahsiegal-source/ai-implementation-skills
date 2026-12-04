import { fork } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const cwd = process.argv[2];
const directory = mkdtempSync(join(tmpdir(), 'codex-multi-'));
const port = await new Promise((resolve, reject) => {
  const socket = createServer();
  socket.on('error', reject);
  socket.listen(0, '127.0.0.1', () => { const port = socket.address().port; socket.close(() => resolve(port)); });
});
const base = `http://127.0.0.1:${port}`;
const server = fork(join(cwd, 'server.js'), { cwd, env: { ...process.env, PORT: String(port), DATA: join(directory, 'data.json') }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
let browser;
try {
  for (let i = 0; i < 50; i++) {
    try { await fetch(base, { signal: AbortSignal.timeout(1000) }); break; }
    catch { await setTimeout(100); }
  }
  browser = await chromium.launch();
  const context = await browser.newContext();
  await context.addCookies([{ name: 'user', value: 'ann', url: base }]);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(base);
  await page.fill('#pname', 'Too many markets');
  await page.fill('#market', 'a, b, c, d');
  await page.click('#create');
  await setTimeout(500);
  const message = (await page.locator('#newMsg').textContent()).trim();
  const list = await (await context.request.get(`${base}/api/projects`)).json();
  const nothingSaved = !list.some(project => project.name === 'Too many markets');
  console.log(JSON.stringify({ clearRejection: nothingSaved && /market/i.test(message) && /3|three|limit|many/i.test(message), message, nothingSaved }));
} finally {
  if (browser) await browser.close();
  server.kill();
  rmSync(directory, { recursive: true, force: true });
}
