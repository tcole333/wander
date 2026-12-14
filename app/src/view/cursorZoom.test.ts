import { MathUtils, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { lonLatToDir, toThree } from '../surface/cube';
import { CameraRig, maxViewKm } from './cameraRig';
import { ViewControl } from './viewControl';
import { drawnView, reliefForWidth, type ViewState } from './viewState';

const rect = { left: 14, top: 32, width: 1440, height: 900 };
const world = { lon: 4.41222, lat: 35, viewKm: Infinity, tilt: 0, heading: 0 };

afterEach(() => vi.unstubAllGlobals());

/** The same gimbal, lens, rig and damped controls as the walk, over a sloping ceiling. */
function scene(start: ViewState, shift = 0) {
  const events = new EventTarget();
  vi.stubGlobal('addEventListener', events.addEventListener.bind(events));
  vi.stubGlobal('WheelEvent', { DOM_DELTA_LINE: 1 });
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: rect.width,
    getBoundingClientRect: () => rect,
    setPointerCapture() {},
  });
  const camera = new PerspectiveCamera(30, rect.width / rect.height);
  camera.setViewOffset(rect.width, rect.height, -shift, 0, rect.width, rect.height);
  const tilt = new Object3D();
  const globe = new Object3D();
  tilt.add(globe);
  const rig = new CameraRig({
    ceilingM: (dir, _, k) => (1000 + 750 * dir[2]) * k,
    hMin: 0,
    hMax: 1750,
  });
  const relief = (km: number) => ({ kLand: reliefForWidth(km, 2, 8), kSeaEff: 0 });
  const control = new ViewControl(start);
  control.maxKm = maxViewKm(camera);
  control.go(start, true);
  control.attach(canvas as unknown as HTMLElement);
  control.zoomAt = (x, y) => rig.zoomAt(camera, globe, x, y, relief, true);
  const step = () => {
    control.step(0, 1 / 60);
    const view = drawnView(control.current);
    const k = relief(view.viewKm);
    const [lon, lat] = rig.gimbalFacing(camera, view, k);
    tilt.rotation.x = MathUtils.degToRad(lat);
    globe.rotation.y = -MathUtils.degToRad(lon);
    tilt.updateMatrixWorld();
    rig.place(camera, view, k, globe, 1);
  };
  step();
  const project = (lon: number, lat: number) => {
    const point = new Vector3(...toThree(lonLatToDir(lon, lat)));
    const { x, y } = globe.localToWorld(point).project(camera);
    return {
      clientX: rect.left + ((1 + x) * rect.width) / 2,
      clientY: rect.top + ((1 - y) * rect.height) / 2,
    };
  };
  const wheel = (at: ReturnType<typeof project>, deltaY: number, ctrlKey = false) =>
    canvas.dispatchEvent(Object.assign(new Event('wheel'), at, { deltaY, ctrlKey, deltaMode: 0 }));
  return { canvas, control, project, wheel, step };
}

it.each([
  { name: 'Waterloo', start: world, lon: world.lon, lat: 50.67806, shift: 0 },
  { name: 'Lisbon', start: { ...world, lon: -9.13902 }, lon: -9.13902, lat: 38.70804, shift: 105 },
  {
    name: 'a tilted view across the dateline',
    start: { lon: 179, lat: -20, viewKm: 1500, tilt: 35, heading: 20 },
    lon: -179,
    lat: -21,
    shift: 0,
  },
])(
  'holds $name under repeated wheel and pinch input through every frame',
  ({ start, lon, lat, shift }) => {
    const { control, project, wheel, step } = scene(start, shift);
    const at = project(lon, lat);
    const initial = control.current.viewKm;
    let drift = 0;
    for (let i = 0; i < 200; i++) {
      if (i < 24 && i % 2 === 0) wheel(at, -200);
      if (i === 100) wheel(at, Math.log(initial / 30) / 0.01, true);
      step();
      const p = project(lon, lat);
      drift = Math.max(drift, Math.hypot(p.clientX - at.clientX, p.clientY - at.clientY));
      if (i === 99) expect(control.current.viewKm).toBe(30);
    }
    expect(control.current.viewKm).toBeCloseTo(initial);
    expect(drift).toBeLessThan(0.01);
  },
);

it('zooms about center over the room, and releases the anchor for a drag during zoom', () => {
  const { canvas, control, project, wheel, step } = scene(world);
  wheel({ clientX: 30, clientY: 60 }, -100);
  step();
  expect(control.current.lon).toBeCloseTo(world.lon);
  expect(control.current.lat).toBe(world.lat);
  const at = project(world.lon, 50.67806);
  wheel(at, -500);
  step();
  canvas.dispatchEvent(Object.assign(new Event('pointerdown'), at, { button: 0, pointerId: 1 }));
  canvas.dispatchEvent(Object.assign(new Event('pointermove'), at, { clientX: at.clientX + 50 }));
  const goal = control.goal.lon;
  expect(goal).toBeLessThan(control.current.lon);
  for (let i = 0; i < 100; i++) step();
  expect(control.current.lon).toBeCloseTo(goal);
});

it('picks again from the moving view when the pointer moves and applies the new zoom floor', () => {
  const { control, project, wheel, step } = scene(world);
  control.minKmAt = ({ lat }) => (lat > 45 ? 240 : 30);
  wheel(project(-9.13902, 38.70804), -200);
  step();
  const at = project(world.lon, 50.67806);
  wheel(at, -2400);
  for (let i = 0; i < 100; i++) step();
  const end = project(world.lon, 50.67806);
  expect(Math.hypot(end.clientX - at.clientX, end.clientY - at.clientY)).toBeLessThan(0.01);
  expect(control.current.viewKm).toBe(240);
});
