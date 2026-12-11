// The production build in a browser without WebGL. The ordinary HTML articles also work with
// JavaScript switched off. Keep this file separate for the browser launch options.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { articlePath, storyIds } from '../src/story/articlePath';
import release from '../src/generated/release.json' with { type: 'json' };
import { parseStory } from '../src/story/story';
import { curlyQuotes, dateLine } from '../src/story/ui/format';
import { DATA_URL } from './servers';

const stories = storyIds.map((id) =>
  parseStory(readFileSync(new URL(`../../stories/${id}/story.md`, import.meta.url), 'utf8')),
);
const jpeg = readFileSync(
  new URL('../../pipeline/tests/data/media/quadrants.jpg', import.meta.url),
);

test.use({ launchOptions: { args: ['--disable-3d-apis'] } });

test('opens the reading index without WebGL', async ({ page }) => {
  await page.goto(`/?data=${DATA_URL.fixture}`);
  await expect(page).toHaveURL(/\/stories\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Illustrated stories');
  await expect(page.locator('main h2 a')).toHaveText(stories.map((s) => s.title));
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('reaches both illustrated walks from the poster', async ({ page }) => {
    await page.route(`${release.dataHost}/img/**`, (route) =>
      route.fulfill({ contentType: 'image/jpeg', body: jpeg }),
    );
    await page.goto('/');
    await page.getByRole('link', { name: 'Read the illustrated stories' }).click();
    for (const story of stories) {
      await page.getByRole('link', { name: story.title, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(articlePath(story.id) + '$'));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(story.title);
      await expect(page.locator('article h2')).toHaveText(
        story.beats.map((b) => curlyQuotes(b.title)),
      );
      await expect(page.locator('article section .years')).toHaveText(story.beats.map(dateLine));
      await expect(page.locator('article img')).toHaveCount(story.beats.length);
      await page.locator('article section summary').first().click();
      await expect(page.locator('article section details a').first()).toHaveAttribute(
        'href',
        story.beats[0]!.sources[0]!.url,
      );
      await page.getByRole('link', { name: 'All illustrated stories' }).click();
    }
  });
});
