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
import type { FrameContext } from '../scene/frameContext';
import { ekofiskModel } from './ekofisk';

const jacketPitch = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.4);

/** Keep the rear legs clear of the sea. Moving along the eye ray keeps the
 * waterline fixed on the field; scale by the remaining distance as well. */
export function placeJacket(cast: Mesh, field: Vector3, frame: FrameContext, size: number) {
  const fraction = (0.36 * size) / frame.camera.distanceTo(field);
  cast.position.copy(field).lerp(frame.camera, fraction);
  cast.scale.setScalar(size * (1 - fraction));
  cast.quaternion.setFromRotationMatrix(frame.toView).invert().multiply(jacketPitch);
}

/** Screen extent of the pitched model, including the crane and feet. */
export function jacketBox(x: number, y: number, size: number) {
  return {
    left: x - 0.43 * size,
    right: x + 0.54 * size,
    top: y - 0.96 * size,
    bottom: y + 0.18 * size,
  };
}

type Point = [number, number, number];
const brass = 0xe4aa52;
const gilt = 0xffe6a0;
const bronze = 0x94552c;
const inlay = 0x361b18;
const garnet = 0xb62d28;

/**
 * Symbolic casts, roughly one unit tall above a waterline at y = 0.
 * The open space under the deck distinguishes the supports at reading distance.
 */
export function shelfModel(type: 'jacket' | 'fixed' | 'shaft' | 'ship') {
  if (type === 'jacket') return ekofiskModel();
  const pieces: BufferGeometry[] = [];
  function place(g: BufferGeometry, color: number, x: number, y: number, z: number) {
    const tint = new Color(color);
    const rgb = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    g.deleteAttribute('uv');
    g.setAttribute('color', new BufferAttribute(rgb, 3));
    pieces.push(g.translate(x, y, z));
  }

  function block(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    place(new BoxGeometry(w, h, d), color, x, y, z);
  }

  function column(
    x: number,
    z: number,
    y: number,
    h: number,
    base: number,
    top: number,
    color: number,
  ) {
    place(new CylinderGeometry(top, base, h, 12), color, x, y + h / 2, z);
  }

  function bar(start: Point, end: Point, width: number, color: number) {
    const a = new Vector3(...start);
    const b = new Vector3(...end);
    const beam = new BoxGeometry(width, width, a.distanceTo(b));
    beam.lookAt(b.clone().sub(a));
    const mid = a.lerp(b, 0.5);
    place(beam, color, mid.x, mid.y, mid.z);
  }

  function supports() {
    if (type === 'shaft') {
      column(0, 0, 0, 10, 18, 11, brass);
      column(0, 0, 10, 20, 11, 8, brass);
      column(0, 0, 30, 5, 8, 16, bronze);
      column(0, 0, 1, 2, 18, 18, gilt);
      column(0, 0, 10, 2, 12, 12, bronze);
      column(0, 0, 28, 2, 10, 10, gilt);
    } else if (type === 'fixed') {
      for (const x of [-21, 0, 21]) {
        const z = x === 0 ? -8 : 8;
        column(x, z, 0, 30, 6, 4, brass);
        column(x, z, 28, 7, 4, 6, bronze);
        for (const y of [1, 6, 17]) column(x, z, y, 1.8, 7 - y / 14, 7 - y / 14, gilt);
      }
    }
    block(0, 34, 0, 67, 3, 27, gilt);
    block(0, 40, 0, 65, 10, 26, inlay);
    for (let x = -30; x <= 30; x += 6) block(x, 40, 0, 3.2, 10, 28, brass);
    block(0, 39, 0, 70, 1.8, 29, gilt);
    block(0, 46, 0, 72, 4, 32, brass);
    for (const x of [-21, 21]) block(x, 44, -16, 18, 3, 3, garnet);
  }

  function ship() {
    // Each stripe follows the same flared hull. Its forward third narrows to the bow.
    function strake(y: number, height: number, color: number) {
      const g = new BoxGeometry(1, height, 1, 2);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const rise = y + height / 2 + p.getY(i);
        const length = 37 + 0.45 * rise;
        p.setX(i, x === 0 ? 0.59 * length : x * 2 * length);
        p.setZ(i, p.getZ(i) * (x > 0 ? 2 : 23 + 0.36 * rise));
      }
      g.computeVertexNormals();
      place(g, color, 0, y + height / 2, 0);
    }
    strake(0, 3, gilt);
    strake(3, 4, garnet);
    strake(7, 8, bronze);
    strake(15, 7, brass);
    strake(22, 2, gilt);
    for (let x = -32; x < 25; x += 7) block(x, 18, 15, 3.3, 3.3, 2, inlay);
    block(0, 27, 0, 62, 6, 21, bronze);
    block(-23, 33, 0, 18, 18, 18, brass);
    for (const y of [30, 36]) block(-23, y, 9, 14, 2, 2, inlay);
    for (const x of [-7, 10, 26]) {
      block(x, 31, 7, 13, 11, 10, x === 10 ? garnet : brass);
      block(x, 37, 7, 14, 2, 11, gilt);
    }
  }

  function cabin(x: number, y: number) {
    block(x, y + 5, 0, 17, 10, 16, brass);
    for (let i = -6; i <= 6; i += 4) block(x + i, y + 5, 0, 2.5, 5, 17, inlay);
    block(x, y + 11, 0, 20, 2, 18, gilt);
    block(x, y + 14, 0, 15, 4, 14, garnet);
    block(x, y + 22, 0, 1.7, 13, 2, gilt);
    block(x, y + 23, 0, 11, 1.8, 2, gilt);
    block(x, y + 29, 0, 3, 3, 3, garnet);
  }

  function derrick(x: number, y: number) {
    for (const z of [-1, 1]) {
      for (const side of [-1, 1]) {
        bar([x + side * 9, y, z * 6], [x + side * 2, y + 35, z * 2], 2.8, gilt);
        bar([x + side * 8, y + 2, z * 5], [x - side * 6, y + 17, z * 4], 1.9, brass);
      }
    }
    for (const h of [7, 16, 25]) block(x, y + h, 0, 23 - h * 0.36, 2, 15 - h * 0.25, bronze);
    block(x, y + 35, 0, 9, 4, 8, garnet);
    block(x, y + 38, 0, 9, 1.6, 8, gilt);
  }

  function crane(y: number) {
    column(21, -4, y, 7, 6, 6, brass);
    block(21, y + 7, -4, 14, 4, 11, garnet);
    const tip: Point = [48, y + 36, -4];
    bar([16, y + 9, -4], tip, 3.4, gilt);
    bar([25, y + 9, -4], tip, 2.2, brass);
    bar([24, y + 16, -4], [34, y + 20, -4], 1.7, brass);
    bar([48, y + 16, -4], tip, 1.2, brass);
    column(48, -4, y + 34, 4, 2, 2, gilt);
    block(48, y + 16, -4, 3, 3, 3, brass);
  }

  if (type === 'ship') ship();
  else supports();
  cabin(-23, type === 'ship' ? 42 : 48);
  derrick(-1, type === 'ship' ? 36 : 48);
  crane(type === 'ship' ? 34 : 48);

  // One draw per cast. Alternate deck orientations to show the two profiles.
  const geometry = mergeGeometries(pieces);
  if (type === 'fixed' || type === 'shaft') geometry.rotateY(Math.PI);
  geometry.rotateY(-0.28).scale(0.011, 0.011, 0.011);
  return new Mesh(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.34,
      roughness: 0.4,
      emissive: 0x1c1007,
    }),
  );
}
