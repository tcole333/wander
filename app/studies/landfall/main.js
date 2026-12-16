/* global window, document, MutationObserver, innerWidth, innerHeight, matchMedia */
import { bootWalk } from '/src/walk/boot.ts';
import { stories } from '/src/story/catalog.ts';
import { DATA_SERVERS } from '/src/page/dataOrigin.ts';
import { HISTORICAL } from '/src/story/dates.ts';
import { readerTabs, showPrint } from '/src/notebook/shelfPage.ts';
import { bookIcon } from '/src/notebook/notebook.ts';
import { chapters, home, library, titles } from '../../energy/leaves.js';
import { mapInk } from '../../energy/map.js';
import '../../energy/leaf.css';

// Local study. The clock, camera, lamp, binding, event selection and geography
// are normal Explore. This inserts an alternative opening into its Contents.
const prelude = document.getElementById('prelude');
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
};
function button(label, cls, action) {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
const compact = matchMedia('(max-width: 800px), (max-height: 525px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
function frame(id) {
  const [lon, lat, km] = {
    sea: [2.65, 55.6, 1815],
    north: [3.4, 57.22, 2520],
    usa: [-76.9, 40.88, 1060],
  }[id];
  const room = compact.matches
    ? innerWidth < 500
      ? 0.84
      : 1
    : Math.max(1, innerWidth / innerHeight / 1.57);
  return { lon, lat, tilt: 0, heading: 0, viewKm: km * room };
}
const local = {
  depth: ['coast', 1977],
  south: ['cross', 1985],
  clearance: ['tow', 1973],
  before: ['concrete', 1974],
};
const dayOf = (y) => HISTORICAL.day({ year: y, month: 11, day: 1 });
const yearOf = (day) => HISTORICAL.civil(day).year;
const anchor = (id) => local[id]?.[0] || id;
const yearFor = (id) => local[id]?.[1] || chapters[id].year;

async function boot() {
  const release = await fetch(DATA_SERVERS.global + '/release.json').then((r) => {
    if (!r.ok) throw Error(r.statusText);
    return r.json();
  });
  const app = await bootWalk(document.body, release, {
    story: 'explore',
    stories,
    lobby: false,
    view: frame('sea'),
  });
  const clock = window.__worldTime;
  const labels = window.__exploreLabels;
  labels.pin(null);
  window.__exploreEvents.focus(null);
  clock.seek(dayOf(1977));
  clock.zoom((20 * 365.2425) / clock.state().spanDays);
  const mode = document.querySelector('.wu-explore');
  const book = mode.querySelector('.fn-book');
  const bookTab = mode.querySelector('.fn-tab');
  const original = book.querySelector('.fn-reading');
  const scroll = original.querySelector('.fn-scroll');
  const journal = el('div', 'lf-journal');
  const head = el('div', 'lf-head');
  const stage = el('div', 'lf-stage');
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'Journal entry');
  const foot = el('div', 'lf-foot');
  const fwd = button('View map', 'lf-open-map', fold);
  function fold() {
    folded = true;
    original.querySelector('.fn-close').click();
  }
  const back = button('‹  Back', 'lf-back', goBack);
  const reset = button('Locate', 'lf-reset', () => {
    remember();
    locate(key);
    render();
  });
  const info = button('Contents', 'lf-info', () => {
    original.hidden = false;
    inside = false;
    sync();
    scroll.focus();
  });
  const close = button('×', 'lf-x', () => {
    folded = false;
    original.querySelector('.fn-close').click();
  });
  close.setAttribute('aria-label', 'Close journal');
  const nav = readerTabs(choose);
  nav.querySelector('[data-book="energy"]').lastChild.nodeValue = 'Energy & Power';
  head.append(info, nav, close);
  foot.append(back, reset, fwd);
  journal.append(head, stage, foot);
  journal.hidden = true;
  book.append(journal);

  const history = [];
  let key = 'power',
    inside = true,
    active = false,
    preview = null,
    lastY = null,
    folded = false;
  let mainFocus;
  const date = () => yearOf(clock.state().day);
  const ink = mapInk(app, mode, book, jump);
  function keep() {
    return {
      key,
      view: { ...app.control.current },
      time: clock.state(),
      top: stage.scrollTop,
      details: stage.querySelector('details')?.open || false,
      focus: [...journal.querySelectorAll('button,summary')].indexOf(document.activeElement),
    };
  }
  function remember() {
    history.push(keep());
  }
  function locate(to) {
    const dest = frame(chapters[anchor(to)].view);
    const current = app.control.current;
    if (
      Math.abs(current.lon - dest.lon) + Math.abs(current.lat - dest.lat) > 0.01 ||
      Math.abs(current.viewKm - dest.viewKm) > 1
    )
      app.control.go(dest, still.matches);
    clock.seek(dayOf(yearFor(to)));
    const visible = clock.state().spanDays;
    if (visible < 365 || visible > 365.2425 * 30) clock.zoom((365.2425 * 20) / visible);
  }
  function goBack() {
    const place = history.pop();
    if (!place) return;
    key = place.key;
    app.control.go(place.view, true);
    clock.seek(place.time.day);
    clock.zoom(place.time.spanDays / clock.state().spanDays);
    render();
    stage.querySelector('details').open = place.details;
    journal.querySelectorAll('button,summary')[place.focus]?.focus({ preventScroll: true });
    stage.scrollTop = place.top;
  }
  function choose(next) {
    const article = chapters[anchor(key)];
    if (next === article.reader) return;
    remember();
    const us = article.view === 'usa';
    key = us
      ? { energy: 'tide', materials: 'pennIron', geography: 'pennCoast' }[next]
      : next === 'geography' && date() >= 1985 && article.view === 'north'
        ? 'cross'
        : home[next];
    render();
    nav.querySelector('[data-book="' + next + '"]').focus({ preventScroll: true });
  }
  function jump(to) {
    if (!inside) return;
    if (book.hidden) bookTab.click();
    if (!active) return;
    if (key !== to || date() !== yearFor(to)) remember();
    key = to;
    locate(to);
    render();
    if (compact.matches) fold();
  }
  function bind(b, id) {
    const choose = () => {
      preview = id;
      ink.preview(id);
    };
    const clear = () => {
      if (preview === id) {
        preview = null;
        ink.preview(null);
      }
    };
    b.addEventListener('mouseenter', choose);
    b.addEventListener('focus', choose);
    b.addEventListener('mouseleave', clear);
    b.addEventListener('blur', clear);
  }
  function margin(cue, to, label) {
    const b = button('', 'lf-gloss', () => jump(to));
    b.dataset.to = to;
    b.append(el('span', 'lf-cue', cue), el('span', 'lf-where', label + ' ↗'));
    bind(b, to);
    return b;
  }
  function updateYear() {
    const year = date();
    if (lastY === year) return;
    lastY = year;
    const article = chapters[anchor(key)];
    reset.textContent =
      date() === yearFor(key)
        ? '⌖  ' + article.where + '  ·  ' + yearFor(key)
        : '↶  ' + article.where + '  ·  ' + yearFor(key);
    reset.title = 'Return the globe to this entry';
    reset.setAttribute('aria-label', 'Locate ' + article.where + ' in ' + yearFor(key));
    ink.show(key, article.reader, year);
  }
  function render() {
    preview = null;
    ink.preview(null);
    const current = anchor(key);
    const c = chapters[current];
    book.dataset.lens = c.reader;
    journal.dataset.entry = key;
    for (const tab of nav.querySelectorAll('button'))
      tab.setAttribute('aria-pressed', String(tab.dataset.book === c.reader));
    const article = el('article', 'lf-leaf');
    const art = el('div', 'ns-print lf-print');
    if (c.view !== 'usa') showPrint(art, c.reader);
    const eyebrow = el('div', 'lf-kicker', c.where + '   ·   ' + c.date);
    const title = el('h1', 'lf-title', c.title);
    title.tabIndex = -1;
    article.append(eyebrow, title);
    const opening = el('div', 'lf-row lf-start');
    const intro = el('p', 'lf-copy', c.start);
    if (c.view === 'usa') {
      art.append(el('span', 'lf-script', 'Pennsylvania'), el('small', '', 'Oil country  ⋄  1879'));
    }
    opening.append(intro, art);
    article.append(opening);
    for (const [copy, gloss, to, tag] of c.rows) {
      const row = el('div', 'lf-row');
      const note = margin(gloss, to, tag);
      row.append(el('p', 'lf-copy', copy), note);
      article.append(row);
    }
    if (c.end) article.append(el('p', 'lf-last', c.end));
    const sources = el('details', 'lf-sources');
    const list = el('ul', '');
    const summary = el('summary', '', 'Sources & map');
    const explanation = el(
      'p',
      'lf-source-copy',
      'Lines join documented places schematically. They omit bends and intermediate stops. The globe shows the year-end arrangement. Each page keeps its printed date.',
    );
    if (['power', 'tide', 'rail'].includes(current))
      explanation.textContent +=
        ' The Pennsylvania example is an editorial comparison. The museum connects Johnsen’s strategy to his interest in Rockefeller. It does not name Tidewater as a case he studied.';
    for (const src of c.sources) {
      const [title, url] = library[src];
      const link = el('a', '', title + ' ↗');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const item = el('li', '');
      item.append(link);
      list.append(item);
    }
    sources.append(summary, explanation, list);
    sources.addEventListener('toggle', () => {
      if (sources.open && sources.isConnected) summary.scrollIntoView({ block: 'nearest' });
    });
    article.append(sources);
    stage.replaceChildren(article);
    stage.scrollTop = 0;
    back.disabled = !history.length;
    mainFocus = title;
    if (!book.hidden) title.focus({ preventScroll: true });
    lastY = null;
    updateYear();
  }
  function sync() {
    const catalogue = scroll.querySelector('.fn-index');
    if (catalogue && !catalogue.querySelector('.lf-catalogue')) {
      const entry = button('', 'fn-link lf-catalogue', () => {
        inside = true;
        sync();
        mainFocus.focus({ preventScroll: true });
      });
      const caption = el('span', '');
      caption.append(
        el('strong', '', 'Who owns the way out?'),
        el('small', '', 'Energy & Power  ·  North Sea  ·  Journal study'),
      );
      entry.append(bookIcon(), caption);
      catalogue.querySelector('h1').after(entry);
    }
    if (!book.hidden) folded = false;
    const state = !!(inside && catalogue && book.isConnected && (!book.hidden || folded));
    mode.classList.toggle('lf-using', state);
    bookTab.lastChild.nodeValue =
      state && book.hidden ? titles[chapters[anchor(key)].reader] : 'Field notes';
    if (active !== state) {
      active = state;
      original.hidden = state;
      journal.hidden = !state;
      book.classList.toggle('lf-reading', state);
      ink.activate(state);
      if (active) {
        if (!mainFocus) render();
        else {
          lastY = null;
          updateYear();
        }
      }
      window.dispatchEvent(new Event('resize'));
    }
    if (
      state &&
      !book.hidden &&
      (original.contains(document.activeElement) || document.activeElement === document.body)
    )
      mainFocus?.focus({ preventScroll: true });
  }
  const observe = new MutationObserver(sync);
  observe.observe(scroll, { childList: true });
  observe.observe(book, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener(
    'keydown',
    (e) => {
      if (!active || book.hidden || e.defaultPrevented) return;
      if (e.altKey && e.key === 'ArrowLeft' && history.length) {
        e.stopImmediatePropagation();
        e.preventDefault();
        goBack();
      }
    },
    true,
  );
  bookTab.click();
  sync();
  let frames = 0;
  const after = app.museum.render.bind(app.museum);
  app.museum.render = (camera) => {
    // A lower contrast on the ordinary seals leaves Explore's hit targets intact.
    if (active && ink.emphasis() && mode.isConnected && !mode.inert) app.look.marks.strength = 0.75;
    after(camera);
    if (!mode.isConnected || mode.inert) {
      ink.pause();
      return;
    }
    if (active) {
      updateYear();
      ink.draw(camera, book.hidden);
    }
    if (++frames === 10) prelude.remove();
  };
}
boot().catch((e) => {
  console.error(e);
  prelude.querySelector('span').textContent =
    'This study needs Wander’s local globe and global data preview.';
});
