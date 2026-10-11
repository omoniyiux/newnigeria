// Usage: node scripts/shot.mjs out.png "<js to run before shot>" [waitMs]
import { chromium } from '@playwright/test';
const [, , out = 'shot.png', js = '', wait = '9000'] = process.argv;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const t0 = Date.now();
await page.goto('http://localhost:5199/?play');
await page.waitForSelector('canvas');
await page.waitForTimeout(Number(wait));
if (js) await page.evaluate(js);
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
console.log(JSON.stringify({ out, fps, loadMs: Date.now() - t0, errors: errors.slice(0, 5) }));
await browser.close();
