import './layers.css';
import { Ray, Sphere, Vector3 } from 'three';
import type { SurfaceLook, SurfaceStreamer } from '../contract';
import type { Release } from '../data/release';
import type { FrameContext } from '../scene/frameContext';
import { GREGORIAN, HISTORICAL, yearLabel, type Calendar } from '../story/dates';
import { dirOf } from '../story/effects/geo';
import type { LonLat } from '../story/story';
import { el } from '../story/ui/dom';
import { worldClock } from '../time/worldClock';
import type { ViewState } from '../view/viewState';
import { loadJson, THEMES, type City, type Deposit } from './data';
import { localPlaces, mineralSites, type MineralSite } from './places';
import type { SettlementField } from './settlement';
import type { ThematicTiles } from './thematic';

const fields = {
  ecoregions: 'Biomes and ecoregions',
  mountains: 'Mountain ranges',
  petroleum: 'Petroleum assessment provinces',
  minerals: 'Mineral deposits',
  volcanoes: 'Sunda volcanic arc',
  settled: 'Settled land',
  cropland: 'Cropland',
  grazing: 'Grazing land',
  cities: 'Historical cities',
};
type Field = keyof typeof fields;
const PEOPLE = ['settled', 'cropland', 'grazing'] as const;
const sphere = new Sphere(new Vector3(), 1);
const emptyTiles = [] as const;

export class GroundLayers {
  readonly #panel = el('details', 'ground-panel');
  readonly #legend = el('p', 'ground-observation');
  readonly #reading = el('p', 'ground-reading');
  readonly #nearby = el('ul', 'ground-nearby');
  readonly #tooltip = el('span', 'ground-tooltip');
  readonly #labels = Array.from({ length: 3 }, () => el('span', 'ground-range'));
  readonly #controls = new Map<Field, HTMLInputElement>();
  readonly #abort = new AbortController();
  readonly #places = new Map<string, string>();
  #deposits: MineralSite[] = [];
  #cities: City[] = [];
  #loading: Promise<void> | null = null;
  #nextLoad = 0;
  #issue = false;
  #calendar: Calendar | null = null;
  #selection = '';
  #lastRead = -Infinity;
  #pointer: { x: number; y: number } | null = null;
  readonly #ray = new Ray();
  readonly #dir = new Vector3();
  readonly #point = new Vector3();

  constructor(
    root: HTMLElement,
    canvas: HTMLCanvasElement,
    readonly release: Release,
    readonly look: SurfaceLook,
    readonly streamer: SurfaceStreamer,
    readonly thematic: ThematicTiles | null,
    readonly settlement: SettlementField | null,
  ) {
    this.#panel.append(el('summary', undefined, 'Layers'));
    const sheet = el('div', 'ground-sheet');
    const add = (title: string, available: Field[]) => {
      if (!available.length) return;
      const group = el('fieldset');
      group.append(el('legend', undefined, title));
      for (const key of available) {
        const input = el('input');
        input.type = 'checkbox';
        input.checked = key !== 'petroleum' && key !== 'minerals';
        this.#controls.set(key, input);
        const label = el('label');
        label.append(input, document.createTextNode(fields[key]));
        group.append(label);
      }
      sheet.append(group);
    };
    const ground: Field[] = THEMES.filter((name) => release.thematic?.[name]);
    if (release.minerals) ground.push('minerals');
    if (release.thematic?.mountains) ground.push('volcanoes');
    add('Physical geography', ground);
    if (release.settlement) add('People and land', ['settled', 'cropland', 'grazing', 'cities']);
    sheet.append(this.#legend, this.#reading, this.#nearby);
    this.#panel.append(sheet);
    root.append(this.#panel, this.#tooltip, ...this.#labels);
    const { signal } = this.#abort;
    canvas.addEventListener(
      'pointermove',
      (e) => {
        this.#pointer = e.buttons === 0 ? { x: e.clientX, y: e.clientY } : null;
        this.#lastRead = -Infinity;
      },
      { signal },
    );
    for (const type of ['pointerleave', 'pointerdown']) {
      canvas.addEventListener(
        type,
        () => {
          this.#pointer = null;
          this.#tooltip.hidden = true;
        },
        { signal },
      );
    }
    this.#panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.#panel.open) {
        this.#panel.open = false;
        this.#panel.querySelector('summary')?.focus();
      }
      e.stopPropagation();
    });
    this.hide();
  }

  show(explore: boolean): void {
    this.#calendar = explore ? HISTORICAL : GREGORIAN;
    this.#panel.hidden = false;
    this.#selection = '';
    this.#lastRead = -Infinity;
  }
  hide(): void {
    this.#calendar = null;
    this.#panel.open = false;
    this.#panel.hidden = this.#tooltip.hidden = true;
    this.#pointer = null;
    this.#places.clear();
    for (const label of this.#labels) label.hidden = true;
    this.look.marks?.set('ground', []);
    this.thematic?.update(emptyTiles, [0, 0], 30000, 0);
    this.settlement?.update(0, 0, 0);
  }
  enabled(key: Field): boolean {
    return this.#controls.get(key)?.checked ?? false;
  }

  async #load(): Promise<void> {
    const { signal } = this.#abort;
    try {
      await Promise.all([
        this.thematic?.load(),
        this.release.minerals && !this.#deposits.length
          ? loadJson<Deposit[]>(this.release.dataHost + '/' + this.release.minerals, signal).then(
              (rows) => {
                if (!signal.aborted) this.#deposits = mineralSites(rows);
              },
            )
          : null,
        this.release.settlement && !this.#cities.length
          ? loadJson<City[]>(
              this.release.dataHost + '/' + this.release.settlement.cities,
              signal,
            ).then((rows) => {
              if (!signal.aborted) this.#cities = rows;
            })
          : null,
      ]);
      this.#nextLoad = Infinity;
      this.#issue = false;
    } catch {
      this.#nextLoad = performance.now() + 30_000;
      this.#issue = true;
    } finally {
      this.#selection = '';
      this.#loading = null;
    }
  }

  update(frame: FrameContext, view: ViewState, now: number): void {
    if (!this.#calendar) return;
    if (!this.#loading && now >= this.#nextLoad) this.#loading = this.#load();
    const year = this.#calendar.civil(worldClock.state().day).year;
    const at: LonLat = [view.lon, view.lat];
    const mask = (keys: readonly Field[]) =>
      keys.reduce((value, k, i) => value + (this.enabled(k) ? 1 << i : 0), 0);
    this.thematic?.update(
      this.streamer.drawnTiles?.() ?? emptyTiles,
      at,
      view.viewKm,
      mask(THEMES),
    );
    this.settlement?.update(year, mask(PEOPLE), now);
    const zoom = Math.round(12 * Math.log2(view.viewKm));
    const step = Math.max(0.025, Math.min(5, 2 ** (zoom / 12) / 1800));
    const selected = [
      year,
      Math.round(view.lon / step),
      Math.round(view.lat / step),
      zoom,
      mask(['cities', 'minerals', 'settled', 'volcanoes']),
      view.viewKm <= 3500,
      view.viewKm <= 7500,
    ].join('/');
    if (selected !== this.#selection) {
      this.#selection = selected;
      const places = localPlaces(
        at,
        view.viewKm,
        year,
        {
          cities: this.enabled('cities'),
          minerals: this.enabled('minerals'),
          volcanoes: this.enabled('volcanoes'),
          settled: this.enabled('settled'),
        },
        this.#cities,
        this.#deposits,
      );
      this.look.marks?.set(
        'ground',
        places.map((p) => p.mark),
      );
      this.#places.clear();
      for (const p of places) this.#places.set(p.mark.id, p.label);
      this.#nearby.replaceChildren(...places.slice(0, 6).map((p) => el('li', undefined, p.label)));
    }
    this.#rangeLabels(frame, view.viewKm);
    if (now - this.#lastRead < 100) return;
    this.#lastRead = now;
    if (this.#panel.open) {
      this.#reading.textContent = this.#area(at, view.viewKm);
      const field = this.settlement;
      this.#legend.textContent =
        this.#issue || field?.failed
          ? 'Some geographic records are unavailable.'
          : !field || !mask(PEOPLE)
            ? ''
            : field.observedYear !== undefined
              ? 'Land-use estimate · ' + yearLabel(field.observedYear)
              : field.targetYear === undefined
                ? 'Outside the land-use record'
                : 'Reading land-use estimate…';
    }
    const pointer = this.#pointer;
    if (!pointer || !frame.cam || !frame.globe || this.#panel.open) {
      this.#tooltip.hidden = true;
      return;
    }
    const { x, y } = pointer;
    const hit = this.look.marks?.hit(x, y);
    let label = hit ? this.#places.get(hit) : undefined;
    if (!hit) {
      this.#dir
        .set((2 * x) / frame.viewport.width - 1, 1 - (2 * y) / frame.viewport.height, 0.5)
        .unproject(frame.cam);
      frame.globe.worldToLocal(this.#dir);
      this.#ray.set(frame.camera, this.#dir.sub(frame.camera).normalize());
      if (this.#ray.intersectSphere(sphere, this.#point)) {
        const p = this.#point;
        label = this.#area(
          [
            (Math.atan2(p.x, p.z) * 180) / Math.PI,
            (Math.asin(Math.max(-1, Math.min(1, p.y))) * 180) / Math.PI,
          ],
          view.viewKm,
        );
      }
    }
    this.#tooltip.hidden = !label;
    if (label) {
      this.#tooltip.textContent = label;
      this.#tooltip.style.left =
        Math.max(8, Math.min(x + 14, frame.viewport.width - this.#tooltip.offsetWidth - 12)) + 'px';
      this.#tooltip.style.top =
        Math.max(8, Math.min(y + 18, frame.viewport.height - this.#tooltip.offsetHeight - 12)) +
        'px';
    }
  }

  #area(at: LonLat, viewKm: number): string {
    if (!this.thematic) return '';
    const e = this.enabled('ecoregions') ? this.thematic.featureAt('ecoregions', at) : undefined;
    const names = [
      e && (viewKm > 6000 ? e.biomeName : e.name),
      this.enabled('mountains') && this.thematic.featureAt('mountains', at)?.name,
      this.enabled('petroleum') && this.thematic.featureAt('petroleum', at)?.name,
    ];
    return [...new Set(names.filter(Boolean))].join(' · ');
  }

  #rangeLabels(frame: FrameContext, km: number): void {
    let used = 0;
    const positions: { x: number; y: number }[] = [];
    if (this.enabled('mountains') && km <= 7000 && frame.cam && frame.globe) {
      for (const range of this.thematic?.ranges ?? []) {
        const p = dirOf(range.at, this.#dir);
        if (frame.camera.dot(p) - 1 < 0.12 * frame.camera.distanceTo(p)) continue;
        p.applyMatrix4(frame.globe.matrixWorld).project(frame.cam);
        if (Math.abs(p.x) > 0.84 || Math.abs(p.y) > 0.66 || Math.abs(p.z) > 1) continue;
        const x = (0.5 + p.x / 2) * frame.viewport.width,
          y = (0.5 - p.y / 2) * frame.viewport.height;
        if (positions.some((prev) => Math.abs(prev.x - x) < 150 && Math.abs(prev.y - y) < 36))
          continue;
        const label = this.#labels[used++]!;
        if (label.textContent !== range.name) label.textContent = range.name;
        label.hidden = false;
        label.style.transform =
          'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
        positions.push({ x, y });
        if (used === this.#labels.length) break;
      }
    }
    for (let i = used; i < this.#labels.length; i++) this.#labels[i]!.hidden = true;
  }
  dispose(): void {
    this.#abort.abort();
    this.hide();
    this.#panel.remove();
    this.#tooltip.remove();
    for (const label of this.#labels) label.remove();
  }
}
