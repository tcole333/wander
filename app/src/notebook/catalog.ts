// A note owns its place and date even when the event index has no entry for it.
// The links are editorial mentions. A backlink makes no further claim about cause.
import { EVENT_CLASS_SYMBOLS, type EventSymbol } from '../marks/eventSymbols';
import { dayFromIso, formatHistorical, isoFromDay } from '../story/dates';
import { HISTORY } from '../time/exploreTime';
import { ekofisk } from './data/ekofisk';
import { openings } from './data/openings';
import { tambora } from './data/tambora';

const symbols = {
  ...EVENT_CLASS_SYMBOLS,
  field: { pace: 'infrastructure', glyph: 'oil' },
  port: { pace: 'infrastructure', glyph: 'city' },
} as const;

interface Page {
  id: string;
  title: string;
  place: string;
  anchor: string;
  kind: keyof typeof symbols;
  /** Longitude, latitude in degrees. */
  at: readonly [number, number];
  viewKm: number;
  /** Only for an exact match to a single indexed event. */
  qid?: number;
  paras: readonly string[];
  sources: readonly { title: string; url: string }[];
}

export interface Draft extends Page {
  /** Gregorian day to visit. Supply a date caption where the sources only give a season, etc. */
  iso: string;
  end?: string;
  date?: string;
}

interface Mention {
  from: string;
  excerpt: string;
}

export interface Note extends Page {
  glyph: EventSymbol['glyph'] | 'oil' | 'city';
  pace: EventSymbol['pace'];
  day: number;
  /** Inclusive. For a single moment or a representative day, equal to day. */
  endDay: number;
  date: string;
  backlinks: readonly Mention[];
}

interface Catalog {
  notes: readonly Note[];
  byId: ReadonlyMap<string, Note>;
  byQid: ReadonlyMap<number, Note>;
}

interface Part {
  text: string;
  target?: string;
}

const slug = /^[a-z][a-z0-9-]*$/;

/** Plain text and [[note-id|visible words]] only. Keep spaces around links intact. */
export function parts(text: string): Part[] {
  const result: Part[] = [];
  const plain = (value: string) => {
    if (/[<>[\]]/.test(value)) throw new Error(`Invalid markup in ${text}`);
    if (value) result.push({ text: value });
  };
  let offset = 0;
  for (const match of text.matchAll(/\[\[([^|[\]]+)\|([^|[\]<>]+)\]\]/g)) {
    const [markup, target, label] = match;
    if (!target || !slug.test(target) || !label || label.trim() !== label) {
      throw new Error(`Invalid link ${markup}`);
    }
    plain(text.slice(offset, match.index));
    result.push({ text: label, target });
    offset = match.index + markup.length;
  }
  plain(text.slice(offset));
  return result;
}

function readDay(iso: string): number {
  const day = dayFromIso(iso);
  if (isoFromDay(day) !== iso || day < HISTORY.start || day > HISTORY.end) {
    throw new Error(`Invalid notebook day ${iso}`);
  }
  return day;
}

function plainText(text: string): boolean {
  return text.trim().length > 0 && !/[<>[\]]/.test(text);
}

function checkPage(page: Page): void {
  const {
    id,
    title,
    place,
    anchor,
    at: [lon, lat],
    viewKm,
    qid,
    paras,
    sources,
  } = page;
  if (!slug.test(id) || ![title, place, anchor].every(plainText)) {
    throw new Error(`Invalid heading for ${id}`);
  }
  if (!(Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && Number.isFinite(viewKm) && viewKm > 0)) {
    throw new Error(`Invalid viewpoint for ${id}`);
  }
  if (qid !== undefined && !(Number.isSafeInteger(qid) && qid > 0)) {
    throw new Error(`Invalid event ID for ${id}`);
  }
  if (!paras.length || paras.some((p) => !p.trim())) throw new Error(`Missing prose in ${id}`);
  if (!sources.length) throw new Error(`Missing sources in ${id}`);
  for (const source of sources) {
    const url = new URL(source.url);
    if (!plainText(source.title) || url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(`Invalid source in ${id}`);
    }
  }
}

export function buildCatalog(drafts: readonly Draft[]): Catalog {
  const byId = new Map<string, Note>();
  const byQid = new Map<number, Note>();
  const incoming = new Map<string, Mention[]>();
  for (const { iso, end, date, ...page } of drafts) {
    checkPage(page);
    const { id, qid } = page;
    if (byId.has(id)) throw new Error(`Duplicate note ${id}`);
    const day = readDay(iso);
    const last = end === undefined ? day : readDay(end);
    if (last < day || (date !== undefined && !plainText(date))) {
      throw new Error(`Invalid date for ${id}`);
    }
    const backlinks: Mention[] = [];
    const note = {
      ...page,
      ...symbols[page.kind],
      day,
      endDay: last,
      date: date ?? formatHistorical(day, 'day', last),
      backlinks,
    };
    incoming.set(id, backlinks);
    byId.set(id, note);
    if (qid !== undefined) {
      if (byQid.has(qid)) throw new Error(`Ambiguous note for Q${qid}`);
      byQid.set(qid, note);
    }
  }

  // Give each referring page a single entry, with the sentence of its first mention.
  const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
  for (const { id, paras } of drafts) {
    const seen = new Set<string>();
    for (const para of paras) {
      const runs = parts(para);
      if (!runs.some((part) => part.target)) continue;
      const context = sentences.segment(runs.map((p) => p.text).join(''));
      let offset = 0;
      for (const { target, text } of runs) {
        if (target && !seen.has(target)) {
          const backlinks = incoming.get(target);
          if (!backlinks || target === id)
            throw new Error(`Invalid reference from ${id} to ${target}`);
          const excerpt = context.containing(offset)?.segment.trim() ?? text;
          backlinks.push({ from: id, excerpt });
          seen.add(target);
        }
        offset += text.length;
      }
    }
  }
  return { notes: [...byId.values()], byId, byQid };
}

export const { notes, byId, byQid } = buildCatalog([...tambora, ...openings, ...ekofisk]);
