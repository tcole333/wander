// The same visit can walk both stories, keeping one mark and sound knob. Fixture images stay on
// the data origin, and the route may be absent until its renderer lands.
import { expect as playwrightExpect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { withLock, type StoryLock } from '../src/story/lock';
import { parseStory } from '../src/story/story';
import { test } from './idle';
import { DATA_URL, DEV_URL, PREVIEW_URL } from './servers';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const locks = Object.fromEntries(
  ['tambora', 'magellan'].map((id) => [
    id,
    JSON.parse(read(`../../stories/${id}/story.lock.json`)) as StoryLock,
  ]),
);
const stories = Object.fromEntries(
  Object.entries(locks).map(([id, lock]) => [
    id,
    withLock(parseStory(read(`../../stories/${id}/story.md`)), lock),
  ]),
);
/** How many Meanwhile entries the lock gives a story's first beat, as its panel shows them. */
const firstBeatMeanwhile = (id: string) =>
  locks[id]!.meanwhile!.beats[stories[id]!.beats[0]!.id]!.length;
const JPEG = readFileSync(
  new URL('../../pipeline/tests/data/media/quadrants.jpg', import.meta.url),
);
const TIMEOUT = 90_000;
const expect = playwrightExpect.configure({ timeout: TIMEOUT });
/** The lobby's plaques' titles, in order. */
const LOBBY_TITLES = ['Explore the globe', 'Tambora', 'Magellan–Elcano'];

// Fewer pixels for SwiftShader; the scrollable column still reaches every plaque.
test.use({ viewport: { width: 640, height: 400 } });

/**
 * Waits for the lobby's phase. A dive into a story's first beat or a return is some 40 frames at
 * the walk's step, which SwiftShader on a loaded machine draws at under half a frame a second.
 */
async function phase(page: Page, name: string): Promise<void> {
  await expect(page.locator('body')).toHaveAttribute('data-lobby', name, { timeout: 4 * TIMEOUT });
}

for (const entry of ['production', 'dev'] as const) {
  // CI's four-core SwiftShader walks each entry in minutes; it carries the production entry, and
  // the dev page's walk, tagged @gpu, runs on the GPU project only (npm run e2e:gpu).
  const tag = entry === 'dev' ? ['@gpu'] : [];
  test(`${entry}: Magellan, return, Tambora, and a fresh Magellan`, { tag }, async ({ page }) => {
    test.setTimeout(600_000);
    const errors: string[] = [];
    const wikimedia: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('request', (request) => {
      if (/(^|\.)wikimedia\.org$/.test(new URL(request.url()).hostname))
        wikimedia.push(request.url());
    });
    await page.route(`${DATA_URL.fixture}/img/**`, (route) =>
      route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        contentType: 'image/jpeg',
        body: JPEG,
      }),
    );
    const title = page.locator('.wu-story .wu-title');
    const magellan = page.locator('.lobby-plaque[data-story="magellan"]');
    const tambora = page.locator('.lobby-plaque[data-story="tambora"]');
    const mark = page.getByRole('button', { name: 'Wander — return to lobby' });
    const knob = page.locator('.wu-sound');
    await page.goto(
      entry === 'production'
        ? `${PREVIEW_URL}/?data=${DATA_URL.fixture}`
        : `${DEV_URL}/prototype.html?story=magellan&ui=0&data=${DATA_URL.fixture}`,
    );
    if (entry === 'dev') {
      await phase(page, 'gone');
      await expect(title).toHaveText(stories.magellan!.beats[0]!.title);
      await mark.click();
    } else {
      await expect(page.locator('#room')).toBeHidden();
      await page.keyboard.press('Shift');
    }
    await phase(page, 'idle');
    // The fixture's release names its event index, so Explore's plaque stands first.
    await expect(page.locator('.lobby-title')).toHaveText(LOBBY_TITLES);
    await expect(tambora).toBeVisible();
    await expect(magellan).toBeVisible();
    const originalMark = await mark.elementHandle();
    const originalKnob = await knob.elementHandle();

    await magellan.scrollIntoViewIfNeeded();
    await magellan.click();
    await phase(page, 'gone');
    await expect(title).toBeVisible();
    await expect(title).toHaveText(stories.magellan!.beats[0]!.title);
    await expect(page.locator('.rc-status')).toContainText('Beat 1 of 10');
    await expect(page.locator('.rc-gilt .rc-tier-year')).toHaveText([
      '1519',
      '1520',
      '1521',
      '1522',
    ]);
    await expect(page.locator('.rc-plate-top').first()).toHaveText('20 SEPTEMBER');
    const imageKeys = stories.magellan!.beats[0]!.image.locked!.files.map((file) => file.key);
    await expect
      .poll(async () => {
        const src = await page.locator('.wu-frame img.is-loaded').first().getAttribute('src');
        return imageKeys.some((key) => src === `${DATA_URL.fixture}/${key}`);
      })
      .toBe(true);
    await expect(page.locator('.wu-mw-entry')).toHaveCount(firstBeatMeanwhile('magellan'));
    await page.keyboard.press('ArrowRight');
    await expect(title).toHaveText(stories.magellan!.beats[1]!.title);
    // The date lands with the voyage across the Atlantic, about 11 s of flight, which SwiftShader
    // draws at a frame a second at the walk's step of 0.1 s a frame.
    await expect(page.locator('.rc-plate-top').first()).toHaveText('13 DECEMBER', {
      timeout: 4 * TIMEOUT,
    });
    await page.keyboard.press('Escape');
    await phase(page, 'idle');
    await expect(page.locator('.wu-story')).toHaveCount(0);
    await expect(magellan).toBeFocused();
    await expect(page.locator('.lobby-title')).toHaveText(LOBBY_TITLES);

    await tambora.click();
    await phase(page, 'gone');
    await expect(title).toHaveText(stories.tambora!.beats[0]!.title);
    await expect(page.locator('.rc-status')).toContainText('Beat 1 of 8');
    await expect(page.locator('.rc-gilt .rc-tier-year')).toHaveText(['1815', '1816', '1817']);
    await expect(page.locator('.wu-mw-entry')).toHaveCount(firstBeatMeanwhile('tambora'));
    await mark.click();
    await phase(page, 'idle');
    // Keyboard selection starts Magellan afresh, rather than resuming its previous beat 2.
    await magellan.focus();
    await page.keyboard.press('Enter');
    await phase(page, 'gone');
    await expect(title).toHaveText(stories.magellan!.beats[0]!.title);
    await expect(page.locator('.rc-status')).toContainText('Beat 1 of 10');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    expect(await mark.evaluate((current, first) => current === first, originalMark)).toBe(true);
    expect(await knob.evaluate((current, first) => current === first, originalKnob)).toBe(true);
    expect(wikimedia).toEqual([]);

    if (entry === 'production') {
      // A repeated context loss answers with the chosen story, not Tambora's old default.
      await page.evaluate(() => {
        sessionStorage.setItem('wander:context-lost', String(Date.now()));
        document.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'));
      });
      await expect(page.locator('#room .plate .wu-title')).toHaveText('Magellan–Elcano');
      await expect(page.getByRole('button', { name: 'Reload', exact: true })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test('Tambora: Snow in June and back to the eruption', { tag: '@gpu' }, async ({ page }) => {
  test.setTimeout(2 * TIMEOUT);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${DEV_URL}/prototype.html?story=tambora&ui=0&data=${DATA_URL.fixture}`);
  await phase(page, 'gone');
  const title = page.locator('.wu-story .wu-title');
  const dots = page.locator('.rc-dot');
  const snow = page.getByRole('button', { name: /New England · June 1816.*Snow in June/ });
  const back = page.getByRole('button', { name: /Sumbawa · 10 April 1815.*Back to Tambora/ });
  await expect(title).toHaveText(stories.tambora!.beats[0]!.title);
  await expect(snow).toBeHidden();

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(snow).toBeVisible();
  await expect(title).toHaveText(stories.tambora!.beats[2]!.title);
  await expect(dots.nth(6)).toHaveClass(/\bis-cued\b/);

  const more = page.getByRole('button', { name: 'Read more' });
  await expect(page.locator('.wu-figure')).toBeHidden();
  await more.click();
  await expect(page.locator('.wu-figure')).toBeVisible();
  await expect(page.locator('.wu-text')).toContainText('The summit collapses');
  await page.getByRole('button', { name: 'Read less' }).click();
  await snow.press('Enter');
  await expect(back).toBeVisible();
  await expect(title).toHaveText(stories.tambora!.beats[6]!.title);
  await expect(dots.nth(2)).toHaveClass(/\bis-cued\b/);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(back).toBeFocused();

  await back.click();
  await expect(snow).toBeVisible();
  await expect(title).toHaveText(stories.tambora!.beats[2]!.title);
  await expect(page.locator('.rc-plate-top').first()).toHaveText('10 APRIL');
});
