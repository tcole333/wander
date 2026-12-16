import { describe, expect, test } from 'vitest';
import { Matrix4, PerspectiveCamera } from 'three';
import type { EventsRelease } from '../data/release';
import { dayFromIso } from '../story/dates';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import { lonLatToDir, toThree } from '../surface/cube';
import { decodePage } from './page';
import {
  EventQueryEngine,
  fadeOpacity,
  type EventQuery,
  type Fading,
  type EventMark,
} from './query';
import { EventIndex } from './residency';
import { indexOf, pageOf, viewOf } from '../test/events';
import { extentPixels, project } from './view';

const active = (marks: Fading<EventMark>[]) => marks.filter((m) => m.fade.to === 1);
const base: EventQuery = { t0: 1, t1: 10, tier: 'lite', view: viewOf(), cellPx: 64 };

function perspective(altitude: number, width = 1440, height = 900, lon = 0, lat = 0) {
  const camera = new PerspectiveCamera(30, width / height, 0.00001, 20);
  camera.position.fromArray(toThree(lonLatToDir(lon, lat))).multiplyScalar(1 + altitude);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return {
    matrix: new Matrix4()
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .toArray(),
    camera: camera.position.toArray(),
    width,
    height,
  };
}

// At island scale the two tiers can both reach their detail ceilings.
const island = Array.from({ length: 360 }, (_, row) => ({
  row,
  lon: (-12 + (row % 24)) * 0.0035,
  lat: (-7 + Math.floor(row / 24)) * 0.0035,
}));

describe('the detail budget', () => {
  test('one authored choice competes inside the world budget and yields to detail on descent', () => {
    const page = pageOf(
      [
        { row: 0, lon: -35 },
        { row: 1, cls: 1, lon: 35 },
        { row: 2, cls: 2, lat: 35 },
        { row: 3, cls: 3, lat: -35 },
        { row: 4, cls: 4, lon: -35, lat: 35 },
        { row: 5, cls: 5, lon: 35, lat: 35, score: 20, t0: 5 },
        { row: 6, cls: 6, lon: -35, lat: -35, score: 10, t0: 5 },
      ],
      ['battle', 'treaty', 'expedition', 'shipwreck', 'earthquake', 'eclipse', 'eruption'],
    );
    const query = { ...base, view: perspective(5.9), curatedQids: [7, 6] };
    const rows = (q: EventQuery) =>
      new EventQueryEngine(indexOf([page])).query(q, 0).markers.map((m) => m.row);
    expect(rows(query)).toEqual([5, 0, 1, 2]);
    expect(rows({ ...query, t1: 4 })).toEqual([0, 1, 2, 3]);
    expect(rows({ ...query, view: perspective(3.6) })).toEqual([0, 1, 2, 3, 4]);
  });
  test('a separated invitation earns a normal place in a crowded cell, only in its window', () => {
    const engine = new EventQueryEngine(
      indexOf([
        pageOf([
          { row: 0, lon: -5 },
          { row: 1, lon: 1 },
          { row: 2, lon: 1.2 },
          { row: 3, lon: 1.4, score: 20, t0: 5 },
        ]),
      ]),
    );
    const q = { ...base, view: perspective(2), focalQids: [1] };
    const rows = (query: EventQuery) =>
      active(engine.query(query, 0).markers)
        .map((m) => m.row)
        .sort();
    expect(rows(q)).toEqual([0, 1, 2]);
    expect(rows({ ...q, invitedQid: 4 })).toEqual([0, 1, 3]);
    expect(rows({ ...q, invitedQid: 4, t1: 4 })).toEqual([0, 1, 2]);
    expect(rows({ ...q, invitedQid: 4, view: viewOf() })).toEqual([0, 1, 2]);
  });
  test('a distinct subject fading at the limb yields to a well-exposed event', () => {
    const page = pageOf(
      [
        { row: 0, cls: 0, lon: 76 },
        { row: 1, cls: 1, lon: -35 },
        { row: 2, cls: 2, lat: 35 },
        { row: 3, cls: 3, lat: -35 },
        { row: 4, cls: 1, lon: 35 },
      ],
      ['earthquake', 'treaty', 'expedition', 'shipwreck'],
    );
    const engine = new EventQueryEngine(indexOf([page]));
    const view = perspective(5.9);
    expect(project(view, 76, 0)?.visible).toBe(true);
    const query = { ...base, view, curatedQids: [1] };
    expect(engine.query(query, 0).markers.map((m) => m.row)).toEqual([1, 2, 3, 4]);
  });
  test('the world makes room for different subjects away from a pinned battle', () => {
    const page = pageOf(
      [
        { row: 0, cls: 0, lon: -30 },
        { row: 1, cls: 1, lon: 30 },
        { row: 2, cls: 2, lon: 1 },
        { row: 3, cls: 2, lon: 40 },
        { row: 4, cls: 3, lon: -40 },
        { row: 5, cls: 4, lat: 40 },
        { row: 6, cls: 5, lat: -40 },
        { row: 7, cls: 6, score: 1, t0: -20, t1: -10 },
      ],
      ['war', 'military campaign', 'earthquake', 'treaty', 'expedition', 'shipwreck', 'battle'],
    );
    const engine = new EventQueryEngine(indexOf([page]));
    // The two wars share the pin's subject. The first quake is too close to it.
    const query = { ...base, view: perspective(5.9), focalQids: [8], curatedQids: [1, 2, 3] };
    const result = engine.query(query, 0);
    expect(result.markers.map((m) => m.row)).toEqual([3, 4, 5, 6, 7]);
    expect(result.labels.map((m) => m.row)).toEqual([3, 4, 5, 6, 7]);
    expect(result.markers.at(-1)).toMatchObject({ score: 1, focal: true });
    // A tighter window with only the pin still leaves that event visible.
    expect(
      active(engine.query({ ...query, t0: 50, t1: 51 }, 400).markers).map((m) => m.row),
    ).toEqual([7]);
  });
  test('a shared hollow parent takes one place alongside a focal child and its sibling', () => {
    const engine = new EventQueryEngine(
      indexOf([
        pageOf([
          { row: 0, ext: [-30, -5, 30, 5] },
          { row: 1, lon: -20, parent: 0 },
          { row: 2, lon: 20, parent: 0 },
          { row: 3, lon: -55 },
          { row: 4, lon: 55 },
          { row: 5, lat: 40 },
        ]),
      ]),
    );
    const result = engine.query({ ...base, view: perspective(5.9), focalQids: [2] }, 0);
    expect(result.markers.map((m) => m.row).sort()).toEqual([1, 2, 3, 4]);
    expect(result.outlines.map((m) => m.row)).toEqual([0]);
    expect(result.labels).toHaveLength(5);
  });
  test('a new war competes for the same place as a campaign, with the incumbent margin', () => {
    const page = pageOf(
      [
        { row: 0, cls: 1, lon: -60, score: 820, t0: 3 },
        { row: 1, cls: 1, lon: -30, score: 819, t0: 2 },
        { row: 2, cls: 0, lon: -50, score: 800 },
        { row: 3, cls: 2, lon: 50, score: 700 },
        { row: 4, cls: 3, lat: 50, score: 600 },
        { row: 5, cls: 4, lat: -50, score: 500 },
      ],
      ['military campaign', 'war', 'earthquake', 'treaty', 'expedition'],
    );
    const engine = new EventQueryEngine(indexOf([page]));
    const rows = (t1: number) =>
      active(engine.query({ ...base, view: perspective(5.9), t1 }, t1 * 400).markers)
        .map((m) => m.row)
        .sort();
    expect(rows(1)).toEqual([2, 3, 4, 5]);
    expect(rows(2)).toEqual([2, 3, 4, 5]);
    expect(rows(3)).toEqual([0, 3, 4, 5]);
  });
  test('a descent reveals more of a single subject without replacing the opening group', () => {
    const rows = Array.from({ length: 25 }, (_, row) => ({
      row,
      lon: ((row % 5) - 2) * 2,
      lat: (Math.floor(row / 5) - 2) * 2,
    }));
    const engine = new EventQueryEngine(indexOf([pageOf(rows)]));
    const descend = (altitude: number, now: number) =>
      active(engine.query({ ...base, view: perspective(altitude) }, now).markers).map((m) => m.row);
    const world = descend(5.9, 0);
    const continent = descend(1.5, 400);
    const region = descend(0.37, 800);
    expect(world).toHaveLength(4);
    expect(continent).toHaveLength(8);
    expect(region).toHaveLength(16);
    expect(continent).toEqual(expect.arrayContaining(world));
    expect(region).toEqual(expect.arrayContaining(continent));
  });
  test.each(['lite', 'full'] as const)(
    '%s has its marker and label limits, and two per cell',
    (tier) => {
      const engine = new EventQueryEngine(indexOf([pageOf(island)]));
      const result = engine.query({ ...base, tier, view: perspective(0.002, 4000, 2500) }, 0);
      expect(result.markers).toHaveLength(tier === 'lite' ? 80 : 140);
      expect(result.labels).toHaveLength(tier === 'lite' ? 24 : 40);
      const cells = new Map<string, number>();
      for (const m of result.markers) {
        const cell = `${Math.floor(m.x / 64)},${Math.floor(m.y / 64)}`;
        cells.set(cell, (cells.get(cell) ?? 0) + 1);
      }
      expect(Math.max(...cells.values())).toBeLessThanOrEqual(2);
    },
  );
  test('keeps two to a cell as large as the marks’ size asks, so larger marks stand apart', () => {
    const view = perspective(0.002);
    const shown = (cellPx: number) => {
      const engine = new EventQueryEngine(indexOf([pageOf(island)]));
      const result = engine.query({ ...base, tier: 'full', view, cellPx }, 0);
      const cells = new Map<string, number>();
      for (const m of result.markers) {
        const cell = `${Math.floor(m.x / cellPx)},${Math.floor(m.y / cellPx)}`;
        cells.set(cell, (cells.get(cell) ?? 0) + 1);
      }
      expect(Math.max(...cells.values())).toBeLessThanOrEqual(2);
      return result.markers.length;
    };
    expect(shown(176)).toBeLessThan(shown(64));
  });
  test('asks for a declutter cell of some size', () => {
    const engine = new EventQueryEngine(indexOf([pageOf([{ row: 0 }])]));
    for (const cellPx of [0, -64, NaN, Infinity]) {
      expect(() => engine.query({ ...base, cellPx }, 0)).toThrow(/cell/);
    }
  });
  test('labels share two slots per cell, including a split parent context', () => {
    const engine = new EventQueryEngine(
      indexOf([
        pageOf([
          { row: 0, ext: [-20, -5, 20, 5] },
          { row: 1, parent: 0 },
          { row: 2, parent: 0 },
        ]),
      ]),
    );
    const result = engine.query(base, 0);
    expect(active(result.markers).map((m) => m.row)).toEqual([1, 2]);
    expect(active(result.labels).map((m) => m.row)).toEqual([0, 1]);
    expect(result.labels[0]?.context).toBe(true);
  });
  test('inclusive spans, horizon, viewport and focal exemption are independent', () => {
    const engine = new EventQueryEngine(
      indexOf([
        pageOf([
          { row: 0, lon: 180 },
          { row: 1, lon: 70 },
          { row: 2, t0: 10 },
          { row: 3, t0: 11, t1: 12 },
          { row: 4, t0: -50, t1: -40 },
          { row: 5, t0: -50, t1: -40 },
          { row: 6, t0: -50, t1: -40 },
        ]),
      ]),
    );
    const result = engine.query({ ...base, view: viewOf(0.5), focalQids: [5, 6, 7, 999] }, 0);
    expect(result.markers.map((m) => m.row)).toEqual([2, 4, 5, 6]);
    expect(result.labels).toHaveLength(4);
    expect(result.missingFocal).toEqual([999]);
    expect(project(base.view, 180, 0)).toBeUndefined();
  });
  test.each([19, 20])('a newcomer needs a full 20-point margin (%i)', (margin) => {
    const engine = new EventQueryEngine(
      indexOf([
        pageOf([
          { row: 0, score: 1000 },
          { row: 1, score: 700 + margin, t0: 2 },
          { row: 2, score: 700 },
        ]),
      ]),
    );
    expect(active(engine.query({ ...base, t1: 1 }, 0).markers).map((m) => m.row)).toEqual([0, 2]);
    const next = engine.query(base, 400);
    expect(active(next.markers).map((m) => m.row)).toEqual(margin < 20 ? [0, 2] : [0, 1]);
    expect(active(next.labels).map((m) => m.row)).toEqual(margin < 20 ? [0, 2] : [0, 1]);
  });
  test('fades are reversible in presentation time and expired exits release their state', () => {
    const engine = new EventQueryEngine(indexOf([pageOf([{ row: 0 }])]));
    const first = engine.query(base, 0).markers[0]!;
    expect(first.fade.phase).toBe('in');
    expect(fadeOpacity(first.fade, 150)).toBe(0.5);
    const out = engine.query({ ...base, t0: 20, t1: 30 }, 150).markers[0]!;
    expect(out.fade.phase).toBe('out');
    const reversed = engine.query(base, 300).markers[0]!;
    expect(reversed.fade.from).toBe(0.25);
    expect(engine.query(base, 600).markers[0]!.fade.phase).toBe('steady');
    engine.query({ ...base, t0: 20, t1: 30 }, 700);
    expect(engine.query({ ...base, t0: 20, t1: 30 }, 1000).markers).toEqual([]);
  });
});

test('a family splits above 150px and returns below 120px, with parent context and labels', () => {
  const extent: [number, number, number, number] = [-10, -2, 10, 2];
  const engine = new EventQueryEngine(
    indexOf([
      pageOf([
        { row: 0, ext: extent },
        { row: 1, lon: -8, parent: 0 },
        { row: 2, lon: 8, parent: 0 },
      ]),
    ]),
  );
  const at = (px: number, now: number) => {
    const view = viewOf(1);
    const span = extentPixels(view, extent) / px;
    return engine.query({ ...base, view: viewOf(span) }, now);
  };
  expect(active(at(140, 0).markers).map((m) => m.row)).toEqual([0]);
  const split = at(151, 400);
  expect(active(split.markers).map((m) => m.row)).toEqual([1, 2]);
  expect(split.outlines[0]?.row).toBe(0);
  expect(active(split.labels).some((l) => l.row === 0 && l.context)).toBe(true);
  expect(active(at(130, 800).markers).map((m) => m.row)).toEqual([1, 2]);
  expect(active(at(119, 1200).markers).map((m) => m.row)).toEqual([0]);
});

test('an absent parent never suppresses a resident child; overlapping pages yield one marker', () => {
  const a = pageOf([{ row: 1, parent: 0 }]);
  const engine = new EventQueryEngine(indexOf([a, a]));
  expect(engine.query(base, 0).markers.map((m) => m.row)).toEqual([1]);
});

test('three nesting levels reveal each generation and retain every expanded ancestor', () => {
  const engine = new EventQueryEngine(
    indexOf([
      pageOf([
        { row: 0, qid: 78994, label: 'Napoleonic Wars', ext: [-20, -10, 20, 10] },
        { row: 1, qid: 199955, label: 'Hundred Days', parent: 0, ext: [-5, -2, 5, 2] },
        { row: 2, qid: 18643473, label: 'Waterloo campaign', parent: 1, ext: [-1, -0.5, 1, 0.5] },
        { row: 3, qid: 48314, label: 'Battle of Waterloo', parent: 2 },
      ]),
    ]),
  );
  for (const [step, span] of [8, 2, 0.5, 0.1, 0.5, 2.2, 9].entries()) {
    const level = step <= 3 ? step : 6 - step;
    const result = engine.query({ ...base, view: viewOf(span) }, step * 400);
    expect(active(result.markers).map((m) => m.row)).toEqual([level]);
    expect(
      active(result.outlines)
        .map((m) => m.row)
        .sort(),
    ).toEqual(Array.from({ length: level }, (_, i) => i));
  }
});

test('a collapsed parent beyond the horizon never hides its visible child at the limb', () => {
  const engine = new EventQueryEngine(
    indexOf([
      pageOf([
        { row: 0, ext: [0, 0, 11, 0] },
        { row: 1, lon: 11, parent: 0 },
      ]),
    ]),
  );
  expect(
    active(engine.query({ ...base, view: viewOf(2.2, 90) }, 0).markers).map((m) => m.row),
  ).toEqual([1]);
});

test('an island-scale view within a large parent extent still reveals the child', () => {
  const view = perspective(0.001, 1440, 900, 7, 3);
  const engine = new EventQueryEngine(
    indexOf([
      pageOf([
        { row: 0, ext: [-60, -30, 60, 30] },
        { row: 1, lon: 7, lat: 3, parent: 0 },
      ]),
    ]),
  );
  const result = engine.query({ ...base, view }, 0);
  expect(active(result.markers).map((m) => m.row)).toEqual([1]);
  expect(result.outlines[0]?.anchorVisible).toBe(false);
});

test('exiting marks follow the camera and disappear behind the horizon during a fade', () => {
  const engine = new EventQueryEngine(indexOf([pageOf([{ row: 0 }])]));
  const first = engine.query(base, 0);
  const next = engine.query({ ...base, view: viewOf(2.2, 180) }, 200);
  expect(next.markers[0]?.fade.phase).toBe('out');
  expect(next.markers[0]?.anchorVisible).toBe(false);
  expect(first.markers[0]?.fade.phase).toBe('in'); // prior results are value snapshots
});

test('the real fixture can be queried at Waterloo with both budgets, without a worker', async () => {
  const release = readStageRecord<EventsRelease>('event-files');
  const index = new EventIndex(release);
  index.plan();
  for (const f of release.files)
    index.add(f.key, await decodePage(readFixtureFile(f.key).buffer, f));
  const engine = new EventQueryEngine(index);
  const day = dayFromIso('1815-06-18');
  for (const tier of ['lite', 'full'] as const) {
    const result = engine.query(
      { t0: day, t1: day, tier, view: viewOf(0.02, 4.41222, 50.67806), cellPx: 64 },
      0,
    );
    expect(result.markers.some((m) => m.qid === 48314 && !m.focal)).toBe(true);
    expect(result.labels.some((m) => m.text === 'Battle of Waterloo')).toBe(true);
    expect(
      active(result.outlines)
        .map((m) => m.qid)
        .sort(),
    ).toEqual([78994, 199955, 18643473].sort());
    expect(result.markers.length).toBeLessThanOrEqual(tier === 'lite' ? 80 : 140);
  }
});
