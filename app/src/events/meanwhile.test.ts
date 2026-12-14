import { expect, test } from 'vitest';
import { tunables } from '../config/tunables';
import type { EventsRelease } from '../data/release';
import { dayFromIso } from '../story/dates';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import { indexOf, pageOf, viewOf } from '../test/events';
import { decodePage } from './page';
import { meanwhileEvents, relatedEvents, type MeanwhileQuery } from './meanwhile';
import { EventIndex } from './residency';

const EARTH_KM = 6371.0088;
const DEG = Math.PI / 180;
function km([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const cos =
    Math.sin(lat1 * DEG) * Math.sin(lat2 * DEG) +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.cos((lon2 - lon1) * DEG);
  return Math.acos(Math.min(1, Math.max(-1, cos))) * EARTH_KM;
}
// Rows are in score order. At the equator 30° of longitude is 3,336 km. viewOf(span) looks
// straight down on the unit globe, `span` radii across a 1440x900 viewport: 0.2 shows ±6°.
const base: MeanwhileQuery = {
  t0: 1,
  t1: 10,
  center: [0, 0],
  view: viewOf(0.2),
  count: 3,
  exclude: [],
  focalQids: [],
};
const rows = (query: Partial<MeanwhileQuery>, index = spread()) =>
  meanwhileEvents(index, { ...base, ...query }).map((e) => e.row);
function spread() {
  return indexOf([
    pageOf([
      { row: 0, lon: 0, lat: 0 },
      { row: 1, lon: 30, lat: 0 },
      { row: 2, lon: 31, lat: 0 },
      { row: 3, lon: -40, lat: 0, t0: 50, t1: 60 },
      { row: 4, lon: -40, lat: 0 },
      { row: 5, lon: 0, lat: 60 },
      { row: 6, lon: 90, lat: 0 },
    ]),
  ]);
}

test('picks the best-scored events in the now window, away from the view and each other', () => {
  expect(rows({})).toEqual([1, 4, 5]);
});

test('what the screen shows stays out, however far from the center', () => {
  // 1.2 radii across shows 37° of longitude either side of the center and 22° of latitude.
  expect(rows({ view: viewOf(1.2) })).toEqual([4, 5, 6]);
});

test("what lies past the viewport's edges or the limb is elsewhere, however near", () => {
  const index = indexOf([
    pageOf([
      { row: 0, lon: 25, lat: 0 },
      { row: 1, lon: 0, lat: 25 },
      { row: 2, lon: 100, lat: 0 },
    ]),
  ]);
  expect(rows({ view: viewOf(1.2) }, index)).toEqual([1, 2]);
});

test('at world view, Meanwhile names what happens on the far side of the globe', () => {
  const index = indexOf([
    pageOf([
      { row: 0, lon: 60, lat: 0 },
      { row: 1, lon: -80, lat: 30 },
      { row: 2, lon: 180, lat: 0 },
      { row: 3, lon: -120, lat: 10 },
      { row: 4, lon: 110, lat: -40 },
    ]),
  ]);
  expect(rows({ view: viewOf(2.2) }, index)).toEqual([2, 3, 4]);
});

test('an excluded event, drawn on the globe, leaves room for the next', () => {
  expect(rows({ exclude: [2] })).toEqual([2, 4, 5]);
});

test('an event longer than the window and 92 days stays out of it', () => {
  const index = indexOf([
    pageOf([
      { row: 0, lon: 30, t0: 1, t1: 200 },
      { row: 1, lon: -60 },
    ]),
  ]);
  expect(rows({}, index)).toEqual([1]);
  expect(rows({ t0: 1, t1: 91 }, index)).toEqual([1]);
  expect(rows({ t0: 1, t1: 250 }, index)).toEqual([0, 1]);
});

test('a parent never stands with its child, whichever scores higher', () => {
  const warFirst = indexOf([
    pageOf([
      { row: 0, lon: 30 },
      { row: 1, lon: 60, parent: 0 },
      { row: 2, lon: -60 },
    ]),
  ]);
  expect(rows({}, warFirst)).toEqual([0, 2]);
  const battleFirst = indexOf([
    pageOf([
      { row: 0, lon: 60, parent: 1 },
      { row: 1, lon: 30 },
      { row: 2, lon: -60 },
    ]),
  ]);
  expect(rows({}, battleFirst)).toEqual([0, 2]);
});

test('neither a focal event nor its part-of kin is picked, though its siblings may be', () => {
  // A war (0) with a campaign (1) holding two battles (2, 3), and another war (4).
  const index = indexOf([
    pageOf([
      { row: 0, qid: 100, lon: 30 },
      { row: 1, qid: 101, lon: 60, parent: 0 },
      { row: 2, qid: 102, lon: 90, lat: 30, parent: 1 },
      { row: 3, qid: 103, lon: -60, parent: 1 },
      { row: 4, qid: 104, lon: -120 },
      { row: 5, qid: 105, lon: 150, parent: 0 },
    ]),
  ]);
  expect(rows({ count: 6 }, index)).toEqual([0, 4]);
  expect(rows({ count: 6, focalQids: [102] }, index)).toEqual([3, 4, 5]);
  expect(rows({ count: 6, focalQids: [101] }, index)).toEqual([4, 5]);
  expect(rows({ count: 6, focalQids: [100] }, index)).toEqual([4]);
});

test('an inherited or derived place is no place to fly to', () => {
  const index = indexOf([
    pageOf([
      { row: 0, lon: 30, flags: 1 },
      { row: 1, lon: 60, flags: 2 },
      { row: 2, lon: -60, flags: 4 | 8 | 16 },
      { row: 3, lon: -90 },
    ]),
  ]);
  expect(rows({}, index)).toEqual([2, 3]);
});

test('entries describe themselves: label, parent, dates and place', () => {
  const index = indexOf([
    pageOf([
      { row: 0, qid: 78994, label: 'Napoleonic Wars', lon: 30 },
      { row: 1, qid: 26013, label: 'War of 1812', lon: -60, lat: 40, t0: 2, t1: 9 },
    ]),
  ]);
  const [, entry] = meanwhileEvents(index, base);
  expect(entry).toEqual({
    row: 1,
    qid: 26013,
    label: 'War of 1812',
    t0: 2,
    t1: 9,
    prec: 11,
    at: [-60, 40],
    cls: 0,
    flags: 0,
    score: 999,
  });
});

test('no count asks for nothing, and a malformed question throws', () => {
  expect(rows({ count: 0 })).toEqual([]);
  for (const bad of [
    { t0: 10, t1: 1 },
    { center: [0, 91] as [number, number] },
    { center: [Number.NaN, 0] as [number, number] },
    { count: 1.5 },
    { exclude: [0.5] },
    { focalQids: [Number.NaN] },
  ])
    expect(() => meanwhileEvents(spread(), { ...base, ...bad })).toThrow('invalid meanwhile');
  const flat = { ...base, view: { ...base.view, width: 0 } };
  expect(() => meanwhileEvents(spread(), flat)).toThrow('invalid event view');
});

test('a comparison needs two short, precisely dated events of the same kind close together', () => {
  const day = dayFromIso('1755-11-01');
  const adjacent = { t0: day + 1, t1: day + 1, lon: -9, lat: 38.7 };
  const index = indexOf([
    pageOf(
      [
        { row: 0, qid: 191055, t0: day, t1: day, lon: -9.13902, lat: 38.70804 },
        { ...adjacent, row: 1, prec: 10 },
        { ...adjacent, row: 2, flags: 1 },
        { ...adjacent, row: 3, flags: 2 },
        { ...adjacent, row: 4, t1: day + 32 },
        { ...adjacent, row: 5, t0: day - 32, t1: day - 32 },
        { ...adjacent, row: 6, lat: 48 },
        { ...adjacent, row: 7, cls: 1 },
        { row: 8, qid: 115809087, t0: day + 26, t1: day + 26, lon: -5, lat: 34.08 },
      ],
      ['earthquake', 'tsunami'],
    ),
  ]);
  const picks = relatedEvents(index, 191055);
  expect(picks).toMatchObject([{ from: 191055, qid: 115809087, kind: 'compare', days: 26 }]);
  expect(picks[0]).not.toHaveProperty('context');
  expect(relatedEvents(index, 115809087)).toMatchObject([{ qid: 191055, days: -26 }]);
  expect(relatedEvents(index, 2)).toEqual([]);
  expect(relatedEvents(index, 3)).toEqual([]);
});

test('battles need a resident, named common parent within two generations and a year', () => {
  const index = indexOf([
    pageOf([
      { row: 0, parent: 1 },
      { row: 1, label: 'Campaign', parent: 2 },
      { row: 2, label: 'War', parent: 3 },
      { row: 3, label: 'Wider conflict' },
      { row: 4, parent: 3 },
      { row: 5, parent: 2, t0: 367, t1: 367 },
      { row: 6, parent: 99 },
      { row: 7, parent: 99 },
      { row: 8 },
      { row: 9, parent: 1, t0: 366, t1: 366 },
    ]),
  ]);
  expect(relatedEvents(index, 1)).toMatchObject([
    { row: 9, kind: 'shared', context: 'Campaign', days: 365 },
  ]);
  expect(relatedEvents(index, 7)).toEqual([]);
  expect(relatedEvents(index, 9)).toEqual([]);
});

test('shared context comes before comparison, then same-day and nearby starts in a week', () => {
  const index = indexOf([
    pageOf(
      [
        { row: 0, parent: 1 },
        { row: 1, label: 'Sequence' },
        { row: 2, lon: 1, t0: 2 },
        { row: 3, parent: 1, lon: 6, t0: 2 },
        { row: 4, parent: 1, lon: 1, t0: 3 },
        { row: 5, parent: 1, lon: 7 },
      ],
      ['earthquake'],
    ),
  ]);
  expect(relatedEvents(index, 1).map((e) => e.row)).toEqual([5, 4, 3]);
});

test('a second record on the same day needs a shared context and a different place', () => {
  const index = indexOf([
    pageOf(
      [
        { row: 0, parent: 1 },
        { row: 1, label: 'Sequence' },
        { row: 2, parent: 1 },
        { row: 3, lon: 0.1 },
      ],
      ['earthquake'],
    ),
  ]);
  expect(relatedEvents(index, 1)).toEqual([]);
});

test('the fixture at Waterloo finds events of 1815 with places of their own, far from Belgium', async () => {
  const release = readStageRecord<EventsRelease>('event-files');
  const index = new EventIndex(release);
  index.plan();
  for (const f of release.files)
    index.add(f.key, await decodePage(readFixtureFile(f.key).buffer, f));
  // A ten-year ruler's now window. The fixture holds 1815-1817 around Europe, and what June 1815
  // alone holds 2,000 km from Belgium has only inherited places.
  const day = dayFromIso('1815-06-18');
  const window = (3652.425 * 0.1) / 2;
  const query: MeanwhileQuery = {
    t0: day - window,
    t1: day + window,
    center: [4.41222, 50.67806],
    view: viewOf(3000 / 6371, 4.41222, 50.67806),
    count: tunables.meanwhileCount,
    exclude: [48314],
    focalQids: [48314],
  };
  const picks = meanwhileEvents(index, query);
  expect(picks.length).toBeGreaterThan(0);
  expect(picks.length).toBeLessThanOrEqual(tunables.meanwhileCount);
  for (const [n, pick] of picks.entries()) {
    expect(pick.t0 <= query.t1 && pick.t1 >= query.t0).toBe(true);
    expect(pick.t1 - pick.t0).toBeLessThanOrEqual(2 * window);
    expect(pick.flags & 3).toBe(0);
    expect(km(pick.at, query.center)).toBeGreaterThanOrEqual(tunables.meanwhileMinKm);
    for (const other of picks.slice(0, n))
      expect(km(pick.at, other.at)).toBeGreaterThanOrEqual(tunables.meanwhileMinKm);
  }
  expect(picks.map((p) => p.score)).toEqual(picks.map((p) => p.score).sort((a, b) => b - a));
});
