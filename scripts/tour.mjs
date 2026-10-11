// Visual tour: node scripts/tour.mjs <outDir>
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? '.';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:5199/');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/01-title.png` });
await page.click('[data-testid=start-lagos_transformation]');
await page.waitForEvent('console', { timeout: 1 }).catch(() => {});
await page.waitForFunction(() => !document.querySelector('[data-testid=loading]'), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/02-start.png` });
const steps = process.argv.slice(3);
const run = async (name, js, wait = 2200) => {
  await page.evaluate(js);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${name}.png` });
};
await run('03-power-inspect', `(() => { const s = __game.getState(); s.setTutorialStep(0); s.setOverlay('power'); const t = s.game.buildings.find(b => b.kind==='transformer' && b.district==='ebute'); s.select({type:'building', id:t.id}); __cam.goal.set(t.i*7-168+3.5, 0, t.j*7-168+3.5); __cam.goalDistance = 95; __cam.goalYaw = 0.6; })()`);
await run('04-build', `(() => { const s = __game.getState(); s.select(null); s.setOverlay('none'); s.setPanel('build'); __cam.goal.set(60,0,40); __cam.goalDistance=220; })()`);
await run('05-event', `(() => { const s = __game.getState(); s.setPanel(null); s.loadState({...s.game, activeEvent: {instanceId:'x', defId:'heavy_rain', district:'ebute', tick: 0}}); })()`, 3500);
await run('06-close', `(() => { const s = __game.getState(); s.chooseEvent('clear'); s.setSpeed(0); __cam.goal.set(-20,0,70); __cam.goalDistance=60; __cam.goalYaw=0.9; })()`, 3500);
await run('07-vista', `(() => { __cam.goal.set(120,0,60); __cam.goalDistance=520; __cam.goalYaw=0.35; })()`, 3500);
console.log(JSON.stringify({ errors: errors.slice(0, 8) }));
await browser.close();
