// Visitor views for the two foundations. Run in app/ with
// npm run e2e:gpu -- e2e/ground.spec.ts --workers=1
// Set WANDER_GROUND_RENDERS=1 to attach California views from the production entry.
import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dayFromIso } from '../src/story/dates';
import type {} from '../src/page/viewHook';
import type {} from '../src/explore/explore';
import { test } from './idle';
import { DATA_URL, PREVIEW_URL } from './servers';

test('the globe resolves biomes into ecoregions and carries inhabited California across the rush', async ({
  page,
}, info) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || /Trying to use \d+ texture units/.test(m.text()))
      errors.push(m.text());
  });
  const jpeg = readFileSync(
    new URL('../../pipeline/tests/data/media/quadrants.jpg', import.meta.url),
  );
  await page.route(DATA_URL.fixture + '/img/**', (route) =>
    route.fulfill({
      contentType: 'image/jpeg',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: jpeg,
    }),
  );
  await page.goto(PREVIEW_URL + '/?hooks=1&data=' + DATA_URL.fixture + '&opening=Q48314');
  await expect(page.locator('#room')).toBeHidden({ timeout: 90_000 });
  await page.keyboard.press('Shift');
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 90_000 });
  const explore = page.locator('.lobby-plaque[data-choice="explore"]');
  await explore.scrollIntoViewIfNeeded();
  await explore.click();
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone', { timeout: 90_000 });
  const layers = page.locator('.ground-panel');
  await layers.locator('summary').click();
  const date = page.locator('.ground-observation');
  const area = page.locator('.ground-reading');
  const seek = async (iso: string, viewKm: number) => {
    await page.evaluate(
      ({ day, viewKm }) => {
        window.__worldTime!.seek(day);
        window.__wanderView!.go({ lon: -121.5, lat: 38.6, viewKm, tilt: 0, heading: 0 });
      },
      { day: dayFromIso(iso), viewKm },
    );
  };
  const render = async (name: string) => {
    if (process.env.WANDER_GROUND_RENDERS === '1') {
      await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    }
  };
  await expect(date).toContainText('1500', { timeout: 120_000 });
  // The opening's flight completes before a visitor can drive the camera and clock.
  await page.waitForFunction(() => window.__wanderView?.ready(), null, { timeout: 90_000 });
  const visit = layers.getByRole('button', { name: 'Visit California in 1847' });
  await visit.click();
  const names = page.locator('.ground-name:visible');
  await page.waitForFunction(
    () =>
      !window.__worldTime?.moving() &&
      window.__wanderView?.ready() &&
      document.querySelector('.ground-name'),
    null,
    { timeout: 90_000 },
  );
  await expect(names).toHaveCount(5);
  const town = page.locator('.ground-name').filter({ hasText: /Yerba Buena|San Francisco/ });
  await expect(town).toHaveText('Yerba Buena');
  const day = () => page.evaluate(() => window.__worldTime!.state().day);
  expect(await day()).toBe(dayFromIso('1847-01-29'));
  await render('Yerba Buena on 29 January');
  await page.keyboard.press('ArrowRight');
  await expect(town).toHaveText('San Francisco');
  await expect.poll(day).toBe(dayFromIso('1847-01-30'));
  await render('San Francisco on 30 January');
  const viewport = page.viewportSize()!;
  if (viewport.width > 960) {
    await page.setViewportSize({ width: 960, height: 600 });
    await expect(page.locator('.ground-name').filter({ hasText: 'Monterey' })).toBeInViewport();
    await expect(names).toHaveCount(5);
    await render('California in a compact window');
    await page.setViewportSize(viewport);
  }
  await layers.locator('summary').click();
  await expect(date).toHaveText('Land-use estimate · 1840', { timeout: 90_000 });
  await layers.getByRole('button', { name: 'Cullumah' }).click();
  await expect(layers.locator('.ground-note')).toContainText('Nisenan');
  await expect(page.locator('.ground-name.is-selected')).toHaveText('Cullumah');
  await layers.getByLabel('Settled land').uncheck();
  await expect(names).toHaveCount(5);
  await layers.getByLabel('Local names').uncheck();
  await expect(names).toHaveCount(0);
  await expect(layers.locator('.ground-note')).toBeEmpty();
  await layers.getByLabel('Settled land').check();
  await layers.getByLabel('Local names').check();
  await seek('1847-07-01', 18000);
  await expect(names).toHaveCount(0);
  await expect(date).toHaveText('Land-use estimate · 1840', { timeout: 90_000 });
  await expect(area).toContainText(/grasslands|Grasslands/, { timeout: 90_000 });
  await render('California at world scale');
  await seek('1847-07-01', 850);
  await expect(area).toContainText('California Central Valley grasslands', { timeout: 90_000 });
  await expect(layers).toContainText('Cullumah');
  await layers.getByLabel('Petroleum assessment provinces').check();
  await expect(area).toContainText('Sacramento Basin', { timeout: 90_000 });
  await layers.getByLabel('Mineral deposits').check();
  await expect(layers.locator('.ground-nearby li')).not.toHaveCount(0);
  await render('California before the gold discovery');
  await seek('1900-07-01', 850);
  await expect(date).toHaveText('Land-use estimate · 1900', { timeout: 90_000 });
  await expect(layers).toContainText('San Francisco');
  await expect(layers).not.toContainText('Cullumah');
  await render('California in 1900');
  for (const key of ['Settled land', 'Cropland', 'Grazing land'])
    await layers.getByLabel(key).uncheck();
  await expect(date).toBeEmpty();
  await layers.locator('summary').click();
  for (const story of ['tambora', 'magellan']) {
    await page.locator('.wu-chrome .wu-mark').click();
    await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 90_000 });
    await expect(layers).toBeHidden();
    await page.locator('.lobby-plaque[data-story="' + story + '"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone', { timeout: 90_000 });
    await layers.locator('summary').click();
    await expect(visit).toBeHidden();
    await layers.getByLabel('Settled land').check();
    await expect(date).toHaveText('Land-use estimate · 1500', { timeout: 90_000 });
    await layers.locator('summary').click();
  }
  expect(errors).toEqual([]);
});
