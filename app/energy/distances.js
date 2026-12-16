/* global document */
import { Vector3 } from 'three';
import { dirOf, tangents, EARTH_KM } from '/src/story/effects/geo.ts';
function svg(parent, name, cls) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  node.setAttribute('class', cls);
  parent.append(node);
  return node;
}
// Arc distances measured from a field reference. Reproject the small circles
// with the globe so they remain attached when panning and tilting.
export function distances(parent) {
  const grid = svg(parent, 'svg', 'ps-ranges');
  grid.setAttribute('aria-hidden', 'true');
  const circles = svg(grid, 'path', 'ps-circle'),
    ticks = svg(grid, 'path', 'ps-strikes');
  const bearing = [0, 1].map(() => svg(grid, 'text', 'ps-measure'));
  const v = new Vector3();
  function render(p, scale, cast, edge) {
    grid.style.display = p ? 'block' : 'none';
    if (!p) return;
    const center = dirOf(p.at),
      { east, north } = tangents(p.at);
    const locate = (angle, km) => {
      const a = (angle * Math.PI) / 180,
        r = km / EARTH_KM;
      return cast(
        v
          .copy(center)
          .multiplyScalar(Math.cos(r))
          .addScaledVector(east, Math.sin(a) * Math.sin(r))
          .addScaledVector(north, Math.cos(a) * Math.sin(r)),
      );
    };
    let lines = '',
      marks = '';
    const coord = (p) => p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    const distances = scale === 'site' ? [5, 10] : [10, 30];
    distances.forEach((km, i) => {
      let pen = false;
      for (let a = 0; a <= 360; a += 2) {
        const q = locate(a, km);
        if (!q) {
          pen = false;
          continue;
        }
        lines += (pen ? 'L' : 'M') + coord(q);
        pen = true;
        if (a % 10 === 0 && a < 360) {
          const t = locate(a, km + km * (a % 90 === 0 ? 0.054 : a % 30 === 0 ? 0.032 : 0.015));
          if (t) marks += 'M' + coord(q) + 'L' + coord(t);
        }
      }
      const label = bearing[i],
        q = locate(i ? 291 : 62, km);
      if (q && q.x > 55 && q.x < edge - 55) {
        label.setAttribute('x', q.x);
        label.setAttribute('y', q.y);
        label.textContent = km + ' km';
      } else label.textContent = '';
    });
    circles.setAttribute('d', lines);
    ticks.setAttribute('d', marks);
  }
  return { grid, render };
}
