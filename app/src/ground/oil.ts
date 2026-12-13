import type { MarkSpec } from '../marks/marks';
import type { LonLat } from '../story/story';

export interface OilSeries {
  id: string;
  name: string;
  at: LonLat;
  first: number;
  /** Metric tonnes for a country, standard cubic metres for a field. */
  values: (number | null)[];
}
export interface OilCatalog {
  countries: OilSeries[];
  fields: OilSeries[];
}
export type OilScale = keyof OilCatalog;

export function output(series: OilSeries, year: number): number | null {
  return series.values[year - series.first] ?? null;
}

export function oilAmount(value: number | null, scale: OilScale, short = false): string {
  if (value === null) return 'No figure';
  if (short && scale === 'countries' && value >= 1_000_000)
    return (value / 1_000_000).toLocaleString('en-US', { maximumSignificantDigits: 3 }) + ' Mt';
  return value.toLocaleString('en-US') + (scale === 'countries' ? ' t' : ' Sm³');
}

/** Each drop stands for a producer with positive output in this year alone. */
export function oilMarks(
  rows: readonly OilSeries[],
  year: number,
  selected: string,
  scale: OilScale,
) {
  const active = rows.flatMap((series) => {
    const amount = output(series, year);
    return amount ? [{ series, amount }] : [];
  });
  const peak = Math.max(1, ...active.map((p) => p.amount));
  return active
    .map(({ series, amount }) => {
      const chosen = series.id === selected;
      const strength = Math.cbrt(amount / peak);
      const mark: MarkSpec = {
        id: 'oil/' + series.id,
        at: series.at,
        pace: 'infrastructure',
        glyph: 'oil',
        opacity: chosen ? 1 : 0.62 + 0.38 * strength,
        score: chosen ? -1 : -4 + strength,
        soft: scale === 'countries',
      };
      return { series, amount, mark };
    })
    .sort((a, b) => b.mark.score! - a.mark.score!);
}
