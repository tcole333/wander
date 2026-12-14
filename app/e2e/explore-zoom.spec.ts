// Actual wheel input from the production lobby. At world scale the camera faces 35° N
// and the brass ring offsets the sphere. Zooming about the camera loses Waterloo.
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

test('wheel zoom keeps Waterloo under the pointer and continues over its plate @gpu', async ({
  page,
}) => {
  test.setTimeout(300_000);
  await start(page);
  const waterloo = () =>
    page.evaluate(() => window.__exploreEvents!.placed().find((m) => m.id === 'Q48314')!);
  const initial = await waterloo();
  const world = await page.evaluate(() => window.__wanderView!.view().viewKm);
  await page.mouse.move(initial.x + 3, initial.y - 2);
  // Several wheel events while the camera is moving, at a fixed pointer.
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, Math.log(2250 / world) / (0.003 * 8));
    await page.waitForTimeout(100);
  }
  await settle(page);
  const close = await waterloo();
  expect(await page.evaluate(() => window.__wanderView!.view().viewKm)).toBeCloseTo(2250, 0);
  expect(Math.hypot(close.x - initial.x, close.y - initial.y)).toBeLessThan(close.rPx);
  const plate = page.locator('.xl-plate.is-pinned');
  await expect(plate).toHaveClass(/is-shown/);
  await plate.hover();
  await page.mouse.wheel(0, 100);
  await expect
    .poll(() => page.evaluate(() => window.__exploreView!.goal().viewKm))
    .toBeGreaterThan(2700);
  await settle(page);
  expect(await page.evaluate(() => window.__exploreLabels!.pinned())).toBe('Q48314');
});
