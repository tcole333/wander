import { expect, test } from 'vitest';
import { dayFromIso } from '../story/dates';
import { buildCatalog, byId, byQid, notes, parts, type Draft } from './catalog';
import { tambora } from './data/tambora';

test('a page owns its date and location, with or without a matching event', () => {
  expect(byQid.get(3591483)).toBe(byId.get('tambora'));
  expect(byQid.get(3591483)).toMatchObject({
    day: dayFromIso('1815-04-10'),
    date: '10 April 1815',
    kind: 'volcanic eruption',
    glyph: 'eruption',
    pace: 'nature',
  });
  expect(byId.get('snow')).toMatchObject({
    day: dayFromIso('1816-06-06'),
    endDay: dayFromIso('1816-06-08'),
    date: '6–8 June 1816',
    at: [-72.2961, 44.4013],
  });
  expect(byId.get('snow')?.qid).toBeUndefined();
  expect(byId.get('geneva')?.date).toBe('Summer 1816');
  expect(byId.get('geneva')?.qid).toBeUndefined();
  expect(byQid.get(115809087)?.date).toBe('November 1755');
  expect(byQid.get(920107)?.endDay).toBe(dayFromIso('1815-06-19'));
});

test('the deck links a field with a port without claiming an indexed event', () => {
  const field = byId.get('ekofisk')!;
  const port = byId.get('rotterdam-2-4-a-1973')!;
  expect([field.qid, port.qid]).toEqual([undefined, undefined]);
  expect(field.backlinks[0]?.from).toBe(port.id);
  expect(port.backlinks[0]?.from).toBe(field.id);
  expect(port.date).toBe('1973');
  expect(port.at).toEqual([4.48, 51.92]);
  expect(field.day).toBe(dayFromIso('1973-07-01'));
});

test('the opening notes lead to the other side of each account', () => {
  expect(byQid.get(191055)?.id).toBe('lisbon');
  expect(byQid.get(48314)?.id).toBe('waterloo');
  expect(byId.get('meknes')?.backlinks).toContainEqual(expect.objectContaining({ from: 'lisbon' }));
  expect(byId.get('wavre')?.backlinks).toContainEqual(
    expect.objectContaining({ from: 'waterloo' }),
  );
});

test('sentence excerpts are plain text, even when two references share a paragraph', () => {
  const pages = buildCatalog(tambora).byId;
  expect(pages.get('geneva')?.backlinks).toEqual([
    {
      from: 'tambora',
      excerpt: 'Across the Atlantic, rain keeps a circle of writers indoors by Lake Geneva.',
    },
    { from: 'snow', excerpt: 'That summer, a ghost story takes shape by Lake Geneva.' },
  ]);
  expect(pages.get('snow')?.backlinks).toEqual([
    { from: 'tambora', excerpt: 'The next year, New England sees snow in June.' },
  ]);
  expect(notes.every((note) => note.backlinks.every(({ from }) => byId.has(from)))).toBe(true);
});

test('a reference can precede its target, and only its first mention becomes a backlink', () => {
  const [eruption, snow, geneva] = tambora;
  const para = 'From [[snow|Cabot]] to [[geneva|Lake Geneva]].';
  const { byId } = buildCatalog([{ ...eruption, paras: [para, ...eruption.paras] }, snow, geneva]);
  expect(byId.get('snow')?.backlinks).toEqual([
    { from: 'tambora', excerpt: 'From Cabot to Lake Geneva.' },
  ]);
  expect(parts(para)).toEqual([
    { text: 'From ' },
    { text: 'Cabot', target: 'snow' },
    { text: ' to ' },
    { text: 'Lake Geneva', target: 'geneva' },
    { text: '.' },
  ]);
});

test.each([
  '[[snow]]',
  '[[snow|]]',
  '[[snow|snow]',
  '[[snow|snow|extra]]',
  '[[snow|[[snow|June]]]]',
  '<em>snow</em>',
  '[[snow|<i>snow</i>]]',
])('rejects malformed markup or HTML in %s', (text) => {
  expect(() => parts(text)).toThrow();
});

const page: Draft = { ...tambora[0], paras: ['The volcano erupts.'] };

test('notes need distinct IDs and unambiguous event matches', () => {
  expect(() => buildCatalog([page, page])).toThrow(/Duplicate note/);
  expect(() => buildCatalog([page, { ...page, id: 'other' }])).toThrow(/Ambiguous note/);
});

test.each<[Partial<Draft>, RegExp]>([
  [{ iso: '1815-02-29' }, /day/],
  [{ iso: '2001-01-01' }, /day/],
  [{ end: '1815-04-09' }, /date/],
  [{ at: [90, 94] }, /viewpoint/],
  [{ viewKm: NaN }, /viewpoint/],
  [{ qid: 0 }, /event ID/],
  [{ title: ' ' }, /heading/],
  [{ sources: [] }, /sources/],
  [{ sources: [{ title: 'Test', url: 'javascript:void(0)' }] }, /source/],
  [{ paras: [] }, /prose/],
  [{ paras: ['[[unknown|A missing note]]'] }, /reference/],
  [{ paras: ['[[tambora|A self-link]]'] }, /reference/],
])('rejects invalid draft fields %j', (fields, message) => {
  expect(() => buildCatalog([{ ...page, ...fields }])).toThrow(message);
});
