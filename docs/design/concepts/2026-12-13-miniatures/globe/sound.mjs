// A place has a fixed display anchor, a turn about the local vertical, and an
// illustrative size in km. The central patch holds every site, even at 150%.
import * as T from 'three';
import { dirOf, tangents, EARTH_KM } from '../story/effects/geo';
import { pieces } from 'virtual:sound-pieces';
import { controls } from 'virtual:sound-controls';
const patch = { at: [12.63, 55.81], scale: 56 };
const rad = Math.PI / 180;
const sites = [
  { name: 'Roskilde', at: [12.034, 55.587], turn: -16, size: 8.4, base: 0.083 },
  { name: 'Copenhagen', at: [12.6, 55.703], turn: 61, size: 8.75, port: true },
  { name: 'Malmö', at: [12.96, 55.607], turn: -116, size: 8.7, port: true },
  { name: 'Lund', at: [13.22, 55.736], turn: 19, size: 8.4, base: 0.134 },
  { name: 'Helsingør', at: [12.558, 55.992], turn: 53, size: 7.1, port: true },
  { name: 'Helsingborg', at: [12.772, 56.067], turn: 8, size: 7.7, base: 0.1 },
];
function layout() {
  const rows = [];
  for (const [i, site] of sites.entries()) {
    // First and last dates of the reveal, then optional start and end of retirement.
    const add = (name, x, z, dates = [], s = 1, angle = 0, y = 0) =>
      rows.push({ i, name, x, y, z, dates, s, angle: angle * rad });
    if (site.port) {
      const start = [0, 1150, 1220, 0, 1185][i];
      const growth = [0, 1210, 1260, 0, 1426][i];
      const quay = (x, a, b) => add('quay', x, -0.112, [a, b]);
      quay(-0.175, start - 18, start + 8);
      add(
        'fishing',
        -0.115,
        0.272,
        [start - 13, start + 7, growth + 8, growth + 35],
        1.19,
        i === 2 ? -35 : -19,
      );
      add('cargo', -0.176, -0.063, [start + 2, start + 28], 0.84, 0, 0.042);
      add('timber', -0.166, -0.215, [start + 7, start + 36], 1, 0, 0.071);
      quay(0.16, growth, growth + 19);
      add('redStore', 0.153, -0.169, [growth + 8, growth + 34], 1, 0, 0.042);
      add(
        ['', 'scarlet', 'seaGreen', '', 'gold'][i],
        i === 2 ? 0.075 : 0.087,
        i === 2 ? 0.416 : 0.328,
        [growth + 19, growth + 49],
        1,
        i === 2 ? -38 : -23,
      );
      const extra = [0, 1290, 1315, 0, 1461][i];
      quay(-0.51, extra, extra + 15);
      add('slateStore', -0.511, -0.164, [extra + 6, extra + 24], 0.94, 0, 0.042);
      add('rowboat', -0.495, 0.232, [extra + 16, extra + 39], 0.78, 9);
      if (i !== 4) {
        const t = i === 1 ? 1390 : 1410;
        quay(0.495, t, t + 16);
        add('cargo', 0.492, -0.115, [t + 11, t + 31], 1, 0, 0.042);
        add('redRoof', 0.49, -0.245, [t + 14, t + 37], 1, 0, 0.041);
        add('rowboat', 0.6, 0.18, [t + 33, t + 59], 0.68, 15);
        if (i === 1) add('gold', -0.446, 0.579, [1440, 1490], 0.59, -42);
      }
    } else {
      const castle = i === 5;
      if (castle) {
        add('bank', -0.104, -0.129);
        add('oldTower', -0.104, -0.129, [0, 0, 1302, 1314], 1, 0, 0.109);
        add('keep', -0.104, -0.129, [1307, 1321], 1, 0, 0.113);
      } else {
        if (i === 0) {
          add('timber', -0.059, -0.077, [0, 0, 1185, 1210], 1.52);
          add('brickChurch', -0.074, -0.098, [1180, 1280], 1.22);
        } else add('cathedral', -0.062, -0.099, [], 1.18);
        add('redStall', -0.077, 0.255, [i === 0 ? 1270 : 1185, i === 0 ? 1289 : 1211], 0.96);
        add('blueStall', 0.138, 0.255, [i === 0 ? 1335 : 1250, i === 0 ? 1356 : 1273], 0.96);
      }
      const first = castle ? 1210 : i === 0 ? 1190 : 1150;
      add('timber', 0.319, -0.14, [], 1.08, -17);
      add('straw', -0.427, 0.21, [], 0.94, 18);
      add('birch', 0.465, -0.27, [], 0.94);
      add('birch', -0.544, -0.15, [], 1.1);
      add('birch', 0.504, -0.158, [], 0.72);
      const houses = castle
        ? [
            [0.319, 0.087, -19],
            [0.17, 0.293, -15],
            [-0.28, 0.308, 18],
            [-0.06, 0.322, 10],
            [0.318, -0.366, 10],
            [0.427, 0.275, -7],
          ]
        : [
            [-0.368, -0.061, 13],
            [0.361, 0.108, -13],
            [-0.254, 0.388, 7],
            [0.316, 0.356, -6],
            [0.203, -0.337, 10],
            [-0.396, -0.308, -18],
          ];
      houses.forEach(([x, z, angle], j) => {
        const y = first + j * (castle ? 49 : 53);
        add(
          ['redRoof', 'slate', 'redRoof', 'straw', 'slate', 'redRoof'][j],
          x,
          z,
          [y, y + 34],
          j === 2 ? 0.86 : 1,
          angle,
        );
      });
    }
  }
  return rows;
}
function frame(at, alt = 0) {
  const up = dirOf(at),
    { east, north } = tangents(at);
  return new T.Matrix4()
    .makeBasis(east, up, north.negate())
    .setPosition(up.multiplyScalar(EARTH_KM + alt));
}
const ease = (x) => {
  x = Math.max(0, Math.min(x, 1));
  return x * x * (3 - 2 * x);
};
function progress([a, b, c, d], y) {
  return (a ? ease((y - a) / (b - a)) : 1) * (c ? 1 - ease((y - c) / (d - c)) : 1);
}
export function sound(tools, batch) {
  const model = new T.Group(),
    rows = layout();
  const shadeStrength = { value: 0.68 };
  model.name = 'Øresund';
  const inv = frame(patch.at).scale(new T.Vector3().setScalar(patch.scale)).invert();
  const stations = sites.map((site) => {
    const frameAt = inv
      .clone()
      .multiply(frame(site.at, site.base))
      .multiply(new T.Matrix4().makeRotationY(site.turn * rad));
    return {
      frameAt,
      center: new T.Vector3().setFromMatrixPosition(frameAt),
      bounds: new T.Box3(),
      members: [],
    };
  });
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.name)) groups.set(row.name, []);
    groups.get(row.name).push(row);
  }
  const types = [];
  // Keep both finishes resident for an immediate comparison. Only one draws.
  for (const cast of [false, true]) {
    const build = pieces(tools, batch, cast);
    for (const [name, instances] of groups) {
      const meshes = build(name, instances.length);
      const first = model.children.length;
      model.add(...meshes);
      types.push({ cast, instances, meshes, first });
    }
  }
  const ui = controls(sites);
  const transform = new T.Object3D(),
    matrix = new T.Matrix4(),
    box = new T.Box3();
  let previous;
  function tick(proxy, status) {
    const year = ui.currentYear(),
      factor = ui.factor();
    const brass = ui.brass(),
      state = year + '-' + factor + '-' + brass;
    if (state === previous) return false;
    previous = state;
    const active = year >= 1150 && year < 1501;
    for (const s of stations) {
      s.bounds.makeEmpty();
      s.members.length = 0;
    }
    status.year = year;
    status.factor = factor;
    status.draws = 0;
    status.visibleTriangles = 0;
    const switched = brass !== status.brass;
    status.brass = brass;
    shadeStrength.value = brass ? 0.78 : 0.68;
    let dirty = switched;
    for (const { cast, instances, meshes, first } of types) {
      if (cast !== brass) {
        if (switched)
          meshes.forEach((mesh, j) => {
            mesh.visible = proxy.children[first + j].visible = false;
          });
        continue;
      }
      let count = 0,
        changed = switched;
      for (const row of instances) {
        const { i, dates, s, x, y, z, angle } = row;
        const station = stations[i];
        const t = active ? progress(dates, year) : 0;
        const unit = sites[i].size * factor;
        const size = t < 0.004 ? 0 : t * unit;
        if (row.last !== size) changed = true;
        row.last = size;
        if (!size) continue;
        transform.position.set(x * unit, y * unit, z * unit);
        transform.rotation.y = angle;
        transform.scale.setScalar(s * size);
        transform.updateMatrix();
        matrix.multiplyMatrices(station.frameAt, transform.matrix);
        station.members.push(row.name);
        for (const mesh of meshes) {
          mesh.setMatrixAt(count, matrix);
          station.bounds.union(box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix));
        }
        count++;
      }
      for (const [j, mesh] of meshes.entries()) {
        const shade = proxy.children[first + j];
        shade.instanceMatrix = mesh.instanceMatrix;
        shade.count = mesh.count = count;
        shade.visible = mesh.visible = count > 0;
        if (changed) mesh.instanceMatrix.needsUpdate = true;
        if (count) {
          status.draws++;
          status.visibleTriangles += (mesh.geometry.attributes.position.count / 3) * count;
        }
      }
      dirty ||= changed;
    }
    return dirty;
  }
  function project(screen, status, view) {
    const onMap = [];
    for (const [i, station] of stations.entries()) {
      const { center, bounds, members } = station;
      if (!members.length) continue;
      const [x, y] = screen(center.x, center.y, center.z);
      const corners = [];
      for (const a of [bounds.min.x, bounds.max.x])
        for (const b of [bounds.min.y, bounds.max.y])
          for (const c of [bounds.min.z, bounds.max.z]) corners.push(screen(a, b, c));
      const xs = corners.map((p) => p[0]),
        ys = corners.map((p) => p[1]);
      const extent = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      onMap.push({ name: sites[i].name, i, x, y, extent, members: members.slice() });
    }
    status.sites = onMap;
    ui.draw(onMap, view);
  }
  return { model, tick, project, shadeStrength, start: () => ui.start(patch), hide: ui.hide };
}
