import type { GlyphSet } from '../marks/glyphs';
import type { MarkSpec } from '../marks/marks';
import { yearLabel } from '../story/dates';
import { arcKm } from '../story/effects/geo';
import type { LonLat } from '../story/story';
import type { City, Deposit } from './data';

export const GROUND_GLYPHS: GlyphSet = {
  oil: 'M32 6 C27 18 14 28 14 39 A18 18 0 0 0 50 39 C50 28 37 18 32 6 Z M22 35 Q21 47 33 51 Q16 50 22 35 Z',
  city: 'M9 48 V30 L19 21 L29 30 V48 Z M32 48 V23 L43 13 L55 23 V48 Z',
  deposit: 'M11 29 L22 15 H41 L53 29 L32 52 Z M22 20 L17 27 H27 Z M36 31 H27 L32 43 Z',
  cone: 'M7 47 L26 18 L32 23 L38 18 L57 47 Z M23 35 H41 L37 27 L32 31 L27 27 Z',
};

/** Three documented sites in the Sunda Volcanic Arc, named individually in Credits. */
const SUNDA: { name: string; at: LonLat }[] = [
  { name: 'Rinjani', at: [116.47, -8.42] },
  { name: 'Tambora', at: [118, -8.25] },
  { name: 'Sangeang Api', at: [119.07, -8.2] },
];

export interface LocalName {
  id: string;
  at: LonLat;
  name: string;
  detail: string;
}

export interface GroundPlace {
  mark: MarkSpec;
  site?: LocalName;
  label: string;
}
export interface MineralSite {
  at: LonLat;
  label: string;
}

/** Some districts share a surveyed coordinate. The one seal there names every catalogue entry. */
export function mineralSites(rows: Deposit[]): MineralSite[] {
  const sites = new Map<string, MineralSite>();
  for (const { name, mineral, at } of rows) {
    const key = at.join(',');
    const label = name + ' · ' + mineral;
    const site = sites.get(key);
    if (site) site.label += ' / ' + label;
    else sites.set(key, { at, label });
  }
  return [...sites.values()];
}
export interface PlaceLayers {
  minerals: boolean;
  cities: boolean;
  names: readonly LocalName[];
  volcanoes: boolean;
}

/** At a year between two counts, quote the earlier observation only across gaps up to a century. */
export function citySample(city: City, year: number): [number, number] | undefined {
  const samples = city.samples;
  let lo = 0,
    hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (samples[mid]![0] <= year) lo = mid + 1;
    else hi = mid;
  }
  const last = samples[lo - 1],
    next = samples[lo];
  return last && (last[0] === year || (next && next[0] - last[0] <= 100)) ? last : undefined;
}

export function localPlaces(
  at: LonLat,
  viewKm: number,
  year: number,
  layers: PlaceLayers,
  cities: readonly City[],
  deposits: readonly MineralSite[],
): GroundPlace[] {
  if (viewKm > 7500) return [];
  const candidates: { at: LonLat; rank: number; site?: LocalName; make: () => GroundPlace }[] = [];
  const within = Math.max(35, viewKm * 0.72);
  const add = (
    id: string,
    point: LonLat,
    distance: number,
    glyph: string,
    label: () => string,
    priority = 0,
    site?: LocalName,
  ) => {
    if (distance > within) return;
    const rank = priority - distance / within;
    candidates.push({
      at: point,
      rank,
      site,
      make: () => ({
        label: label(),
        site,
        mark: {
          id: 'ground/' + id,
          at: point,
          glyph,
          pace: glyph === 'city' ? 'infrastructure' : 'nature',
          opacity: 0.84,
          score: -10 + rank,
          soft: glyph === 'city',
        },
      }),
    });
  };
  if (layers.cities)
    for (const [i, city] of cities.entries()) {
      const sample = citySample(city, year);
      if (sample)
        add(
          'city/' + i,
          city.at,
          arcKm(at, city.at),
          'city',
          () =>
            city.name +
            ' · about ' +
            sample[1].toLocaleString('en-US') +
            ' people in ' +
            yearLabel(sample[0]),
          Math.log10(Math.max(1, sample[1])) / 9,
        );
    }
  if (layers.minerals && viewKm <= 3500)
    for (const [i, ore] of deposits.entries()) {
      add('deposit/' + i, ore.at, arcKm(at, ore.at), 'deposit', () => ore.label);
    }
  if (layers.volcanoes && viewKm <= 3500)
    for (const site of SUNDA) {
      add(
        site.name,
        site.at,
        arcKm(at, site.at),
        'cone',
        () => site.name + ' · Sunda Volcanic Arc',
        0.65,
      );
    }
  for (const site of layers.names) {
    add(
      'name/' + site.id,
      site.at,
      arcKm(at, site.at),
      'city',
      () => site.name + ' · ' + site.detail,
      1.2,
      site,
    );
  }
  // Thin dense catalogues, but let the screen placement of local names decide which fit.
  const places: GroundPlace[] = [];
  for (const entry of candidates.sort((a, b) => b.rank - a.rank)) {
    if (places.some((p) => !(entry.site && p.site) && arcKm(p.mark.at, entry.at) < viewKm * 0.032))
      continue;
    places.push(entry.make());
    if (places.length === 16) break;
  }
  return places;
}
