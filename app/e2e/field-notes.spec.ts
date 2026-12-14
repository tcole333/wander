import { expect, type Page } from '@playwright/test';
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
  const entry = book.getByRole('button', { name: 'Oil in the North Sea' });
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
