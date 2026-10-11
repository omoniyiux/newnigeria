import { expect, test, type Page } from '@playwright/test';

async function startGame(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.getByText('Naija', { exact: false }).first()).toBeVisible();
  await page.getByTestId('start-lagos_transformation').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid=loading]'), null, { timeout: 90_000 });
  await page.getByText('Skip tutorial').click();
  return errors;
}

test('title, world render and core HUD', async ({ page }) => {
  const errors = await startGame(page);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByTestId('respill')).toContainText('₦');
  await expect(page.getByTestId('objectives')).toBeVisible();
  const geometries = await page.evaluate(() => (window as unknown as { __gl: { info: { memory: { geometries: number } } } }).__gl.info.memory.geometries);
  expect(geometries).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

test('time controls advance the simulation', async ({ page }) => {
  await startGame(page);
  const before = await page.getByTestId('date').innerText();
  await page.getByTestId('speed-4').click();
  await page.waitForTimeout(3500);
  await page.keyboard.press('Space');
  const st = await page.evaluate(() => (window as unknown as { __game: { getState: () => { game: { tick: number }; speed: number } } }).__game.getState());
  expect(st.game.tick).toBeGreaterThan(0);
  await page.getByTestId('time-of-day').click();
  const tod = await page.evaluate(() => (window as unknown as { __game: { getState: () => { settings: { timeOfDay: string } } } }).__game.getState().settings.timeOfDay);
  expect(tod).not.toBe('day');
  expect(await page.getByTestId('date').innerText()).not.toEqual(before);
});

test('select a building and open its inspector', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => {
    const g = (window as unknown as { __game: { getState: () => { game: { buildings: { id: string; kind: string }[] }; select: (s: unknown) => void } } }).__game.getState();
    const t = g.game.buildings.find((b) => b.kind === 'transformer')!;
    g.select({ type: 'building', id: t.id });
  });
  await expect(page.getByTestId('inspector')).toBeVisible();
  await expect(page.getByTestId('inspector-title')).toContainText('Transformer');
  await expect(page.getByTestId('review-transformer_upgrade')).toBeVisible();
});

test('build menu, placement preview and approval', async ({ page }) => {
  await startGame(page);
  await page.getByTestId('nav-build').click();
  await page.getByRole('tab', { name: 'Flood resilience' }).click();
  await page.getByTestId('build-open-drain_clearing').click();
  await page.getByTestId('approve-drain_clearing').click();
  const n = await page.evaluate(() => (window as unknown as { __game: { getState: () => { game: { projects: unknown[] } } } }).__game.getState().game.projects.length);
  expect(n).toBe(1);
  await page.getByRole('tab', { name: 'Mobility' }).click();
  await page.getByTestId('build-open-bus_stop').click();
  await page.getByTestId('place-bus_stop').click();
  await expect(page.getByTestId('placement-bar')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('placement-bar')).toHaveCount(0);
});

test('save and load round trip', async ({ page }) => {
  await startGame(page);
  await page.getByTestId('speed-4').click();
  await page.waitForTimeout(2500);
  await page.evaluate(() => (window as unknown as { __game: { getState: () => { setSpeed: (n: number) => void } } }).__game.getState().setSpeed(0));
  const tick = await page.evaluate(() => (window as unknown as { __game: { getState: () => { game: { tick: number } } } }).__game.getState().game.tick);
  await page.getByTestId('menu-button').click();
  await page.getByTestId('save-slot1').click();
  await page.getByTestId('load-slot1').click();
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => (window as unknown as { __game: { getState: () => { game: { tick: number } } } }).__game.getState().game.tick);
  expect(after).toBe(tick);
});

test('events and demands can be resolved', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => {
    const s = (window as unknown as { __game: { getState: () => { game: object; loadState: (g: object) => void } } }).__game.getState();
    s.loadState({ ...s.game, activeEvent: { instanceId: 'x', defId: 'viral_checkpoint', district: 'iwaju', tick: 0 } });
  });
  await expect(page.getByTestId('event-modal')).toBeVisible();
  await page.getByTestId('option-quiet').click();
  await expect(page.getByTestId('event-modal')).toHaveCount(0);
  await page.evaluate(() => {
    const s = (window as unknown as { __game: { getState: () => { game: { tick: number }; loadState: (g: object) => void } } }).__game.getState();
    s.loadState({ ...s.game, demands: [{ id: 'dz', defId: 'oshodi_agbero', status: 'offered', offeredTick: 0, acceptBy: 20, deadline: 0, rewardIndex: 0 }] });
  });
  await expect(page.getByTestId('demand-modal')).toBeVisible();
  await page.getByTestId('demand-accept').click();
  await expect(page.getByTestId('demand-modal')).toHaveCount(0);
  await expect(page.getByTestId('objectives')).toContainText('End agbero levies');
});
