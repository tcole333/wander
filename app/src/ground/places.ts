import type { GlyphSet } from '../marks/glyphs';
import type { MarkSpec } from '../marks/marks';
import { yearLabel } from '../story/dates';
import { arcKm } from '../story/effects/geo';
import type { LonLat } from '../story/story';
import type { City, Deposit } from './data';

export const GROUND_GLYPHS: GlyphSet = {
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
/** Valley location of the 1847–48 account in California State Parks, not a surveyed village footprint. */
const CULLUMAH: LonLat = [-120.89, 38.8];

export interface GroundPlace {
  mark: MarkSpec;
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
  settled: boolean;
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
  const candidates: { at: LonLat; rank: number; make: () => GroundPlace }[] = [];
  const within = Math.max(35, viewKm * 0.72);
  const add = (
    id: string,
    point: LonLat,
    distance: number,
    glyph: string,
    label: () => string,
    priority = 0,
  ) => {
    if (distance > within) return;
    const rank = priority - distance / within;
    candidates.push({
      at: point,
      rank,
      make: () => ({
        label: label(),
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
  if (layers.settled && (year === 1847 || year === 1848)) {
    add(
      'cullumah',
      CULLUMAH,
      arcKm(at, CULLUMAH),
      'city',
      () => 'Cullumah · Nisenan and foothill Miwok home along the American River, 1847–48',
      1.2,
    );
  }
  // Keep neighbouring sites distinct at this scale. A closer view reveals the rest.
  const places: GroundPlace[] = [];
  for (const entry of candidates.sort((a, b) => b.rank - a.rank)) {
    if (places.some((p) => arcKm(p.mark.at, entry.at) < viewKm * 0.032)) continue;
    places.push(entry.make());
    if (places.length === 16) break;
  }
  return places;
}
