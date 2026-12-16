// Meanwhile, at the top right: what else is happening, on vellum slips in a dark cast-brass panel.
// Each entry has an engraved compass rose whose needle points from the view's center toward it
// (turned with the view's heading, so it points the way to look on screen), and the compass point
// it lies at. Choosing one flies there. Elsewhere shows them only on request, closing
// on a choice, Escape or moving on to another control.
//
// MeanwhileList is the panel, given its entries and what choosing one does. A story's panel
// (MeanwhilePanel) lists the current beat's entries, or once the visitor has scrubbed story time
// away from the beat's date, the month's, and flies the walk to the one chosen; Explore's
// (explore/exploreMeanwhile.ts) lists what the event worker picks. A keyboard visitor on an entry
// keeps their place as the list changes under them: on that entry where the new list has it, else
// on the entry now standing where theirs stood, else, once the panel hides, at its heir.
import { arcKm, type ViewState } from '../../view/viewState';
import type { Meanwhile, MeanwhileEntry, Walk, WalkState } from '../contract';
import { scrubbedEntries } from '../meanwhile';
import { el, onPress, svg } from './dom';
import { bearingDeg, compassPoint, curlyQuotes } from './format';

/** The width a Meanwhile flight lands at, km. */
export const ARRIVE_KM = 1500;
/** An entry nearer the view's center than this share of the view's width is here. */
const HERE_SHARE = 0.05;
/** The rose's center, in its SVG's units (40 across). */
const C = 20;

interface Row {
  entry: MeanwhileEntry;
  button: HTMLButtonElement;
  needle: SVGGElement;
  compass: HTMLElement;
  point: HTMLElement;
  /** What the compass last showed, 'here' or the needle's angle, to skip redrawing it. */
  drawn: string;
}

export interface MeanwhileListOptions {
  /** What takes the keyboard's focus from an entry when the list empties and the panel hides. */
  heir?: () => HTMLElement | null;
}

export class MeanwhileList {
  readonly element = el('aside', 'wu-meanwhile');
  readonly #choose: (entry: MeanwhileEntry) => void;
  readonly #heir: () => HTMLElement | null;
  readonly #toggle = el('button', 'wu-mw-head', 'Elsewhere');
  readonly #list = el('ul', 'wu-mw-list wu-brass');
  #rows: Row[] = [];

  /** `choose` flies to the entry chosen. */
  constructor(choose: (entry: MeanwhileEntry) => void, { heir }: MeanwhileListOptions = {}) {
    this.#choose = choose;
    this.#heir = heir ?? (() => null);
    this.#toggle.type = 'button';
    this.#list.id = 'wu-elsewhere';
    this.#toggle.setAttribute('aria-controls', this.#list.id);
    this.#toggle.addEventListener('click', () => {
      this.#toggle.focus({ preventScroll: true });
      this.#expand(Boolean(this.#list.hidden));
    });
    this.element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || this.#list.hidden) return;
      event.preventDefault();
      this.#toggle.focus({ preventScroll: true });
      this.#expand(false);
    });
    this.element.addEventListener('focusout', (event) => {
      if (event.relatedTarget instanceof Node && this.element.contains(event.relatedTarget)) return;
      // Replacing the list may refocus an entry in the same turn.
      queueMicrotask(() => {
        if (!this.element.contains(document.activeElement)) this.#expand(false);
      });
    });
    // Keep pointer focus within the disclosure until click, including in browsers that
    // normally leave buttons unfocused after a press.
    this.#list.addEventListener('mousedown', (event) => event.preventDefault());
    this.#expand(false);
    this.element.append(this.#toggle, this.#list);
  }

  #expand(open: boolean): void {
    this.#list.hidden = !open;
    this.#toggle.setAttribute('aria-expanded', String(open));
  }

  /** Lists `entries`, fading them in; with none, the panel hides. */
  show(entries: readonly MeanwhileEntry[]): void {
    const held = this.element.ownerDocument.activeElement;
    const at = this.#rows.findIndex((row) => row.button === held);
    const kept = this.#rows[at]?.entry;
    if (!entries.length) {
      this.#expand(false);
      if (held === this.#toggle) this.#heir()?.focus({ preventScroll: true });
    }
    this.element.hidden = entries.length === 0;
    this.#rows = entries.map((entry) => {
      const needle = svg('g', { class: 'wu-needle-g' });
      needle.append(...halves(C - 16, 2.2, 'wu-needle-n'), ...halves(C + 16, 2.2, 'wu-needle-s'));
      const compass = el('span', 'wu-compass');
      const button = el('button', 'wu-mw-entry');
      const point = el('span', 'wu-compass-point');
      return { entry, button, needle, compass, point, drawn: '' };
    });
    this.#list.replaceChildren(...this.#rows.map((row) => this.#item(row)));
    if (kept) this.#keepFocus(kept, at);
  }

  /** Focuses `entry`'s row where it is listed still, else the row at `at`, else the heir. */
  #keepFocus(entry: MeanwhileEntry, at: number): void {
    const key = keyOf(entry);
    const row =
      this.#rows.find((r) => keyOf(r.entry) === key) ??
      this.#rows[Math.min(at, this.#rows.length - 1)];
    (row?.button ?? this.#heir())?.focus({ preventScroll: true });
  }

  /** Turns each entry's needle toward it from the center of `view`. */
  update(view: ViewState): void {
    if (this.#list.hidden) return;
    for (const row of this.#rows) {
      const [lon, lat] = row.entry.at;
      const here = arcKm(view, { ...view, lon, lat }) < view.viewKm * HERE_SHARE;
      const bearing = bearingDeg([view.lon, view.lat], row.entry.at);
      const drawn = here ? 'here' : (bearing - view.heading).toFixed(1);
      if (drawn === row.drawn) continue;
      row.drawn = drawn;
      row.compass.classList.toggle('is-here', here);
      row.point.textContent = here ? 'Here' : compassPoint(bearing);
      if (!here) row.needle.setAttribute('transform', `rotate(${drawn} ${C} ${C})`);
    }
  }

  #item({ entry, button: choose, needle, compass, point }: Row): HTMLLIElement {
    const item = el('li');
    choose.type = 'button';
    choose.title = `Source: ${entry.source.title}`;
    onPress(choose, (event) => {
      if (event.detail === 0) this.#toggle.focus({ preventScroll: true });
      this.#expand(false);
      this.#choose(entry);
    });
    const words = el('span', 'wu-mw-words');
    words.append(
      el('span', 'wu-mw-label', curlyQuotes(entry.label)),
      el('span', 'wu-mw-date', entry.dateLabel),
    );
    compass.append(point, rose(needle));
    choose.append(words, compass);
    item.append(choose);
    return item;
  }
}

/** A story's Meanwhile: the beat's entries, or the month's scrubbed to, flying the walk. */
export class MeanwhilePanel {
  readonly #list: MeanwhileList;
  readonly #meanwhile: Meanwhile;
  /** The entries shown, by label, to tell when they change. */
  #shown: string | null = null;
  #visit: MeanwhileEntry | null = null;

  get visit(): MeanwhileEntry | null {
    return this.#visit;
  }

  constructor(walk: Walk, meanwhile: Meanwhile) {
    this.#meanwhile = meanwhile;
    this.#list = new MeanwhileList((entry) => {
      this.#visit = entry;
      walk.scrub(entry.day);
      walk.flyTo(entry.at, ARRIVE_KM);
    });
  }

  get element(): HTMLElement {
    return this.#list.element;
  }

  update(state: WalkState, view: ViewState): void {
    if (state.mode !== 'breakout' || this.#visit?.day !== state.day) this.#visit = null;
    const entries = this.#entries(state);
    const shown = entries.map((entry) => entry.label).join('\n');
    if (shown !== this.#shown) {
      this.#shown = shown;
      this.#list.show(entries);
    }
    this.#list.update(view);
  }

  /** The beat's own entries, or in a break-out scrubbed off the beat's date, the month's. */
  #entries(state: WalkState): MeanwhileEntry[] {
    const beat = state.story.beats[state.beat];
    if (!beat) return [];
    const scrubbed = state.mode === 'breakout' && Math.abs(state.day - beat.day) >= 1;
    if (scrubbed) return scrubbedEntries(this.#meanwhile, state.day);
    return this.#meanwhile.beats[beat.id] ?? [];
  }
}

/** An entry's identity from one list to the next: its event, else its words and day. */
function keyOf(entry: MeanwhileEntry): string {
  return entry.qid ?? `${entry.label}\n${entry.day}`;
}

/**
 * An engraved compass rose, 40 units across, around `needle`: a ring of 32 ticks, four long
 * cardinal points over four short ones, each point cut into a lit half and a shaded half.
 */
function rose(needle: SVGGElement): SVGSVGElement {
  const face = svg('svg', { viewBox: '0 0 40 40', class: 'wu-rose', 'aria-hidden': 'true' });
  const points = (length: number, waist: number, angles: number[]) =>
    angles.map((angle) => {
      const point = svg('g', { transform: `rotate(${angle} ${C} ${C})` });
      point.append(...halves(C - length, waist, 'wu-rose-point'));
      return point;
    });
  face.append(
    svg('circle', { cx: C, cy: C, r: 19, class: 'wu-rose-ring' }),
    svg('circle', { cx: C, cy: C, r: 16.4, class: 'wu-rose-ring' }),
    svg('path', { class: 'wu-rose-ticks', d: ticks() }),
    ...points(10.5, 2.2, [45, 135, 225, 315]),
    ...points(15.6, 3, [0, 90, 180, 270]),
    svg('circle', { cx: C, cy: C, r: 3, class: 'wu-rose-hub' }),
    needle,
    svg('circle', { cx: C, cy: C, r: 1.5, class: 'wu-rose-pin' }),
  );
  return face;
}

/**
 * A point from the center to the tip at height `tip`, `waist` wide either side, as a lit half (the
 * lamp's side, left) and a shaded half.
 */
function halves(tip: number, waist: number, className: string): SVGPathElement[] {
  const toward = Math.sign(tip - C);
  const side = (dx: number) => `M${C} ${C}L${C} ${tip}L${C + dx} ${C + toward * waist}Z`;
  return [
    svg('path', { class: `${className} is-lit`, d: side(-waist) }),
    svg('path', { class: `${className} is-shaded`, d: side(waist) }),
  ];
}

/** The ring's ticks: every 11.25 degrees, longer at the eight points. */
function ticks(): string {
  const at = (r: number, a: number) =>
    `${(C + r * Math.sin(a)).toFixed(2)} ${(C - r * Math.cos(a)).toFixed(2)}`;
  let path = '';
  for (let k = 0; k < 32; k += 1) {
    const a = (k * Math.PI) / 16;
    path += `M${at(k % 4 === 0 ? 16.4 : 17.7, a)}L${at(19, a)}`;
  }
  return path;
}
