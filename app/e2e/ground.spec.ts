// Visitor views for the ground, settlement and oil. Run in app/ with
// npm run e2e:gpu -- e2e/ground.spec.ts --workers=1
// Set WANDER_GROUND_RENDERS=1 to attach dated views from the production entry.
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
  const dimmer = layers.getByRole('slider', { name: 'Lamplight' });
  await expect(dimmer).toHaveValue('40');
  await dimmer.press('End');
  await expect(dimmer).toHaveAttribute('aria-valuetext', '100%');
  await dimmer.press('Home');
  await expect(dimmer).toHaveValue('15');
  await dimmer.press('ArrowRight');
  await expect(dimmer).toHaveValue('20');
  await dimmer.fill('40');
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
  // Explore steps a visit's camera frame by frame. The clock can finish and the
  // streamer go idle between steps while the globe is still over the last stop.
  const arrive = async (lon: number, lat: number) => {
    await page.waitForFunction(
      ([lon, lat]) => {
        const view = window.__wanderView?.view();
        return (
          view &&
          view.lon === lon &&
          view.lat === lat &&
          !window.__worldTime?.moving() &&
          window.__wanderView?.ready()
        );
      },
      [lon, lat],
      { timeout: 90_000 },
    );
  };
  // Exercise reduced-motion visits on the software renderer, full flights on the GPU.
  if (info.project.name === 'swiftshader') await page.emulateMedia({ reducedMotion: 'reduce' });
  const visit = layers.getByRole('button', { name: 'Visit California in 1847' });
  await visit.click();
  const names = page.locator('.ground-name:visible');
  await arrive(-121.63, 37.7);
  await expect(names).toHaveCount(5);
  const town = page.locator('.ground-name').filter({ hasText: /Yerba Buena|San Francisco/ });
  const note = page.getByRole('complementary', { name: 'California' });
  await expect(town).toHaveText('Yerba Buena');
  await expect(note).toContainText('29 January 1847');
  await expect(note).toContainText('The town takes its name from the cove.');
  await expect(town).toHaveClass(/is-selected/);
  const day = () => page.evaluate(() => window.__worldTime!.state().day);
  expect(await day()).toBe(dayFromIso('1847-01-29'));
  await render('Yerba Buena on 29 January');
  await page.keyboard.press('ArrowRight');
  await expect.poll(day, { timeout: 30_000 }).toBe(dayFromIso('1847-01-30'));
  await expect(town).toHaveText('San Francisco');
  await expect(note).toContainText('official records');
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
  await expect(note).toBeHidden();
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
  await layers.getByLabel('Petroleum assessment provinces').uncheck();
  await layers.getByLabel('Mineral deposits').uncheck();
  const oil = page.locator('.ground-oil');
  const amount = oil.locator('.oil-amount');
  const slider = oil.getByRole('slider', { name: 'Year of oil production' });
  const drops = page.locator('.oil-label');
  await expect(oil).toBeHidden();
  await layers.getByRole('button', { name: 'Visit the Persian Gulf in 1973' }).click();
  await expect(amount).toHaveText('293,000,000 t', { timeout: 60_000 });
  await arrive(52.2, 28.7);
  await expect(drops.filter({ hasText: 'Iran' })).toBeVisible();
  await render('Oil by country in 1973');
  await slider.fill('1952');
  await expect.poll(day, { timeout: 30_000 }).toBe(dayFromIso('1952-07-01'));
  await expect(amount).toHaveText('1,379,781 t');
  await slider.press('ArrowLeft');
  await expect(amount).toHaveText('17,400,000 t');
  await oil.getByRole('button', { name: 'Visit the North Sea in 1971' }).click();
  await expect(amount).toHaveText('357,000 Sm³', { timeout: 60_000 });
  await arrive(3.2, 55.1);
  await expect(drops).toHaveCount(1);
  await expect(drops).toContainText('Ekofisk');
  await render('Ekofisk in 1971');
  const previous = await page.evaluate(() => ({
    view: window.__wanderView!.view(),
    time: window.__worldTime!.state(),
  }));
  await layers.locator('summary').click();
  await visit.press('Enter');
  await expect(oil).toBeHidden();
  await arrive(-121.63, 37.7);
  const later = note.getByRole('button', { name: 'One day later, 30 January 1847' });
  await expect(later).toBeFocused({ timeout: 90_000 });
  await later.press('Enter');
  await expect(town).toHaveText('San Francisco');
  await note.getByRole('button', { name: 'One day earlier, 29 January 1847' }).click();
  await expect(town).toHaveText('Yerba Buena');
  await layers.locator('summary').click();
  await expect(layers.getByLabel('Oil production')).toBeChecked();
  await expect(layers.getByLabel('Settled land')).not.toBeChecked();
  await layers.locator('summary').click();
  await note.getByRole('button', { name: 'Back to Ekofisk · 1971' }).click();
  await expect(note).toBeHidden();
  await arrive(previous.view.lon, previous.view.lat);
  await expect(oil.getByRole('combobox')).toHaveValue('fields/43506');
  await expect(amount).toHaveText('357,000 Sm³');
  expect(await page.evaluate(() => window.__worldTime!.state())).toEqual(previous.time);
  const restored = await page.evaluate(() => window.__wanderView!.view());
  expect(restored.lon).toBeCloseTo(previous.view.lon);
  expect(restored.lat).toBeCloseTo(previous.view.lat);
  expect(restored.viewKm).toBeCloseTo(previous.view.viewKm);
  await page.evaluate((day) => window.__worldTime!.seek(day), dayFromIso('1970-07-01'));
  await expect(amount).toHaveText('No figure');
  await expect(drops).toHaveCount(0);
  await oil.getByRole('combobox').selectOption('countries/NOR');
  await expect(amount).toHaveText('0 t');
  await slider.fill('1971');
  await expect(amount).toHaveText('293,000 t');
  await oil.getByRole('button', { name: 'Close oil production' }).click();
  await expect(drops).toHaveCount(0);
  await expect(oil).toBeHidden();
  await layers.locator('summary').click();
  await expect(layers.getByLabel('Oil production')).not.toBeChecked();
  await layers.locator('summary').click();
  if (info.project.name === 'swiftshader')
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const story of ['tambora', 'magellan']) {
    await page.locator('.wu-chrome .wu-mark').click();
    await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 90_000 });
    await expect(layers).toBeHidden();
    await page.locator('.lobby-plaque[data-story="' + story + '"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone', { timeout: 90_000 });
    await layers.locator('summary').click();
    await expect(visit).toBeHidden();
    await expect(dimmer).toHaveValue('40');
    await expect(layers.getByLabel('Oil production')).toBeHidden();
    await layers.getByLabel('Settled land').check();
    await expect(date).toHaveText('Land-use estimate · 1500', { timeout: 90_000 });
    await layers.locator('summary').click();
  }
  expect(errors).toEqual([]);
});
