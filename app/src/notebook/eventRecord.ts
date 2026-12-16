import type { PinnedText } from '../explore/plateText';
import { el } from '../story/ui/dom';
import { illustration } from './illustration';
import './eventRecord.css';

/** A selected index row can be read without making it an authored account.
 * The worker may still be looking up its name when the visitor clicks. */
export interface EventRecord {
  kind: 'index';
  qid: number;
  at: [number, number];
  day: number;
  endDay: number;
  category: string;
  name?: string;
  date: string;
  source: PinnedText['source'];
  describe(): PinnedText | undefined;
}

export function recordPage(article: HTMLElement, title: HTMLElement, record: EventRecord) {
  article.classList.add('fn-record');
  const entry = el('div', 'fn-record-text');
  const source = el('a', '', record.source.title + ' ↗');
  source.href = record.source.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  const date = el('div', 'fn-date fn-caps', record.date);
  const compass = illustration('index');
  compass.classList.add('fn-art');
  title.textContent = record.name || 'Wikidata Q' + record.qid;
  title.setAttribute('aria-live', 'polite');
  article.append(
    compass,
    el('div', 'fn-caps', 'Event index'),
    el('div', 'fn-class', record.category),
    title,
    date,
    entry,
    source,
  );
  return () => {
    const text = record.describe();
    if (!text) return false;
    if (text.name) title.textContent = text.name;
    date.textContent = text.date;
    if (text.line) entry.append(el('p', '', text.line));
    if (text.parent) entry.append(el('p', '', 'Part of ' + text.parent));
    return true;
  };
}
