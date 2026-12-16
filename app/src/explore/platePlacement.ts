// Where an event's plate stands beside its mark (spec section 3, Avoidance): on the first side of
// right, left, above and below whose plate stays in view and clear of what it must not cover (the
// other plate, the ruler, Meanwhile, the legend and the focal ember), and of its own mark wherever
// the relief may lift it. A pinned plate prefers the side that hides the fewest other marks.
// Among equally good sides, keep the current one with a few pixels' grace as the globe turns.

/** A rectangle on the page, CSS px. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Side = 'right' | 'left' | 'above' | 'below';

/** The sides a plate tries, in order. */
export const SIDES: readonly Side[] = ['right', 'left', 'above', 'below'];

/** How far, CSS px, a plate keeps from the view's edges. */
export const EDGE_PX = 12;
/** How far, CSS px, a plate's side may be overrun before the plate leaves it. */
export const GRACE_PX = 8;

export interface PlateAnchor {
  /** The mark's center at sea level, CSS px. */
  x: number;
  y: number;
  /**
   * Its center lifted as high as the relief there may draw it, CSS px (marks.ts, MarkSpan): the
   * plate stands clear of the whole way. At sea level where omitted.
   */
  lift?: { x: number; y: number };
  /** How far from the center the plate's near edge stands, CSS px: the mark's reach and a gap. */
  gap: number;
}

export interface Placement {
  side: Side;
  box: Box;
}

/** The plate's box on `side` of its mark, wherever it stands: centered across that side. */
export function plateBox(
  { x, y, lift = { x, y }, gap }: PlateAnchor,
  { width, height }: { width: number; height: number },
  side: Side,
): Box {
  const [x0, x1] = [Math.min(x, lift.x), Math.max(x, lift.x)];
  const [y0, y1] = [Math.min(y, lift.y), Math.max(y, lift.y)];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  switch (side) {
    case 'right':
      return {
        left: x1 + gap,
        right: x1 + gap + width,
        top: cy - height / 2,
        bottom: cy + height / 2,
      };
    case 'left':
      return {
        left: x0 - gap - width,
        right: x0 - gap,
        top: cy - height / 2,
        bottom: cy + height / 2,
      };
    case 'above':
      return {
        left: cx - width / 2,
        right: cx + width / 2,
        top: y0 - gap - height,
        bottom: y0 - gap,
      };
    case 'below':
      return {
        left: cx - width / 2,
        right: cx + width / 2,
        top: y1 + gap,
        bottom: y1 + gap + height,
      };
  }
}

/** Whether two boxes overlap by more than their edges. */
export function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** A box with any of zero size, as a hidden panel measures, blocks nothing. */
function blocks(box: Box): boolean {
  return box.right > box.left && box.bottom > box.top;
}

/**
 * A plate must clear the panels before it can yield to neighbouring marks. Try the current
 * side first with GRACE_PX to spare, then the others in their usual order.
 */
export function placePlate(
  anchor: PlateAnchor,
  size: { width: number; height: number },
  current: Side | null,
  obstacles: readonly Box[],
  view: { width: number; height: number },
  neighbours?: readonly Box[],
): Placement {
  const solid = obstacles.filter(blocks);
  let best: Placement | undefined;
  let fewest = Infinity;
  const consider = (side: Side, box: Box, grace: number) => {
    const inner = {
      left: box.left + grace,
      top: box.top + grace,
      right: box.right - grace,
      bottom: box.bottom - grace,
    };
    const inView =
      inner.left >= EDGE_PX &&
      inner.top >= EDGE_PX &&
      inner.right <= view.width - EDGE_PX &&
      inner.bottom <= view.height - EDGE_PX;
    if (!inView || solid.some((obstacle) => overlaps(inner, obstacle))) return;
    const placed = within(box, view);
    const covered = neighbours?.reduce((n, mark) => n + Number(overlaps(placed, mark)), 0) ?? 0;
    if (covered < fewest) {
      best = { side, box: placed };
      fewest = covered;
    }
  };
  const sides = current ? [current, ...SIDES.filter((s) => s !== current)] : SIDES;
  for (const side of sides) {
    consider(side, plateBox(anchor, size, side), side === current ? GRACE_PX : 0);
    if (fewest === 0) break;
  }
  // In a short view a tall pin may fit between the header and the ruler only if
  // it slides along its side. Keep the anchor alongside it, never underneath.
  if (!best && neighbours) {
    for (const side of sides) {
      if (side !== 'left' && side !== 'right') continue;
      const box = plateBox(anchor, size, side);
      for (const panel of solid) {
        if (!overlaps(box, panel)) continue;
        const top =
          panel.top < anchor.y ? panel.bottom + GRACE_PX : panel.top - GRACE_PX - size.height;
        const bottom = top + size.height;
        if (top <= anchor.y && anchor.y <= bottom) consider(side, { ...box, top, bottom }, 0);
      }
    }
  }
  const side = current ?? 'right';
  return best ?? { side, box: within(plateBox(anchor, size, side), view) };
}

/** The box moved, as little as it takes, to within EDGE_PX of the view's edges where it fits. */
function within(box: Box, view: { width: number; height: number }): Box {
  const dx = shift(box.left, box.right, view.width);
  const dy = shift(box.top, box.bottom, view.height);
  return { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
}

function shift(start: number, end: number, extent: number): number {
  if (start < EDGE_PX) return EDGE_PX - start;
  if (end > extent - EDGE_PX) return Math.max(EDGE_PX - start, extent - EDGE_PX - end);
  return 0;
}
