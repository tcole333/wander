/* global window, document, innerHeight */
import { test } from '../../e2e/idle';
import { expect } from '@playwright/test';
import { HISTORICAL } from '../../src/story/dates';
const dir = '../build/review/landfall';
test('Expert margins on the live globe @gpu', async ({ page }) => {
  test.setTimeout(175000);
  const errors = [];
  page.on('pageerror', (e) => {
    console.log('ERROR', e.message.slice(0, 300));
    errors.push(e.message);
  });
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 220));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(0, 100));
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:5196/studies/landfall/');
  const book = page.locator('.lf-journal');
  const shot = async (file) => {
    await page.mouse.move(58, 140);
    await page.waitForTimeout(665);
    await page.screenshot({ path: dir + '/' + file + '.jpg', quality: 93 });
    console.log(
      file,
      await page
        .locator('.lf-stage')
        .evaluate((s) => [s.clientHeight, s.scrollHeight, s.scrollWidth, s.clientWidth]),
      await page.locator('.lf-bead:visible').allTextContents(),
    );
  };
  await page.waitForTimeout(4200);
  await page.screenshot({ path: dir + '/loading.jpg', quality: 91 });
  await expect(book).toBeVisible({ timeout: 20000 });
  await page.waitForFunction(() => window.__exploreEvents?.settled(), null, { timeout: 25000 });
  const state = () =>
    page.evaluate(() => [window.__worldTime.state(), window.__exploreView.goal()]);
  const entry = async (s) => expect(book).toHaveAttribute('data-entry', s);
  const go = async (x) => {
    await book.locator('[data-to=' + x + ']').click();
    await entry(x);
  };
  const back = async () => book.locator('.lf-back').click();
  const lens = async (r) => book.locator('[data-book=' + r + ']').click();
  await entry('power');
  await shot('Opening');
  const start = await state();
  await book.locator('[data-to=tide]').focus();
  expect(await state()).toEqual(start);
  await page.keyboard.press('Enter');
  await entry('tide');
  await shot('America');
  await go('rail');
  await shot('Rail');
  await back();
  await back();
  await entry('power');
  expect(await state()).toEqual(start);
  await go('valhall');
  await shot('Neighbour');
  await go('clause');
  await shot('Terms');
  await go('spare');
  await shot('Spare');
  await back();
  await back();
  await back();
  await lens('geography');
  expect(await state()).toEqual(start);
  await shot('Geography');
  await go('depth');
  await shot('Soundings');
  await go('cross');
  await shot('Crossing');
  await back();
  await back();
  await lens('materials');
  expect(await state()).toEqual(start);
  await shot('Materials');
  await go('tow');
  await shot('Tow');
  await go('clearance');
  await shot('Metres');
  await back();
  await back();
  await lens('energy');
  await entry('power');

  const turnYear = async (year) => {
    await page.evaluate(
      (d) => window.__worldTime.seek(d),
      HISTORICAL.day({ year, month: 11, day: 1 }),
    );
    await page.waitForTimeout(330);
  };
  await turnYear(1973);
  await expect(page.locator('.lf-thread')).toHaveCount(0);
  await turnYear(1975);
  await expect(page.locator('.lf-thread')).toHaveCount(1);
  await turnYear(1977);
  await expect(page.locator('.lf-thread')).toHaveCount(2);
  await turnYear(1982);
  await expect(page.locator('[data-point=va]')).toBeVisible();
  await page.locator('[data-point=va]').click();
  await entry('valhall');
  await page.keyboard.press('Alt+ArrowLeft');
  await entry('power');
  await turnYear(1977);
  await book.locator('.lf-open-map').click();
  await expect(book).toBeHidden();
  await expect(page.locator('.lf-ink')).toBeVisible();
  await page.locator('.fn-tab').click();
  await expect(book).toBeVisible();
  await book.locator('.lf-x').click();
  await expect(page.locator('.lf-ink')).toBeHidden();
  await page.locator('.fn-tab').click();
  await expect(book).toBeVisible();
  await book.locator('.lf-info').click();
  await expect(page.locator('.lf-catalogue')).toBeVisible();
  await page.locator('.lf-catalogue').click();
  await expect(book).toBeVisible();
  await lens('materials');
  await turnYear(1974);
  await page.evaluate(() => window.__worldTime.zoom(3));
  await page.waitForTimeout(850);
  await page.waitForFunction(() => window.__exploreEvents?.settled(), null, { timeout: 25000 });
  const marks = await page.evaluate(() => {
    const left = document.querySelector('.fn-book').getBoundingClientRect().left;
    return window.__exploreEvents
      .placed()
      .filter(
        (m) =>
          m.alpha > 0.27 &&
          m.x > 36 &&
          m.x < left - 35 &&
          m.y > 136 &&
          m.y < innerHeight - 125 &&
          document.elementFromPoint(m.x, m.y)?.tagName === 'CANVAS',
      );
  });
  console.log(
    'Ordinary marks',
    marks.length,
    marks.map((m) => m.id),
  );
  expect(marks.length).toBeGreaterThan(0);
  const [first] = marks;
  const save = await state();
  await page.mouse.click(first.x, first.y);
  await expect(page.locator('.fn-record')).toBeVisible({ timeout: 6000 });
  await shot('Detour');
  await page.locator('.fn-back').click();
  await expect(book).toBeVisible();
  await entry('concrete');
  expect(await state()).toEqual(save);
  await page.evaluate(() => window.__worldTime.zoom(1 / 3));
  await turnYear(1977);
  await lens('energy');
  await page.setViewportSize({ width: 1160, height: 740 });
  await shot('Laptop');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('Narrow');
  await book.locator('[data-to=valhall]').click();
  await expect(book).toBeHidden();
  await shot('NarrowMap');
  await page.locator('.fn-tab').click();
  await entry('valhall');
  await shot('NarrowRead');
  expect(errors).toEqual([]);
});

test('Unassisted motion, sources, readers and the return @gpu', async ({ page }) => {
  test.setTimeout(115000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://127.0.0.1:5196/studies/landfall/');
  const book = page.locator('.lf-journal');
  await expect(book).toBeVisible({ timeout: 35000 });
  await page.waitForFunction(() => window.__exploreEvents?.settled(), null, { timeout: 25000 });
  const state = () =>
    page.evaluate(() => [window.__worldTime.state(), window.__exploreView.goal()]);
  const origin = await state();
  await book.locator('summary').click();
  await expect(book.locator('details a').first()).toHaveAttribute('href', /^https:/);
  await book.locator('[data-to=tide]').click();
  await page.waitForTimeout(4550);
  await expect(page.locator('[data-point=wi]')).toBeVisible();
  const us = await state();
  for (const r of ['materials', 'geography', 'energy']) {
    await book.locator('[data-book=' + r + ']').click();
    await expect(book.locator('.lf-kicker')).toContainText('Pennsylvania');
    expect(await state()).toEqual(us);
    await book.locator('.lf-back').click();
    if (r === 'energy') break;
  }
  await expect(book).toHaveAttribute('data-entry', 'power');
  await expect(book.locator('details')).toHaveAttribute('open', '');
  expect(await state()).toEqual(origin);
  expect(errors).toEqual([]);
});
