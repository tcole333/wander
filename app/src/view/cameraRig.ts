// Where the walk's camera sits for a view. Near the globe it is viewPose's camera (streaming.md
// 5.7) in the globe frame, carried into the world through globeMount; far out it blends into the
// spike's world framing, which shows the whole instrument off-center (spike main.js composition).
import { MathUtils, Object3D, Ray, Sphere, Vector3, type PerspectiveCamera } from 'three';
import type { ClearanceField } from '../globe/clearance';
import { EARTH_RADIUS_KM, viewPose, type CameraPose } from '../globe/viewCamera';
import { drawnView, MAX_LAT, wrap180, type ViewState } from './viewState';

/** The spike's world camera: its distance from the globe's center at 1440x900, and composition. */
const WORLD = { distance: 6.9, lookY: -0.12, az: -0.2, el: 0.1 };
/** The camera's distance to the view center over which the world framing blends in, in km. */
const BLEND_KM: [number, number] = [3000, 12000];
/** How far out the instrument reaches from the globe's center, in globe radii. */
const INSTRUMENT_REACH = 3;
const SEA_LEVEL = new Sphere(new Vector3(), 1);

export interface Relief {
  kLand: number;
  kSeaEff: number;
}

/** The widest view: the one whose camera sits at the spike's world distance. */
export function maxViewKm(camera: PerspectiveCamera): number {
  return 2 * (WORLD.distance - 1) * EARTH_RADIUS_KM * halfWidth(camera);
}

/** tan of half the horizontal field of view. */
function halfWidth(camera: PerspectiveCamera): number {
  return Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
}

/** The point under a pointer in normalized device coordinates, on the sphere the marks use. */
function ground(camera: PerspectiveCamera, globe: Object3D, x: number, y: number): Vector3 | null {
  const eye = globe.worldToLocal(camera.getWorldPosition(new Vector3()));
  const point = globe.worldToLocal(new Vector3(x, y, 0.5).unproject(camera));
  return new Ray(eye, point.sub(eye).normalize()).intersectSphere(SEA_LEVEL, new Vector3());
}

/**
 * Turn the globe so the pointer sees the original place again. In the view's meridian frame,
 * changing center latitude rotates (y,z) and leaves x (east) alone. The anchor's latitude then
 * fixes z, and its longitude tells us how far to spin. Keep the same side of the pole. On zooming
 * out the anchor may no longer reach that far east or west with north up.
 */
function recenter(view: ViewState, hit: Vector3, anchor: Vector3): ViewState | null {
  const meridian = MathUtils.degToRad(view.lon);
  const east = hit.x * Math.cos(meridian) - hit.z * Math.sin(meridian);
  const z = hit.x * Math.sin(meridian) + hit.z * Math.cos(meridian);
  const square = anchor.x ** 2 + anchor.z ** 2 - east ** 2;
  if (square < -1e-12) return null;
  const nextZ = (z < 0 ? -1 : 1) * Math.sqrt(Math.max(0, square));
  const turn = Math.atan2(anchor.x, anchor.z) - Math.atan2(east, nextZ);
  const tilt = Math.atan2(anchor.y, nextZ) - Math.atan2(hit.y, z);
  return {
    ...view,
    lon: wrap180(MathUtils.radToDeg(turn)),
    lat: MathUtils.clamp(view.lat + wrap180(MathUtils.radToDeg(tilt)), -MAX_LAT, MAX_LAT),
  };
}

type Ceiling = Pick<ClearanceField, 'ceilingM' | 'hMin' | 'hMax'>;

export class CameraRig {
  readonly #field: Ceiling;
  #key = '';
  #pose: CameraPose | undefined;
  readonly #position = new Vector3();
  readonly #target = new Vector3();
  readonly #up = new Vector3();
  readonly #center = new Vector3();
  readonly #framed = new Vector3();
  readonly #look = new Vector3();
  /** The camera's height above the globe's surface after the last place(), in globe radii. */
  altitude = 0;

  constructor(field: Ceiling) {
    this.#field = field;
  }

  /**
   * Pick on the last drawn frame. At each new width try the rig on a copy of the lens and the
   * museum's gimbal (latitude about X, then spin about Y). This includes the off-center framing
   * at world scale, its blend into a local view, the lens shift and any tilt or clearance.
   */
  zoomAt(
    camera: PerspectiveCamera,
    globe: Object3D,
    x: number,
    y: number,
    reliefAt: (km: number) => Relief,
    faceCamera: boolean,
  ): ((view: ViewState) => ViewState | null) | null {
    const anchor = ground(camera, globe, x, y);
    if (!anchor) return null;
    const probe = camera.clone();
    const mount = new Object3D();
    const center = (view: ViewState) => {
      const drawn = drawnView(view);
      const relief = reliefAt(view.viewKm);
      probe.copy(camera);
      const [lon, lat] = faceCamera
        ? this.gimbalFacing(probe, drawn, relief)
        : [drawn.lon, drawn.lat];
      mount.rotation.set(MathUtils.degToRad(lat), -MathUtils.degToRad(lon), 0);
      mount.updateMatrixWorld();
      this.place(probe, drawn, relief, mount, Infinity);
      const hit = ground(probe, mount, x, y);
      return hit && recenter(view, hit, anchor);
    };
    // At a tilt the terrain ceiling under the new center can shift the ground sideways by
    // several pixels. Check that center once more with its own clearance.
    return (view) => {
      const next = center(view);
      return next && view.tilt > 0 ? (center(next) ?? next) : next;
    };
  }

  /**
   * The gimbal's [lon, lat] in degrees that puts the camera square in front of the instrument,
   * the lamp behind it and the globe tilted toward it: the globe point the camera looks from, the
   * view's (capped) tilt back from the view center against the heading. The latitude runs past the
   * poles rather than wrapping, so the gimbal turns on continuously with north kept up; exact for
   * heading 0, near enough otherwise.
   */
  gimbalFacing(camera: PerspectiveCamera, view: ViewState, relief: Relief): [number, number] {
    const tilt = this.#poseFor(camera, view, relief).tiltDeg;
    const heading = (view.heading * Math.PI) / 180;
    const cosLat = Math.max(0.1, Math.cos((view.lat * Math.PI) / 180));
    return [view.lon - (tilt * Math.sin(heading)) / cosLat, view.lat - tilt * Math.cos(heading)];
  }

  /**
   * Puts `camera` where `view` puts it, with `globe` (globeMount, its matrixWorld current) as the
   * globe frame. `instrumentAbove` is the altitude in radii above which the instrument shows, and
   * the depth range then reaches past it.
   */
  place(
    camera: PerspectiveCamera,
    view: ViewState,
    relief: Relief,
    globe: Object3D,
    instrumentAbove: number,
  ): void {
    const pose = this.#poseFor(camera, view, relief);
    const frame = globe.matrixWorld;
    this.#position.set(...pose.position).applyMatrix4(frame);
    this.#target.set(...pose.target).applyMatrix4(frame);
    this.#up.set(...pose.up).transformDirection(frame);

    const distanceKm = view.viewKm / (2 * halfWidth(camera));
    const w = MathUtils.smoothstep(distanceKm, BLEND_KM[0], BLEND_KM[1]);
    globe.getWorldPosition(this.#center);
    if (w > 0) {
      const distance = 1 + distanceKm / EARTH_RADIUS_KM;
      this.#look.set(0, WORLD.lookY, 0).add(this.#center);
      this.#framed
        .set(
          Math.sin(WORLD.az) * Math.cos(WORLD.el),
          Math.sin(WORLD.el),
          Math.cos(WORLD.az) * Math.cos(WORLD.el),
        )
        .multiplyScalar(distance)
        .add(this.#look);
      this.#position.lerp(this.#framed, w);
      this.#target.lerp(this.#look, w);
      this.#up.lerp(new Vector3(0, 1, 0), w).normalize();
    }

    camera.position.copy(this.#position);
    camera.up.copy(this.#up);
    camera.lookAt(this.#target);
    const fromCenter = this.#position.distanceTo(this.#center);
    this.altitude = fromCenter - 1;
    if (this.altitude > instrumentAbove) {
      camera.near = Math.min(pose.near, 0.05);
      camera.far = fromCenter + INSTRUMENT_REACH;
    } else {
      camera.near = pose.near;
      camera.far = pose.far;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** viewPose for the view, kept while nothing it reads changes. */
  #poseFor(camera: PerspectiveCamera, view: ViewState, relief: Relief): CameraPose {
    const key = [
      view.lon,
      view.lat,
      view.viewKm,
      view.tilt,
      view.heading,
      camera.aspect,
      relief.kLand,
      relief.kSeaEff,
    ].join();
    if (this.#pose && key === this.#key) return this.#pose;
    this.#key = key;
    this.#pose = viewPose(
      {
        lon: view.lon,
        lat: view.lat,
        viewKm: view.viewKm,
        tiltDeg: view.tilt,
        headingDeg: view.heading,
      },
      { fovYDeg: camera.fov, aspect: camera.aspect },
      this.#field,
      relief,
    );
    return this.#pose;
  }
}
