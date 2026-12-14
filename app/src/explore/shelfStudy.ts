import type { WebGLRenderer } from 'three';
import { loadJson } from '../ground/data';
import { type OilCatalog, type OilSeries, output } from '../ground/oil';
import { shelfQuantity, shelfYear, structures, type ShelfState } from '../ground/shelf';
import { ShelfMap } from '../ground/shelfMap';
import { ShelfPage } from '../notebook/shelfPage';
import type { FrameContext } from '../scene/frameContext';
import { button, el } from '../story/ui/dom';
import type { ViewState } from '../view/viewState';
import { ShelfRuler } from './shelfRuler';
import './shelfStudy.css';

interface StudyParts {
  root: HTMLElement;
  canvas: HTMLElement;
  renderer?: WebGLRenderer;
  url: string;
  close: () => void;
  reach(): void;
  move(view: ViewState): void;
  seek(year: number): void;
  view(): ViewState;
}

const beginning: ShelfState = { year: 1997, reader: 'energy', focus: null, cohort: false };
function overview(): ViewState {
  // Allow for the ruler and the height of Norway at a wide desktop aspect.
  return {
    lon: 2.95,
    lat: 60.32,
    tilt: 9,
    heading: 0,
    viewKm: Math.max(2640, (1760 * innerWidth) / innerHeight),
  };
}
const zooms = ['Globe', 'Shelf', 'Fields'] as const;
type Zoom = (typeof zooms)[number];
function zoomFor(km: number): Zoom {
  return km > 7200 ? 'Globe' : km > 2000 ? 'Shelf' : 'Fields';
}

export class ShelfStudy {
  readonly element = el('section', 'ns-study');
  readonly #key = el('div', 'ns-key');
  readonly #return = button('ns-recenter', 'Return to the Norwegian shelf', () =>
    this.#go('Shelf'),
  );
  readonly #views = el('nav', 'ns-views');
  readonly #signal = new AbortController();
  readonly #parts: StudyParts;
  readonly #ruler: ShelfRuler;
  #page?: ShelfPage;
  #map?: ShelfMap;
  #fields: OilSeries[] = [];
  #state = beginning;
  #playing = false;
  #elapsed = 0;
  #right = 0;
  #bottom = 0;
  #zoom?: Zoom;

  constructor(parts: StudyParts) {
    this.#parts = parts;
    this.#ruler = new ShelfRuler({
      seek: (y) => this.#seek(y),
      pause: () => this.#pause(),
      play: () => this.#play(),
      milestone: (y) => this.#milestone(y),
    });
    this.element.setAttribute('aria-label', 'North Sea notebooks');
    this.#views.setAttribute('aria-label', 'Globe views');
    for (const label of zooms) {
      const visit = button('ns-view', label, () => this.#go(label));
      visit.textContent = label;
      this.#views.append(visit);
    }
    parts.root.append(this.element);
    const { signal } = this.#signal;
    let down: PointerEvent | undefined;
    parts.canvas.addEventListener(
      'pointerdown',
      (e) => {
        down = e;
      },
      { signal },
    );
    parts.canvas.addEventListener(
      'pointercancel',
      () => {
        down = undefined;
      },
      { signal },
    );
    parts.canvas.addEventListener(
      'pointerup',
      (e) => {
        if (
          e.button !== 0 ||
          down?.pointerId !== e.pointerId ||
          Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) >= 4
        )
          return;
        const name = this.#map?.hit(e.clientX, e.clientY);
        if (name) this.#visit(name, this.#state.year, true);
        down = undefined;
      },
      { signal },
    );
    parts.canvas.addEventListener(
      'pointermove',
      (e) => {
        const name = !e.buttons && this.#map?.hit(e.clientX, e.clientY);
        parts.canvas.classList.toggle('is-over-mark', !!name);
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (e) => {
        if (
          e.defaultPrevented ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          this.element.querySelector('dialog[open]')
        )
          return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          parts.close();
          return;
        }
        if (!this.#page || e.target instanceof HTMLInputElement) return;
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          if (!e.repeat) this.#play();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          this.#seek(this.#state.year + (e.key === 'ArrowLeft' ? -1 : 1));
        else if (e.key === 'Home' || e.key === 'End') this.#seek(e.key === 'Home' ? 1971 : 2000);
        else return;
        e.preventDefault();
        e.stopPropagation();
      },
      { capture: true, signal },
    );
    void this.#load();
  }

  async #load() {
    const parts = this.#parts;
    const status = el('div', 'ns-loading', 'Reading the oil records… ');
    status.setAttribute('role', 'status');
    const back = button('', 'Return to Explore', parts.close);
    back.textContent = 'Return';
    status.append(back);
    this.element.replaceChildren(status);
    const { signal } = this.#signal;
    try {
      const { fields } = await loadJson<OilCatalog>(parts.url, signal);
      if (signal.aborted) return;
      this.#fields = fields;
    } catch {
      if (signal.aborted) return;
      const retry = button('', 'Retry oil records', () => void this.#load());
      retry.textContent = 'Try again';
      status.replaceChildren('Oil records are unavailable. ', retry, back);
      return;
    }
    this.#map = new ShelfMap(this.#fields);
    this.#page = new ShelfPage(
      this.#fields,
      {
        reader: (reader) => this.#change({ reader }),
        seek: (y) => this.#seek(y),
        visit: (name, year) => this.#visit(name, year),
        compare: () => this.#change({ cohort: !this.#state.cohort }),
        preview: (name) => this.#map?.preview(name),
        reset: () => {
          this.#pause();
          this.#change(beginning);
          this.#go('Shelf');
        },
        close: parts.close,
      },
      parts.renderer,
    );
    this.#return.textContent = 'No active fields here · Show shelf';
    this.#return.hidden = true;
    this.element.replaceChildren(
      this.#page.element,
      this.#views,
      this.#key,
      this.#return,
      this.#ruler.element,
    );
    this.#change(beginning);
    parts.reach();
    parts.move(overview());
    // Keep Space available for playback, including when opened by a deep link.
    this.#page.element.tabIndex = -1;
    this.#page.element.focus({ preventScroll: true });
  }

  lensShift() {
    if (!this.#page) return 0;
    this.#right = this.#page.element.getBoundingClientRect().left;
    this.#bottom = this.#ruler.element.getBoundingClientRect().top;
    this.element.style.setProperty('--ns-right', this.#right + 'px');
    this.element.style.setProperty('--ns-bottom', this.#bottom + 'px');
    return (this.#right - innerWidth) / 2;
  }
  #go(target: Zoom) {
    let view = overview();
    if (target === 'Globe') view = { ...view, viewKm: 18100, lon: 4, lat: 54, tilt: 0 };
    if (target === 'Fields') {
      const name = this.#state.focus ?? this.#map?.lead;
      const field =
        this.#fields.find((f) => f.name === name) ??
        this.#fields.find((f) => f.name === 'Statfjord');
      if (field)
        view = { lon: field.at[0], lat: field.at[1] - 0.24, viewKm: 660, tilt: 15, heading: 0 };
    }
    this.#parts.move(view);
  }
  #visit(name: string, year: number, zoom = false) {
    this.#pause();
    this.#change({ year, focus: name, cohort: false });
    if (zoom || this.#zoom === 'Fields' || this.#zoom === 'Globe' || !this.#map?.inView(name))
      this.#go('Fields');
  }
  #milestone(year: number) {
    const { reader } = this.#state;
    const name =
      reader === 'materials'
        ? structures.find((c) => c.year === year)?.name
        : year === 1993
          ? 'Draugen'
          : year === 1997
            ? 'Norne'
            : year === 1971
              ? 'Ekofisk'
              : 'Statfjord';
    if (reader === 'energy' && year === 2000) {
      this.#pause();
      this.#change({ year, cohort: true, focus: null });
      this.#go('Shelf');
    } else if (name) this.#visit(name, year);
  }
  #seek(year: number) {
    this.#pause();
    this.#change({ year: Math.max(1971, Math.min(2000, year)) });
  }
  #pause() {
    if (!this.#playing) return;
    this.#playing = false;
    this.#ruler.render(this.#state.reader, this.#state.year, false);
  }
  #play() {
    if (this.#playing) {
      this.#pause();
      return;
    }
    this.#playing = true;
    this.#elapsed = 0;
    this.#change({ year: this.#state.year === 2000 ? 1971 : this.#state.year });
  }
  #change(next: Partial<ShelfState>) {
    const state = (this.#state = { ...this.#state, ...next });
    const { year, reader, cohort } = state;
    if (next.year !== undefined) this.#parts.seek(year);
    const sample = shelfYear(this.#fields, year);
    this.#map?.set(state, sample);
    this.#page?.render(state);
    this.#ruler.render(reader, year, this.#playing);
    const quantity = shelfQuantity(sample.total);
    const [heading, figure, note] =
      reader === 'geography'
        ? [
            'North of 62° N',
            sample.north.length + ' of ' + sample.set.length + ' fields',
            'Producing oil on the Norwegian shelf',
          ]
        : reader === 'materials'
          ? [
              'Offshore structures',
              structures.filter((c) => year >= c.year).length + ' of 5 examples',
              'Small lights mark other oil fields',
            ]
          : [
              cohort ? '1992 fields only' : 'Norwegian shelf',
              (cohort ? shelfQuantity(sample.cohort) + ' of ' : '') + quantity + ' million Sm³',
              'Larger circles show more oil',
            ];
    this.#key.replaceChildren(
      el('span', '', heading),
      el('strong', '', figure),
      el('small', '', note),
    );
    if (state.focus) {
      const field = this.#fields.find((f) => f.name === state.focus);
      if (field && !(output(field, year) ?? 0))
        this.#key.append(
          el(
            'small',
            '',
            field.name + (output(field, year) === 0 ? ' · zero oil' : ' · no figure in ' + year),
          ),
        );
    }
  }
  tick(dt: number) {
    if (!this.#playing || document.hidden || this.element.querySelector('dialog[open]')) return;
    this.#elapsed += dt;
    if (this.#elapsed < 0.85) return;
    this.#elapsed -= 0.85;
    this.#change({ year: this.#state.year + 1 });
    if (this.#state.year === 2000) this.#pause();
  }
  frame(frame: FrameContext) {
    if (!this.#map) return;
    const { viewKm } = this.#parts.view();
    this.#map.frame(frame, viewKm, this.#right - 8, this.#bottom);
    const showing = !!this.#map.lead;
    if (this.#return.hidden !== showing) this.#return.hidden = showing;
    const zoom = zoomFor(viewKm);
    if (zoom !== this.#zoom) {
      this.#zoom = zoom;
      for (const b of this.#views.children)
        b.setAttribute('aria-pressed', String(b.textContent === zoom));
    }
  }
  dispose() {
    this.#signal.abort();
    this.#parts.canvas.classList.remove('is-over-mark');
    this.#map?.dispose();
    this.#page?.dispose();
    this.element.remove();
  }
}
