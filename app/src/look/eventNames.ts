// Explore's short inscriptions. The name belongs to the seal, so it follows the mark's actual
// placement (including when neighbouring marks stand apart). Changing the camera only moves
// uniforms. Changing the words replaces a single strip of the existing R8 lettering atlas.
import { Matrix4, Vector3, Vector4, type WebGLRenderer } from 'three';
import type { Box } from '../explore/platePlacement';
import { limbFade, type MarkLayer, type PlacedMark } from '../marks/marks';
import { dirOf } from '../story/effects/geo';
import { ATLAS_WIDTH, EVENT_ROWS, type SeaNameLayer, type SeaNameView } from './seaNames';
import type { NameBox } from './stateNames';

export interface EventName {
  text: string;
  at: readonly [number, number];
  /** When given, draw only while this seal shows. */
  markId?: string;
  secondary?: boolean;
}

const COUNT = 2;
const CELL = ATLAS_WIDTH / COUNT;
const EM = 50;

function letter(labels: readonly EventName[]) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = EVENT_ROWS;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = `400 ${EM}px "Libre Baskerville"`;
  ctx.letterSpacing = '5px';
  ctx.textAlign = 'center';
  const words = labels.slice(0, COUNT).map(({ text }, i) => {
    const line = text.trim().toUpperCase();
    const metrics = ctx.measureText(line);
    const width = Math.min(CELL - 24, metrics.width);
    const x = (i + 0.5) * CELL;
    const y = (EVENT_ROWS + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    ctx.fillText(line, x, y, width);
    return { text, x, width };
  });
  const { data } = ctx.getImageData(0, 0, ATLAS_WIDTH, EVENT_ROWS);
  const red = new Uint8Array(ATLAS_WIDTH * EVENT_ROWS);
  for (let i = 0; i < red.length; i++) red[i] = data[i * 4 + 3] ?? 0;
  canvas.width = 0;
  return { words, red };
}

type Seals = Pick<MarkLayer, 'placed' | 'span' | 'sizePx'>;
type Atlas = Pick<SeaNameLayer, 'boxes' | 'writeEventNames'>;

const ray = new Vector3();
const closest = new Vector3();

/** Test the corners against the globe's silhouette, including a notebook's off-axis projection. */
function onGlobe(box: NameBox, view: SeaNameView, fromClip: Matrix4): boolean {
  const { width, height, camera } = view;
  if (box.x0 < 0 || box.x1 > width || box.y0 < 0 || box.y1 > height) return false;
  for (const x of [box.x0, box.x1]) {
    for (const y of [box.y0, box.y1]) {
      ray
        .set((2 * x) / width - 1, 1 - (2 * y) / height, 0)
        .applyMatrix4(fromClip)
        .sub(camera)
        .normalize();
      if (ray.dot(camera) >= 0 || closest.crossVectors(ray, camera).lengthSq() > 0.99) return false;
    }
  }
  return true;
}

function anchor(label: EventName, view: SeaNameView, seals: readonly PlacedMark[], size: number) {
  if (label.markId) return seals.find((seal) => seal.id === label.markId);
  const dir = dirOf([...label.at]);
  const alpha = limbFade(dir, view.camera);
  dir.applyMatrix4(view.toClip);
  const x = (0.5 + dir.x / 2) * view.width;
  const y = (0.5 - dir.y / 2) * view.height;
  return { x, y, rPx: size / 2, alpha };
}

export class EventNameLayer {
  readonly uniforms = {
    lookEventCount: { value: 0 },
    // Center and half-size on the drawing buffer, bottom up.
    lookEventBox: { value: Array.from({ length: COUNT }, () => new Vector4()) },
    // Atlas center x, texels per drawing-buffer pixel, opacity and light.
    lookEventInk: { value: Array.from({ length: COUNT }, () => new Vector4()) },
  };
  #labels: readonly EventName[] = [];
  #panels?: readonly Box[];
  #words: { text: string; x: number; width: number }[] = [];
  #boxes: NameBox[] = [];
  readonly #fromClip = new Matrix4();

  /** The current place first, optionally one invitation to follow. An empty list clears both. */
  set(labels: readonly EventName[], panels?: readonly Box[]): void {
    this.#labels = labels;
    this.#panels = panels;
    if (labels.length === 0) {
      this.uniforms.lookEventCount.value = 0;
      this.#boxes = [];
    }
  }

  /** Visible inscriptions in CSS pixels for other labels and controls to stand clear of. */
  screenBoxes(): readonly NameBox[] {
    return this.#boxes;
  }

  place(renderer: WebGLRenderer, view: SeaNameView, marks: Seals, atlas: Atlas): void {
    const { lookEventCount, lookEventBox, lookEventInk } = this.uniforms;
    lookEventCount.value = 0;
    if (!this.#labels.length || !atlas.boxes) return;
    if (this.#labels.some((label, i) => i < COUNT && label.text !== this.#words[i]?.text)) {
      const strip = letter(this.#labels);
      if (!strip) return;
      atlas.writeEventNames(renderer, strip.red);
      this.#words = strip.words;
    }

    this.#fromClip.copy(view.toClip).invert();
    const seals = marks.placed();
    const dpr = renderer.getPixelRatio();
    const boxes: NameBox[] = [];
    this.#words.forEach((word, i) => {
      const label = this.#labels[i];
      if (!label || !word.width) return;
      const pin = anchor(label, view, seals, marks.sizePx);
      if (!pin || pin.alpha < 0.05) return;
      const span = label.markId ? marks.span(label.markId) : null;
      const cx = span ? (span.x0 + span.x1) / 2 : pin.x;
      const cy = span ? (span.y0 + span.y1) / 2 : pin.y;
      const scale = (label.secondary ? 14 : view.width < 600 ? 15 : 18) / EM;
      const hw = (word.width / 2 + 10) * scale;
      const hh = (EVENT_ROWS / 2) * scale;
      // Prefer below, then above. In a cluster the selected place can also sit
      // beside its seal. A crowded view can forgo the invitation.
      const dx = hw + pin.rPx + 10 + (span ? Math.abs(span.x1 - span.x0) / 2 : 0);
      const dy = hh + pin.rPx + 10 + (span ? Math.abs(span.y1 - span.y0) / 2 : 0);
      const positions: [number, number][] = [
        [cx, cy + dy],
        [cx, cy - dy],
      ];
      if (!label.secondary && label.markId)
        positions.push(
          [cx + dx, cy],
          [cx - dx, cy],
          [cx + hw * 0.7, cy + dy],
          [cx - hw * 0.7, cy + dy],
          [cx + hw * 0.7, cy - dy],
          [cx - hw * 0.7, cy - dy],
          [cx, cy + dy + pin.rPx * 2],
          [cx, cy - dy - pin.rPx * 2],
        );
      for (const [x, y] of positions) {
        const box = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
        if (
          this.#panels?.some(
            (p) => box.x1 > p.left && box.x0 < p.right && box.y1 > p.top && box.y0 < p.bottom,
          )
        )
          continue;
        if (!onGlobe(box, view, this.#fromClip)) continue;
        if (boxes.some((b) => b.x1 >= box.x0 && b.x0 <= box.x1 && b.y1 >= box.y0 && b.y0 <= box.y1))
          continue;
        if (
          seals.some(
            (s) =>
              s.alpha > 0.2 && Math.abs(s.x - x) < hw + s.rPx && Math.abs(s.y - y) < hh + s.rPx,
          )
        )
          continue;
        lookEventBox.value[boxes.length]?.set(x * dpr, (view.height - y) * dpr, hw * dpr, hh * dpr);
        lookEventInk.value[boxes.length]?.set(
          word.x,
          1 / (scale * dpr),
          pin.alpha,
          label.secondary ? 0.76 : 1,
        );
        boxes.push(box);
        break;
      }
    });
    this.#boxes = boxes;
    lookEventCount.value = boxes.length;
  }
}
