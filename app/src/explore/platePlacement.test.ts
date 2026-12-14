// Where a plate stands beside its mark: the first side in view and clear, kept while it serves.
import { describe, expect, it } from 'vitest';
import { EDGE_PX, GRACE_PX, placePlate, plateBox, type Box } from './platePlacement';

const VIEW = { width: 1440, height: 900 };
const SIZE = { width: 160, height: 50 };
const anchor = (x: number, y: number) => ({ x, y, gap: 16 });

describe('a plate’s place', () => {
  it('stands right of its mark, centered on it, when that is clear', () => {
    expect(placePlate(anchor(700, 400), SIZE, null, [], VIEW)).toEqual({
      side: 'right',
      box: { left: 716, right: 876, top: 375, bottom: 425 },
    });
  });

  it('takes the next side clear of what it must not cover', () => {
    const panel: Box = { left: 740, right: 1000, top: 300, bottom: 500 };
    expect(placePlate(anchor(700, 400), SIZE, null, [panel], VIEW).side).toBe('left');
    const wide: Box = { left: 400, right: 1000, top: 390, bottom: 410 };
    expect(placePlate(anchor(700, 400), SIZE, null, [wide], VIEW).side).toBe('above');
  });

  it('stays in view, taking the left at the right edge and below at the top', () => {
    expect(placePlate(anchor(1400, 400), SIZE, null, [], VIEW).side).toBe('left');
    expect(placePlate(anchor(120, 20), SIZE, null, [], VIEW).side).toBe('below');
  });

  it('ignores a hidden panel, which measures nothing', () => {
    const hidden: Box = { left: 0, right: 0, top: 0, bottom: 0 };
    expect(placePlate(anchor(700, 400), SIZE, null, [hidden], VIEW).side).toBe('right');
  });

  it('keeps its side while it still serves, though an earlier one comes free', () => {
    expect(placePlate(anchor(700, 400), SIZE, 'below', [], VIEW).side).toBe('below');
  });

  it('keeps its side within the grace, and leaves it once overrun past it', () => {
    const right = plateBox(anchor(700, 400), SIZE, 'right');
    const edge = (overrun: number): Box => ({
      left: right.right - overrun,
      right: right.right + 100,
      top: 0,
      bottom: 900,
    });
    expect(placePlate(anchor(700, 400), SIZE, 'right', [edge(GRACE_PX - 1)], VIEW).side).toBe(
      'right',
    );
    expect(placePlate(anchor(700, 400), SIZE, 'right', [edge(GRACE_PX + 1)], VIEW).side).toBe(
      'left',
    );
  });

  it('stands clear of its mark wherever the relief may lift it', () => {
    // A mark on a mountain seen tilted: it may stand anywhere up to 60 px above its sea-level place.
    const lifted = { x: 700, y: 400, lift: { x: 704, y: 340 }, gap: 16 };
    expect(plateBox(lifted, SIZE, 'right')).toEqual({
      left: 720,
      right: 880,
      top: 345,
      bottom: 395,
    });
    expect(plateBox(lifted, SIZE, 'above').bottom).toBe(324);
    expect(plateBox(lifted, SIZE, 'below').top).toBe(416);
    expect(plateBox(lifted, SIZE, 'left').right).toBe(684);
  });

  it('keeps its side, held in view, when no side is clear', () => {
    const everywhere: Box = { left: 0, right: 1440, top: 0, bottom: 900 };
    const { side, box } = placePlate(anchor(1420, 400), SIZE, 'right', [everywhere], VIEW);
    expect(side).toBe('right');
    expect(box.right).toBe(VIEW.width - EDGE_PX);
  });

  it('prefers fewer covered marks, keeping the current side on a tie and respecting panels', () => {
    const at = anchor(700, 400);
    const marks = [
      { left: 725, right: 741, top: 390, bottom: 406 },
      { left: 775, right: 791, top: 390, bottom: 406 },
      { left: 600, right: 616, top: 390, bottom: 406 },
      { left: 690, right: 706, top: 350, bottom: 366 },
    ];
    const ruler = { left: 0, right: 1440, top: 430, bottom: 900 };
    expect(placePlate(at, SIZE, 'right', [], VIEW, marks).side).toBe('below');
    expect(placePlate(at, SIZE, 'right', [ruler], VIEW, marks).side).toBe('left');
    expect(placePlate(at, SIZE, 'above', [ruler], VIEW, marks).side).toBe('above');
  });

  it('slides the Waterloo pin below the wordmark in a short view instead of covering its anchor', () => {
    const at = { x: 344, y: 163, gap: 20 };
    const header = { left: 55, right: 312, top: 24, bottom: 108 };
    const ruler = { left: 0, right: 640, top: 282, bottom: 400 };
    const mark = { left: 402, right: 418, top: 194, bottom: 210 };
    const { side, box } = placePlate(
      at,
      { width: 300, height: 150 },
      'right',
      [header, ruler],
      { width: 640, height: 400 },
      [mark],
    );
    expect(side).toBe('left');
    expect(box.top).toBeGreaterThan(header.bottom);
    expect(box.bottom).toBeLessThan(ruler.top);
    expect(box.right).toBeLessThan(at.x);
  });
});
