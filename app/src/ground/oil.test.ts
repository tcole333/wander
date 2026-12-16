import { expect, test } from 'vitest';
import type { OilRelease } from '../data/release';
import { readFixtureFile, readStageRecord } from '../test/fixture';
import { oilAmount, oilMarks, output, type OilCatalog } from './oil';

const release = readStageRecord<OilRelease>('oil');
const { countries, fields } = JSON.parse(
  new TextDecoder().decode(readFixtureFile(release.key)),
) as OilCatalog;

test('a zero, an absent year and the end of a country series stay distinct', () => {
  const norway = countries.find((r) => r.id === 'NOR')!;
  const soviet = countries.find((r) => r.id === 'SUN')!;
  expect(oilAmount(output(norway, 1970), 'countries')).toBe('0 t');
  expect(oilAmount(output(norway, 1971), 'countries')).toBe('293,000 t');
  expect(output(soviet, 1941)).toBeNull();
  expect(output(soviet, 1991)).toBeNull();
  expect(oilAmount(output(soviet, 1991), 'countries')).toBe('No figure');
  expect(oilMarks(countries, release.first - 1, 'IRN', 'countries')).toEqual([]);
  expect(oilMarks(countries, release.last + 1, 'IRN', 'countries')).toEqual([]);
});

test('drops follow the annual observation, even across a gap or a change of reporting unit', () => {
  const producers = (year: number) =>
    oilMarks(countries, year, 'IRN', 'countries').map((p) => p.series.id);
  expect(producers(1940)).toContain('SUN');
  expect(producers(1941)).not.toContain('SUN');
  expect(producers(1945)).toContain('SUN');
  expect(producers(1970)).not.toContain('NOR');
  expect(producers(1990)).not.toContain('RUS');
  expect(producers(1991)).toContain('RUS');
  expect(producers(1991)).not.toContain('SUN');
  const [iran] = oilMarks(countries, 1973, 'IRN', 'countries');
  expect(iran?.mark).toMatchObject({ id: 'oil/IRN', soft: true, glyph: 'oil' });
  expect(oilAmount(iran!.amount, 'countries', true)).toBe('293 Mt');
});

test('field production is independent of country totals', () => {
  expect(oilMarks(fields, 1970, '43506', 'fields')).toEqual([]);
  const active = oilMarks(fields, 1971, '43506', 'fields');
  expect(active).toHaveLength(1);
  const ekofisk = active[0]!;
  expect(ekofisk.mark).toMatchObject({ at: [3.21854, 56.54031], soft: false });
  expect(oilAmount(ekofisk.amount, 'fields')).toBe('357,000 Sm³');
  expect(oilMarks(fields, 2000, '43506', 'fields').length).toBeGreaterThan(20);
});
