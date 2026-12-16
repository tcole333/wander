import { dayFromIso } from '../story/dates';
import type { LocalName } from './places';

// An editorial window onto the eve of the Gold Rush. Its edges date the selection, not the
// lives of the communities. Approximate anchors and source texts are described in Credits.
const start = dayFromIso('1846-01-01');
const ordinance = dayFromIso('1847-01-30');
const end = dayFromIso('1849-01-01');

export const californiaVisit = {
  day: ordinance - 1,
  spanDays: 60,
  view: { lon: -121.63, lat: 37.7, viewKm: 810, tilt: 0, heading: 0 },
};

const bay: LocalName = {
  id: 'bay',
  at: [-122.405, 37.795],
  name: 'Yerba Buena',
  detail: 'The town takes its name from the cove.',
};

const before: LocalName[] = [
  {
    id: 'cullumah',
    at: [-120.89, 38.8],
    name: 'Cullumah',
    detail: 'Nisenan and foothill Miwok families make their homes along the American River.',
  },
  bay,
  {
    id: 'helvetia',
    at: [-121.47, 38.57],
    name: 'New Helvetia',
    detail: 'John Sutter forced Nisenan people to build his fort alongside Hawaiian workers.',
  },
  {
    id: 'sonoma',
    at: [-122.46, 38.29],
    name: 'Sonoma',
    detail: 'The houses of the pueblo face an eight-acre plaza.',
  },
  {
    id: 'monterey',
    at: [-121.89, 36.6],
    name: 'Monterey',
    detail: 'An adobe customs house overlooks the bay.',
  },
];

const renamed: LocalName = {
  ...bay,
  name: 'San Francisco',
  detail: 'On 30 January 1847, the town adopts San Francisco in its official records.',
};
const after = before.map((site) => (site === bay ? renamed : site));
const forward = { site: bay, target: ordinance };
const back = { site: renamed, target: californiaVisit.day };

/** Offer the step only on the eve of the ordinance and on the day it took effect. */
export function californiaStep(day: number): { site: LocalName; target: number } | undefined {
  const date = Math.floor(day);
  if (date === californiaVisit.day) return forward;
  if (date === ordinance) return back;
  return undefined;
}

export function californiaNames(day: number): readonly LocalName[] {
  if (day < start || day >= end) return [];
  return day < ordinance ? before : after;
}
