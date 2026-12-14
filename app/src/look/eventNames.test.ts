import { PerspectiveCamera, type DataTexture, type Vector2, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlacedMark } from '../marks/marks';
import { EventNameLayer } from './eventNames';
import { ATLAS_WIDTH, EVENT_ROWS, SeaNameLayer } from './seaNames';

function view(altitude: number, shift = 0) {
  const width = 1440;
  const height = 900;
  const camera = new PerspectiveCamera(30, width / height, 0.01, 100);
  camera.setViewOffset(width, height, shift, 0, width, height);
  camera.position.z = 1 + altitude;
  camera.updateMatrixWorld();
  const toClip = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
  return { width, height, toClip, camera: camera.position, pxPerUnit: 1680 };
}

function harness() {
  const layer = new EventNameLayer();
  const renderer = { getPixelRatio: () => 1.5 } as WebGLRenderer;
  const seals: PlacedMark[] = [];
  const marks = { placed: () => seals, sizePx: 20, span: () => null };
  const atlas = { boxes: [], writeEventNames: vi.fn() };
  return { layer, seals, atlas, marks, renderer };
}

beforeEach(() => {
  const context = {
    fillText() {},
    fillRect() {},
    measureText: (text: string) => ({
      width: text.length * 40,
      actualBoundingBoxAscent: 39,
      actualBoundingBoxDescent: 1,
    }),
    getImageData: () => ({ data: new Uint8Array([0, 0, 0, 255]) }),
  };
  vi.stubGlobal('document', {
    fonts: { load: () => Promise.resolve([]) },
    createElement: () => ({ getContext: () => context }),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Explore inscriptions', () => {
  it('follows the lens across zoom levels without uploading the same words again', () => {
    const { layer, marks, renderer, atlas } = harness();
    for (const [altitude, shift] of [
      [4, 0],
      [0.02, 240],
    ] as const) {
      layer.set([{ at: [0, 0], text: 'Tambora' }]);
      layer.place(renderer, view(altitude, shift), marks, atlas);
      const [box] = layer.screenBoxes();
      expect(box?.x0).toBeCloseTo(720 - shift - 54);
      expect(box?.x1).toBeCloseTo(720 - shift + 54);
      expect(box?.y0).toBeCloseTo(470);
      expect(layer.uniforms.lookEventBox.value[0]?.x).toBeCloseTo((720 - shift) * 1.5);
    }
    expect(atlas.writeEventNames).toHaveBeenCalledTimes(1);
    layer.set([{ at: [0, 0], text: 'Cabot' }]);
    layer.place(renderer, view(4), marks, atlas);
    expect(atlas.writeEventNames).toHaveBeenCalledTimes(2);
    layer.set([]);
    expect(layer.screenBoxes()).toEqual([]);
    expect(layer.uniforms.lookEventCount.value).toBe(0);
  });

  it('moves with a displaced seal, turns above a neighbour and drops an absent mark', () => {
    const { layer, marks, seals, renderer, atlas } = harness();
    seals.push(
      { id: 'a', x: 670, y: 450, rPx: 10, alpha: 1 },
      { id: 'b', x: 680, y: 485, rPx: 10, alpha: 1 },
    );
    layer.set([
      { at: [0, 0], markId: 'a', text: 'Tambora' },
      { at: [0, 0], markId: 'b', text: 'Cabot', secondary: true },
    ]);
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()[0]).toMatchObject({ x0: 616, y1: 430 });
    expect(layer.screenBoxes()[1]?.y0).toBeCloseTo(505);
    seals.push({ id: 'c', x: 680, y: 415, rPx: 10, alpha: 1 });
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()[0]).toMatchObject({ x0: 690 });
    seals.length = 0;
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()).toEqual([]);
  });

  it('moves a crowded pin’s name to the free side when Field Notes covers the other', () => {
    const { layer, marks, seals, renderer, atlas } = harness();
    seals.push(
      { id: 'a', x: 760, y: 450, rPx: 10, alpha: 1 },
      { id: 'b', x: 760, y: 485, rPx: 10, alpha: 1 },
      { id: 'c', x: 760, y: 415, rPx: 10, alpha: 1 },
    );
    const page = { left: 800, right: 1400, top: 60, bottom: 780 };
    const pin = { at: [0, 0] as const, markId: 'a', text: 'Tambora' };
    layer.set([pin], [page]);
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()[0]).toMatchObject({ x1: 740 });
    layer.set([pin]);
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()[0]).toMatchObject({ x0: 780 });
    expect(atlas.writeEventNames).toHaveBeenCalledTimes(1);
  });

  it('never cuts a word in half at the horizon or labels the far side', () => {
    const { layer, marks, renderer, atlas } = harness();
    layer.set([
      { at: [60, 0], text: 'Lake Geneva' },
      { at: [180, 0], text: 'Cabot' },
    ]);
    layer.place(renderer, view(4), marks, atlas);
    expect(layer.screenBoxes()).toEqual([]);
  });

  it('writes only the reserved rows after the atlas is ready', async () => {
    const { layer, marks } = harness();
    const atlas = new SeaNameLayer({});
    const copied: number[][] = [];
    const renderer = {
      getPixelRatio: () => 1,
      initTexture() {},
      copyTextureToTexture(from: DataTexture, _to: DataTexture, _region: null, at: Vector2) {
        copied.push([from.image.width, from.image.height, at.x, at.y]);
      },
    } as unknown as WebGLRenderer;
    layer.set([{ at: [0, 0], text: 'Cabot' }]);
    layer.place(renderer, view(4), marks, atlas);
    expect(copied).toEqual([]);
    await atlas.ready;
    layer.place(renderer, view(4), marks, atlas);
    const last = Math.max(...(atlas.boxes ?? []).map((b) => b.y + b.h));
    expect(copied).toEqual([[ATLAS_WIDTH, EVENT_ROWS, 0, last]]);
    atlas.dispose();
  });
});
