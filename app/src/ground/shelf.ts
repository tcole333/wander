import { output, type OilSeries } from './oil';

export type ShelfReader = 'energy' | 'geography' | 'materials';
export interface ShelfState {
  reader: ShelfReader;
  year: number;
  focus: string | null;
  cohort: boolean;
}

export const shelfYears = Array.from({ length: 30 }, (_, i) => 1971 + i);
export function shelfQuantity(value: number | null): string {
  if (value === null) return 'No figure';
  if (!value) return '0';
  return value < 50000 ? '<0.1' : (value / 1e6).toFixed(1);
}
export const inCohort = (field: OilSeries) => (output(field, 1992) ?? 0) > 0;

/** Oil alone. A zero is an observation but earns no light on the globe. */
export function shelfYear(fields: readonly OilSeries[], year: number) {
  const set = fields
    .filter((field) => (output(field, year) ?? 0) > 0)
    .sort((a, b) => output(b, year)! - output(a, year)!);
  let total = 0,
    cohort = 0;
  let furthest: OilSeries | undefined;
  for (const field of set) {
    const amount = output(field, year)!;
    total += amount;
    if (inCohort(field)) cohort += amount;
    if (!furthest || field.at[1] > furthest.at[1]) furthest = field;
  }
  return { set, total, cohort, furthest, north: set.filter((field) => field.at[1] > 62) };
}

// The sources for each design and its first oil are linked from the page.
// Depth is water depth, with the middle of the published range for Åsgard.
// A field can already be producing before the illustrated structure arrives.
export const structures = [
  {
    name: 'Ekofisk',
    year: 1974,
    depth: 74,
    model: 'jacket',
    type: 'Steel lattice',
    text: 'The legs of Ekofisk 2/4 A stand in 74 m of water. The field yields test oil in 1971. This platform first produces in 1974.',
  },
  {
    name: 'Statfjord',
    year: 1979,
    depth: 150,
    model: 'fixed',
    type: 'Concrete',
    text: 'Three concrete shafts carry Statfjord A. Beneath them, nineteen hollow cells rest on the seabed.',
  },
  {
    name: 'Draugen',
    year: 1993,
    depth: 250,
    model: 'shaft',
    type: 'One shaft',
    text: 'A single concrete shaft holds up the deck at Draugen. Tanks at the foot of the shaft store the oil.',
  },
  {
    name: 'Norne',
    year: 1997,
    depth: 380,
    model: 'ship',
    type: 'Floating',
    text: 'At Norne, wells on the seabed feed a ship that produces, stores and transfers the oil.',
  },
  {
    name: 'Åsgard',
    year: 1999,
    depth: 270,
    model: 'ship',
    type: 'Floating',
    text: 'Åsgard A floats in 240–300 m of water. Draugen stands on the seabed at a similar depth.',
  },
] as const;

export const structureFor = (name: string, year: number) =>
  structures.find((s) => s.name === name && s.year <= year);

/** Editorial prominence and volume have different jobs. A circle keeps its
 * area scale across years even when a new field takes the lead. */
export function shelfPriority(
  field: OilSeries,
  s: ShelfState,
  comparison: ReturnType<typeof shelfYear>,
) {
  if (s.reader === 'energy' && s.cohort && !inCohort(field)) return -1;
  if (s.focus === field.name) return 100;
  const structure = structureFor(field.name, s.year);
  if (s.reader === 'materials' && structure) return 40 + (structure.year - 1970);
  if (s.reader === 'geography') {
    if (field === comparison.furthest) return 80;
    if (field.name === 'Draugen') return 70;
  }
  if (field.name === 'Statfjord') return 38;
  if (field.name === 'Ekofisk') return 36;
  if (field === comparison.north[0]) return 34;
  return (output(field, s.year) ?? 0) / 2e6;
}
