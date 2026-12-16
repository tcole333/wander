// Explore's marks as the look draws them (e2e/marks.html, marksProbe.ts), on the fixture: each
// mark placed in view changes its pixels and none past the limb changes any; the atlas letters its
// sea names as it does without the glyph shelf; the surface program fits in 16 texture units;
// under the lamp's own reflection, at world view and at 3,000 km, no mark but
// the focal one reaches the bloom's threshold, which the focal one's ember passes; and tilted over
// Tambora a seal lies flat at its anchor's height, as its tile holds it, and one behind the summit
// is hidden. The sea names' boxes are checked here rather than in Vitest, whose Node environment
// has no canvas to letter in.
import { expect, test } from '@playwright/test';
import type { MarksProbe } from './marksProbe';
import { closeIdle } from './idle';
import { DATA_URL, DEV_URL } from './servers';

const RENDERER: Record<string, RegExp> = {
  swiftshader: /SwiftShader/,
  'gpu-chromium': /Metal/,
};
const BLOOM_THRESHOLD = 1.05;
// One of the 16 units is reserved for the vertex stage's edge table.
const SAMPLERS_MAX = 15;

let report: MarksProbe;
const problems: string[] = [];

test.beforeAll(async ({ browser }) => {
  // About 4 s on Metal on the M5 and 25 s on SwiftShader.
  test.setTimeout(240_000);
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto(`${DEV_URL}/e2e/marks.html?data=${DATA_URL.fixture}`);
  report = await page.evaluate(() => {
    if (!window.marksProbe) throw new Error('e2e/marks.html did not start the probe');
    return window.marksProbe;
  });
  await closeIdle(page);
  await context.close();
});

test('runs on the renderer its project names, without errors', () => {
  expect(report.renderer).toMatch(RENDERER[test.info().project.name] ?? /^$/);
  expect(problems).toEqual([]);
});

test('changes the pixels of every mark placed in view', () => {
  expect(report.covered).toHaveLength(6);
  expect(report.covered.filter(({ change }) => change < 0.02)).toEqual([]);
});

test('draws nothing past the limb', () => {
  expect(report.pastLimb).toEqual({ placed: 0, change: 0 });
});

test('keeps the same sea names above separate glyph and event name rows', () => {
  expect(report.seaNames).toEqual({
    boxesSame: true,
    namesSame: true,
    shelfRows: 96,
    eventRows: 80,
  });
});

test('fits the marks, ground and routes into the surface program’s texture budget', () => {
  expect(report.samplers.names).toEqual(
    expect.arrayContaining([
      'lookMarkTable',
      'groundPool',
      'groundIndex',
      'inhabitedField',
      'lookRouteGeometry',
      'lookRouteState',
    ]),
  );
  expect(report.samplers.units).toBeLessThanOrEqual(16);
  expect(report.samplers.count).toBeLessThanOrEqual(SAMPLERS_MAX);
});

test('softens bright reflections and keeps light on shaded ground', () => {
  expect(report.dimmer.glareReduction).toBeGreaterThan(0.1);
  expect(report.dimmer.shadowLift).toBeGreaterThan(0.005);
});

test('keeps every mark but the focal one under the bloom, at the lamp’s reflection', () => {
  expect(report.light.map(({ pose }) => pose)).toEqual(['world', '3000km']);
  for (const { pose, cluster, ground, marks, focal } of report.light) {
    expect(cluster, `the cluster in view at ${pose}`).toBeGreaterThan(0);
    expect(ground, `the ground under the cluster at ${pose}`).toBeGreaterThan(0);
    expect(marks, `the marks at ${pose}`).toBeLessThan(BLOOM_THRESHOLD);
    expect(focal, `the ember at ${pose}`).toBeGreaterThan(BLOOM_THRESHOLD);
  }
});

test('lays a seal flat at its anchor’s height, seen tilted over relief', () => {
  const { slope } = report.relief;
  // Tambora's flank stands high enough to lift the seal well clear of its sea-level place.
  expect(slope.height).toBeGreaterThan(500);
  expect(slope.lift).toBeGreaterThan(8);
  // Its pixels center on its anchor lifted to that height, and fill its disc laid flat there.
  expect(slope.offset).toBeLessThan(2);
  expect(slope.inside).toBeGreaterThan(0.9);
  expect(slope.outside).toBeLessThan(0.02);
});

test('hides a seal behind a ridge far higher than its radius', () => {
  const { behind } = report.relief;
  expect(behind.placed).toBe(true);
  expect(behind.hidden).toBeLessThan(1e-3);
  expect(behind.shown).toBeGreaterThan(0.02);
});
