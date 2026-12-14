import type { Extent } from './page';

/**
 * Plain camera data in globe-local three.js coordinates with unit radius: north is +Y,
 * Greenwich +Z and 90° east +X (surface/cube.ts). No three.js objects cross the worker boundary.
 * Width, height and projected anchors are CSS pixels, independent of device pixel ratio.
 * Projection and horizon culling use the unit sphere; the renderer supplies terrain height.
 */
export interface EventView {
  /** Column-major projection * view * globe-world matrix, mapping the unit globe to clip space. */
  matrix: number[];
  /** Camera world position transformed by inverse globe-world, for the spherical horizon. */
  camera: [number, number, number];
  width: number;
  height: number;
}
export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
  /** Cosine between the globe's outward normal and the direction to the camera. */
  facing: number;
}

/**
 * The frame a view is read from: scene/frameContext.ts's FrameContext as the boot places it each
 * frame, in the plain shapes of three's matrices and vectors, so the worker never loads three.
 */
export interface ViewFrame {
  /** The camera, its projection carrying the lens's offset (camera.setViewOffset). */
  cam: { projectionMatrix: { elements: ArrayLike<number> } } | null;
  /** The globe frame as the camera sees it: view matrix times the globe's world matrix. */
  toView: { elements: ArrayLike<number> };
  /** The camera's position in the globe frame. */
  camera: { x: number; y: number; z: number };
  /** The viewport in CSS px. */
  viewport: { width: number; height: number };
}

/**
 * The event query's view of the frame just placed: the camera's projection, lens offset included,
 * times the globe frame as the camera sees it, so the worker projects each event where the look
 * draws it at sea level.
 */
export function eventViewOf(frame: ViewFrame): EventView {
  if (!frame.cam) throw new Error('the frame has not been placed');
  const p = frame.cam.projectionMatrix.elements;
  const v = frame.toView.elements;
  const matrix = new Array<number>(16);
  // Column-major: the product's column c, row r.
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += p[k * 4 + r]! * v[c * 4 + k]!;
      matrix[c * 4 + r] = sum;
    }
  const { x, y, z } = frame.camera;
  return { matrix, camera: [x, y, z], width: frame.viewport.width, height: frame.viewport.height };
}

export function project(view: EventView, lon: number, lat: number): ScreenPoint | undefined {
  return projectSphere(view, lon, lat, true);
}

function projectSphere(
  view: EventView,
  lon: number,
  lat: number,
  cull: boolean,
): ScreenPoint | undefined {
  const phi = (lat * Math.PI) / 180,
    lambda = (lon * Math.PI) / 180;
  // toThree(lonLatToDir()): Z at Greenwich, Y north, X at 90° east.
  const x = Math.cos(phi) * Math.sin(lambda),
    y = Math.sin(phi),
    z = Math.cos(phi) * Math.cos(lambda);
  const m = view.matrix;
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  const dx = view.camera[0] - x,
    dy = view.camera[1] - y,
    dz = view.camera[2] - z;
  const dot = dx * x + dy * y + dz * z;
  if (w <= 0 || (cull && dot < 0)) return undefined;
  const nx = (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w;
  const ny = (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w;
  const nz = (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!) / w;
  if (cull && (nz < -1 || nz > 1)) return undefined;
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return {
    x: ((nx + 1) * view.width) / 2,
    y: ((1 - ny) * view.height) / 2,
    visible: Math.abs(nx) <= 1 && Math.abs(ny) <= 1,
    facing: distance === 0 ? 0 : dot / distance,
  };
}

/** Sample the bbox on a 5×5 lattice without dateline wrapping. Measure through the horizon:
 * a close view inside a large war must still split even if all samples are outside that view. */
export function extentPixels(view: EventView, extent: Extent): number {
  const [w, s, e, n] = extent;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let a = 0; a <= 4; a++)
    for (let b = 0; b <= 4; b++) {
      const point = projectSphere(view, w + ((e - w) * a) / 4, s + ((n - s) * b) / 4, false);
      if (!point) continue;
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  return minX === Infinity ? 0 : Math.max(maxX - minX, maxY - minY);
}

export function validateView(view: EventView): void {
  if (
    view.matrix.length !== 16 ||
    view.camera.length !== 3 ||
    ![...view.matrix, ...view.camera, view.width, view.height].every(Number.isFinite) ||
    view.width <= 0 ||
    view.height <= 0
  )
    throw new Error('invalid event view');
}
