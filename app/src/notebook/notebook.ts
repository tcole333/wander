// Reading a mention turns a page. Only an explicit visit moves the instrument.
// Each turn remembers the reader's place on the page and on the globe together.
import type { WebGLRenderer } from 'three';
import type { ShelfReader } from '../ground/shelf';
import { FieldLeaf, type FieldReading } from './fieldLeaf';
import { recordPage, type EventRecord } from './eventRecord';
import { button, el, svg } from '../story/ui/dom';
import { byId, notes, parts, type Note } from './catalog';
import { illustration } from './illustration';
import { makePaper } from './paper';
import './notebook.css';

export type Reading = Note | EventRecord;

interface BookParts<State> {
  field?: FieldReading;
  openShelf?: () => void;
  layer: HTMLElement;
  renderer?: WebGLRenderer;
  reachChanged?: () => void;
  pinned(): number | null;
  current(): Note | undefined;
  snapshot(): State;
  restore(state: State): void;
  atRecord(page: EventRecord): boolean;
  visit(note: Reading): void;
}

interface Bookmark<State> {
  reader: ShelfReader;
  page?: Reading;
  map: State;
  top: number;
  expanded: boolean;
  focus: number;
}

function control(name: string, text: string, action: () => void) {
  const b = button('fn-' + name, text, action);
  b.textContent = text;
  return b;
}

export function bookIcon(): SVGSVGElement {
  const icon = svg('svg', { width: 19, height: 16, viewBox: '0 0 20 16', 'aria-hidden': 'true' });
  icon.append(
    svg('path', {
      d: 'M10 4Q7 1 1 2V13Q7 12 10 15Q13 12 19 13V2Q13 1 10 4V15',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.25,
    }),
  );
  return icon;
}

export class FieldNotebook<State> {
  readonly tab = control('tab', 'Field notes', () => this.open());
  readonly element = el('section', 'fn-book');
  readonly #scroll = el('div', 'fn-scroll');
  readonly #contents = control('contents', 'Contents', () => this.#turn());
  readonly #back = control('back', 'Back', () => this.#return());
  readonly #visit = control('visit', 'Show on globe', () => this.#go());
  readonly #preview = el('span', 'fn-preview');
  readonly #folio = el('span', 'fn-folio');
  readonly #history: Bookmark<State>[] = [];
  readonly #parts: BookParts<State>;
  readonly #listeners = new AbortController();
  #paper?: ReturnType<typeof makePaper>;
  #page?: Reading;
  #pending?: { page: Reading; map: State };
  #resolve?: () => boolean;
  #field?: FieldLeaf;
  #reader: ShelfReader = 'energy';
  #origin?: HTMLElement;

  constructor(parts: BookParts<State>) {
    this.#parts = parts;
    this.element.hidden = true;
    this.element.setAttribute('aria-label', 'Field notes');
    this.tab.prepend(bookIcon());
    this.tab.setAttribute('aria-expanded', 'false');
    this.#scroll.setAttribute('aria-label', 'Notebook entry');
    this.#scroll.tabIndex = 0;
    const head = el('header');
    const close = control('close', 'Close notebook', () => this.close());
    close.title = 'Close notebook (Escape)';
    close.textContent = '×';
    head.append(this.#contents, el('span', 'fn-kind fn-caps', 'Field notes'), close);
    const foot = el('footer');
    foot.append(this.#back, this.#folio, this.#visit, this.#preview);
    const body = el('div', 'fn-reading');
    body.append(head, this.#scroll, foot);
    this.element.append(body);
    parts.layer.append(this.tab, this.element);
    this.#scroll.addEventListener('scroll', () => (this.#preview.hidden = true));
    this.element.addEventListener('keydown', (event) => {
      event.stopPropagation();
      // The narrow book covers the map. Keep tabbing on its visible page.
      if (event.key !== 'Tab' || !this.#compact()) return;
      const controls = [
        ...this.element.querySelectorAll<HTMLElement>(
          'button:enabled, .fn-scroll, a, summary, input',
        ),
      ].filter((el) => el.getClientRects().length);
      const first = controls[0],
        last = controls.at(-1);
      const target = event.shiftKey ? first : last;
      if (event.target !== target) return;
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    });
    document.addEventListener(
      'keydown',
      (event) => {
        if (
          this.element.hidden ||
          parts.layer.inert ||
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey
        )
          return;
        if (event.key === 'Escape' && !event.altKey) this.close();
        else if (event.key === 'ArrowLeft' && event.altKey && this.#history.length) this.#return();
        else return;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true, signal: this.#listeners.signal },
    );
  }

  lensShift(): number {
    return this.element.hidden || this.#compact()
      ? 0
      : (this.element.getBoundingClientRect().left - innerWidth) / 2;
  }

  #compact(): boolean {
    return matchMedia('(max-width: 800px), (max-height: 525px)').matches;
  }

  showing(qid: number): boolean {
    return !this.element.hidden && this.#page?.qid === qid;
  }

  /** Selecting on the uncovered globe keeps the book closed. If opened,
   * turn to the last deliberate pin and keep the previous reading for Back. */
  select(page: Reading): void {
    if (!this.element.hidden) return this.open(page);
    this.#pending = { page, map: this.#pending?.map ?? this.#parts.snapshot() };
  }

  open(page?: Reading): void {
    const first = !this.#paper;
    const pending = this.#pending;
    this.#pending = undefined;
    if (pending && pending.page.qid === this.#parts.pinned()) page ??= pending.page;
    if (this.element.hidden) {
      const current = this.#parts.current();
      if (current?.kind === 'field' || current?.kind === 'port') page ??= current;
      const active = document.activeElement;
      this.#origin = active instanceof HTMLElement && active !== document.body ? active : undefined;
      this.element.hidden = false;
      this.tab.setAttribute('aria-expanded', 'true');
      this.#parts.layer.classList.add('is-reading');
      this.#paper ??= makePaper(this.element, this.#parts.renderer);
      this.#parts.reachChanged?.();
    }
    if (first) this.#display(page ?? this.#parts.current());
    else if (page && page !== this.#page && !(page.kind === 'index' && this.showing(page.qid)))
      this.#turn(page, page === pending?.page ? pending.map : undefined);
    else this.#scroll.focus({ preventScroll: true });
  }

  close(): void {
    if (this.element.hidden) return;
    this.element.hidden = true;
    this.tab.setAttribute('aria-expanded', 'false');
    this.#parts.layer.classList.remove('is-reading');
    this.#parts.reachChanged?.();
    if (this.#parts.layer.inert) return;
    const origin = this.#origin;
    (origin?.isConnected && origin.checkVisibility({ visibilityProperty: true })
      ? origin
      : this.tab
    ).focus({
      preventScroll: true,
    });
  }

  dispose(): void {
    this.#listeners.abort();
    this.#paper?.dispose();
    this.element.remove();
    this.tab.remove();
  }

  get reader(): ShelfReader | undefined {
    // On small screens the book covers the map. Keep the selected copy's
    // emphasis when the visitor closes the field page to see the globe.
    return this.element.hidden && !this.#field ? undefined : this.#reader;
  }

  update(): void {
    if (this.element.hidden || !this.#page) return;
    if (this.#resolve?.()) this.#resolve = undefined;
    this.#field?.update(this.#reader);
    const label = this.#onMap(this.#page) ? 'View full map' : 'Show on globe';
    if (this.#visit.textContent !== label) {
      this.#visit.textContent = label;
      this.#visit.setAttribute('aria-label', label);
    }
  }

  #onMap(page: Reading) {
    return page.kind === 'index' ? this.#parts.atRecord(page) : page === this.#parts.current();
  }

  #go(): void {
    if (!this.#page) return;
    if (this.#onMap(this.#page)) return this.close();
    this.#parts.visit(this.#page);
    if (this.#compact()) this.close();
  }

  #turn(page?: Reading, map = this.#parts.snapshot()): void {
    if (page === this.#page) return;
    this.#history.push({
      reader: this.#reader,
      page: this.#page,
      map,
      top: this.#scroll.scrollTop,
      expanded: this.#scroll.querySelector('details')?.open ?? false,
      focus: [...this.#scroll.querySelectorAll('button')].findIndex(
        (node) => node === document.activeElement,
      ),
    });
    this.#display(page);
  }

  #return(): void {
    const place = this.#history.pop();
    if (!place) return;
    this.#parts.restore(place.map);
    this.#reader = place.reader;
    this.#display(place.page);
    const details = this.#scroll.querySelector('details');
    if (details) details.open = place.expanded;
    this.#scroll.querySelectorAll('button')[place.focus]?.focus({ preventScroll: true });
    this.#preview.hidden = true;
    this.#scroll.scrollTop = place.top;
  }

  #link(page: Note, text: string) {
    const link = control('link', text, () => this.#turn(page));
    const reveal = () => {
      this.#preview.textContent = page.place + '  ·  ' + page.date + '   ›';
      this.#preview.hidden = false;
    };
    const hide = () => (this.#preview.hidden = true);
    link.addEventListener('mouseenter', reveal);
    link.addEventListener('focus', reveal);
    link.addEventListener('mouseleave', hide);
    link.addEventListener('blur', hide);
    return link;
  }

  #display(page?: Reading): void {
    this.#page = page;
    this.#preview.hidden = true;
    this.#back.disabled = !this.#history.length;
    this.#contents.disabled = !page;
    this.#visit.hidden = !page;
    this.#folio.textContent = page && page.kind !== 'index' ? String(notes.indexOf(page) + 1) : '';
    const article = el('article', page ? 'fn-page' : 'fn-page fn-index');
    const title = el('h1', '', page?.kind === 'index' ? '' : (page?.title ?? 'Contents'));
    title.tabIndex = -1;
    this.#field = undefined;
    this.#resolve = undefined;
    if (page?.kind === 'index') {
      this.#resolve = recordPage(article, title, page);
    } else if (page?.kind === 'field' && this.#parts.field) {
      this.#field = new FieldLeaf(
        this.#parts.field,
        (reader) => {
          if (this.#reader === reader) return;
          this.#reader = reader;
          this.update();
          this.#paper?.turn();
        },
        title,
      );
      article.append(this.#field.element, this.#entry(page));
    } else if (page) {
      const art = illustration(page.id);
      art.classList.add('fn-art');
      const date = el('div', 'fn-caps fn-date', page.place + '  ·  ' + page.date);
      article.append(art, title, date, this.#entry(page));
    } else {
      article.append(title);
      const field = this.#parts.field && byId.get('ekofisk');
      if (field) {
        const entry = this.#link(field, 'Oil in the North Sea');
        const caption = el('span');
        caption.append(
          el('strong', '', 'Oil in the North Sea'),
          el('small', '', 'First oil at Ekofisk · 1971–74 · Three readers'),
        );
        entry.replaceChildren(bookIcon(), caption);
        article.append(entry);
      }
      for (const note of notes) {
        if (note === field) continue;
        if (!this.#parts.field && (note.kind === 'field' || note.kind === 'port')) continue;
        const link = this.#link(note, note.title);
        const caption = el('span');
        caption.append(
          el('strong', '', note.title),
          el('small', '', note.place + ' · ' + note.date),
        );
        link.replaceChildren(illustration(note.id), caption);
        article.append(link);
      }
      if (this.#parts.openShelf) {
        const study = control('link', 'Open the separate shelf study', this.#parts.openShelf);
        const caption = el('span');
        caption.append(
          el('strong', '', 'Norwegian shelf · 1971–2000'),
          el('small', '', 'Separate study · Return with Escape'),
        );
        study.replaceChildren(bookIcon(), caption);
        article.append(study);
      }
    }
    this.#scroll.replaceChildren(article);
    this.#scroll.scrollTop = 0;
    title.focus({ preventScroll: true });
    this.#paper?.turn();
    this.update();
  }

  #entry(note: Note): DocumentFragment {
    const entry = document.createDocumentFragment();
    const prose = el('div', 'fn-prose');
    for (const para of note.paras) {
      const p = el('p');
      for (const { text, target } of parts(para)) {
        const to = target && byId.get(target);
        p.append(to ? this.#link(to, text) : text);
      }
      prose.append(p);
    }
    entry.append(prose);
    if (note.backlinks.length) {
      const refs = el('div', 'fn-refs');
      refs.append(el('div', 'fn-caps', 'Mentioned in'));
      for (const { from, excerpt } of note.backlinks) {
        const source = byId.get(from);
        if (source) refs.append(this.#link(source, source.title), el('p', '', excerpt));
      }
      entry.append(refs);
    }
    const details = el('details');
    const list = el('ul');
    for (const { title, url } of note.sources) {
      const source = el('a', '', title + ' ↗');
      source.href = url;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      const li = el('li');
      li.append(source);
      list.append(li);
    }
    details.append(el('summary', '', 'Sources (' + note.sources.length + ')'), list);
    details.addEventListener('toggle', () => {
      if (
        details.open &&
        details.isConnected &&
        details.querySelector('summary') === document.activeElement
      )
        this.#scroll.scrollTop = this.#scroll.scrollHeight;
    });
    entry.append(details);
    return entry;
  }
}
