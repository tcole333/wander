import { expect } from '@playwright/test';
import { test } from './idle';
import { DATA_URL, PREVIEW_URL } from './servers';

test('Energy & Power on the shipped page keeps its place while the subject changes @gpu', async ({
  page,
}) => {
  test.setTimeout(200000);
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes(':8793/')) failures.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(PREVIEW_URL + '/energy/?data=' + DATA_URL.fixture);
  await expect(page.locator('#prelude')).toHaveCount(0, { timeout: 90000 });
  const note = page.locator('.ep-slip');
  await expect(note).toHaveAttribute('data-key', 'NOR-1982-GBR', { timeout: 15000 });
  const first = await page.evaluate(() => window.__exploreView!.goal());
  // The fixture stops at 1,920 km here. The global release test covers the two closer scales.
  for (const [name, key] of [
    ['region', 'power'],
    ['routes', 'valhall'],
  ] as const) {
    await page.locator('[data-zoom=' + name + ']').click();
    await expect(note).toHaveAttribute('data-key', key, { timeout: 10000 });
    const view = await page.evaluate(() => window.__exploreView!.goal());
    expect(view.lat).toBeCloseTo(first.lat, 4);
    expect(view.lon).toBeCloseTo(first.lon, 4);
  }
  await note.click();
  await expect(page.locator('.ep-paper')).toHaveAttribute('data-entry', 'valhall');
  await page.locator('[data-to=clause]').first().click();
  await expect(page.locator('.ep-paper')).toHaveAttribute('data-entry', 'clause');
  await expect(page.locator('.lf-bead[data-point=va]')).toContainText('Would stop');
  await page.locator('.lf-open-map').click();
  await page.locator('.ep-put').click();
  await expect(page.locator('.ps-key')).toBeHidden();
  expect(failures).toEqual([]);
});
