import { test } from '../../e2e/idle';
import { expect } from '@playwright/test';
import { DATA_URL, PREVIEW_URL } from '../../e2e/servers';
const folder = '../build/review/release/';
const data = '?data=' + DATA_URL.fixture;
async function shot(page, name) {
  await page.mouse.move(10, 10);
  await page.waitForTimeout(720);
  await page.screenshot({ path: folder + name + '.jpg', quality: 92 });
}
test('the production entry and the full North Sea sequence @gpu', async ({ page }) => {
  test.setTimeout(160000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  page.on('request', (r) => {
    if (
      ![DATA_URL.fixture, PREVIEW_URL].includes(new URL(r.url()).origin) &&
      /^https?:/.test(r.url())
    )
      errors.push(r.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(PREVIEW_URL + '/' + data);
  await expect(page.locator('#room')).toBeHidden({ timeout: 80000 });
  await page.keyboard.press('Shift');
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 60000 });
  const link = page.getByRole('link', { name: 'Energy & Power', exact: true });
  const path = '/energy/?data=' + encodeURIComponent(DATA_URL.fixture);
  await expect(link).toHaveAttribute('href', path);
  await shot(page, 'lobby');
  await page.setViewportSize({ width: 1024, height: 700 });
  await shot(page, 'laptop');
  await page.locator('[data-story=tambora]').first().click();
  await expect(page.locator('.wu-story .wu-article-link')).toBeVisible({ timeout: 50000 });
  await page.locator('.wu-story .wu-read').click();
  await expect(page.locator('.wu-story .wu-figure')).toBeVisible();
  await shot(page, 'card');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.wu-mark').click();
  await expect(page.locator('body')).toHaveAttribute('data-lobby', 'idle', { timeout: 60000 });
  await link.click();
  await expect(page).toHaveURL(PREVIEW_URL + path);
  await expect(page.locator('#prelude')).toHaveCount(0, { timeout: 90000 });
  for (const [scale, key] of [
    ['world', 'NOR-1982-GBR'],
    ['region', 'power'],
    ['routes', 'valhall'],
    ['fields', 'well-43548-1982'],
    ['site', 'well-43506-1982-site'],
  ]) {
    await page.locator('[data-zoom=' + scale + ']').click();
    await expect(page.locator('.ep-slip')).toHaveAttribute('data-key', key, { timeout: 12000 });
    await shot(page, scale);
  }
  await page.locator('.ep-slip').click();
  await expect(page.locator('.ps-cast:visible')).toHaveCount(1);
  await page.locator('[data-to=well-43506-1971-site]').first().click();
  await expect(page.locator('.ps-cast:visible')).toHaveCount(0);
  await page.locator('.lf-open-map').click();
  await page.locator('.ep-put').click();
  await expect(page.locator('.ps-key')).toBeHidden();
  await page.locator('.wu-mark').click();
  await expect(page).toHaveURL(PREVIEW_URL + '/?data=' + encodeURIComponent(DATA_URL.fixture), {
    timeout: 30000,
  });
  expect(errors).toEqual([]);
});
