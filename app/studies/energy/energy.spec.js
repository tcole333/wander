/* global window, document, innerHeight */
import { test } from '../../e2e/idle';
import { expect } from '@playwright/test';
import { HISTORICAL } from '../../src/story/dates';
const dir = '../build/review/energy';
const base = 'http://127.0.0.1:5196/studies/energy/';
const errors = [];
async function setup(page, params = 'check') {
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('error', e.message.slice(0, 340));
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 180));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().slice(0, 126));
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '?' + params);
  await page.waitForTimeout(2450);
  await page.screenshot({ path: dir + '/loading.jpg', quality: 90 });
  await expect(page.locator('#prelude')).toHaveCount(0, { timeout: 30000 });
  await page.waitForFunction(() => window.__exploreEvents?.settled(), null, { timeout: 20000 });
}
async function shot(page, f) {
  await page.mouse.move(49, 137);
  await page.waitForTimeout(790);
  console.log(
    f,
    await page.locator('.ep-slip').getAttribute('data-key'),
    (await page.locator('.ep-named:visible').allTextContents()).join(','),
    await page
      .locator('.lf-stage')
      .evaluate((s) => [s.clientHeight, s.scrollHeight, s.scrollWidth, s.clientWidth]),
  );
  await page.screenshot({ path: dir + '/' + f + '.jpg', quality: 92 });
}
const state = (page) =>
  page.evaluate(() => [window.__worldTime.state(), window.__exploreView.goal()]);
async function fly(page, x, y, km, year) {
  await page.evaluate(
    ([lon, lat, k, t]) => {
      window.energyCheck.center(lon, lat, k);
      window.__worldTime.seek(t);
    },
    [x, y, km, HISTORICAL.day({ year, month: 11, day: 1 })],
  );
  await page.waitForTimeout(450);
}
test('A journal carried from Suez to the Cape to Caracas @gpu', async ({ page }) => {
  test.setTimeout(140000);
  await setup(page);
  const take = (s) => page.locator(s).first().click({ timeout: 4100 });
  const book = page.locator('.ep-paper');
  const at = (key) => expect(book).toHaveAttribute('data-entry', key);
  await shot(page, 'PickUp');
  const origin = await state(page);
  await take('.ep-pick');
  await shot(page, 'Suez');
  expect(await state(page)).toEqual(origin);
  await take('.ep-slip');
  await shot(page, 'Empty');
  await at('c3');
  await take('[data-to=c4]');
  await shot(page, 'Rotterdam');
  await at('c4');
  await take('.lf-back');
  await at('c3');
  await take('.lf-open-map');
  await expect(book).toBeHidden();
  await fly(page, 18.48, -34.36, 5800, 1965);
  await shot(page, 'Cape');
  await take('.ep-slip');
  await at('c2');
  await shot(page, 'Kharg');
  await take('.lf-back');
  await expect(book).toBeHidden();
  await fly(page, -66.9, 10.5, 5700, 1949);
  await shot(page, 'Caracas');
  await take('.ep-slip');
  await at('d1');
  await shot(page, 'Taxes');
  await take('[data-to=d2]');
  await at('d2');
  await shot(page, 'Dinner');
  await take('[data-to=d3]');
  await at('d3');
  await shot(page, 'Baghdad');
  await take('.lf-open-map');
  await fly(page, -52, -12, 6500, 1987);
  await shot(page, 'Brazil');
  await take('.ep-slip');
  await shot(page, 'Compare');
  await take('.lf-open-map');
  await fly(page, -143, -10, 3100, 1968);
  await shot(page, 'Pacific');
  await take('.ep-index');
  await shot(page, 'Contents');
  await take('[data-to=power]');
  await shot(page, 'North');
  await take('[data-to=tide]');
  await shot(page, 'Tide');
  await take('.lf-open-map');
  await fly(page, 139.78, 35.43, 4400, 1953);
  await shot(page, 'Japan');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, 'Phone');
  await take('.ep-slip');
  await shot(page, 'PhoneRead');
  await take('.lf-open-map');
  const end = await state(page);
  await take('.ep-put');
  await expect(page.locator('.ep-map')).toBeHidden();
  expect(await state(page)).toEqual(end);
  await expect(page.locator('.ep-pick')).toBeVisible();
  expect(errors).toEqual([]);
});
test('Free motion, a normal event and an empty year @gpu', async ({ page }) => {
  test.setTimeout(120000);
  await setup(page, 'check&carry&at=gulf');
  const slip = page.locator('.ep-slip'),
    paper = page.locator('.ep-paper');
  await expect(slip).toHaveAttribute('data-key', 'd4');
  const origin = await state(page);
  await page.mouse.move(608, 405);
  await page.mouse.down();
  await page.mouse.move(1170, 404, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(950);
  expect((await state(page))[1]).not.toEqual(origin[1]);
  await expect(page.locator('.ep-cover')).toBeVisible();
  await fly(page, 32.35, 30.55, 4000, 1956);
  await page.evaluate(() => window.__worldTime.zoom(0.3));
  await page.waitForTimeout(1300);
  await page.waitForFunction(() => window.__exploreEvents.settled());
  const seals = () =>
    page.evaluate(() =>
      window.__exploreEvents
        .placed()
        .filter(
          (m) =>
            m.alpha > 0.27 &&
            m.x > 36 &&
            m.x < 736 &&
            m.y > 136 &&
            m.y < innerHeight - 125 &&
            document.elementFromPoint(m.x, m.y)?.tagName === 'CANVAS',
        ),
    );
  console.log(
    'Suez pin',
    await page.evaluate(() =>
      window.__exploreEvents
        .placed()
        .map((m) => m.id)
        .slice(0, 20),
    ),
  );
  const suez = await page.evaluate(() =>
    window.__exploreEvents.placed().find((m) => m.id.split('/')[0] === 'Q49101'),
  );
  expect(suez).toBeDefined();
  {
    await page.mouse.click(suez.x, suez.y);
    await shot(page, 'EventNote');
    await expect(slip).toContainText('From this event');
    await slip.click();
    await expect(paper.locator('.ep-from')).toBeVisible();
    await page.locator('.lf-back').click();
    await page.evaluate(() => window.__exploreLabels.pin(null));
  }
  await page.locator('.ep-index').click();
  await page.locator('[data-to=power]').click();
  await fly(page, 2.65, 55.6, 1815, 1974);
  await page.evaluate(() => window.__worldTime.zoom(10));
  await page.waitForTimeout(1000);
  await page.waitForFunction(() => window.__exploreEvents.settled());
  const available = await seals();
  console.log(
    'seals',
    available.map((m) => m.id),
  );
  expect(available.length).toBeGreaterThan(0);
  const saved = await state(page);
  await page.mouse.click(available[0].x, available[0].y);
  await expect(page.locator('.fn-record')).toBeVisible({ timeout: 6000 });
  await shot(page, 'Detour');
  await page.locator('.fn-back').click();
  await expect(paper).toBeVisible();
  await expect(paper).toHaveAttribute('data-entry', 'power');
  expect(await state(page)).toEqual(saved);
  await page.locator('.lf-open-map').click();
  await fly(page, -143, -10, 3100, 1710);
  await expect(slip).toContainText('1932');
  await expect(page.locator('.ep-marker:visible')).toHaveCount(0);
  await fly(page, -52, -12, 6500, 1987);
  await expect(slip).toHaveAttribute('data-key', 'BRA-1987');
  const old = await state(page);
  await page.locator('[data-anchor=BRA]').click();
  await expect(paper).toHaveAttribute('data-entry', 'BRA-1987');
  expect(await state(page)).toEqual(old);
  await paper.locator('.lf-gloss').first().click();
  await expect(paper).toHaveAttribute('data-entry', 'BRA-1977');
  await page.keyboard.press('Alt+ArrowLeft');
  expect(await state(page)).toEqual(old);
  await page.setViewportSize({ width: 1160, height: 740 });
  await shot(page, 'Laptop');
  expect(errors).toEqual([]);
});
test('Start in Caracas and carry a question across the Atlantic @gpu', async ({ page }) => {
  test.setTimeout(98000);
  await setup(page, 'carry&at=caracas');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const slip = page.locator('.ep-slip'),
    paper = page.locator('.ep-paper'),
    globe = page.locator('.ep-map');
  await expect(slip).toHaveAttribute('data-key', 'd1');
  const home = await state(page);
  await slip.focus();
  await page.keyboard.press('Enter');
  await expect(paper).toHaveAttribute('data-entry', 'd1');
  expect(await state(page)).toEqual(home);
  await paper.locator('summary').click();
  await expect(paper.locator('details a').first()).toHaveAttribute('href', /^https:/);
  await paper.locator('[data-to=d2]').click();
  await page.waitForTimeout(4450);
  await expect(globe.locator('[data-anchor=d2]')).toBeVisible();
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(paper).toHaveAttribute('data-entry', 'd1');
  await expect(paper.locator('details')).toHaveAttribute('open', '');
  expect(await state(page)).toEqual(home);
  await page.locator('.lf-open-map').click();
  await page.evaluate(() => window.__worldTime.seek(0));
  await expect(slip).toContainText('1932');
  await page.locator('.ep-title').click();
  await expect(paper).toHaveAttribute('data-entry', 'd1');
  await expect(paper.locator('details')).toHaveAttribute('open', '');
  await page.locator('.lf-open-map').click();
  await page.locator('.ep-put').click();
  await expect(globe).toBeHidden();
  expect(errors).toEqual([]);
});
