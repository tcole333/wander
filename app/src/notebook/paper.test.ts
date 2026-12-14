import { Color, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { el } from '../story/ui/dom';
import { byClass, fake, FakeElement, stubDocument } from '../test/fakeDom';
import { illustration } from './illustration';
import { makePaper } from './paper';

afterEach(() => vi.unstubAllGlobals());

it('keeps the reading surface without a renderer and removes only the binding', () => {
  stubDocument();
  const root = el('div');
  const story = el('article');
  root.append(story);
  const paper = makePaper(root);
  paper.turn();
  expect(byClass(fake(root), 'fn-binding').getAttribute('aria-hidden')).toBe('true');
  expect(byClass(fake(root), 'fn-sheet')).toBeDefined();
  paper.dispose();
  expect(fake(root).children).toEqual([story]);
});

it.each(['success', 'failure'])('returns the globe renderer after readback %s', (result) => {
  const doc = stubDocument();
  const create = doc.createElement;
  const context = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(),
  };
  doc.createElement = (tag) =>
    tag === 'canvas' ? Object.assign(create(tag), { getContext: () => context }) : create(tag);
  const previous = {};
  const background = new Color('#654321');
  const disposed = vi.fn();
  const renderer = {
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => previous,
    getActiveCubeFace: () => 3,
    getActiveMipmapLevel: () => 2,
    getClearColor: () => background,
    getClearAlpha: () => 0.5,
    setRenderTarget: vi.fn(),
    setClearColor: vi.fn(),
    clear: vi.fn(),
    render: vi.fn(),
    readRenderTargetPixels(
      target: WebGLRenderTarget,
      x: number,
      y: number,
      w: number,
      h: number,
      data: Uint8Array,
    ) {
      expect([x, y, w, h]).toEqual([0, 0, target.width, target.height]);
      target.addEventListener('dispose', disposed);
      if (result === 'failure') throw new Error('unavailable');
      data.fill(255);
    },
  };
  const root = el('div');
  const paper = makePaper(root, renderer as unknown as WebGLRenderer);
  paper.turn();
  expect(renderer.render).toHaveBeenCalledTimes(1);
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous, 3, 2);
  expect(renderer.setClearColor).toHaveBeenLastCalledWith(background, 0.5);
  expect(disposed).toHaveBeenCalledOnce();
  expect(context.putImageData).toHaveBeenCalledTimes(result === 'success' ? 1 : 0);
  expect(byClass(fake(root), 'fn-sheet')).toBeDefined();
  paper.dispose();
});

it('draws a distinct, stable print for each note, with a compass for unillustrated pages', () => {
  stubDocument();
  const prints = ['tambora', 'geneva', 'snow', 'lisbon', 'meknes', 'waterloo', 'wavre', 'unknown'];
  const draw = (id: string) => {
    const plate = fake(illustration(id));
    const paths = plate.children.filter((child) => child instanceof FakeElement);
    return paths.map((path) => path.getAttribute('d')).join('');
  };
  const shapes = prints.map(draw);
  expect(new Set(shapes).size).toBe(prints.length);
  expect(shapes.join('')).not.toMatch(/NaN|undefined|Infinity/);
  expect(draw('tambora')).toBe(shapes[0]);
  expect(draw('next')).toBe(shapes.at(-1));
});
