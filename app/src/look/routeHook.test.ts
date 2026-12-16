import { describe, expect, it } from 'vitest';
import type { FxRelease } from '../data/release';
import { parseRoute } from '../data/route';
import { dirOf } from '../story/effects/geo';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import {
  createRouteUniforms,
  disposeRouteTextures,
  ROUTE_COLUMNS,
  ROUTE_HEADER,
  ROUTE_ROWS,
  setRouteData,
} from './routeHook';

const magellan = () => {
  const fx = readStageRecord<FxRelease>('fx');
  return parseRoute(readFixtureFile(fx['magellan/route']!.key).buffer);
};

describe('the analytic route inlay index', () => {
  it('finds every built arc through either side of the dateline and at cell edges', () => {
    const route = magellan();
    const u = createRouteUniforms();
    setRouteData(u, [route]);
    const data = u.lookRouteGeometry.value.image.data as Float32Array;
    const failures: string[] = [];
    let row = 0;
    for (let i = 0; i < route.pts.length - 1; i++) {
      const a = route.pts[i]!;
      const b = route.pts[i + 1]!;
      const start = dirOf([a[0], a[1]]);
      const end = dirOf([b[0], b[1]]);
      if (start.distanceTo(end) < 1e-10) continue;
      const base = ROUTE_HEADER + row * 16;
      if (data[base + 12] !== a[3] || data[base + 13] !== i) failures.push('arc ' + i);
      // Densified arcs are short: normalized chord samples stay inside the same padded cap.
      for (const f of [0, 0.5, 1]) {
        const at = start.clone().lerp(end, f).normalize();
        const lon = (Math.atan2(at.x, at.z) * 180) / Math.PI;
        const lat = (Math.asin(at.y) * 180) / Math.PI;
        const x = Math.floor((lon + 180) / 5) % ROUTE_COLUMNS;
        const y = Math.min(35, Math.floor((lat + 90) / 5));
        const cell = y * ROUTE_COLUMNS + x;
        const offset = data[cell * 2]!;
        const count = data[cell * 2 + 1]!;
        if (!data.subarray(offset, offset + count).includes(row))
          failures.push(`segment ${i}, fraction ${f}`);
      }
      row += 1;
    }
    expect({ checked: row > 0, failures }).toEqual({ checked: true, failures: [] });
    disposeRouteTextures(u);
  });

  it('keeps every reference after the arcs, including when two routes share a cell', () => {
    const route = magellan();
    const u = createRouteUniforms();
    setRouteData(u, [route, route]);
    const data = u.lookRouteGeometry.value.image.data as Float32Array;
    let cursor = data[0]!;
    const arcs = (cursor - ROUTE_HEADER) / 16;
    const failures: number[] = [];
    const seen = new Set<number>();
    for (let cell = 0; cell < ROUTE_COLUMNS * ROUTE_ROWS; cell++) {
      const count = data[cell * 2 + 1]!;
      if (data[cell * 2] !== cursor || count % 2) failures.push(cell);
      for (let i = 0; i < count; i++) {
        const row = data[cursor++]!;
        if (row < 0 || row >= arcs) failures.push(cell);
        seen.add(row);
      }
    }
    expect({ covered: arcs > 0 && seen.size === arcs, failures }).toEqual({
      covered: true,
      failures: [],
    });
    setRouteData(u, []);
    expect(u.lookRouteGeometry.value.image.width).toBe(1);
    disposeRouteTextures(u);
  });
});
