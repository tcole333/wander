import { expect, type Page } from '@playwright/test';
import { dayFromIso } from '../src/story/dates';
import type {} from '../src/page/viewHook';
import type {} from '../src/explore/explore';
import { test } from './idle';
import { DATA_URL, PREVIEW_URL } from './servers';

async function settle(page: Page) {
  await page.waitForFunction(
    () =>
      window.__wanderView?.ready() &&
      !window.__worldTime?.moving() &&
      window.__exploreEvents?.settled(),
    null,
    { timeout: 90_000 },
  );
}

async function start(page: Page) {
  await page.goto(PREVIEW_URL + '/?hooks=1&data=' + DATA_URL.fixture + '&opening=Q48314');
  await expect(page.locator('#room')).toBeHidden({ timeout: 90_000 });
  await page.keyboard.press('Shift');
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 90_000 });
  await page.locator('.lobby-plaque[data-choice="explore"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone', { timeout: 90_000 });
  await settle(page);
}

test('Field notes turns pages independently of the globe and restores a visit @gpu', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await start(page);
  const book = page.locator('.fn-book');
  const title = book.getByRole('heading');
  const state = () =>
    page.evaluate(() => ({
      focus: window.__exploreLabels!.pinned(),
      time: window.__worldTime!.state(),
      goal: window.__exploreView!.goal(),
    }));
  const first = await state();
  await page.locator('.xl-read').click();
  await expect(title).toHaveText('The road to Waterloo');
  await expect(book.locator('.fn-vellum')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__exploreLabels!.inscriptions()))
    .toBeGreaterThan(0);
  await book.getByRole('button', { name: 'Wavre', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('The bridge at Wavre');
  expect(await state()).toEqual(first);
  await expect(book.locator('.fn-refs')).toContainText('The road to Waterloo');
  await book.locator('summary').click();
  await expect(book.locator('details a').first()).toHaveAttribute('href', /^https:/);
  await book.getByRole('button', { name: 'Show on globe' }).click();
  await expect.poll(async () => (await state()).focus, { timeout: 30_000 }).toBe('Q920107');
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(title).toHaveText('The road to Waterloo');
  expect(await state()).toEqual(first);
  await book.getByRole('button', { name: 'Contents' }).click();
  await book.getByRole('button', { name: 'Three columns of flame' }).click();
  await book.getByRole('button', { name: 'snow in June' }).click();
  await expect(title).toHaveText('Snow in June');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await book.getByRole('button', { name: 'Show on globe' }).click();
  await expect(book).toBeHidden();
  const cabot = await state();
  expect(cabot.goal.lon).toBeCloseTo(-72.2961);
  expect(cabot.focus).toBeNull();
  expect(cabot.time.day).not.toBe(first.time.day);
  await page.locator('.fn-tab').click();
  await expect(title).toHaveText('Snow in June');
  await book.locator('.fn-refs .fn-link').click();
  await expect(title).toHaveText('Three columns of flame');
  expect(await state()).toEqual(cabot);
  await book.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(title).toHaveText('Snow in June');
  await page.keyboard.press('Escape');
  await expect(book).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone');
});

test('the three North Sea readers share one globe and one clock @gpu', async ({ page }) => {
  test.setTimeout(210000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const state = () =>
    page.evaluate(() => ({
      view: window.__exploreView!.goal(),
      time: window.__worldTime!.state(),
      pin: window.__exploreLabels!.pinned(),
    }));
  const origin = await state();
  await page.locator('.fn-tab').click();
  const book = page.locator('.fn-book');
  await book.getByRole('button', { name: 'Contents' }).click();
  const entry = book.getByRole('button', { name: 'Open the separate shelf study' });
  await entry.click();
  const leaf = page.locator('.ns-page');
  const year = page.locator('.ns-year');
  const slider = page.locator('.ns-ruler input');
  await expect(leaf).toBeVisible({ timeout: 30000 });
  await expect(year).toHaveText('1997');
  await expect(page.locator('.ns-key')).toContainText('175.9');
  await expect.poll(async () => (await state()).view.lat).toBeCloseTo(60.32);
  const shelf = await state();
  await leaf.locator('[data-book=geography]').click();
  await expect(page.locator('.ns-key')).toContainText('4 of 33 fields');
  expect(await state()).toEqual(shelf);
  await leaf.locator('.ns-action').click();
  await expect(year).toHaveText('1993');
  await expect(page.locator('.ns-key')).toContainText('1 of 24 fields');
  await leaf.locator('[data-book=materials]').click();
  await expect(leaf.locator('.ns-caption')).toContainText('Draugen');
  await page.locator('.ns-views').getByText('Fields').click();
  const local = await state();
  // The fixture's coarsest North Sea tiles limit the close view to 1,920 km.
  expect(local.view.viewKm).toBeLessThan(shelf.view.viewKm);
  expect(local.view.lat).toBeCloseTo(64.08, 1);
  await leaf.locator('[data-book=energy]').click();
  expect(await state()).toEqual(local);
  await slider.press('End');
  await leaf.locator('.ns-action').click();
  await expect(page.locator('.ns-key')).toContainText('94.3 of 181.2');
  expect((await state()).view).toEqual(local.view);
  await leaf.locator('input').press('Home');
  await expect(year).toHaveText('1971');
  expect((await state()).time.day).toBeLessThan(shelf.time.day);
  await page.locator('.ns-views').getByText('Globe').click();
  expect((await state()).view.viewKm).toBeGreaterThan(10000);
  await leaf.locator('.ns-refs').click();
  await expect(leaf.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(leaf.locator('dialog')).toBeHidden();
  await expect(leaf).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(entry).toBeVisible();
  await settle(page);
  expect(await state()).toEqual(origin);
  await entry.click();
  await expect(year).toHaveText('1997');
  await leaf.locator('.ns-close').click();
  await expect(entry).toBeVisible();
  expect(errors).toEqual([]);
});

test('Ekofisk and its deck in Rotterdam can be read or visited from either shore @gpu', async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const book = page.locator('.fn-book');
  const oil = page.locator('.ground-oil');
  const layers = page.locator('.ground-panel');
  const read = book.locator('.fn-prose .fn-link');
  const show = book.getByRole('button', { name: 'Show on globe' });
  const back = book.getByRole('button', { name: 'Back', exact: true });
  const state = () =>
    page.evaluate(() => ({
      view: window.__exploreView!.goal(),
      time: window.__worldTime!.state(),
      pin: window.__exploreLabels!.pinned(),
    }));
  const mark = page.locator('.oil-label.is-selected');
  await layers.locator('summary').click();
  await layers.getByRole('button', { name: 'Visit the North Sea in 1971' }).click();
  await expect(mark).toContainText('357,000 Sm³', { timeout: 30000 });
  await settle(page);
  await expect(book).toBeHidden();
  const startAt = await state();
  await oil.locator('.oil-read').click();
  const material = book.locator('[data-book=materials]');
  const energy = book.locator('[data-book=energy]');
  await expect(energy).toHaveAttribute('aria-pressed', 'true');
  await expect(book.locator('.fn-result')).toContainText('357,000 Sm³');
  await book.locator('[data-book=geography]').click();
  await expect(mark).toContainText('56.54° N');
  await material.click();
  await expect(mark).toContainText('Gulftide');
  expect(await state()).toEqual(startAt);
  const slider = book.getByRole('slider');
  await slider.press('ArrowRight');
  await expect(book.locator('.fn-result')).toContainText('1972');
  await expect(mark).toContainText('under construction');
  await slider.press('End');
  await expect(mark).toContainText('first oil 1974');
  expect((await state()).time.day).toBe(dayFromIso('1974-07-01'));
  // The world clock can also drive the notebook in reverse.
  await page.evaluate((day) => window.__worldTime!.seek(day), dayFromIso('1973-03-15'));
  await expect(slider).toHaveValue('1973');
  await expect(mark).toContainText('under construction');
  await slider.press('ArrowRight');
  await energy.click();
  await expect(book.locator('.fn-result')).toContainText('2,014,000 Sm³');
  await material.click();
  await page.evaluate(() =>
    window.__wanderView!.go({
      ...window.__exploreView!.goal(),
      lon: 3.8,
      lat: 56.1,
      viewKm: 2540,
      heading: 8,
    }),
  );
  await settle(page);
  const origin = await state();
  await read.focus();
  const scroll = book.locator('.fn-scroll');
  const passage = await scroll.evaluate((el) => {
    el.scrollTop = 100;
    return el.scrollTop;
  });
  expect(passage).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(book.getByRole('heading')).toHaveText('The missing deck');
  expect(await state()).toEqual(origin);
  await show.click();
  await expect.poll(async () => (await state()).view.lon).toBeCloseTo(4.48);
  expect((await state()).time.day).toBe(dayFromIso('1973-07-01'));
  await back.click();
  await expect(material).toHaveAttribute('aria-pressed', 'true');
  await expect(mark).toContainText('first oil 1974');
  expect(await state()).toEqual(origin);
  expect(await scroll.evaluate((el) => el.scrollTop)).toBe(passage);
  await book.locator('.fn-close').click();
  await expect(oil.getByRole('combobox')).toHaveValue('fields/43506');
  expect(await state()).toEqual(origin);
  await oil.locator('.oil-close').click();

  await layers.locator('summary').click();
  await layers.getByRole('button', { name: 'Visit Rotterdam in 1973' }).click();
  await expect.poll(async () => (await state()).view.lon).toBeCloseTo(4.48);
  await expect(book).toBeHidden();
  const port = await state();
  await page.locator('.fn-tab').click();
  await expect(book.getByRole('heading')).toHaveText('The missing deck');
  await read.click();
  await expect(book.getByRole('heading')).toHaveText('First oil at Ekofisk');
  expect(await state()).toEqual(port);
  await show.click();
  await expect(slider).toHaveValue('1973');
  expect((await state()).view.lon).toBeCloseTo(3.21854);
  await back.click();
  await expect(book.getByRole('heading')).toHaveText('The missing deck');
  expect(await state()).toEqual(port);
  await book.locator('.fn-close').click();
  await expect(oil).toBeHidden();
  expect(errors).toEqual([]);
});

// In the fixture the North Sea has no index events in 1974. Rewind the same
// view to the Low Countries in 1815, where two unauthored marks are in reach.
test('Materials yields to a pin even when the book was shut to reach it @gpu', async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1040, height: 704 });
  await start(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const book = page.locator('.fn-book');
  const title = book.getByRole('heading');
  const materials = book.locator('[data-book=materials]');
  const state = () =>
    page.evaluate(() => ({
      view: window.__exploreView!.goal(),
      time: window.__worldTime!.state(),
    }));
  const pin = () => page.evaluate(() => window.__exploreLabels!.pinned());
  const point = async (qid: string) => {
    const mark = await page.waitForFunction(
      (id) => window.__exploreEvents!.placed().find((m) => m.id === id && m.alpha > 0.3),
      qid,
    );
    return (await mark.jsonValue())!;
  };
  await page.locator('.ground-panel summary').click();
  await page.getByRole('button', { name: 'Visit the North Sea in 1971' }).click();
  await page.locator('.oil-read').click({ timeout: 30000 });
  await materials.click();
  await book.getByRole('slider').press('End');
  await settle(page);
  const field = await state();
  // At shelf scale the deck is about 60 CSS pixels above the caption.
  // Click its own geometry, away from both the text and the former drop.
  const label = page.locator('.oil-label.is-selected');
  await book.locator('.fn-close').click();
  await settle(page);
  await expect(label).toHaveAccessibleName(/Ekofisk.*first oil 1974.*Open field notes/);
  await expect(label).toHaveClass(/is-cast/);
  const box = (await label.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y - 60);
  await expect(book).toBeVisible();
  await book.getByRole('slider').press('ArrowLeft');
  await expect(label).toContainText('under construction');
  await expect(label).not.toHaveClass(/is-cast/);
  await book.locator('.fn-close').click();
  await settle(page);
  await page.mouse.click(box.x + box.width / 2, box.y - 60);
  await expect(book).toBeHidden();
  await label.press('Enter');
  await expect(materials).toHaveAttribute('aria-pressed', 'true');
  await book.getByRole('slider').press('End');
  await expect(label).toContainText('first oil 1974');
  await book.locator('.fn-contents').click();
  await book.getByRole('button', { name: 'Oil in the North Sea' }).click();
  await expect(materials).toHaveAttribute('aria-pressed', 'true');
  expect(await state()).toEqual(field);
  await book.locator('.fn-contents').click();
  await book.getByRole('button', { name: 'The road to Waterloo' }).click();
  await expect(title).toHaveText('The road to Waterloo');
  expect(await state()).toEqual(field);
  await book.locator('.fn-back').click();
  await book.locator('.fn-back').click();
  await page.evaluate((day) => {
    window.__worldTime!.seek(day);
    window.__wanderView!.go({ ...window.__exploreView!.goal(), lat: 51 });
  }, dayFromIso('1815-06-18'));
  await settle(page);
  const original = await state();
  const ghent = await point('Q1324198');
  await page.mouse.move(ghent.x, ghent.y);
  await expect(page.locator('.xl-plate:not(.is-pinned).is-shown')).toContainText('Treaty of Ghent');
  await expect(title).toHaveText('First oil at Ekofisk');
  await page.mouse.dblclick(ghent.x, ghent.y);
  await expect(title).toHaveText('Treaty of Ghent');
  await expect(book.locator('.fn-record a')).toHaveAttribute('href', /Q1324198$/);
  await expect(page.locator('.xl-plate.is-pinned.is-shown')).toHaveCount(0);
  expect(await state()).toEqual(original);
  await book.locator('.fn-back').click();
  await expect(materials).toHaveAttribute('aria-pressed', 'true');
  expect(await pin()).toBeNull();
  await book.locator('.fn-close').click();
  await settle(page);
  const campaign = await point('Q18643473');
  await page.mouse.click(campaign.x, campaign.y);
  await expect.poll(pin).toBe('Q18643473');
  await expect(book).toBeHidden();
  await page.locator('.fn-tab').click();
  await expect(title).toHaveText('Waterloo Campaign');
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(materials).toHaveAttribute('aria-pressed', 'true');
  expect(await pin()).toBeNull();
  expect(await state()).toEqual(original);
});
