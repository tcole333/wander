// The shelf's entries have one observation per year. Keep the years fixed on the
// stock so a reader's marginal marks can change without moving the needle.
import { shelfYears, structures, type ShelfReader } from '../ground/shelf';
import { button, el, svg } from '../story/ui/dom';
import './shelfRuler.css';

interface RulerActions {
  seek(year: number): void;
  play(): void;
  pause(): void;
  milestone(year: number): void;
}

const first = shelfYears[0]!;
const last = shelfYears.at(-1)!;
const position = (year: number) => ((year - first) / (last - first)) * 100 + '%';

const pins: Record<ShelfReader, [number, string][]> = {
  energy: [
    [1971, 'Ekofisk produces oil'],
    [1979, 'Statfjord begins'],
    [1992, 'Statfjord’s peak'],
    [2000, 'Compare the 1992 fields'],
  ],
  geography: [
    [1971, 'Ekofisk · 56° N'],
    [1979, 'Statfjord · 61° N'],
    [1993, 'Draugen · 64° N'],
    [1997, 'Norne · 66° N'],
  ],
  materials: structures.map((s) => [s.year, s.name + ' · ' + s.type.toLowerCase()]),
};

// Stretch the engraved marks across the unused width. Keep the dates in type
// so a narrow window never squeezes the figures.
function engrave() {
  const tape = el('div', 'ns-tape');
  tape.setAttribute('aria-hidden', 'true');
  const ticks = svg('svg', {
    viewBox: '0 0 ' + (last - first) * 4 + ' 40',
    preserveAspectRatio: 'none',
  });
  for (const year of shelfYears) {
    const major = year === first || year % 5 === 0;
    const x = (year - first) * 4;
    ticks.append(
      svg('line', { x1: x, x2: x, y1: major ? 5 : 16, y2: 40, 'stroke-width': major ? 2.5 : 1.7 }),
    );
    if (year !== last) ticks.append(svg('path', { d: 'M' + (x + 1) + ' 32v8m1 -14v14m1 -8v8' }));
    if (major) {
      const label = el('span', '', String(year));
      label.style.left = position(year);
      tape.append(label);
    }
  }
  tape.append(ticks);
  return tape;
}

export class ShelfRuler {
  readonly element = el('section', 'ns-ruler');
  readonly #value = el('output', 'ns-year');
  readonly #range = el('input');
  readonly #needle = el('div', 'ns-needle');
  readonly #pins = el('div', 'ns-pins');
  readonly #play: HTMLButtonElement;
  readonly #prev: HTMLButtonElement;
  readonly #next: HTMLButtonElement;
  readonly #actions: RulerActions;

  constructor(actions: RulerActions) {
    this.#actions = actions;
    this.element.setAttribute('aria-label', 'Time ruler');
    this.#play = button('ns-play', 'Play years', () => actions.play());
    const face = svg('svg', { 'aria-hidden': 'true', viewBox: '0 0 32 32' });
    face.append(
      svg('path', { d: 'M8 3L29 16L8 29Z' }),
      svg('path', { d: 'M6 4h7v24H6ZM19 4h7v24H19Z' }),
    );
    this.#play.append(face);
    const step = (by: number) => {
      actions.pause();
      actions.seek(this.#range.valueAsNumber + by);
    };
    this.#prev = button('', 'Previous year', () => step(-1));
    this.#next = button('', 'Next year', () => step(1));
    this.#prev.textContent = '‹';
    this.#next.textContent = '›';
    this.#value.setAttribute('aria-live', 'off');
    const dial = el('div', 'ns-dial');
    dial.append(this.#prev, this.#value, this.#next);

    const range = this.#range;
    range.type = 'range';
    range.min = String(first);
    range.max = String(last);
    range.setAttribute('aria-label', 'Year of oil production');
    range.addEventListener('pointerdown', () => actions.pause());
    range.addEventListener('input', () => actions.seek(range.valueAsNumber));
    const scale = el('div', 'ns-scale');
    scale.append(engrave(), this.#needle, range, this.#pins);
    this.element.append(this.#play, dial, scale);
  }

  render(reader: ShelfReader, year: number, playing: boolean) {
    if (this.element.dataset.reader !== reader) {
      this.element.dataset.reader = reader;
      this.#pins.replaceChildren(
        ...pins[reader].map(([date, text]) => {
          const label = date + ' · ' + text;
          const pin = button('', label, () => this.#actions.milestone(date));
          pin.dataset.pin = String(date);
          pin.style.left = position(date);
          pin.append(el('span', '', label));
          return pin;
        }),
      );
    }
    const label = playing ? 'Pause years' : 'Play years';
    this.#play.setAttribute('aria-label', label);
    this.#play.title = label + ' (Space)';
    this.#play.classList.toggle('is-playing', playing);
    this.#range.value = this.#value.value = String(year);
    this.#prev.disabled = year <= first;
    this.#next.disabled = year >= last;
    this.#needle.style.left = position(year);
    for (const pin of this.#pins.children)
      pin.classList.toggle('is-current', pin.getAttribute('data-pin') === String(year));
  }
}
