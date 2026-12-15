import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import type { OilRelease } from '../data/release';
import { FrameContext } from '../scene/frameContext';
import { jacketBox, placeJacket, shelfModel } from './shelfModels';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import { output, type OilCatalog } from './oil';
import {
  inCohort,
  shelfPriority,
  shelfQuantity,
  shelfYear,
  structureFor,
  type ShelfState,
} from './shelf';

const { key } = readStageRecord<OilRelease>('oil');
const { fields } = JSON.parse(new TextDecoder().decode(readFixtureFile(key))) as OilCatalog;
const field = (name: string) => fields.find((f) => f.name === name)!;

test('annual shelf totals in Sm³ and the first fields north of 62° follow the ruler', () => {
  const readings = [1971, 1992, 1993, 1997, 2000].map((year) => {
    const { set, total, north, furthest } = shelfYear(fields, year);
    return [year, set.length, total, north.length, furthest?.name];
  });
  expect(readings).toEqual([
    [1971, 1, 357_000, 0, 'Ekofisk'],
    [1992, 21, 123_998_000, 0, 'Snorre'],
    [1993, 24, 131_843_000, 1, 'Draugen'],
    [1997, 33, 175_914_000, 4, 'Norne'],
    [2000, 36, 181_183_000, 5, 'Norne'],
  ]);
});

test('the 1992 comparison keeps the same producers, including small fields', () => {
  expect(fields.filter(inCohort)).toHaveLength(21);
  expect(inCohort(field('Cod'))).toBe(true);
  expect(inCohort(field('Balder'))).toBe(false);
  expect(shelfYear(fields, 1992).cohort).toBe(123_998_000);
  expect(shelfYear(fields, 2000).cohort).toBe(94_255_000);
});

test('a gap between reports, a zero and a small positive volume read differently', () => {
  expect(shelfQuantity(output(field('Balder'), 1992))).toBe('No figure');
  expect(shelfQuantity(0)).toBe('0');
  expect(shelfQuantity(output(field('Cod'), 1992))).toBe('<0.1');
  expect(shelfQuantity(output(field('Statfjord'), 2000))).toBe('10.9');
});

test('Ekofisk produces before its steel platform and each cast appears at first use', () => {
  expect(output(field('Ekofisk'), 1971)).toBe(357_000);
  const debut = (name: string, year: number) => [
    structureFor(name, year - 1)?.model,
    structureFor(name, year)?.model,
  ];
  expect(debut('Ekofisk', 1974)).toEqual([undefined, 'jacket']);
  expect(debut('Statfjord', 1979)).toEqual([undefined, 'fixed']);
  expect(debut('Draugen', 1993)).toEqual([undefined, 'shaft']);
  expect(debut('Norne', 1997)).toEqual([undefined, 'ship']);
  expect(debut('Åsgard', 1999)).toEqual([undefined, 'ship']);
});

test('the jacket clears the sea without shifting the waterline or leaving its pick area', () => {
  const cast = shelfModel('jacket');
  const frame = new FrameContext();
  const field = new Vector3(0, 0, 1);
  frame.camera.set(0.12, -0.08, 2);
  const size = 0.07;
  placeJacket(cast, field, frame, size);
  const fromEye = (p: Vector3) => p.clone().sub(frame.camera).normalize();
  expect(fromEye(cast.position).distanceTo(fromEye(field))).toBeLessThan(1e-8);
  expect(cast.scale.x / frame.camera.distanceTo(cast.position)).toBeCloseTo(
    size / frame.camera.distanceTo(field),
  );
  const bounds = jacketBox(0, 0, 1);
  const geometry = cast.geometry;
  geometry.applyQuaternion(cast.quaternion);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(cast.position.z + min.z * cast.scale.z).toBeGreaterThan(1);
  expect(min.x).toBeGreaterThanOrEqual(bounds.left);
  expect(max.x).toBeLessThanOrEqual(bounds.right);
  expect(-max.y).toBeGreaterThanOrEqual(bounds.top);
  expect(-min.y).toBeLessThanOrEqual(bounds.bottom);
  geometry.dispose();
  cast.material.dispose();
});

test('reader emphasis yields to a selected field within the active comparison', () => {
  const year = shelfYear(fields, 2000);
  const lead = (reader: ShelfState['reader'], focus: string | null = null, cohort = false) => {
    const state = { reader, focus, cohort, year: 2000 };
    return year.set.toSorted(
      (a, b) => shelfPriority(b, state, year) - shelfPriority(a, state, year),
    )[0]?.name;
  };
  expect(lead('energy')).toBe('Statfjord');
  expect(lead('geography')).toBe('Norne');
  expect(lead('materials')).toBe('Åsgard');
  expect(lead('materials', 'Draugen')).toBe('Draugen');
  expect(lead('energy', 'Draugen', true)).toBe('Statfjord');
});
