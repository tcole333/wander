import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CircleGeometry,
  CylinderGeometry,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const up = new Vector3(0, 1, 0);
const brass = 0xb4a788,
  edge = 0xe2d9bb,
  worn = 0x816e4d;
const dark = 0x514333,
  cut = 0x232424,
  steel = 0x728282,
  pale = 0xe6e3d9;

/** A symbolic steel jacket. The origin lies between the feet at water level. */
export function ekofiskModel() {
  const parts: BufferGeometry[] = [];
  // Pack linear color and opacity into four bytes. Shade the lower edge of each cut.
  function add(g: BufferGeometry, tint: number, x: number, y: number, z: number, shade = 1) {
    const color = new Color(tint);
    const p = g.getAttribute('position');
    const rgb = new BufferAttribute(new Uint8Array(4 * p.count), 4, true);
    for (let i = 0; i < p.count; i++) {
      const s = p.getY(i) < 0 ? shade : 1;
      rgb.setXYZW(i, color.r * s, color.g * s, color.b * s, 1);
    }
    g.deleteAttribute('uv');
    g.setAttribute('color', rgb);
    parts.push(g.translate(x, y, z));
  }

  // Pull the top ring in to give the lamp a narrow bevel to catch.
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    lip = 0,
  ) {
    const g = new BoxGeometry(w, h, d, 1, lip ? 2 : 1, 1);
    if (lip) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) === 0) p.setY(i, h / 2 - lip);
        else if (p.getY(i) > 0) {
          p.setX(i, p.getX(i) * (1 - (2 * lip) / w));
          p.setZ(i, p.getZ(i) * (1 - (2 * lip) / d));
        }
      }
      g.computeVertexNormals();
    }
    add(g, tint, x, y, z, lip ? 0.48 : 0.7);
  }
  function rod(a: Point, b: Point, r: number, tint: number) {
    const mid = new Vector3(...a);
    const end = new Vector3(...b);
    const beam = new CylinderGeometry(r, r, mid.distanceTo(end), 7, 1, true);
    beam.applyQuaternion(new Quaternion().setFromUnitVectors(up, end.clone().sub(mid).normalize()));
    mid.lerp(end, 0.5);
    add(beam, tint, mid.x, mid.y, mid.z);
  }
  function turn(x: number, y: number, z: number, tint: number, profile: [number, number][]) {
    add(
      new LatheGeometry(
        profile.map(([r, h]) => new Vector2(r, h)),
        10,
      ),
      tint,
      x,
      y,
      z,
    );
  }
  // A soft occlusion patch fades from the center to the rim at y = 0.
  // Submit these first, in the same draw as the opaque metal that covers them.
  function contact(x: number, z: number, w: number, d: number, opacity: number) {
    const g = new CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(w, 1, d);
    const c = new BufferAttribute(new Uint8Array(g.getAttribute('position').count * 4), 4, true);
    c.setW(0, opacity);
    g.setAttribute('color', c);
    g.deleteAttribute('uv');
    parts.push(g.translate(x, 0, z));
  }

  // Contact under the jacket and the four turned sockets.
  contact(12, 3, 48, 29, 0.88);
  for (const side of [-1, 1]) {
    for (const z of [-14, 14]) {
      const x = side * 24;
      contact(x + 2, z, 12, 10, 0.94);
      turn(x, 0, z, dark, [
        [6, 0],
        [6, 1.4],
        [5.5, 2],
        [3, 2],
      ]);
      turn(x, 2, z, worn, [
        [5.4, 0],
        [5.4, 1.5],
        [4, 2],
        [3.2, 3.8],
        [1.8, 3.8],
      ]);
      if (z < 0) {
        rod([x, 4, z], [side * 19, 34, -10], 2.35, worn);
        turn(19.5 * side, 28, -10.5, dark, [
          [2.6, 0],
          [3.5, 2],
          [3.5, 6],
        ]);
      }
    }
    // Brace each side and the two near legs. Leave the middle open.
    rod([24 * side, 4, 14], [19 * side, 34, -10], 1.45, worn);
    rod([24 * side, 4, -14], [19 * side, 34, 10], 1.4, brass);
    for (const s of [-1, 1]) {
      rod([(24 + 4 * s) * side, 3, 14], [(19 + 4 * s) * side, 34, 10.5], 1.45, brass);
      rod([(24 + 4 * s) * side, 3, 14.5], [(21.5 - 4 * s) * side, 19, 12.5], 1.0, edge);
      rod([(21.5 + 4 * s) * side, 19, 12.5], [(19 - 4 * s) * side, 34, 10.5], 1.0, edge);
    }
    box(21.5 * side, 19, 12.5, 12, 2.5, 4, worn, 0.7);
    box(19 * side, 31.5, 11, 13, 3, 5, dark, 0.7);
  }

  // A recessed service deck between the two milled rims.
  box(0, 34, 0, 61, 4, 33, dark, 1);
  box(0, 36, 0, 69, 3.2, 36, brass, 1);
  box(0, 40, 0, 64, 6, 32, cut);
  for (let i = -30; i <= 30; i += 10) box(i, 40, 0, 3, 6, 34, brass);
  for (const i of [-10, 0, 10]) box(0, 40, i, 66, 6, 3, brass);
  box(0, 44, 0, 71, 4, 39, dark, 1);
  box(0, 46.4, 0, 72, 1.8, 40, brass, 0.75);
  box(0, 47.4, 0, 68, 1, 36, worn);

  for (let i = -32; i <= 32; i += 8) rod([i, 47, 18], [i, 52, 18], 0.65, worn);
  rod([-32, 52, 18], [32, 52, 18], 0.8, edge);
  for (const s of [-1, 1]) {
    rod([32 * s, 52, 18], [32 * s, 52, -17], 0.8, brass);
    rod([32 * s, 47, -17], [32 * s, 52, -17], 0.8, worn);
  }

  // Tower set forward of the cabin, with two different truss widths.
  const x = -7;
  box(x, 49, 3, 23, 4, 20, dark, 1);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1])
      rod([x + 10 * s, 50, 3 + 8 * z], [x + 2 * s, 94, 3 + 2 * z], 1.4, z === 1 ? edge : brass);
    rod([x + 10 * s, 51, 11], [x - 7 * s, 68, 8.5], 1.05, brass);
    rod([x + 7 * s, 68, 8.5], [x - 4 * s, 83, 6.5], 0.95, brass);
    rod([x + 10 * s, 51, -5], [x + 7 * s, 68, 8.5], 1, worn);
  }
  box(x, 67, 3, 19, 4, 16, steel, 1);
  box(x, 69, 3, 20, 1.5, 17, edge, 0.65);
  box(x, 83, 3, 12, 2, 10, worn, 0.7);
  box(x, 94, 3, 10, 4, 9, dark, 1);
  box(x, 96, 3, 11, 1.5, 10, brass, 0.65);
  turn(x, 96, 3, brass, [
    [2.4, 0],
    [1.6, 2],
    [1.5, 4],
    [0, 4],
  ]);

  // Cabin, stacks and paired tanks.
  box(12, 54, 4, 17, 13, 21, steel, 1.6);
  box(12, 56, 4, 17.6, 3.8, 21.6, cut);
  for (const i of [6, 10, 14, 18]) box(i, 56, 15, 1.2, 4.3, 1, brass);
  box(12, 61, 4, 19, 3, 23, steel, 1.2);
  for (const i of [9, 16])
    turn(i, 62, -2, brass, [
      [1.7, 0],
      [1.7, 7],
      [2, 7],
      [2, 8.5],
      [0.7, 8.5],
    ]);
  for (const z of [2, 12]) {
    turn(-25, 47, z, pale, [
      [4, 0],
      [4, 11],
      [3, 13],
      [1.4, 13.8],
      [0, 13.8],
    ]);
    turn(-25, 51, z, worn, [
      [4.3, 0],
      [4.3, 1.8],
      [4, 2],
    ]);
  }
  // Crane on a swivelling pedestal, with a drop clear of the deck.
  turn(24, 47, -6, brass, [
    [6, 0],
    [4, 5],
    [4, 10],
    [6, 10],
    [6, 12],
    [0, 12],
  ]);
  box(24, 60, -6, 13, 6, 11, dark, 1.7);
  box(24, 63, -6, 15, 2, 12, brass, 0.75);
  const tip: Point = [46, 83, -17];
  rod([18, 63, -6], tip, 1.4, edge);
  rod([29, 63, -6], tip, 1.4, brass);
  rod([27, 69.5, -9.5], [34, 69, -9.5], 1, brass);
  rod([34, 69, -9.5], [35, 75, -12.5], 0.95, brass);
  rod(tip, [46, 63, -17], 0.8, brass);
  turn(46, 81, -17, brass, [
    [2, 0],
    [2, 3],
    [0, 4],
  ]);
  turn(46, 59, -17, brass, [
    [0.9, 0],
    [2.5, 1.6],
    [2.5, 4.4],
    [1, 5.6],
  ]);

  // Bake in the turn only. The caller supplies the pitch and screen scale.
  const geometry = mergeGeometries(parts);
  geometry.rotateY(-0.55).scale(0.01, 0.01, 0.01);
  return new Mesh(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.87,
      roughness: 0.385,
      envMapIntensity: 1.38,
      transparent: true,
    }),
  );
}
