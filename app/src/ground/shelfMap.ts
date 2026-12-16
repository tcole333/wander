// A field has a fixed position in the globe frame. Distance changes the number
// of names a reader can make out, never the oil observation at that position.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Quaternion,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { overlaps, type Box } from '../explore/platePlacement';
import type { FrameContext } from '../scene/frameContext';
import { dirOf } from '../story/effects/geo';
import { output, type OilSeries } from './oil';
import {
  shelfQuantity,
  shelfYear,
  shelfPriority,
  structures,
  structureFor,
  type ShelfState,
} from './shelf';
import { jacketBox, placeJacket, shelfModel } from './shelfModels';

const GOLD = '#ffe09d',
  WATER = '#a1f0df';
const width = 210,
  height = 62;
interface Site {
  field: OilSeries;
  dot: Sprite;
  model?: ReturnType<typeof shelfModel>;
  priority: number;
  size: number;
  x: number;
  y: number;
  z: number;
  info: string;
}
interface Target extends Box {
  name: string;
}
function ink(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const ctx = c.getContext('2d')!;
  ctx.scale(2, 2);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(
    new SpriteMaterial({ map: texture, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  return { sprite, ctx, texture };
}

// One shared stamp in each ink. The center stays visible even at small volumes.
function stamp(blue: boolean) {
  const { sprite, ctx: c } = ink(100, 100);
  const tint = blue ? '110,234,219' : '255,174,65';
  const pool = c.createRadialGradient(50, 50, 0, 50, 50, 50);
  for (const [n, a] of [
    [0, 0.94],
    [0.22, 0.68],
    [0.44, 0.26],
    [1, 0],
  ] as const)
    pool.addColorStop(n, 'rgba(' + tint + ',' + a + ')');
  c.fillStyle = pool;
  c.fillRect(0, 0, 100, 100);
  c.strokeStyle = blue ? WATER : GOLD;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(50, 50, 24, 0, Math.PI * 2);
  c.stroke();
  if (blue) {
    c.beginPath();
    c.moveTo(50, 14);
    c.lineTo(50, 86);
    c.moveTo(14, 50);
    c.lineTo(86, 50);
    c.stroke();
  }
  c.fillStyle = '#fff6cf';
  c.beginPath();
  c.arc(50, 50, 10, 0, Math.PI * 2);
  c.fill();
  return sprite.material;
}

class Inscription {
  readonly ink = ink(width, height);
  key = '';
  constructor(root: Group) {
    this.ink.sprite.renderOrder = 104;
    root.add(this.ink.sprite);
  }
  write(name: string, reading: string, left: boolean, color: string) {
    const key = name + reading + left + color;
    if (key === this.key) return;
    this.key = key;
    const { ctx: c, texture } = this.ink;
    c.clearRect(0, 0, width, height);
    c.textAlign = left ? 'right' : 'left';
    const x = left ? width - 7 : 7;
    c.shadowColor = '#100803';
    c.shadowBlur = 8;
    for (const [text, y, font, tint] of [
      [name, 26, '20px "Libre Baskerville", Georgia, serif', '#fff0cf'],
      [reading, 49, '18px "Source Serif 4", Georgia, serif', color],
    ] as const) {
      c.font = font;
      c.lineJoin = 'round';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(18,9,2,.8)';
      c.strokeText(text, x, y, width - 16);
      c.fillStyle = tint;
      c.fillText(text, x, y, width - 16);
    }
    texture.needsUpdate = true;
  }
}

// Follow the actual parallels, including the curve near the horizon.
function parallel(latitudes: number[], alpha: number) {
  const points: Vector3[] = [];
  for (const lat of latitudes)
    for (let i = -60; i < 70; i++) points.push(dirOf([i / 2, lat]), dirOf([(i + 0.58) / 2, lat]));
  return new LineSegments(
    new BufferGeometry().setFromPoints(points),
    new LineBasicMaterial({ color: WATER, transparent: true, opacity: alpha, depthWrite: false }),
  );
}
const pitch = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.2);
const initial: ShelfState = { year: 1997, reader: 'energy', cohort: false, focus: null };

export class ShelfMap {
  readonly root = new Group();
  readonly #gold = stamp(false);
  readonly #blue = stamp(true);
  readonly #parallel = parallel([62], 0.95);
  readonly #grid = parallel([56, 58, 60, 64, 66], 0.32);
  readonly #latitude = ink(90, 36);
  readonly #latPoints = Array.from({ length: 100 }, (_, i) => dirOf([-30 + i * 0.4, 62]));
  readonly #names = Array.from({ length: 7 }, () => new Inscription(this.root));
  readonly #leaders = new LineSegments(
    new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(new Float32Array(7 * 4 * 3), 3),
    ),
    new LineBasicMaterial({
      color: GOLD,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.86,
    }),
  );
  readonly #sites: Site[];
  readonly #hits: Target[] = [];
  readonly #clip = new Matrix4();
  readonly #inverse = new Matrix4();
  readonly #v = new Vector3();
  readonly #facing = new Quaternion();
  #state = initial;
  #active: Site[] = [];
  #hover: string | null = null;
  #pin: string | null = null;
  constructor(fields: readonly OilSeries[]) {
    this.root.name = 'Norwegian shelf';
    this.#leaders.renderOrder = 101;
    this.#leaders.frustumCulled = false;
    this.root.add(this.#leaders, this.#parallel, this.#grid, this.#latitude.sprite);
    const ctx = this.#latitude.ctx;
    ctx.font = '19px "Libre Baskerville", Georgia, serif';
    ctx.fillStyle = '#d5fff2';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#070302';
    ctx.shadowBlur = 6;
    ctx.fillText('62° N', 45, 25);
    this.#sites = fields.map((field) => {
      const dot = new Sprite(this.#gold);
      dot.name = field.name;
      dirOf(field.at, dot.position);
      this.root.add(dot);
      const structure = structures.find((s) => s.name === field.name);
      const model = structure && shelfModel(structure.model);
      if (model) {
        model.name = field.name + ' · ' + structure.model;
        model.position.copy(dot.position);
        this.root.add(model);
      }
      return { field, model, dot, priority: 0, size: 0, x: 0, y: 0, z: 0, info: '' };
    });
    void document.fonts.ready.then(() => {
      for (const name of this.#names) name.key = '';
    });
  }
  set(state: ShelfState, year: ReturnType<typeof shelfYear>) {
    this.#state = state;
    const geo = state.reader === 'geography';
    this.#parallel.visible = geo;
    this.#leaders.material.color.set(geo ? WATER : GOLD);
    this.#active = [];
    for (const site of this.#sites) {
      const { field, dot, model } = site;
      if (model) model.visible = false;
      dot.visible = false;
      const amount = output(field, state.year);
      if (!amount) continue;
      site.priority = shelfPriority(field, state, year);
      if (site.priority < 0) continue;
      const structure = structureFor(field.name, state.year);
      site.info = geo
        ? field.at[1].toFixed(2) + '° N' + (year.furthest === field ? ' · northernmost' : '')
        : state.reader === 'materials'
          ? structure
            ? structure.type +
              ' · ' +
              (field.name === 'Åsgard' ? '240–300' : structure.depth) +
              ' m'
            : field.name === 'Ekofisk'
              ? state.year === 1971
                ? 'Test production'
                : '2/4 A under construction'
              : 'Oil field'
          : shelfQuantity(amount) + ' million Sm³';
      site.size =
        state.reader === 'energy' ? Math.max(11, Math.sqrt(amount / 1e6) * 10) : geo ? 20 : 13;
      dot.material = geo ? this.#blue : this.#gold;
      this.#active.push(site);
    }
    this.#active.sort((a, b) => b.priority - a.priority);
  }
  inView(name: string) {
    return this.#hits.some((hit) => hit.name === name);
  }
  hit(x: number, y: number) {
    return (
      this.#hits.find((r) => r.left <= x && x <= r.right && r.top <= y && y <= r.bottom)?.name ??
      null
    );
  }
  preview(name: string | null) {
    this.#hover = name;
  }
  get lead() {
    return this.#pin;
  }
  frame(frame: FrameContext, km: number, right: number, bottom: number) {
    const {
      globe,
      cam,
      viewport: { width: w, height: h },
    } = frame;
    if (!globe || !cam) return;
    if (this.root.parent !== globe) globe.add(this.root);
    this.#clip.multiplyMatrices(cam.projectionMatrix, frame.toView);
    this.#inverse.copy(this.#clip).invert();
    this.#facing.setFromRotationMatrix(frame.toView).invert().multiply(pitch);
    const units = (2 * frame.tanHalf) / h;
    const zoom = Math.min(1.5, Math.max(0.54, Math.sqrt(2750 / km)));
    const scale = Math.min(1, Math.max(0.76, right / 840), Math.max(0.76, h / 900));
    const world = km > 7200;
    const geo = this.#state.reader === 'geography';
    const material = this.#state.reader === 'materials';
    const max = world ? 1 : km > 4100 ? 2 : km > 1550 && !material ? 4 : km > 740 ? 5 : 7;
    const lit: Site[] = [];
    const obstacles: Box[] = [
      { left: 0, top: bottom - 108, right: 318, bottom },
      { left: 0, top: 0, right: 324, bottom: 107 },
    ];
    this.#grid.visible = geo && !world;
    const label62 = this.#latitude.sprite;
    label62.visible = false;
    if (geo) {
      for (const point of this.#latPoints) {
        if (frame.camera.dot(point) < 1) continue;
        this.#v.copy(point).applyMatrix4(this.#clip);
        const x = ((1 + this.#v.x) * w) / 2,
          y = ((1 - this.#v.y) * h) / 2;
        if (x < 110 || x > right * 0.35 || y < 140 || y > bottom - 106) continue;
        label62.position
          .set(this.#v.x, this.#v.y + (39 * scale) / h, this.#v.z)
          .applyMatrix4(this.#inverse);
        const size = -this.#v.copy(point).applyMatrix4(frame.toView).z * units * scale;
        label62.scale.set(90 * size, 36 * size, 1);
        label62.visible = true;
        obstacles.push({ left: x - 42, right: x + 42, top: y - 34, bottom: y });
        break;
      }
    }
    this.#hits.length = 0;
    const visible = this.#active.filter((site) => {
      site.dot.visible = false;
      if (site.model) site.model.visible = false;
      const anchor = site.dot.position;
      if (frame.camera.dot(anchor) - 1 < 0.048 * frame.camera.distanceTo(anchor)) return false;
      this.#v.copy(anchor).applyMatrix4(this.#clip);
      site.x = ((1 + this.#v.x) * w) / 2;
      site.y = ((1 - this.#v.y) * h) / 2;
      site.z = this.#v.z;
      return site.x > 0 && site.x < right && site.y > 0 && site.y < bottom && Math.abs(site.z) < 1;
    });
    if (this.#hover) {
      const i = visible.findIndex((s) => s.field.name === this.#hover);
      if (i > 0) visible.unshift(...visible.splice(i, 1));
    }
    for (const site of visible) {
      const { dot, model, x, y, field } = site;
      const px = -this.#v.copy(dot.position).applyMatrix4(frame.toView).z * units;
      const spotlight = !lit.length || field.name === this.#hover;
      const r = Math.max(4, site.size * zoom * 0.27 * scale);
      const crowded = lit.some(
        (t) => Math.hypot(t.x - x, t.y - y) < (world ? 17 : Math.max(6, r * 0.52)),
      );
      if (crowded && world) continue;
      dot.visible = true;
      if (crowded) {
        dot.scale.setScalar(px * 9);
        dot.renderOrder = 99;
      } else {
        dot.scale.setScalar(px * Math.max(spotlight ? 24 : 10, site.size * zoom * scale));
        dot.renderOrder = spotlight ? 102 : 100;
        lit.push(site);
      }
      const radius = Math.max(8, r);
      const hit = {
        name: field.name,
        left: x - radius,
        right: x + radius,
        top: y - radius,
        bottom: y + radius,
      };
      this.#hits.push(hit);
      if (!crowded)
        obstacles.push({
          left: x - radius,
          top: y - radius,
          right: x + radius,
          bottom: y + radius,
        });
      const structure = material && structureFor(field.name, this.#state.year);
      if (model && structure) {
        // Shorten a cast where another waterline stands directly above it.
        // At greater distances let a single cast stand among the lights.
        let size = scale * Math.min(91, Math.max(38, 67 * zoom));
        for (const other of visible) {
          if (other.y >= y || !other.model || !structureFor(other.field.name, this.#state.year))
            continue;
          if (Math.abs(other.x - x) < size) size = Math.min(size, Math.max(27, y - other.y - 9));
        }
        const jacket = structure.model === 'jacket';
        const box = jacket
          ? jacketBox(x, y, size)
          : { left: x - size * 0.51, right: x + size * 0.51, top: y - size, bottom: y + 3 };
        if (box.top < 60 || this.#hits.some((hit) => hit.name !== field.name && overlaps(box, hit)))
          continue;
        model.visible = true;
        dot.visible = false;
        if (jacket) placeJacket(model, dot.position, frame, size * px);
        else {
          model.scale.setScalar(size * px);
          model.quaternion.copy(this.#facing);
        }
        Object.assign(hit, box);
        obstacles.push(box);
      }
    }
    this.#pin = lit[0]?.field.name ?? null;
    let count = 0;
    const positions = this.#leaders.geometry.getAttribute('position');
    const linePoint = (i: number, x: number, y: number, z: number) => {
      this.#v.set((x * 2) / w - 1, 1 - (y * 2) / h, z).applyMatrix4(this.#inverse);
      positions.setXYZ(i, this.#v.x, this.#v.y, this.#v.z);
    };
    const bw = width * scale,
      bh = height * scale;
    // Place the northern cluster in latitude order so leaders cannot exchange ends.
    const candidates =
      material && !world && km < 4100 ? lit.slice(0, max).sort((a, b) => a.y - b.y) : lit;
    for (const site of candidates) {
      if (count >= max) break;
      const { x, y, z, field, model } = site;
      if (material && km > 1500 && count > 0 && !structureFor(field.name, this.#state.year))
        continue;
      const left = x > right * 0.38;
      // One place on either side, then a rising or falling leader.
      let offset = model?.visible ? -24 : 0;
      if (!world && km >= 1500) {
        if (field.name === 'Ekofisk') offset = -52;
        if (field.name === 'Statfjord' && !geo) offset = -32;
        if (field.name === 'Oseberg') offset = 39;
        if (material && field.name === 'Åsgard') offset = -4;
        if (material && field.name === 'Draugen') offset = 34;
      }
      let done = false;
      for (const dy of [offset, offset - 58, offset + 58, offset - 106, offset + 106]) {
        for (const side of [left ? -1 : 1, left ? 1 : -1]) {
          const cy = y + dy * scale,
            edge = x + side * scale * (world ? 88 : km < 1400 ? 57 : 88);
          const cx = edge + (side * bw) / 2;
          const box = {
            left: cx - bw / 2,
            right: cx + bw / 2,
            top: cy - bh / 2,
            bottom: cy + bh / 2,
          };
          if (
            box.left < 6 ||
            box.right > right - 6 ||
            box.top < 74 ||
            box.bottom > bottom - 5 ||
            obstacles.some((o) => overlaps(o, box))
          )
            continue;
          const label = this.#names[count]!;
          label.write(field.name, site.info, side < 0, geo ? WATER : GOLD);
          const sprite = label.ink.sprite;
          sprite.visible = true;
          sprite.position.set((2 * cx) / w - 1, 1 - (2 * cy) / h, z).applyMatrix4(this.#inverse);
          const px = -this.#v.copy(sprite.position).applyMatrix4(frame.toView).z * units;
          sprite.scale.set(bw * px, bh * px, 1);
          // Leave the open lattice legible. Start the leader beside the
          // waterline, on the same side of the casting as the inscription.
          const foot = model?.visible ? (0.38 * model.scale.x) / px : 0;
          const bend = edge - side * Math.min(24, (Math.abs(edge - x) - foot) / 2);
          linePoint(count * 4, x + side * foot, y, z);
          linePoint(count * 4 + 1, bend, cy, z);
          linePoint(count * 4 + 2, bend, cy, z);
          linePoint(count * 4 + 3, edge, cy, z);
          obstacles.push(box);
          this.#hits.push({ ...box, name: field.name });
          count++;
          done = true;
          break;
        }
        if (done) break;
      }
    }
    for (let i = count; i < this.#names.length; i++) this.#names[i]!.ink.sprite.visible = false;
    this.#leaders.geometry.setDrawRange(0, count * 4);
    positions.needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    for (const material of [
      this.#blue,
      this.#gold,
      this.#latitude.sprite.material,
      ...this.#names.map((n) => n.ink.sprite.material),
    ]) {
      material.map?.dispose();
      material.dispose();
    }
    for (const line of [this.#leaders, this.#parallel, this.#grid]) {
      line.geometry.dispose();
      line.material.dispose();
    }
    for (const { model } of this.#sites)
      if (model) {
        model.geometry.dispose();
        model.material.dispose();
      }
  }
}
