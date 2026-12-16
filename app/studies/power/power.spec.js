/* global window,document */
import { test } from '../../e2e/idle';
import { expect } from '@playwright/test';
import { HISTORICAL } from '../../src/story/dates';
const dir = '../build/review/power',
  base = 'http://127.0.0.1:5196/energy/';
async function load(page, query = '') {
  const errors = [];
  page.on('pageerror', (e) => {
    if (errors.length < 3) console.log('error', e.message.slice(0, 230));
    errors.push(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 230));
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '?data=global&check&' + query);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: dir + '/loading.jpg', quality: 90 });
  await expect(page.locator('#prelude')).toHaveCount(0, { timeout: 22500 });
  await page.waitForFunction(() => window.__exploreEvents?.settled(), null, { timeout: 20000 });
  console.log('Range', await page.evaluate(() => window.energyCheck.limits()));
  return errors;
}
const sample = (page) =>
  page.evaluate(() => [window.__worldTime.state(), window.__exploreView.goal()]);
async function shot(page, name) {
  await page.mouse.move(15, 35);
  await page.waitForTimeout(920);
  console.log(
    name,
    await page.evaluate(() => [
      window.energyCheck.current().viewKm,
      document.querySelector('.wu-explore').dataset.scale,
      document.querySelector('.ep-slip').dataset.key,
      document.querySelectorAll('.ps-map button:not([hidden])').length,
      window.__exploreEvents.placed().length,
    ]),
    (await page.locator('.ep-named:visible,.lf-bead:visible').allTextContents()).join(','),
  );
  await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 });
}
async function when(page, y) {
  await page.evaluate(
    (t) => window.__worldTime.seek(t),
    HISTORICAL.day({ year: y, month: 11, day: 1 }),
  );
  await page.waitForTimeout(410);
}
async function turn(page, x, y, w, t) {
  await page.evaluate(([a, b, c]) => window.energyCheck.center(a, b, c), [x, y, w]);
  await when(page, t);
}
const zoom = (page, z) => page.locator('[data-zoom=' + z + ']').click({ timeout: 4800 });
test('One place at five scales @gpu', async ({ page }) => {
  test.setTimeout(130000);
  const errors = await load(page);
  const home = await sample(page);
  await shot(page, 'World');
  const worldMarks = await page.locator('.ps-map button:visible').count();
  expect(worldMarks).toBeGreaterThan(1);
  expect(worldMarks).toBeLessThanOrEqual(10);
  await expect(page.locator('.ps-map .ep-named:visible').filter({ hasText: 'Norway' })).toHaveCount(
    1,
  );
  await expect(
    page.locator('.ps-map .ep-named:visible').filter({ hasText: 'United Kingdom' }),
  ).toHaveCount(1);
  for (const s of ['region', 'routes', 'fields', 'site']) {
    await zoom(page, s);
    await shot(page, s[0].toUpperCase() + s.slice(1));
    const now = await sample(page);
    expect(now[0]).toEqual(home[0]);
    expect(now[1].lon).toBeCloseTo(home[1].lon, 4);
    expect(now[1].lat).toBeCloseTo(home[1].lat, 4);
  }
  await when(page, 1971);
  await shot(page, 'First');
  await when(page, 1974);
  await shot(page, 'Platform');
  await when(page, 1982);
  await zoom(page, 'routes');
  await when(page, 1975);
  await shot(page, 'Oil');
  await when(page, 1977);
  await shot(page, 'Gas');
  await turn(page, 32.35, 30.55, 1720, 1967);
  await shot(page, 'Suez');
  await turn(page, 48, 28, 5500, 1973);
  await shot(page, 'Gulf');
  await turn(page, -50, -12, 4400, 1987);
  await shot(page, 'Brazil');
  await turn(page, -143, -10, 2010, 1544);
  await shot(page, 'Quiet');
  expect(errors).toEqual([]);
});
test('The margin changes with scale and date. Fold and put away @gpu', async ({ page }) => {
  test.setTimeout(135000);
  const errors = await load(page, 'zoom=routes&plain');
  const take = (s) => page.locator(s).first().click({ timeout: 5400 });
  const book = page.locator('.ep-paper');
  const map = page.locator('.ps-map');
  const slip = page.locator('.ep-slip');
  const before = await sample(page);
  const native = () =>
    page.evaluate(() => [...document.querySelectorAll('.ground-row input')].map((i) => i.checked));
  const origLayers = await native();
  await take('.ep-pick');
  await expect(page.locator('.lf-thread')).toHaveCount(3);
  expect(await sample(page)).toEqual(before);
  await zoom(page, 'fields');
  await expect(slip).toHaveAttribute('data-key', 'well-43548-1982');
  await take('.ep-slip');
  await expect(book).toHaveAttribute('data-entry', 'well-43548-1982');
  await shot(page, 'Rights');
  await book.locator('[data-to=clause]').click();
  await expect(book).toHaveAttribute('data-entry', 'clause');
  await shot(page, 'Clause');
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(book).toHaveAttribute('data-entry', 'well-43548-1982');
  await take('.lf-open-map');
  await zoom(page, 'site');
  await expect(slip).toHaveAttribute('data-key', 'well-43506-1982-site');
  await take('.ep-slip');
  await shot(page, 'Structure');
  await take('[data-to=well-43506-1971-site]');
  await expect(map.locator('.ps-cast:visible')).toHaveCount(0);
  await shot(page, 'Gulftide');
  await take('[data-to=well-43506-1974-site]');
  await expect(map.locator('.ps-cast:visible')).toHaveCount(1);
  await take('.lf-open-map');
  const pos = await sample(page);
  await take('.ep-put');
  await expect(page.locator('.ps-key')).toBeHidden();
  expect(await native()).toEqual(origLayers);
  expect(await sample(page)).toEqual(pos);
  await take('.ep-pick');
  await turn(page, 3.21854, 56.54031, 2200, 1982);
  await page.setViewportSize({ width: 1160, height: 740 });
  await shot(page, 'Laptop');
  const blocked = await page.evaluate(() => {
    const panels = Array.from(document.querySelectorAll('.ep-dock, .ps-key'), (e) =>
      e.getBoundingClientRect(),
    );
    return [...document.querySelectorAll('.lf-bead:not([hidden]) .lf-caption-name')]
      .filter((e) => {
        const rect = e.getBoundingClientRect();
        return (
          rect.width &&
          panels.some(
            (p) =>
              p.left < rect.right &&
              p.right > rect.left &&
              p.top < rect.bottom &&
              p.bottom > rect.top,
          )
        );
      })
      .map((e) => e.textContent);
  });
  expect(blocked).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const s of ['world', 'region', 'routes', 'fields', 'site']) {
    await zoom(page, s);
    await shot(page, 'Phone-' + s);
    if (s === 'fields') {
      await expect(
        page.locator('.ps-map .ep-named:visible').filter({ hasText: 'Valhall' }),
      ).toHaveCount(1);
      await expect(
        page.locator('.ps-map .ep-named:visible').filter({ hasText: 'Ekofisk' }),
      ).toHaveCount(1);
    }
  }
  expect(errors).toEqual([]);
});
test('Normal zoom, event access and the same view on return @gpu', async ({ page }) => {
  test.setTimeout(125000);
  const errors = await load(page, 'zoom=world');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const paper = page.locator('.ep-paper');
  const controls = page.locator('.ps-key');
  await expect(page.locator('.ep-slip')).toHaveAttribute('data-key', 'NOR-1982-GBR');
  const home = await sample(page);
  await page.locator('.ep-slip').click();
  await expect(paper).toHaveAttribute('data-entry', 'NOR-1982');
  await shot(page, 'Comparison');
  await expect(paper).toContainText('Two shores of the North Sea');
  await expect(page.locator('.ep-slip')).toBeHidden();
  await page.locator('.lf-back').click();
  expect(await sample(page)).toEqual(home);
  await zoom(page, 'region');
  await expect(page.locator('[data-zoom=region]')).toHaveAttribute('aria-pressed', 'true', {
    timeout: 6000,
  });
  await page.waitForTimeout(950);
  await page.mouse.move(702, 410);
  await page.mouse.wheel(0, -800);
  await page.waitForTimeout(1800);
  console.log('wheel', await page.evaluate(() => window.energyCheck.current()));
  expect((await sample(page))[1].viewKm).toBeLessThan(5580);
  await turn(page, 32.35, 30.55, 4000, 1956);
  await page.evaluate(() => window.__worldTime.zoom(0.3));
  await page.waitForTimeout(900);
  await page.waitForFunction(() => window.__exploreEvents.settled());
  const marked = () =>
    page.evaluate(() =>
      window.__exploreEvents
        .placed()
        .filter((p) => p.alpha > 0.25 && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS'),
    );
  const picked = await marked();
  console.log(
    'picked',
    picked.map((m) => m.id),
  );
  const event = picked.find((m) => m.id.split('/')[0] === 'Q49101');
  expect(event).toBeDefined();
  await page.mouse.click(event.x, event.y);
  await expect(page.locator('.ep-slip')).toContainText('From this event');
  await shot(page, 'Pin');
  await controls.locator('.ps-events').click();
  await page.waitForTimeout(550);
  const full = await marked();
  console.log(
    'all',
    full.map((p) => p.id),
  );
  expect(full.length).toBeGreaterThan(picked.length);
  const outside = full.find(
    (p) =>
      !picked.some((m) => m.id.split('/')[0] === p.id.split('/')[0]) &&
      p.x > 90 &&
      p.x < 1240 &&
      p.y > 130 &&
      p.y < 680,
  );
  expect(outside).toBeDefined();
  await page.mouse.click(outside.x, outside.y);
  await expect
    .poll(() => page.evaluate(() => window.__exploreLabels.pinned()))
    .toBe(outside.id.split('/')[0]);
  await controls.locator('.ps-events').click();
  await expect
    .poll(() => page.evaluate(() => window.__exploreLabels.pinned()))
    .toBe(outside.id.split('/')[0]);
  await page.evaluate(() => window.__exploreLabels.pin(null));
  await turn(page, 3.21854, 56.54031, 2200, 1982);
  await expect(page.locator('.lf-thread')).toHaveCount(3);
  await when(page, 1975);
  await expect(page.locator('.lf-thread')).toHaveCount(1);
  await when(page, 1973);
  await expect(page.locator('.lf-thread')).toHaveCount(0);
  await when(page, 1977);
  await expect(page.locator('.lf-thread')).toHaveCount(2);
  await when(page, 1982);
  await zoom(page, 'site');
  await expect(page.locator('.ps-cast:visible')).toHaveCount(1, { timeout: 9500 });
  await page.waitForTimeout(1500);
  await page.locator('.ps-cast:visible').focus();
  await page.keyboard.press('Enter');
  await expect(paper).toHaveAttribute('data-entry', 'well-43506-1982-site');
  await page.locator('.lf-open-map').click();
  await page.locator('.ep-put').click();
  await expect(page.locator('.ps-key')).toBeHidden();
  await expect(page.locator('.lf-ink')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Direct links open the journal on the intended place and scale @gpu', async ({ page }) => {
  test.setTimeout(128000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [query, scale, key] of [
    ['', 'world', 'NOR-1982-GBR'],
    ['?zoom=routes', 'routes', 'valhall'],
    ['?zoom=fields', 'fields', 'well-43548-1982'],
    ['?zoom=site', 'site', 'well-43506-1982-site'],
    ['?at=gulf&zoom=region', 'region', 'd4'],
    ['?at=suez&zoom=routes', 'routes', 'c3'],
    ['?at=brazil&zoom=region', 'region', 'BRA-1987'],
    ['?at=pacific&zoom=routes', 'routes', ''],
  ]) {
    await page.goto(base + '?data=global&' + query.slice(1));
    await expect(page.locator('#prelude')).toHaveCount(0, { timeout: 22500 });
    await expect(page.locator('.ps-key [data-zoom=' + scale + ']')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.ep-slip')).toHaveAttribute('data-key', key, { timeout: 4000 });
    console.log('Opened', query, scale, key);
    if (!query) {
      await page.locator('.ep-slip').click();
      await page.locator('[data-to=power]').first().click();
      await expect(page.locator('.ep-paper')).toHaveAttribute('data-entry', 'power');
    }
    if (query === '?zoom=fields') {
      await page.locator('.ep-slip').click();
      await page.locator('[data-to=clause]').first().click();
      await expect(page.locator('.ep-paper')).toHaveAttribute('data-entry', 'clause');
    }
  }
  expect(errors).toEqual([]);
});
