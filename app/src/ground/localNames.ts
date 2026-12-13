import type { SurfaceLook } from '../contract';
import { overlaps, plateBox, SIDES, type Box } from '../explore/platePlacement';
import type { PlacedMark } from '../marks/marks';
import { button, el } from '../story/ui/dom';
import type { GroundPlace, LocalName } from './places';

export interface MapLabel {
  label: HTMLElement;
  box?: Box;
}

interface Entry extends MapLabel {
  site: LocalName;
  choice: HTMLButtonElement;
}

// In a cluster, a name can still sit alongside its seal with its top or bottom
// edge level with the centre. Try those positions only if all four sides fail.
function nameBoxes(mark: PlacedMark, size: { width: number; height: number }): Box[] {
  const anchor = { x: mark.x, y: mark.y, gap: mark.rPx + 5 };
  const boxes = SIDES.map((side) => plateBox(anchor, size, side));
  for (const side of ['right', 'left'] as const) {
    const b = plateBox(anchor, size, side);
    for (const dy of [-size.height / 2, size.height / 2]) {
      boxes.push({ ...b, top: b.top + dy, bottom: b.bottom + dy });
    }
  }
  return boxes;
}

/** A place has the same name on the globe, on its seal and in the keyboard-accessible index. */
export class LocalNames {
  readonly list = el('div', 'ground-index');
  readonly note = el('p', 'ground-note');
  readonly #entries = new Map<string, Entry>();
  #selected = '';

  constructor(
    readonly root: HTMLElement,
    readonly look: SurfaceLook,
  ) {
    this.note.setAttribute('aria-live', 'polite');
  }

  set(places: readonly GroundPlace[]): void {
    if (!this.#entries.size && !places.some((p) => p.site)) return;
    for (const [id, entry] of this.#entries) {
      if (places.some((p) => p.mark.id === id)) continue;
      entry.choice.remove();
      entry.label.remove();
      this.#entries.delete(id);
    }
    for (const {
      mark: { id },
      site,
    } of places) {
      if (!site) continue;
      let entry = this.#entries.get(id);
      if (entry?.site === site) continue;
      if (!entry) {
        const label = el('span', 'ground-name');
        label.setAttribute('aria-hidden', 'true');
        const choice = button('ground-choice', site.name, () => this.#select(id));
        this.root.append(label);
        this.list.append(choice);
        entry = { site, label, choice };
        this.#entries.set(id, entry);
      }
      entry.site = site;
      entry.label.textContent = entry.choice.textContent = site.name;
      entry.choice.setAttribute('aria-label', site.name);
    }
    if (!this.#entries.size) this.look.names?.avoid('ground', []);
    this.#select(
      this.#entries.has(this.#selected)
        ? this.#selected
        : (this.#entries.keys().next().value ?? ''),
    );
  }

  #select(id: string): void {
    this.#selected = id;
    for (const [key, entry] of this.#entries)
      entry.choice.setAttribute('aria-pressed', String(id === key));
    const text = this.#entries.get(id)?.site.detail ?? '';
    if (this.note.textContent !== text) this.note.textContent = text;
  }

  hit(x: number, y: number): string | undefined {
    for (const [id, { box }] of this.#entries) {
      if (box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return id;
    }
    return undefined;
  }

  intersects(box: Box): boolean {
    for (const entry of this.#entries.values()) {
      if (entry.box && overlaps(entry.box, box)) return true;
    }
    return false;
  }

  place(width: number, height: number, open: boolean): void {
    if (!this.#entries.size) return;
    for (const [id, { label }] of this.#entries)
      label.classList.toggle('is-selected', open && this.#selected === id);
    placeLabels(this.look, 'ground', this.#entries, width, height, open);
  }
}

/** Labels follow the final seal positions, including where several have fanned apart. */
export function placeLabels(
  look: SurfaceLook,
  source: string,
  entries: ReadonlyMap<string, MapLabel>,
  width: number,
  height: number,
  open: boolean,
  limit = Infinity,
): void {
  const marks = look.marks?.placed() ?? [];
  const obstacles: Box[] = marks.map(({ x, y, rPx: r }) => ({
    left: x - r,
    top: y - r,
    right: x + r,
    bottom: y + r,
  }));
  const placed: Box[] = [];
  // Keep the ruler, page mark and the right-hand panels clear.
  obstacles.push({ left: 0, top: 0, right: 340, bottom: 118 });
  obstacles.push({ left: width - 370, top: 0, right: width, bottom: open ? height : 390 });
  obstacles.push({ left: width - 370, top: height - 240, right: width, bottom: height });
  for (const [id, entry] of entries) {
    const { label } = entry;
    const mark = marks.find((p) => p.id === id);
    const box =
      mark && mark.alpha > 0.3 && placed.length < limit
        ? nameBoxes(mark, { width: label.offsetWidth, height: label.offsetHeight }).find(
            (b) =>
              b.left > 12 &&
              b.right < width - 12 &&
              b.top > 14 &&
              b.bottom < height - 132 &&
              !obstacles.some((o) => overlaps(b, o)) &&
              !placed.some((o) => overlaps(b, o)),
          )
        : undefined;
    entry.box = box;
    label.style.visibility = box ? 'visible' : 'hidden';
    if (!box) continue;
    placed.push(box);
    label.style.transform =
      'translate(' + Math.round(box.left) + 'px,' + Math.round(box.top) + 'px)';
  }
  look.names?.avoid(
    source,
    placed.map(({ left: x0, top: y0, right: x1, bottom: y1 }) => ({ x0, y0, x1, y1 })),
  );
}
