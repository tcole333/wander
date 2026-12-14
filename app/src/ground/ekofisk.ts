import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const up = new Vector3(0, 1, 0);
const brass = 0xd1964a;
const gilt = 0xffdc8a;
const bronze = 0x8c4b29;
const recess = 0x382326;
const ivory = 0xffe6b2;
const garnet = 0xa12a20;

/**
 * Steel jacket for the Materials reader. Dimensions exaggerate the open bays.
 * ShelfMap seats the origin at the waterline and owns both returned resources.
 */
export function ekofiskModel() {
  const parts: BufferGeometry[] = [];

  function part(g: BufferGeometry, tint: number, x: number, y: number, z: number) {
    const color = new Color(tint);
    const count = g.getAttribute('position').count;
    // Pack the linear tints in three bytes per vertex.
    const rgb = new BufferAttribute(new Uint8Array(3 * count), 3, true);
    for (let i = 0; i < count; i++) rgb.setXYZ(i, color.r, color.g, color.b);
    g.deleteAttribute('uv');
    g.setAttribute('color', rgb);
    parts.push(g.translate(x, y, z));
  }

  function block(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    part(new BoxGeometry(w, h, d), tint, x, y, z);
  }

  // Tube ends meet a joint, so only exposed fittings need end caps.
  function tube(from: Point, to: Point, radius: number, tint: number) {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const beam = new CylinderGeometry(radius, radius, a.distanceTo(b), 8, 1, true);
    beam.applyQuaternion(new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()));
    const mid = a.lerp(b, 0.5);
    part(beam, tint, mid.x, mid.y, mid.z);
  }

  function collar(x: number, y: number, z: number, r: number, h: number, tint: number) {
    part(new CylinderGeometry(r, r, h, 8), tint, x, y, z);
  }

  // Two clear crosses on the near face. Put the return braces on the narrow
  // sides so a second lattice never closes the openings at the shelf pitch.
  for (const side of [-1, 1]) {
    for (const z of [-5, 5]) {
      const x = side * 25;
      collar(x, 1.5, z, 3.8, 3, bronze);
      collar(x, 3.4, z, 3.5, 1.5, gilt);
      tube([x, 3, z], [side * 20, 36, z], 2.6, z > 0 ? gilt : bronze);
      if (z > 0) collar(side * 22.5, 19, z, 3.5, 3.5, brass);
    }
    tube([side * 25, 3, -5], [side * 22.5, 19, 5], 1.3, bronze);
    tube([side * 22.5, 19, 5], [side * 20, 35, -5], 1.3, bronze);
    tube([side * 25, 3, 5], [-side * 22.5, 19, 5], 1.55, brass);
    tube([side * 22.5, 19, 5], [-side * 20, 35, 5], 1.55, brass);
  }
  tube([-25, 1.7, 5], [25, 1.7, 5], 1.4, brass);
  tube([-23, 19, 5], [23, 19, 5], 1.5, gilt);
  for (const y of [11.4, 27.5]) {
    part(new CylinderGeometry(2.35, 2.35, 2.8, 8).rotateX(Math.PI / 2), gilt, 0, y, 6);
  }

  // A deep sill, dark service bays and raised brass rims give the deck weight.
  block(0, 36, 0, 69, 4, 27, bronze);
  block(0, 42.5, 0, 68, 9, 25, recess);
  for (let x = -30; x <= 30; x += 10) block(x, 42.5, 0, 3.6, 9, 28, brass);
  block(0, 49, 0, 76, 5, 32, bronze);
  for (const side of [-1, 1]) {
    block(0, 38, side * 13.5, 70, 2, 2, gilt);
    block(0, 50, side * 16, 77, 2.5, 2, gilt);
    block(side * 24, 46, 15, 17, 4, 5, garnet);
  }

  // Ivory cabin and two stacks stand clear of the derrick.
  block(-25, 58, 0, 19, 13, 20, ivory);
  block(-25, 59, 0, 19.5, 5.5, 21, recess);
  for (const x of [-30, -25, -20]) block(x, 59, 10.5, 1.7, 5.5, 1, brass);
  block(-25, 65, 0, 23, 3, 23, gilt);
  block(-25, 68, 0, 17, 4, 17, garnet);
  tube([-29, 70, 0], [-29, 79, 0], 2, brass);
  collar(-29, 79, 0, 2.4, 2.5, gilt);
  collar(-22, 73, 0, 2, 7, brass);

  // The derrick tapers well above the crane.
  for (const side of [-1, 1]) {
    for (const z of [-1, 1])
      tube([side * 10, 51, z * 6], [side * 2.5, 92, z * 2], 1.8, z > 0 ? gilt : bronze);
    tube([side * 10, 52, 6], [-side * 6.6, 70, 4], 1.2, brass);
    tube([side * 6.6, 70, 4], [-side * 3.6, 86, 2.5], 1.1, brass);
  }
  block(0, 70, 0, 20, 3, 14, bronze);
  block(0, 86, 0, 13, 2, 10, brass);
  block(0, 92, 0, 10, 5, 9, garnet);
  block(0, 95, 0, 11.5, 2, 10, gilt);

  // Keep space between the crane and the hanging block.
  collar(23, 55, -2, 7, 8, bronze);
  block(22, 61, -2, 16, 6, 14, garnet);
  block(22, 64, -2, 18, 2, 15, gilt);
  const tip: Point = [45.5, 84, -2];
  tube([17, 64, -2], tip, 1.9, gilt);
  tube([28, 64, -2], tip, 1.45, brass);
  tube([28, 72, -2], [34, 71, -2], 1.15, brass);
  tube([45.5, 68, -2], tip, 0.95, gilt);
  collar(45.5, 84, -2, 2.2, 4, gilt);
  collar(45.5, 68, -2, 2.3, 4.5, brass);

  // Bake in the three-quarter view. ShelfMap sets the mesh rotation each frame.
  const geometry = mergeGeometries(parts);
  geometry.rotateY(-0.22).scale(0.01, 0.01, 0.01);
  return new Mesh(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.54,
      roughness: 0.35,
      emissive: 0x1c1007,
    }),
  );
}
