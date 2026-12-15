import './oil.css';
import { Vector3 } from 'three';
import type { FrameContext } from '../scene/frameContext';
import { dirOf } from '../story/effects/geo';
import { structureFor, type ShelfReader } from './shelf';
import { jacketBox, placeJacket, shelfModel } from './shelfModels';
import type { SurfaceLook } from '../contract';
import type { OilRelease } from '../data/release';
import { overlaps, type Box } from '../explore/platePlacement';
import { HISTORICAL, yearLabel } from '../story/dates';
import { button, el, passFocus } from '../story/ui/dom';
import { YEAR_DAYS } from '../time/overviewScale';
import type { Mode } from '../walk/mode';
import { loadJson } from './data';
import { placeLabels, type MapLabel } from './localNames';
import { oilAmount, oilMarks, output, type OilCatalog, type OilScale, type OilSeries } from './oil';

const visits = {
  countries: { label: 'Persian Gulf', id: 'IRN', year: 1973, lon: 52.2, lat: 28.7, viewKm: 2900 },
  fields: { label: 'North Sea', id: '43506', year: 1971, lon: 3.2, lat: 55.1, viewKm: 2090 },
};
const scales = ['countries', 'fields'] as const;
const fieldId = 'oil/' + visits.fields.id;
const midyear = (year: number) => HISTORICAL.day({ year, month: 7, day: 1 });

interface OilLabel extends MapLabel {
  title: string;
}

interface OilPlace {
  scale: OilScale;
  id: string;
  tucked: boolean;
}

/** A register for one producer and the other drops in its unit of measure. */
export class OilPanel {
  notes?: { read(): void; port(): void; select(): void; reader(): ShelfReader | undefined };
  readonly #read = button('oil-read', 'Open Ekofisk field notes', () => this.notes?.read());
  readonly #port = button('ground-visit', 'Visit Rotterdam in 1973', () => {
    this.layers.open = false;
    this.notes?.port();
  });
  readonly #point = new Vector3();
  #model?: ReturnType<typeof shelfModel>;
  #cast?: MapLabel['cast'];
  #reader?: ShelfReader;
  #tucked = false;
  readonly group = el('fieldset');
  readonly panel = el('aside', 'ground-oil ground-frame wu-brass');
  readonly #toggle = el('input');
  readonly #select = el('select');
  readonly #unit = el('p', 'oil-unit');
  readonly #date = el('span', 'oil-date');
  readonly #amount = el('span', 'oil-amount');
  readonly #graph = el('div', 'oil-graph');
  readonly #slider = el('input');
  readonly #axis = el('div', 'oil-axis');
  readonly #status = el('p', 'oil-status');
  readonly #labels = new Map<string, OilLabel>();
  #visit: Mode['visit'];
  #seek: Mode['seek'];
  #catalog?: OilCatalog;
  #loading = false;
  #scale: OilScale = 'countries';
  #id = visits.countries.id;
  #current?: OilSeries;
  #year?: number;

  constructor(
    readonly root: HTMLElement,
    readonly layers: HTMLDetailsElement,
    readonly look: SurfaceLook,
    readonly release: OilRelease,
    readonly url: string,
    readonly signal: AbortSignal,
  ) {
    this.panel.hidden = true;
    this.panel.setAttribute('aria-label', 'Oil production');
    this.#toggle.type = 'checkbox';
    this.#toggle.addEventListener('change', () => {
      if (this.#toggle.checked) this.#open();
      else this.#clear();
    });
    const label = el('label');
    label.append(this.#toggle, 'Oil production');
    const visits = this.#visits();
    this.group.append(el('legend', undefined, 'Resources through time'), label, visits);
    this.#port.textContent = 'Rotterdam · 1973';
    visits.append(this.#port);

    const sheet = el('div', 'ground-sheet');
    const head = el('div', 'oil-head');
    const close = button('oil-close', 'Close oil production', () => this.#close());
    close.textContent = '×';
    head.append(el('h3', undefined, 'Oil production'), close);
    this.#select.setAttribute('aria-label', 'Country or Norwegian field');
    this.#select.addEventListener('change', () => {
      const [scale, id] = this.#select.value.split('/') as [OilScale, string];
      this.#scale = scale;
      this.#id = id;
      this.notes?.select();
      const row = this.#catalog![scale].find((s) => s.id === id)!;
      const year = this.#year ?? this.release.first;
      const outside = year < row.first || year >= row.first + row.values.length;
      const targetYear = outside ? row.first + row.values.findIndex((v) => !!v) : year;
      const [lon, lat] = row.at;
      this.#visit?.(
        { lon, lat, viewKm: scale === 'fields' ? 650 : 2900, tilt: 0, heading: 0 },
        midyear(targetYear),
        20 * YEAR_DAYS,
      );
    });
    const line = el('div', 'oil-reading');
    line.append(this.#date, this.#amount);
    const chart = el('div', 'oil-chart');
    this.#graph.setAttribute('aria-hidden', 'true');
    this.#slider.type = 'range';
    this.#slider.setAttribute('aria-label', 'Year of oil production');
    this.#slider.addEventListener('input', () => this.#seek?.(midyear(this.#slider.valueAsNumber)));
    // Before the series begins, pressing its first bar leaves the range at its minimum.
    this.#slider.addEventListener('click', () => {
      if (this.#year !== undefined && this.#year < Number(this.#slider.min))
        this.#seek?.(midyear(this.#slider.valueAsNumber));
    });
    chart.append(this.#graph, this.#slider);
    this.#status.setAttribute('role', 'status');
    const register = el('div', 'oil-register');
    this.#read.hidden = true;
    this.#read.append(
      el('span', undefined, 'Oil before the platform?'),
      el('em', undefined, 'Open field notes  ›'),
    );
    register.append(this.#select, this.#unit, line, chart, this.#axis, this.#read);
    sheet.append(head, this.#status, register, this.#visits());
    this.panel.append(sheet);
    this.panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.#close();
      e.stopPropagation();
    });
    root.append(this.panel);
  }

  #visits(): HTMLElement {
    const links = el('div', 'oil-visits');
    for (const scale of scales) {
      const { label, year } = visits[scale];
      const start = button('ground-visit', 'Visit the ' + label + ' in ' + year, () =>
        this.visit(scale),
      );
      start.textContent = (scale === 'fields' ? 'Ekofisk' : label) + ' · ' + year;
      if (scale === 'fields')
        start.setAttribute('aria-label', 'Visit the North Sea in 1971 · Ekofisk');
      links.append(start);
    }
    return links;
  }

  show(visit: Mode['visit'], seek: Mode['seek']): void {
    this.#visit = visit;
    this.#seek = seek;
    this.group.hidden = !visit;
    this.#port.hidden = !this.notes;
  }

  visit(scale: OilScale): void {
    const { year, id, lon, lat, viewKm } = visits[scale];
    this.notes?.select();
    this.restore({ scale, id, tucked: false });
    this.#visit?.({ lon, lat, viewKm, tilt: 0, heading: 0 }, midyear(year), 20 * YEAR_DAYS);
  }

  get ekofisk() {
    return (
      this.#toggle.checked &&
      !this.panel.hidden &&
      this.#scale === 'fields' &&
      this.#id === visits.fields.id
    );
  }

  get field() {
    return this.ekofisk && this.#current?.id === this.#id ? this.#current : undefined;
  }

  selectEkofisk(): void {
    this.restore({ scale: 'fields', id: visits.fields.id, tucked: false });
  }

  snapshot(): OilPlace | undefined {
    if (this.#toggle.checked)
      return { scale: this.#scale, id: this.#id, tucked: !!this.panel.hidden };
  }

  restore(place?: OilPlace): void {
    if (!place) {
      if (this.#toggle.checked) this.#close();
      return;
    }
    this.#scale = place.scale;
    this.#id = place.id;
    this.#open();
    this.panel.hidden = place.tucked;
  }

  /** A visit elsewhere puts away the register. The production layer keeps its own switch. */
  tuck(): string | undefined {
    if (this.panel.hidden) return undefined;
    this.panel.hidden = true;
    return this.#current?.name ?? 'oil production';
  }

  resume(): void {
    if (!this.#toggle.checked) return;
    this.#open();
    this.#select.focus({ preventScroll: true });
  }

  #open(): void {
    const fromLayers = this.group.contains(document.activeElement);
    this.#toggle.checked = true;
    this.layers.open = false;
    this.panel.hidden = false;
    if (fromLayers) this.panel.querySelector('button')?.focus({ preventScroll: true });
    if (!this.#catalog && !this.#loading) void this.#load();
  }

  async #load(): Promise<void> {
    this.#loading = true;
    this.#status.textContent = 'Reading the oil records…';
    try {
      const catalog = await loadJson<OilCatalog>(this.url, this.signal);
      if (this.signal.aborted) return;
      for (const scale of scales) {
        const group = el('optgroup');
        group.label = scale === 'countries' ? 'By country' : 'Norwegian fields';
        for (const row of catalog[scale].sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
          const option = el('option', undefined, row.name);
          option.value = scale + '/' + row.id;
          group.append(option);
        }
        this.#select.append(group);
      }
      this.#catalog = catalog;
      this.#status.textContent = '';
    } catch {
      if (this.signal.aborted) return;
      const retry = button('ground-visit', 'Retry oil records', () => void this.#load());
      retry.textContent = 'Try again';
      this.#status.replaceChildren('Oil records are unavailable. ', retry);
    } finally {
      this.#loading = false;
    }
  }

  #close(): void {
    passFocus(this.panel, this.layers.querySelector('summary')!);
    this.#toggle.checked = false;
    this.#clear();
  }

  #clear(): void {
    this.#read.hidden = true;
    this.#cast = undefined;
    this.#model?.removeFromParent();
    this.panel.hidden = true;
    this.#current = undefined;
    this.#year = undefined;
    this.look.marks?.set('oil', []);
    this.look.names?.avoid('oil', []);
    for (const { label } of this.#labels.values()) label.remove();
    this.#labels.clear();
  }

  hide(): void {
    this.show(undefined, undefined);
    this.#toggle.checked = false;
    this.#clear();
    this.#model?.geometry.dispose();
    this.#model?.material.dispose();
    this.#model = undefined;
  }

  #chart(row: OilSeries, rows: OilSeries[]): void {
    this.#current = row;
    this.#select.value = this.#scale + '/' + row.id;
    this.#unit.textContent =
      this.#scale === 'countries'
        ? 'Country estimate · metric tonnes'
        : 'Norwegian field · standard cubic metres';
    const first = Math.min(...rows.map((r) => r.first));
    const last = this.release.last;
    const peak = Math.max(...row.values.map((v) => v ?? 0));
    this.#slider.min = String(first);
    this.#slider.max = String(last);
    this.#slider.style.setProperty('--step', 100 / (last - first + 1) + '%');
    this.#graph.replaceChildren();
    for (let y = first; y <= last; y++) {
      const v = output(row, y);
      const bar = el('span');
      if (v !== null) {
        bar.style.height = (100 * v) / peak + '%';
        bar.className = v ? 'oil-bar' : 'oil-zero';
      }
      this.#graph.append(bar);
    }
    this.#axis.replaceChildren(
      el('span', undefined, String(first)),
      el('span', 'oil-hint', '↔  Year'),
      el('span', undefined, String(last)),
    );
  }

  update(year: number, frame: FrameContext, km: number): void {
    if (!this.#toggle.checked || !this.#catalog) return;
    const rows = this.#catalog[this.#scale];
    const reader = this.ekofisk ? this.notes?.reader() : undefined;
    const model = reader === 'materials' && structureFor('Ekofisk', year);
    this.#cast = undefined;
    if (model && frame.globe && frame.cam) {
      if (!this.#model) {
        this.#model = shelfModel(model.model);
        dirOf(rows.find((row) => row.id === this.#id)!.at, this.#point);
      }
      const cast = this.#model;
      if (cast.parent !== frame.globe) frame.globe.add(cast);
      cast.visible =
        frame.camera.dot(this.#point) - 1 >= 0.048 * frame.camera.distanceTo(this.#point);
      if (cast.visible) {
        const { width, height } = frame.viewport;
        const point = cast.position.copy(this.#point).applyMatrix4(frame.toView);
        const px = (-point.z * 2 * frame.tanHalf) / height;
        point.applyMatrix4(frame.cam.projectionMatrix);
        const x = ((1 + point.x) * width) / 2;
        const y = ((1 - point.y) * height) / 2;
        const size = Math.max(32, Math.min(124, 88 * Math.sqrt(2050 / km)));
        this.#cast = { x, box: jacketBox(x, y, size) };
        placeJacket(cast, this.#point, frame, px * size);
      }
    } else this.#model?.removeFromParent();
    const tucked = !!this.panel.hidden;
    if (
      this.#current?.id === this.#id &&
      this.#year === year &&
      reader === this.#reader &&
      this.#tucked === tucked
    )
      return;
    this.#tucked = tucked;
    this.#reader = reader;
    const row = rows.find((s) => s.id === this.#id)!;
    this.#read.hidden = !this.notes || row.id !== visits.fields.id;
    if (row !== this.#current) this.#chart(row, rows);
    this.#year = year;
    const amount = oilAmount(output(row, year), this.#scale);
    this.#date.textContent = yearLabel(year);
    this.#amount.textContent = amount;
    this.#slider.value = String(year);
    this.#slider.setAttribute('aria-valuetext', yearLabel(year) + ', ' + amount);
    const index = year - Number(this.#slider.min);
    this.#graph.querySelector('.is-year')?.classList.remove('is-year');
    this.#graph.children[index]?.classList.add('is-year');
    const producers = oilMarks(rows, year, tucked ? '' : row.id, this.#scale);
    this.look.marks?.set(
      'oil',
      producers.filter((p) => !model || p.series !== row).map((p) => p.mark),
    );
    const previous = new Map(this.#labels);
    this.#labels.clear();
    for (const { series, mark, amount } of producers) {
      let label = previous.get(mark.id)?.label;
      if (!label) {
        label = button('ground-name oil-label', series.name, () => this.pick(mark.id));
        label.tabIndex = mark.id === fieldId && this.notes ? 0 : -1;
        this.root.append(label);
      }
      previous.delete(mark.id);
      const title = series.name + ' · ' + oilAmount(amount, this.#scale) + ' · ' + year;
      label.title = title;
      label.classList.toggle('is-selected', !tucked && series === row);
      label.classList.toggle('is-cast', !!model && series === row);
      const caption =
        reader === 'geography'
          ? series.at[1].toFixed(2) + '° N'
          : reader === 'materials' && series === row
            ? model
              ? '2/4 A · first oil 1974'
              : year === 1971
                ? 'Gulftide · test oil'
                : '2/4 A · under construction'
            : oilAmount(amount, this.#scale, true);
      label.replaceChildren(series.name, el('span', undefined, caption));
      if (mark.id === fieldId && this.notes)
        label.setAttribute('aria-label', series.name + ' · ' + caption + ' · Open field notes');
      // The layer stays on while reading another event, without a competing field caption.
      label.hidden = tucked && series.id === visits.fields.id;
      this.#labels.set(mark.id, { label, title });
    }
    for (const { label } of previous.values()) label.remove();
    if (!producers.length) this.look.names?.avoid('oil', []);
  }

  place(width: number, height: number): void {
    const field = this.#labels.get(fieldId);
    if (field) field.cast = this.#cast;
    if (this.#labels.size)
      placeLabels(
        this.look,
        'oil',
        this.#labels,
        width,
        height,
        this.layers.open,
        8,
        width <= 800 && this.ekofisk ? this.panel.getBoundingClientRect().bottom : undefined,
      );
  }

  intersects(box: Box): boolean {
    if (this.#cast && overlaps(box, this.#cast.box)) return true;
    for (const entry of this.#labels.values())
      if (entry.box && overlaps(box, entry.box)) return true;
    return false;
  }

  modelHit(x: number, y: number): string | null {
    const box = this.#cast?.box;
    return box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
      ? fieldId
      : null;
  }

  pick(id: string | null): void {
    if (!id || !this.#labels.has(id)) return;
    if (id === fieldId && this.#id === visits.fields.id && this.notes) {
      this.notes.read();
      if (this.panel.hidden) this.#open();
      return;
    }
    this.notes?.select();
    this.#id = id.slice('oil/'.length);
    if (this.panel.hidden) this.#open();
  }

  title(id: string): string | undefined {
    return this.#labels.get(id)?.title;
  }
}
