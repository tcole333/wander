import { afterEach, expect, test, vi } from 'vitest';
import type { WebGLRenderer } from 'three';
import type { SurfaceStreamer } from '../contract';
import type { SettlementRelease, ThematicRelease } from '../data/release';
import type { UploadJob } from '../gpu/uploadQueue';
import { dayFromIso } from '../story/dates';
import type { LonLat } from '../story/story';
import { faceOf, faceSt, lonLatToDir, tileOf } from '../surface/cube';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import { californiaNames, californiaStep, californiaVisit } from './california';
import { fieldIndex, settlementField, type City } from './data';
import { citySample, localPlaces, mineralSites } from './places';
import { SettlementField } from './settlement';
import { ThematicTiles } from './thematic';

const settlement = readStageRecord<SettlementRelease>('settlement');
const themes = readStageRecord<ThematicRelease>('thematic');
const base = 'https://ground.test';
const fromFixture = (url: string) => new Response(readFixtureFile(url.slice(base.length + 1)));

test('deposits at one survey coordinate keep both names on their shared seal', () => {
  const at: LonLat = [-106.62556, 38.54167];
  const sites = mineralSites([
    { at, name: 'Brown Derby', mineral: 'Beryllium' },
    { at, name: 'Quartz Cr', mineral: 'Lithium' },
  ]);
  expect(sites).toEqual([{ at, label: 'Brown Derby · Beryllium / Quartz Cr · Lithium' }]);
});
afterEach(() => vi.unstubAllGlobals());

test('California before the rush has people independent of the separate land uses', async () => {
  const index = fieldIndex(settlement.years, 1847);
  expect(settlement.years[index]).toBe(1840);
  const data = readFixtureFile(settlement.keys[index]!);
  const field = await settlementField(data.buffer, 1840);
  const at = 4 * (51 * 360 + 58);
  expect(field[at]).toBeGreaterThan(1);
  expect([...field.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
  expect(fieldIndex(settlement.years, 1499)).toBe(-1);
  await expect(settlementField(data.buffer, 1850)).rejects.toThrow('Wrong settlement field');
});

test('a late field cannot replace the clock’s new observation, and disabling it releases the texture', async () => {
  let finish: () => void = () => {};
  const first = settlement.keys[1];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === base + '/' + first)
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    return fromFixture(url);
  });
  const land = new SettlementField(settlement, base);
  try {
    land.update(1847, 7, 0);
    land.update(1847, 7, 110);
    land.update(1850, 7, 120);
    land.update(1850, 7, 225);
    await vi.waitFor(() => expect(land.observedYear).toBe(1850));
    finish();
    land.update(1850, 5, 400);
    expect(land.uniforms.inhabitedLayers.value.toArray()).toEqual([1, 0, 1]);
    land.update(1499, 7, 500);
    expect(land.observedYear).toBeUndefined();
    expect(land.uniforms.inhabitedField.value.image.width).toBe(1);
  } finally {
    finish();
    land.dispose();
  }
});

test('the released cube tiles identify valleys, ranges and provinces through the shared upload queue', async () => {
  const requested: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    requested.push(url);
    return Promise.resolve(fromFixture(url));
  });
  const writes = vi.fn();
  const renderer = {
    initTexture: () => {},
    copyTextureToTexture: writes,
  } as unknown as WebGLRenderer;
  const streamer = {
    uploadBehind: (job: UploadJob) => {
      for (const part of job.parts) part.write();
      job.onDone?.();
    },
    cancelUpload: () => {},
  } as unknown as SurfaceStreamer;
  const tiles = new ThematicTiles(renderer, streamer, themes, base);
  const valley: LonLat = [-121.5, 38.6],
    sierra: LonLat = [-119.65, 37.71];
  const visible = [valley, sierra].map((at) => {
    const dir = lonLatToDir(...at),
      face = faceOf(dir),
      [s, t] = faceSt(face, dir);
    return { face, level: 2, x: tileOf(s, 2), y: tileOf(t, 2) };
  });
  try {
    await tiles.load();
    await vi.waitFor(() => {
      tiles.update(visible, valley, 900, 7);
      expect(tiles.featureAt('ecoregions', valley)?.name).toContain(
        'California Central Valley grasslands',
      );
      expect(tiles.featureAt('petroleum', valley)?.name).toContain('Sacramento Basin');
      expect(tiles.featureAt('mountains', sierra)?.name).toBe('Sierra Nevada');
    });
    expect(writes).toHaveBeenCalled();
    expect(requested.some((key) => key.endsWith('.wot'))).toBe(true);
    expect(tiles.uniforms.groundDetail.value).toBe(1);
    tiles.update(visible, valley, 26000, 1);
    expect(tiles.uniforms.groundDetail.value).toBe(0);
    expect(tiles.uniforms.groundLayers.value.toArray()).toEqual([1, 0, 0]);
  } finally {
    tiles.dispose();
  }
});

test('seals quote a dated count and the valley account, with no city extended across long gaps', () => {
  const records = JSON.parse(
    new TextDecoder().decode(readFixtureFile(settlement.cities)),
  ) as City[];
  const sf = records.find((city) => city.name === 'San Francisco')!;
  expect(citySample(sf, 1847)).toBeUndefined();
  expect(citySample(sf, 1890)).toEqual([1875, 214000]);
  const ancient = {
    ...sf,
    samples: [
      [-2499, 5000],
      [-1999, 2000],
    ] as [number, number][],
  };
  expect(citySample(ancient, -2498)).toBeUndefined();
  const layers = {
    names: californiaNames(californiaVisit.day),
    cities: true,
    minerals: false,
    volcanoes: false,
  };
  const labels = localPlaces([-120.9, 38.8], 650, 1847, layers, records, []).map((p) => p.label);
  expect(labels.some((label) => label.startsWith('Cullumah'))).toBe(true);
  expect(labels.join(' ')).not.toContain('San Francisco');
  expect(labels).toHaveLength(5);
  // The fixture's coarser surface stops zooming at 1,920 km here.
  expect(
    localPlaces([-121.63, 37.7], 1920, 1847, layers, records, []).filter((p) => p.site),
  ).toHaveLength(5);
  const cityOnly = localPlaces([-120.9, 38.8], 650, 1847, { ...layers, names: [] }, records, []);
  expect(cityOnly.some((p) => p.site)).toBe(false);
  expect(
    localPlaces([118, -8.25], 800, 1500, { ...layers, volcanoes: true }, [], []).map(
      (p) => p.label,
    ),
  ).toContain('Tambora · Sunda Volcanic Arc');
});

test('the Bay town keeps its location across the ordinance, within the dated California selection', () => {
  const day = dayFromIso('1847-01-30');
  const bay = (d: number) => californiaNames(d).find((p) => p.id === 'bay');
  expect(bay(day - 0.1)?.name).toBe('Yerba Buena');
  expect(bay(day)?.name).toBe('San Francisco');
  expect(bay(day)?.at).toEqual(bay(day - 1)?.at);
  expect(californiaNames(dayFromIso('1845-12-31'))).toEqual([]);
  expect(californiaNames(dayFromIso('1846-01-01'))).toHaveLength(5);
  expect(californiaNames(dayFromIso('1848-12-31'))).toHaveLength(5);
  expect(californiaNames(dayFromIso('1849-01-01'))).toEqual([]);
});

test('the California visit steps across the ordinance in either direction on its two dates', () => {
  const day = dayFromIso('1847-01-30');
  const forward = californiaStep(californiaVisit.day);
  const back = californiaStep(forward!.target);
  expect(forward).toMatchObject({ site: { name: 'Yerba Buena' }, target: day });
  expect(back).toMatchObject({ site: { name: 'San Francisco' }, target: day - 1 });
  expect(californiaStep(day - 0.1)).toEqual(forward);
  expect(californiaStep(day + 0.9)).toEqual(back);
  expect(californiaStep(day - 1.1)).toBeUndefined();
  expect(californiaStep(day + 1)).toBeUndefined();
});
