import { expect } from '@playwright/test';
import { test } from './idle';
import { DATA_URL, PREVIEW_URL } from './servers';

test('the guide keeps a drawing on the page when a print fails to load @gpu', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(PREVIEW_URL + '/?data=' + DATA_URL.fixture + '&opening=Q48314');
  await expect(page.locator('#room')).toBeHidden({ timeout: 90_000 });
  await page.keyboard.press('Shift');
  await page.locator('.lobby-plaque[data-choice="explore"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'gone', { timeout: 90_000 });
  const layers = page.locator('.ground-panel');
  await layers.locator('summary').click();
  await layers.getByRole('button', { name: 'Visit the North Sea in 1971' }).click();
  await page.locator('.oil-read').click({ timeout: 30_000 });
  const leaf = page.locator('.fn-field');
  const print = (name: string) => leaf.locator('img[src*="' + name + '"]');
  await expect(print('energy')).toBeVisible();
  let attempts = 0;
  await page.route('**/materials-*.svg', (route) =>
    ++attempts === 1 ? route.abort() : route.continue(),
  );
  await leaf.locator('[data-book=materials]').click();
  await expect(print('materials')).toBeVisible();
  await expect(print('materials')).not.toHaveJSProperty('naturalWidth', 0);
  expect(attempts).toBe(2);

  // A longer outage should leave the pen drawing from Contents.
  let failures = 0;
  await page.route('**/geography-*.svg', (route) => {
    failures++;
    return route.abort();
  });
  await leaf.locator('[data-book=geography]').click();
  await expect.poll(() => failures).toBe(2);
  await expect(leaf.locator('.fn-art svg')).toBeVisible();
  await expect(leaf.locator('.fn-art img')).toHaveCount(0);
  await leaf.locator('[data-book=materials]').click();
  await expect(print('materials')).toBeVisible();
});
