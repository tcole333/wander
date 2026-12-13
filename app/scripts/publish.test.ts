// publish-data's decisions (streaming.md 4.3): the keys a release names in an output root, and
// which of them an upload sends given R2's listing. Nothing here reaches the network.
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { FxRelease, Release } from '../src/data/release';
import { plan, refuseOwedBorders, releaseSections } from './publish';
import type { R2Bucket } from './r2';
import { localRelease, REPO_ROOT } from './release';
import { releaseKeys } from './checkRelease';

// Bits 0-6: the six L0 nodes and L1 node 6 (face 0, x 0, y 0).
const SEVEN = 'fwAAAA==';
const BOUNDS = 'surf/aaaa1111/bounds.bin';
const FILES: Record<string, number> = {
  [BOUNDS]: 12,
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((f) => [`surf/aaaa1111/0/${f}/0/0.wst`, 100 + f])),
  'surf/aaaa1111/1/0/0/0.wst': 200,
  // An older bake's version, left in the same output root.
  'surf/bbbb2222/0/0/0/0.wst': 300,
  'fd/modera/cccc3333/mean/1816.bin': 90,
  'fd/modera/cccc3333/spread/1816.bin': 60,
  'fd/modera/cccc3333/annual.bin': 400,
  'img/cccc3333cccc3333-1024.jpg': 400,
  'img/cccc3333cccc3333-256.jpg': 40,
  'fx/1111222233334444.json': 80,
  'fx/5555666677778888.json': 90,
  'ev/eeee1111/overview.wev': 70,
  'ev/eeee1111/all.wev': 90,
  'ev/olderver/all.wev': 200,
  'fd/borders/s/aaaa000000000001.bin': 500,
  'fd/borders/s/aaaa000000000002.bin': 510,
  'fd/borders/p/bbbb000000000001.bin': 90,
  'fd/borders/m/cccc000000000001.json': 30,
  'lic/dddd000000000001.txt': 25,
  'fd/names/eeee000000000001.wsn': 40,
  'fd/names/eeee000000000002.wsn': 45,
};
const MODERA = {
  ver: 'cccc3333',
  years: [1816, 1816],
  lat: [45, -45],
  lon0: -180,
  dlon: 90,
  bytes: { mean: { '1816': 90 }, spread: { '1816': 60 }, annual: 400 },
};
const STEPS = {
  ver: 'ffff6666',
  size: 1024,
  apron: 4,
  years: [1815, 1830],
  keys: ['fd/borders/s/aaaa000000000001.bin', 'fd/borders/s/aaaa000000000002.bin'],
  bytes: [500, 510],
  previews: { per: 16, keys: ['fd/borders/p/bbbb000000000001.bin'], bytes: [90] },
  polities: 'fd/borders/m/cccc000000000001.json',
  notice: 'lic/dddd000000000001.txt',
};
const NAMES = {
  ver: 'eeee5555',
  steps: 'ffff6666',
  per: 16,
  keys: ['fd/names/eeee000000000001.wsn', 'fd/names/eeee000000000002.wsn'],
  bytes: [40, 45],
  placements: 9,
  faces: { outer: 'Cormorant Garamond 700', inner: 'Cormorant SC 700' },
  glyphs: { outer: 'ABC', inner: 'Abc' },
};
const IMAGES = ['img/cccc3333cccc3333-1024.jpg', 'img/cccc3333cccc3333-256.jpg'];

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'wander-publish-'));
  for (const [key, size] of Object.entries(FILES)) {
    mkdirSync(dirname(join(root, key)), { recursive: true });
    writeFileSync(join(root, key), Buffer.alloc(size));
  }
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

function release(avail: string, images = IMAGES): Release {
  const surface = { ver: 'aaaa1111', maxLevel: 1, qLand: [1, 1], c200: [0, 0], avail };
  const media = { images };
  return { id: '0', built: '', dataHost: '', surface: { ...surface, bounds: BOUNDS }, media };
}

/** R2 as a listing of the keys it holds, with their sizes. */
function holding(held: Record<string, number>): Pick<R2Bucket, 'list'> {
  const keys = Object.entries(held);
  return { list: (prefix) => Promise.resolve(new Map(keys.filter(([k]) => k.startsWith(prefix)))) };
}

describe('releaseSections', () => {
  test('a fixture release names each geographic object once, including only the WOT files in its indices', () => {
    const out = join(REPO_ROOT, 'build/fixture');
    const released = localRelease(
      join(REPO_ROOT, 'build/stages/fixture'),
      'https://fixture.example',
    );
    // Fixture media are supplied by the browser harness.
    const sections = releaseSections({ ...released, media: { images: [] } }, out);
    const objects = sections.flatMap((s) => s.objects.map((o) => o.key));
    const probes = releaseKeys(released).data;
    for (const [name, layer] of Object.entries(released.thematic!)) {
      const prefix = 'ov/' + name + '/' + layer.ver + '/';
      const files = readdirSync(join(out, prefix), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.(bin|json|wot)$/.test(file))
        .map((file) => prefix + file)
        .sort();
      expect(objects.filter((key) => key.startsWith(prefix)).sort()).toEqual(files);
      expect(probes).toContain(prefix + 'index.bin');
    }
    const fields = released.settlement!;
    expect(objects.filter((k) => k.startsWith('fd/settlement/')).sort()).toEqual(
      [...fields.keys, fields.cities].sort(),
    );
    expect(objects).toContain(released.minerals);
    expect(objects).toContain(released.oil!.key);
    expect(probes).toContain(released.oil!.key);
    expect(probes).toContain(fields.keys[fields.years.indexOf(1840)]);
  });
  test('names the event files once and verifies their sizes without publishing the source TSV', () => {
    const events = {
      ver: 'eeee1111',
      overview: 'ev/eeee1111/overview.wev',
      rows: 10,
      eraEdges: [],
      files: ['overview', 'all'].map((name, i) => ({
        key: `ev/eeee1111/${name}.wev`,
        t0: 0,
        t1: 10,
        rows: 5,
        bytes: i ? 90 : 70,
        decoded: 500,
        jsonBytes: 700,
      })),
    };
    const section = releaseSections({ ...release(SEVEN), events }, root).find((s) =>
      s.prefix.startsWith('ev/'),
    );
    expect(section?.objects.map((o) => o.key)).toEqual(events.files.map((f) => f.key));
    events.files[0]!.bytes++;
    expect(() => releaseSections({ ...release(SEVEN), events }, root)).toThrow(/70 B, not/);
  });
  const route = {
    key: 'fx/1111222233334444.json',
    kind: 'route' as const,
    epochDay: 554699,
    bbox: [-180, -54, 180, 37] as [number, number, number, number],
    bytes: 80,
  };
  const fx: FxRelease = { 'magellan/route': route, 'another/route': route };

  test('names only released effects, once each, leaving older fx assets behind', () => {
    const section = releaseSections({ ...release(SEVEN), fx }, root).find(
      (s) => s.prefix === 'fx/',
    );
    expect(section?.objects.map(({ key, size }) => [key, size])).toEqual([[route.key, 80]]);
  });

  test('refuses missing and wrong-sized effect files before publishing', () => {
    const wrongSize = { 'magellan/route': { ...route, bytes: 81 } };
    expect(() => releaseSections({ ...release(SEVEN), fx: wrongSize }, root)).toThrow(/80 B, not/);
    const missing = { 'magellan/route': { ...route, key: 'fx/missing.json' } };
    expect(() => releaseSections({ ...release(SEVEN), fx: missing }, root)).toThrow(/prebuild fx/);
  });

  test("names bounds.bin and every tile of the release's version, with their sizes", () => {
    const [surface] = releaseSections(release(SEVEN), root);
    const expected = Object.entries(FILES).filter(([key]) => key.startsWith('surf/aaaa1111/'));
    expect(surface?.prefix).toBe('surf/aaaa1111/');
    expect(surface?.objects.map(({ key, size }) => [key, size]).sort()).toEqual(expected.sort());
  });

  test('refuses a version folder with fewer tiles than the release makes available', () => {
    expect(() => releaseSections(release('/wAAAA=='), root)).toThrow(/7 tiles, not the 8/);
  });

  test('names every climate file the modera section lists, with their sizes', () => {
    const [, climate] = releaseSections({ ...release(SEVEN), modera: MODERA }, root);
    const expected = Object.entries(FILES).filter(([key]) => key.startsWith('fd/modera/'));
    expect(climate?.prefix).toBe('fd/modera/cccc3333/');
    expect(climate?.objects.map(({ key, size }) => [key, size]).sort()).toEqual(expected.sort());
  });

  test('refuses a climate file of another size than the modera section gives', () => {
    const modera = { ...MODERA, bytes: { ...MODERA.bytes, annual: 401 } };
    expect(() => releaseSections({ ...release(SEVEN), modera }, root)).toThrow(/400 B, not/);
  });

  test("names the border steps, their chunks and polities, and the steps' notice under lic/", () => {
    const sections = releaseSections({ ...release(SEVEN), borderSteps: STEPS }, root);
    const listed = Object.fromEntries(
      sections.map(({ prefix, objects }) => [prefix, objects.map(({ key, size }) => [key, size])]),
    );
    expect(listed['fd/borders/s/']).toEqual([
      ['fd/borders/s/aaaa000000000001.bin', 500],
      ['fd/borders/s/aaaa000000000002.bin', 510],
    ]);
    expect(listed['fd/borders/p/']).toEqual([['fd/borders/p/bbbb000000000001.bin', 90]]);
    expect(listed['fd/borders/m/']).toEqual([['fd/borders/m/cccc000000000001.json', 30]]);
    expect(listed['lic/']).toEqual([['lic/dddd000000000001.txt', 25]]);
    expect(sections.filter(({ prefix }) => prefix === 'lic/')).toHaveLength(1);
  });

  test('names no border objects where the release names no border steps', () => {
    const prefixes = releaseSections(release(SEVEN), root).map(({ prefix }) => prefix);
    expect(
      prefixes.filter((prefix) => prefix.startsWith('fd/borders') || prefix === 'lic/'),
    ).toEqual([]);
  });

  test('refuses a border step or chunk of another size than the section gives', () => {
    const step = { ...STEPS, bytes: [500, 511] };
    expect(() => releaseSections({ ...release(SEVEN), borderSteps: step }, root)).toThrow(
      /510 B, not the record's 511 B/,
    );
    const chunk = { ...STEPS, previews: { ...STEPS.previews, bytes: [91] } };
    expect(() => releaseSections({ ...release(SEVEN), borderSteps: chunk }, root)).toThrow(
      /90 B, not/,
    );
  });

  test("names the state names' chunks under fd/names/, each at the size the section gives", () => {
    const sections = releaseSections({ ...release(SEVEN), borderSteps: STEPS, names: NAMES }, root);
    const names = sections.find(({ prefix }) => prefix === 'fd/names/');
    expect(names?.objects.map(({ key, size }) => [key, size])).toEqual([
      ['fd/names/eeee000000000001.wsn', 40],
      ['fd/names/eeee000000000002.wsn', 45],
    ]);
    const wrong = { ...NAMES, bytes: [40, 46] };
    expect(() =>
      releaseSections({ ...release(SEVEN), borderSteps: STEPS, names: wrong }, root),
    ).toThrow(/45 B, not the record's 46 B: run `uv run prebuild names`/);
  });

  test("names the stories' images under img/, with their sizes", () => {
    const [, media] = releaseSections(release(SEVEN), root);
    expect(media?.prefix).toBe('img/');
    expect(media?.objects.map(({ key, size }) => [key, size])).toEqual([
      [IMAGES[0], 400],
      [IMAGES[1], 40],
    ]);
  });

  test('refuses an image the build lacks, naming the media stage', () => {
    const images = [...IMAGES, 'img/dddd4444dddd4444-256.jpg'];
    expect(() => releaseSections(release(SEVEN, images), root)).toThrow(/prebuild media --story/);
  });
});

describe('plan', () => {
  test('leaves out the keys R2 already holds at their size', async () => {
    const sections = releaseSections(release(SEVEN), root);
    const [surface] = await plan(holding({ [BOUNDS]: 12 }), sections);
    const others = surface?.objects.map(({ key }) => key).filter((key) => key !== BOUNDS);
    expect(surface?.missing.map(({ key }) => key)).toEqual(others);
  });

  test('stops on a key R2 holds at another size, before anything is uploaded', async () => {
    const sections = releaseSections(release(SEVEN), root);
    await expect(plan(holding({ [BOUNDS]: 13 }), sections)).rejects.toThrow(/13 B, not 12 B/);
  });
});

describe('refuseOwedBorders', () => {
  const withSteps = { ...release(SEVEN), borderSteps: STEPS };
  const stages = (record: object) => {
    const folder = mkdtempSync(join(tmpdir(), 'wander-owed-'));
    writeFileSync(join(folder, 'borders.json'), JSON.stringify({ steps: STEPS, ...record }));
    return folder;
  };
  const settled = { unacknowledged: [], unclassified: { composites: [], relations: [] } };

  test('stops a build whose steps hold an overlap pair no correction acknowledges', () => {
    const pair = {
      polities: ['British Cape Colony', 'Napoleonic Batavia Republic'],
      steps: [1815],
    };
    const folder = stages({ ...settled, unacknowledged: [pair] });
    expect(() => refuseOwedBorders(folder, withSteps)).toThrow(
      /owe the history pass 1 entries \(overlap of British Cape Colony and Napoleonic Batavia/,
    );
    rmSync(folder, { recursive: true, force: true });
  });

  test('stops a build whose steps hold a composite hierarchy.yaml does not class', () => {
    const folder = stages({
      ...settled,
      unclassified: { composites: ['(Empire)'], relations: [] },
    });
    expect(() => refuseOwedBorders(folder, withSteps)).toThrow(/unclassified \(Empire\)/);
    rmSync(folder, { recursive: true, force: true });
  });

  const gap = { id: 'gap 1866..1870 14E 53N', at: [13.9, 52.5], km2: 336877, years: [1866, 1870] };
  const hole = {
    id: 'hole 1825..1915 43E 28N',
    at: [42.48, 29.31],
    km2: 508122,
    years: [1825, 1915],
    states: ['Emirate of Nejd', 'Ottoman Empire'],
  };
  const known = { verdict: 'known gap', decided: '2026-10-01', why: 'no line is cited' };

  test('stops a build whose steps hold a stateless gap no correction gives a verdict', () => {
    const folder = stages({ ...settled, owed: { holes: [], gaps: [gap] } });
    expect(() => refuseOwedBorders(folder, withSteps)).toThrow(
      /stateless gap of 336,877 km² at 13.9, 52.5 in 1866-1870, 'gap 1866..1870 14E 53N'\).*cite each stateless hole and gap.*acknowledged\.yaml/,
    );
    rmSync(folder, { recursive: true, force: true });
  });

  test('lets a build go on whose owed places acknowledged.yaml all lists as known gaps', () => {
    const owed = {
      holes: [{ ...hole, acknowledged: known }],
      gaps: [{ ...gap, acknowledged: known }],
    };
    const folder = stages({ ...settled, owed });
    expect(refuseOwedBorders(folder, withSteps).map((place) => place.id)).toEqual([
      'hole 1825..1915 43E 28N',
      'gap 1866..1870 14E 53N',
    ]);
    rmSync(folder, { recursive: true, force: true });
  });

  test('stops a build naming only the owed place acknowledged.yaml does not list', () => {
    const owed = { holes: [{ ...hole, acknowledged: known }], gaps: [gap] };
    const folder = stages({ ...settled, owed });
    const refusal = (() => {
      try {
        refuseOwedBorders(folder, withSteps);
        return '';
      } catch (error) {
        return String(error);
      }
    })();
    rmSync(folder, { recursive: true, force: true });
    expect(refusal).toMatch(
      /owe the history pass 1 entries \(stateless gap .*'gap 1866..1870 14E 53N'\)/,
    );
    expect(refusal).not.toMatch(/hole 1825/);
  });

  test('lets a settled build, or one without steps, go on', () => {
    const folder = stages(settled);
    expect(refuseOwedBorders(folder, withSteps)).toEqual([]);
    const owing = stages({ ...settled, unclassified: { composites: ['(Empire)'], relations: [] } });
    expect(() => refuseOwedBorders(owing, release(SEVEN))).not.toThrow();
    rmSync(folder, { recursive: true, force: true });
    rmSync(owing, { recursive: true, force: true });
  });
});
