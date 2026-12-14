// One invitation per pin. The worker chooses a relationship before the globe's collision
// pass. Placement can change with scale without changing which event we offer.
import type { RelatedEvent } from '../events/meanwhile';
import { button, el, passFocus } from '../story/ui/dom';
import {
  EDGE_PX,
  overlaps,
  plateBox,
  placePlate,
  type Box,
  type PlateAnchor,
  type Side,
} from './platePlacement';
import { eventName, eventDate } from './plateText';

export interface Trail {
  readonly previous: { qid: number; name: string } | undefined;
  readonly busy: boolean;
  readonly invitation: RelatedEvent | undefined;
  follow(event: RelatedEvent, fromName: string, inView: boolean): void;
  back(): void;
  clear(): void;
  readonly date: HTMLElement;
}

export function relativeDay(days: number): string {
  const n = Math.abs(days);
  if (!n) return 'Same day';
  return n + ' ' + (n === 1 ? 'day' : 'days') + ' ' + (days > 0 ? 'later' : 'earlier');
}

interface Layout {
  view: { width: number; height: number };
  plate: Box;
  target: PlateAnchor | null;
  blockers: Box[];
  date: Box;
}

function beside(box: Box, side: Side, size: { width: number; height: number }): Box {
  const horizontal = side === 'left' || side === 'right';
  return plateBox(
    {
      x: (box.left + box.right) / 2,
      y: (box.top + box.bottom) / 2,
      gap: 8 + (horizontal ? box.right - box.left : box.bottom - box.top) / 2,
    },
    size,
    side,
  );
}

/** A seal takes precedence. A change of day can also read beside the date, and a
 * neighbor the globe cannot separate yet can read alongside the current plate. */
export function placeClue(
  { view, plate, target, blockers, date }: Layout,
  size: { width: number; height: number },
  days: number,
) {
  const fits = (box: Box) =>
    box.left >= EDGE_PX &&
    box.top >= EDGE_PX &&
    box.right <= view.width - EDGE_PX &&
    box.bottom <= view.height - EDGE_PX &&
    !blockers.some((b) => b.right > b.left && b.bottom > b.top && overlaps(b, box)) &&
    !overlaps(box, plate);
  if (target) {
    const margin = {
      left: plate.left - 8,
      top: plate.top - 8,
      right: plate.right + 8,
      bottom: plate.bottom + 8,
    };
    const { box } = placePlate(target, size, null, [margin, ...blockers], view, []);
    // The plate's last resort is to clamp to the viewport. Never accept that over the seal.
    const { x, y, gap } = target;
    const seal = { left: x - gap, top: y - gap, right: x + gap, bottom: y + gap };
    if (fits(box) && !overlaps(box, seal) && !overlaps(box, margin))
      return { box, at: 'mark' } as const;
  }
  if (days && date.right > date.left) {
    for (const side of ['right', 'left'] as const) {
      const box = beside(date, side, size);
      // The stock overlaps the bottom of the date plaque. Seat the tab just above it.
      const top = Math.min(box.top, date.top - size.height);
      const above = { ...box, top, bottom: top + size.height };
      if (fits(above)) return { box: above, at: 'date' } as const;
      // On short screens a seal can sit just above the date. Leave it room without
      // moving the clue more than half a plaque away from the date it belongs to.
      const dx = ((side === 'left' ? -1 : 1) * (date.right - date.left)) / 2;
      const away = { ...above, left: box.left + dx, right: box.right + dx };
      if (fits(away)) return { box: away, at: 'date' } as const;
    }
  }
  for (const side of ['below', 'above', 'right', 'left'] as const) {
    const box = beside(plate, side, size);
    if (fits(box)) return { box, at: 'plate' } as const;
  }
  return null;
}

export class EventClue {
  readonly link = button('xl-clue', '', () => this.follow());
  readonly back = button('xl-back', '', () => this.trail.back());
  readonly rim = el('span', 'xl-rim');
  #target: RelatedEvent | null = null;
  #fromName = '';
  #inView = false;
  #width = 0;
  #height = 0;
  #prior = 0;
  #at = '';
  #viewport = '';
  box: Box | null = null;

  constructor(
    private readonly trail: Trail,
    private readonly list: HTMLElement,
  ) {
    this.rim.setAttribute('aria-hidden', 'true');
    this.link.hidden = this.back.hidden = this.rim.hidden = true;
  }

  follow(qid?: number): boolean {
    const next = this.#target;
    if (!next || this.link.hidden || this.trail.busy || (qid !== undefined && next.qid !== qid))
      return false;
    this.trail.follow(next, this.#fromName, this.#inView);
    return true;
  }

  updateBack(): void {
    const previous = this.trail.previous;
    if (previous && this.#prior !== previous.qid) {
      this.#prior = previous.qid;
      this.back.textContent = 'Return to ' + previous.name.replace(/^Battle of /, '');
      this.back.setAttribute('aria-label', this.back.textContent);
    }
    const hide = !previous || this.trail.busy;
    if (hide === this.back.hidden) return;
    if (hide) passFocus(this.back, this.list);
    this.back.hidden = hide;
  }

  hide(): void {
    if (this.link.hidden) return;
    passFocus(this.link, this.back.hidden ? this.list : this.back);
    this.link.hidden = this.rim.hidden = true;
    this.box = null;
  }

  show(next: RelatedEvent, fromName: string, layout: Layout): void {
    this.#fromName = fromName;
    this.#inView = !!layout.target;
    const viewport = layout.view.width + 'x' + layout.view.height;
    if (
      next.qid !== this.#target?.qid ||
      next.from !== this.#target.from ||
      this.#viewport !== viewport
    ) {
      this.#viewport = viewport;
      const day = relativeDay(next.days);
      const why = next.kind === 'compare' ? 'Compare · ' + day : day;
      const name = eventName(next.label);
      const date = eventDate(next.t0, next.t1, next.prec);
      const detail = next.context ? eventName(next.context) : date;
      this.link.replaceChildren(
        el('span', 'xl-why', why),
        el('span', 'xl-next', name),
        el('span', 'xl-detail', detail),
      );
      this.link.setAttribute(
        'aria-label',
        [why, name, date, next.context].filter(Boolean).join(', '),
      );
      this.link.hidden = false;
      this.#width = this.link.offsetWidth;
      this.#height = this.link.offsetHeight;
    }
    this.#target = next;
    const placement = placeClue(layout, { width: this.#width, height: this.#height }, next.days);
    if (!placement) {
      this.hide();
      return;
    }
    const { box, at } = placement;
    this.box = box;
    if (this.link.hidden) this.link.hidden = false;
    const position = box.left.toFixed(1) + 'px ' + box.top.toFixed(1) + 'px';
    if (position !== this.#at) {
      this.#at = position;
      this.link.style.setProperty('translate', position);
      this.link.setAttribute('data-at', at);
    }
    const target = layout.target;
    const hideRim = target === null;
    if (this.rim.hidden !== hideRim) this.rim.hidden = hideRim;
    if (target) {
      const { x, y, lift } = target;
      this.rim.style.setProperty(
        'translate',
        (x + (lift?.x ?? x)) / 2 + 'px ' + (y + (lift?.y ?? y)) / 2 + 'px',
      );
      this.rim.style.setProperty('width', 2 * (target.gap - 5) + 'px');
    }
  }
}
