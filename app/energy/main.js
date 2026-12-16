/* global window, document, innerWidth, innerHeight, matchMedia, MutationObserver */
import { bootWalk } from '/src/walk/boot.ts';
import { stories } from '/src/story/catalog.ts';
import { withLocalData } from '/src/page/dataOrigin.ts';
import { readRelease } from '/src/page/readRelease.ts';
import { HISTORICAL } from '/src/story/dates.ts';
import { bookIcon } from '/src/notebook/notebook.ts';
import { showPrint } from '/src/notebook/shelfPage.ts';
import { loadJson } from '/src/ground/data.ts';
import { pages, themes, entry, eventNotes } from './guide.js';
import { library } from './leaves.js';
import { field } from './field.js';
import './leaf.css';
import './energy.css';
import './power.css';
import { widths, fieldEntry, scaleOf, toKm } from './lens.js';

const prelude = document.getElementById('prelude');
function el(tag, cls, text) {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function command(text, cls, action) {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
const small = matchMedia('(max-width: 800px), (max-height: 525px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const day = (y) => HISTORICAL.day({ year: y, month: 11, day: 1 });
const room = () => (innerWidth < 500 ? 0.7 : Math.max(1, innerWidth / innerHeight / 1.6));
const view = (lon, lat, km) => ({ lon, lat, viewKm: km * room(), heading: 0, tilt: 0 });
const destinations = {
  ekofisk: [3.21854, 56.54031, 23400, 1982],
  valhall: [3.39476, 56.27391, 148, 1982],
  statfjord: [1.88062, 61.27295, 50, 1982],
  suez: [32.8, 29.8, 6900, 1967],
  caracas: [-66.9, 10.5, 5700, 1949],
  japan: [139.78, 35.43, 4400, 1953],
  cape: [18.48, -34.36, 5800, 1965],
  north: [2.65, 55.6, 2100, 1977],
  brazil: [-52, -12, 6500, 1987],
  pacific: [-143, -10, 3100, 1968],
  gulf: [47.98, 29.37, 3800, 1973],
  mexico: [-99.14, 19.43, 4000, 1938],
};
const url = new URL(window.location.href);
const place = url.searchParams.get('at');
const start = [
  ...(Object.hasOwn(destinations, place) ? destinations[place] : destinations.ekofisk),
];
if (Object.hasOwn(widths, url.searchParams.get('zoom')))
  start[2] = widths[url.searchParams.get('zoom')];
const initial = !url.searchParams.has('plain');
async function boot() {
  const release = await readRelease();
  const catalog = release.oil
    ? loadJson(release.dataHost + '/' + release.oil.key, new AbortController().signal).catch(
        () => null,
      )
    : null;
  const app = await bootWalk(document.body, release, {
    story: 'explore',
    stories,
    lobby: false,
    onStory: (choice) => {
      if (!choice) window.location.replace(withLocalData('/', window.location));
    },
    view: { ...view(...start), viewKm: toKm(start[2]) },
  });
  const data = await catalog,
    rows = data?.countries || [];
  const clock = window.__worldTime,
    labels = window.__exploreLabels;
  labels.pin(null);
  window.__exploreEvents.focus(null);
  clock.seek(day(start[3]));
  clock.zoom((20 * 365.2425) / clock.state().spanDays);
  const year = () => HISTORICAL.civil(clock.state().day).year;
  const mode = document.querySelector('.wu-explore'),
    book = mode.querySelector('.fn-book'),
    tab = mode.querySelector('.fn-tab');
  const native = book.querySelector('.fn-reading'),
    scroll = native.querySelector('.fn-scroll');
  const dock = el('aside', 'ep-dock');
  dock.setAttribute('aria-label', 'Energy & Power journal');
  const pick = command('', 'ep-pick', () => carry(true));
  pick.append(bookIcon(), el('span', '', 'Energy & Power'), el('em', '', 'Pick up'));
  const cover = el('div', 'ep-cover'),
    slip = command('', 'ep-slip', () => {
      if (!lead) return contents();
      visit(lead.key, lead.bridge, lead.read);
    });
  const hook = el('span', 'ep-question'),
    where = el('small', 'ep-locale');
  slip.append(hook, where);
  const ribbon = el('div', 'ep-ribbon');
  const open = command('', 'ep-title', () => (current ? reopen() : contents()));
  open.append(bookIcon(), el('span', '', 'Energy & Power'));
  const index = command('Contents', 'ep-index', contents),
    put = command('Put away', 'ep-put', () => carry(false));
  ribbon.append(open, index, put);
  cover.append(slip, ribbon);
  dock.append(pick, cover);
  mode.append(dock);
  const paper = el('div', 'lf-journal ep-paper'),
    head = el('div', 'lf-head'),
    stage = el('div', 'lf-stage'),
    foot = el('div', 'lf-foot');
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'Energy & Power entry');
  const title = el('strong', 'ep-mast', 'Energy & Power');
  title.prepend(bookIcon());
  const close = command('×', 'lf-x', fold);
  close.setAttribute('aria-label', 'Fold journal');
  const list = command('Contents', 'lf-info', contents);
  head.append(list, title, close);
  const back = command('‹  Back', 'lf-back', restore);
  const locate = command('', 'lf-reset', () => {
    if (current) {
      remember();
      move(current);
      back.disabled = false;
      if (small.matches) fold();
    }
  });
  foot.append(back, locate, command('View map', 'lf-open-map', fold));
  paper.append(head, stage, foot);
  paper.hidden = true;
  book.append(paper);
  let active = false,
    reading = false,
    current = null,
    lead = null,
    bridge = null,
    listOpen = false,
    nativeLevel = null;
  const history = [];
  const fields = data?.fields || [];
  const ink = field(app, mode, book, rows, fields, visit, suggest);
  const resolve = (key) => {
    if (key.startsWith('well-')) return fieldEntry(key, fields);
    const p = entry(key, rows);
    if (key !== 'NOR-1982-GBR') return p;
    return {
      ...p,
      title: 'Two shores of the North Sea',
      start:
        'In 1972 Norway produced about 1.6 million tonnes of oil. Across the North Sea, Britain produced just 83,000 tonnes.',
      copy: 'Ten years later Britain was producing 100 million tonnes a year, about four times Norway’s 24.5 million. Now follow a barrel from Norway’s Ekofisk field to shore.',
      other: 'power',
      peerCue: 'Which coast gets the oil?',
      end: 'A second Norwegian field, Valhall, needed a way to shore. There was room in the pipe. Why did it take a government minister to get the two companies talking again?',
      comparison: ['Who goes first if the line fills up?', 'valhall'],
      refs: [...p.refs, library.route, library.val],
    };
  };
  function suggest(candidate, y) {
    lead = candidate;
    slip.dataset.key = lead?.key || '';
    const same =
      reading &&
      !book.hidden &&
      (lead?.key === current?.id ||
        (current?.kind === 'figure' &&
          (lead?.s === current.series || lead?.id === current.series.id) &&
          y === current.year));
    slip.hidden = same || (!book.hidden && !candidate);
    hook.textContent =
      lead?.cue ||
      (!data
        ? 'The oil estimates couldn’t be loaded. The written pages are here.'
        : y < 1932
          ? 'The oil figures begin in 1932. Earlier pages reach back to 1879.'
          : y > 2000
            ? 'The oil figures end in 2000.'
            : 'No entry in this part of the globe for this year.');
    where.textContent = lead
      ? (lead.bridge ? 'From this event · ' : '') + lead.tag + '  ↗'
      : 'Browse by question  ↗';
    slip.classList.toggle('is-quiet', !lead);
    open.title = current ? 'Resume ' + current.title : 'Browse the journal';
  }
  function carry(value) {
    const fromKeyboard = (value ? pick : put).matches(':focus-visible');
    active = value;
    mode.classList.toggle('ep-on', value);
    if (!value) {
      if (reading && !book.hidden) fold();
      show(false);
      lead = null;
      nativeLevel = null;
    }
    pick.hidden = value;
    cover.hidden = !value;
    ink.prepare(value);
    if (value) {
      slip.hidden = true;
      if (fromKeyboard) open.focus({ preventScroll: true });
    } else if (fromKeyboard) pick.focus({ preventScroll: true });
  }
  function show(yes) {
    reading = yes;
    paper.hidden = !yes;
    native.hidden = yes;
    book.classList.toggle('lf-reading', yes);
    if (yes) book.dataset.lens = 'energy';
    else delete book.dataset.lens;
    if (!book.hidden) window.dispatchEvent(new Event('resize'));
  }
  function fold() {
    native.querySelector('.fn-close').click();
  }
  function reopen() {
    if (book.hidden) tab.click();
    observe.takeRecords();
    nativeLevel = null;
    show(true);
    if (listOpen || !paper.querySelector('h1')) {
      listOpen = false;
      render();
    } else paper.querySelector('h1').focus({ preventScroll: true });
  }
  function remember() {
    history.push({
      current,
      bridge,
      listOpen,
      reading,
      nativeLevel,
      closed: book.hidden,
      view: { ...app.control.current },
      time: { ...clock.state() },
      top: stage.scrollTop,
      expanded: !!stage.querySelector('details')?.open,
      focus: [...paper.querySelectorAll('button,summary')].indexOf(document.activeElement),
    });
  }
  function restore() {
    const state = history.pop();
    if (!state) return;
    current = state.current;
    nativeLevel = state.nativeLevel;
    bridge = state.bridge;
    listOpen = state.listOpen;
    app.control.go(state.view, true);
    clock.seek(state.time.day);
    clock.zoom(state.time.spanDays / clock.state().spanDays);
    if (state.closed && !book.hidden) fold();
    if (!state.closed && book.hidden) tab.click();
    observe.takeRecords();
    show(state.reading);
    if (state.reading) {
      render();
      const details = stage.querySelector('details');
      if (details) details.open = state.expanded;
      paper.querySelectorAll('button,summary')[state.focus]?.focus({ preventScroll: true });
      stage.scrollTop = state.top;
    } else if (!state.closed) scroll.focus({ preventScroll: true });
    if (state.closed) open.focus({ preventScroll: true });
    ink.reset();
  }
  function move(p) {
    const dest = p.detail
      ? p.view === 'usa'
        ? view(-76.9, 40.88, 1060)
        : view(2.65, 55.6, 1815)
      : view(...p.at, p.km);
    if (p.kind === 'field') dest.viewKm = toKm(p.km);
    app.control.go(dest, still.matches);
    if (year() !== p.year) clock.seek(day(p.year));
  }
  function visit(key, origin = null, readHere = false) {
    const p = resolve(key);
    if (!active || !p) return;
    remember();
    if (book.hidden) tab.click();
    observe.takeRecords();
    nativeLevel = null;
    current = p;
    bridge = origin;
    listOpen = false;
    show(true);
    if (!readHere) move(p);
    render();
  }
  function contents() {
    if (!active) carry(true);
    if (listOpen && reading && !book.hidden) return;
    remember();
    if (book.hidden) tab.click();
    observe.takeRecords();
    nativeLevel = null;
    listOpen = true;
    show(true);
    render();
  }
  function note(cue, key, label) {
    const target = resolve(key);
    const b = command('', 'lf-gloss', () => visit(key));
    b.dataset.to = key;
    b.append(el('span', 'lf-cue', cue), el('span', 'lf-where', (label || target.tag) + ' ↗'));
    if (target.detail) {
      for (const e of ['focus', 'mouseenter']) b.addEventListener(e, () => ink.preview(key));
      for (const e of ['blur', 'mouseleave']) b.addEventListener(e, () => ink.preview(null));
    }
    return b;
  }
  function booklist(article) {
    article.append(
      el('div', 'lf-kicker', 'Oil  ·  1879 to 2000'),
      el('h1', 'lf-title', 'Where does power change hands?'),
    );
    const intro = el(
      'p',
      'lf-copy',
      'Turn the globe with the book folded. A drop marks oil production. Zoom in from national estimates to trade routes and working fields. The scale at the foot of the globe tells you what is measured.',
    );
    article.append(intro);
    if (current) article.append(command('Resume   ·   ' + current.title, 'ep-resume', reopen));
    for (const [q, keys] of themes) {
      const group = el('section', 'ep-group');
      group.append(el('h2', '', q));
      for (const key of keys) {
        const p = pages[key];
        const b = command('', 'ep-stop', () => visit(key));
        b.dataset.to = key;
        b.append(el('span', '', p.name + ' · ' + p.year), el('em', '', p.title + '  ↗'));
        group.append(b);
      }
      article.append(group);
    }
  }
  function render() {
    ink.preview(null);
    const a = el('article', 'lf-leaf');
    paper.dataset.entry = listOpen ? 'contents' : current.id;
    list.disabled = listOpen;
    back.disabled = !history.length;
    locate.hidden = listOpen;
    if (listOpen) booklist(a);
    else {
      const p = current,
        refs = [...p.refs];
      locate.textContent = '⌖  ' + p.tag;
      locate.title = 'Locate this entry on the globe';
      a.append(
        el(
          'div',
          'lf-kicker',
          (p.id === 'c3' ? 'Suez Canal, Egypt' : p.place) + '   ·   ' + p.date,
        ),
        el('h1', 'lf-title', p.title),
      );
      const row = (copy, margin, first = false) => {
        const r = el('div', 'lf-row' + (first ? ' lf-start' : ''));
        r.append(el('p', 'lf-copy', copy));
        if (margin) r.append(margin);
        else r.classList.add('ep-wide');
        a.append(r);
      };
      if (bridge) {
        const n = eventNotes[bridge];
        a.append(el('p', 'ep-from', n.place + '   ·   ' + n.answer));
        refs.push(...n.refs);
      }
      if (p.kind === 'field') {
        row(p.start, p.compare ? note(...p.compare) : null, true);
        row(p.copy, p.next ? note(...p.next) : null);
        if (p.end) a.append(el('p', 'lf-last', p.end));
      } else if (p.detail) {
        let print = null;
        if (p.view === 'sea') {
          print = el('div', 'ns-print lf-print');
          showPrint(print, 'energy');
        }
        row(p.start, print, true);
        for (const [copy, cue, key, tag] of p.rows) row(copy, note(cue, key, tag));
        if (p.end) a.append(el('p', 'lf-last', p.end));
      } else if (p.kind === 'figure') {
        row(p.start, p.earlier ? note('Wind back ten years.', p.earlier) : null, true);
        if (p.copy) row(p.copy, note(p.peerCue, p.other));
        row(
          p.end,
          note(p.comparison[0], p.comparison[1], 'Compare · ' + pages[p.comparison[1]].tag),
        );
      } else {
        const sentences = p.start.split(/(?<=[.!?]) (?=[A-ZÀ-Ž“])/);
        const cut = Math.max(1, Math.round(sentences.length / 2));
        const links = [...p.links];
        if (links.length < 2 && p.back) links.push([pages[p.back].cue, p.back]);
        if (p.id === 'c3') {
          links[0] = ['What limits a ship that goes round Africa?', 'c4'];
          links[1] = ['The canal is open. Why go round the Cape?', 'c2'];
        }
        const gloss = ([question, key]) => note(question, key);
        row(sentences.slice(0, cut).join(' '), links[0] ? gloss(links[0]) : null, true);
        row(sentences.slice(cut).join(' '), links[1] ? gloss(links[1]) : null);
        a.append(el('p', 'lf-last', p.end));
      }
      const sources = el('details', 'lf-sources'),
        ul = el('ul', '');
      const text =
        p.kind === 'field'
          ? 'The Norwegian Offshore Directorate reports annual net oil by field in standard cubic metres. Each drop represents a producing field. A cast represents a documented structure and is enlarged for legibility.'
          : p.kind === 'figure'
            ? 'Annual estimates in metric tonnes, 1932–2000 here. Drops stand for reporting areas. Their positions are approximate. Pairs compare recorded output alone.'
            : p.detail
              ? 'Lines join documented terminals schematically. The Pennsylvania comparison is editorial.'
              : 'The book marks a place to open a dated account. Locations are approximate. A comparison between places implies no journey.';
      sources.append(el('summary', '', 'Sources & map'), el('p', 'lf-source-copy', text));
      for (const [label, href] of new Map(refs.map((v) => [v[1], v])).values()) {
        const li = el('li', ''),
          link = el('a', '', label + ' ↗');
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        li.append(link);
        ul.append(li);
      }
      sources.append(ul);
      a.append(sources);
    }
    stage.replaceChildren(a);
    stage.scrollTop = 0;
    const heading = a.querySelector('h1');
    heading.tabIndex = -1;
    if (!book.hidden) heading.focus({ preventScroll: true });
  }
  // Keep native records available. The normal Back restores its globe bookmark.
  let goingBack = false;
  native.querySelector('.fn-back').addEventListener(
    'click',
    () => {
      goingBack = true;
    },
    true,
  );
  const observe = new MutationObserver((records) => {
    if (!active) return;
    if (records.some((r) => r.target === scroll) && !book.hidden) {
      if (reading) {
        nativeLevel = 1;
        show(false);
      } else if (nativeLevel) {
        nativeLevel += goingBack ? -1 : 1;
        if (!nativeLevel) {
          show(true);
          paper.querySelector('h1')?.focus({ preventScroll: true });
        }
      }
    }
    goingBack = false;
    if (!book.hidden && reading && native.contains(document.activeElement))
      paper.querySelector('h1')?.focus({ preventScroll: true });
  });
  observe.observe(scroll, { childList: true });
  observe.observe(book, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener(
    'keydown',
    (e) => {
      if (active && !reading && !book.hidden && nativeLevel && e.altKey && e.key === 'ArrowLeft')
        goingBack = true;
      if (
        active &&
        reading &&
        !book.hidden &&
        e.altKey &&
        e.key === 'ArrowLeft' &&
        history.length
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        restore();
      }
    },
    true,
  );
  carry(initial);
  if (import.meta.env.DEV && url.searchParams.has('check'))
    window.energyCheck = {
      center: (lon, lat, km) => app.control.go(view(lon, lat, km), true),
      limits: () => [
        app.control.minKmAt(app.control.current),
        app.control.maxKm,
        scaleOf(app.control.current.viewKm),
      ],
      current: () => ({ ...app.control.current }),
    };
  let frames = 0;
  const draw = app.museum.render.bind(app.museum);
  app.museum.render = (camera) => {
    if (active && !mode.inert && mode.isConnected) ink.paint(camera, year(), draw);
    else draw(camera);
    if (!mode.isConnected || mode.inert) return;
    if (active)
      ink.draw(
        camera,
        year(),
        current,
        reading && !book.hidden && !listOpen,
        dock,
        clock.state().spanDays / 365.2425,
        labels.pinned(),
      );
    if (++frames === 8) prelude.remove();
  };
}
boot().catch((err) => {
  console.error(err);
  prelude.querySelector('span').textContent = 'The globe couldn’t open.';
  const retry = el('a', '', 'Try again');
  retry.href = window.location.href;
  const home = el('a', '', 'Return to Wander');
  home.href = withLocalData('/', window.location);
  prelude.append(retry, home);
});
