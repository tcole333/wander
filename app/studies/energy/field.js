/* global document, innerWidth, innerHeight, window */
import { Matrix4, Vector3 } from 'three';
import { dirOf, arcKm } from '/src/story/effects/geo.ts';
import { oilAmount, output } from '/src/ground/oil.ts';
import { bookIcon } from '/src/notebook/notebook.ts';
import { mapInk } from '../../energy/map.js';
import { anchors, pages, eventNotes, figure } from '../../energy/guide.js';

// The hand in the margin names a place's part in an account once it is open.
const roles = {
  a1: { Ostend: 'Agreement', Kuwait: 'Outside the line' },
  a2: { Bahrain: 'Davies looks across', Dhahran: 'Hills in sight' },
  b2: { 'Le Havre': 'Contested cargo', Mexico: 'Expropriation' },
  b4: { 'Tokyo Bay': 'Delivery', 'Sunda Strait': 'Passage', Abadan: 'Loading port' },
  c2: {
    'Kharg Island': 'Loading port',
    'Suez Canal': 'Too deep to pass',
    'Cape of Good Hope': 'Loaded passage',
    Europoort: 'Arrival',
  },
  c3: { 'Suez Canal': 'Closed in June' },
  c4: { Europoort: '53 feet of draught' },
  d1: { Caracas: 'Laws in translation' },
  d2: { Cairo: 'Private dinner' },
  d3: { Baghdad: 'Founding agreement', Venezuela: 'Atlantic signatory' },
  d4: { 'Kuwait City': 'Two decisions', Iran: 'Price decision' },
  e1: { Netherlands: 'Car-free Sunday' },
  f1: { Cornwall: 'Grounding', Kuwait: 'Cargo origin' },
};
const eye = new Vector3(),
  clip = new Matrix4(),
  vertex = new Vector3();
function cast(v) {
  if (v.dot(eye) < 1 + 0.015 * eye.distanceTo(v)) return;
  const z = vertex.copy(v).applyMatrix4(clip);
  if (z.z > 1.02 || z.z < -1.01) return;
  return { x: (innerWidth * (1 + z.x)) / 2, y: (innerHeight * (1 - z.y)) / 2 };
}
const inside = (p, w, h) => p && p.x > 20 && p.x < w - 20 && p.y > 83 && p.y < h - 133;
const near = (p, q, dx, dy) => Math.abs(p.x - q.x) < dx && Math.abs(p.y - q.y) < dy;
export function field(app, mode, book, rows, visit, suggest) {
  const layer = document.createElement('div');
  layer.className = 'ep-map';
  layer.hidden = true;
  mode.prepend(layer);
  const detail = mapInk(app, mode, book, visit);
  const here = anchors.map((p) => ({ ...p, pt: dirOf(p.at) }));
  const stats = rows.map((p) => ({ s: p, pt: dirOf(p.at) }));
  const markers = new Map();
  let signature = '',
    last = '',
    scene = '',
    live = false,
    lastCandidate = '',
    since = 0;
  function create(id, kind) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ep-marker ep-' + kind;
    b.dataset.anchor = id;
    const bead = document.createElement('i');
    if (kind === 'page') bead.append(bookIcon());
    const label = document.createElement('span');
    b.append(bead, label);
    b.addEventListener('click', () => visit(b.dataset.key, null, b.dataset.read === 'yes'));
    markers.set(id, b);
    layer.append(b);
    return b;
  }
  function reset() {
    signature = '';
    last = '';
    lastCandidate = '';
    scene = '';
    layer.replaceChildren();
    markers.clear();
    detail.activate(false);
  }
  function prepare(active) {
    live = active;
    reset();
    layer.hidden = !active;
  }
  function draw(camera, y, passage, reading, dock, watch, pin) {
    if (!live) return;
    const v = app.control.current,
      center = [v.lon, v.lat],
      w = innerWidth,
      h = innerHeight;
    const sig = [
      w,
      h,
      v.lon,
      v.lat,
      v.viewKm,
      v.heading,
      v.tilt,
      Math.round(watch),
      camera.projectionMatrix.elements[8],
      book.hidden,
      y,
      passage?.id,
      reading,
      pin,
      pin && window.__exploreEvents.settled(),
    ].join('|');
    if (sig === signature && lastCandidate === last) return;
    signature = sig;
    const narrow = w <= 800 || h <= 525;
    const edge = book.hidden || narrow ? w : book.getBoundingClientRect().left;
    const globe = app.museum.globeMount;
    globe.worldToLocal(camera.getWorldPosition(eye));
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(globe.matrixWorld);
    const inSea =
      y >= 1971 &&
      y <= 1985 &&
      v.viewKm < 3950 &&
      arcKm(center, [3.21854, 56.54]) < v.viewKm * 0.24 + 60;
    const inPenn =
      y === 1879 && v.viewKm < 3000 && arcKm(center, [-76.9, 40.88]) < v.viewKm * 0.24 + 60;
    const automatic = inSea
      ? pages[y >= 1982 ? 'valhall' : y >= 1977 ? 'power' : 'bargain']
      : inPenn
        ? pages.tide
        : null;
    const scenePage =
      passage?.detail && arcKm(center, passage.at) < v.viewKm * 0.28 + 120 ? passage : automatic;
    const own =
      scenePage?.detail &&
      ((scenePage.view === 'usa' && y === 1879) ||
        (scenePage.view === 'sea' && y >= 1971 && y <= 1985));
    const ink = !!(own && v.viewKm < 4600);
    const layerId = ink ? scenePage.id + y : '';
    if (layerId !== scene) {
      scene = layerId;
      detail.activate(ink);
      if (ink) detail.show(scenePage.id, 'energy', y);
    }
    if (ink) detail.draw(camera, book.hidden);
    layer.hidden = ink || (!book.hidden && narrow);
    const plotted = [];
    const period = Math.min(12, Math.max(4, Math.round(watch / 2)));
    for (const a of here) {
      const age = Math.abs(y - a.year);
      if (age > period) continue;
      const xy = cast(a.pt);
      if (!inside(xy, edge, h)) continue;
      const distance = arcKm(center, a.at) / v.viewKm;
      const score =
        distance + age * 0.044 + (a.echo ? 0.028 : 0) - (last.startsWith(a.id + '/') ? 0.027 : 0);
      plotted.push({
        ...a,
        ...xy,
        score,
        age,
        kind: 'page',
        print: a.name,
        read: y === a.year && !a.detail,
        caption:
          passage?.id === a.key && y === a.year
            ? roles[a.key]?.[a.name] || String(a.year)
            : String(a.year),
      });
    }
    plotted.sort((a, b) => a.score - b.score);
    const countries = [];
    if (y >= 1932 && y <= 2000)
      for (const { s, pt } of stats) {
        const value = output(s, y);
        if (!value) continue;
        const xy = cast(pt);
        if (!inside(xy, edge, h)) continue;
        const focus = passage?.series === s || passage?.peer === s;
        const distance = arcKm(center, s.at) / v.viewKm;
        countries.push({
          s,
          ...xy,
          id: s.id,
          key: s.id + '-' + y,
          kind: 'total',
          value,
          focus,
          year: y,
          name: s.name,
          score: distance - (last.startsWith(s.id + '/') ? 0.023 : 0),
          print: s.name,
          caption: oilAmount(value, 'countries', true),
        });
      }
    countries.sort((a, b) => a.score - b.score);
    const first = plotted[0],
      total = countries[0];
    let choice =
      first && first.score < 0.49 && (!total || first.score < total.score + 0.305) ? first : total;
    if (!choice && first && first.score < 0.56) choice = first;
    if (
      pin &&
      eventNotes[pin] &&
      window.__exploreEvents
        .placed()
        .some((m) => m.id.split('/')[0] === pin && m.alpha > 0.25 && inside(m, edge, h))
    )
      choice = { ...eventNotes[pin], id: pin, bridge: pin };
    const key = choice?.id || 'quiet';
    const stamp = key + '/' + y + '/' + (passage?.id || '') + '/' + reading;
    if (stamp !== lastCandidate) {
      lastCandidate = stamp;
      since = performance.now();
    }
    if (stamp !== last && (!last || performance.now() - since > 180 || choice?.bridge)) {
      last = stamp;
      if (choice?.s) {
        const f = figure(rows, choice.s, y);
        suggest({ ...choice, cue: f.cue, tag: f.tag, read: true }, y);
      } else if (choice) {
        suggest(
          {
            ...choice,
            tag: choice.echo ? choice.name + ' · ' + choice.year : pages[choice.key].tag,
          },
          y,
        );
      } else suggest(null, y);
    }
    if (layer.hidden) return;
    // Leave the event seals under the pointer free. Set the book marker beside
    // a seal when necessary, so opening the journal can't cover a normal event.
    const taken = [],
      used = new Set();
    const reserved = dock.getBoundingClientRect();
    const seals = window.__exploreEvents.placed().filter((m) => m.alpha > 0.3);
    function plot(p, strong, label) {
      if (!p || used.has(p.id) || taken.some((q) => near(q, p, 45, 39))) return false;
      if (p.x < reserved.right + 12 && p.y > reserved.top - 18) return false;
      if (p.x < 325 && p.y < 126) return false;
      const b = markers.get(p.id) || create(p.id, p.kind);
      const isPage = p.kind === 'page';
      const caption = p.print + ' · ' + p.caption;
      const text = isPage ? p.cue : caption + ' of oil in ' + y;
      b.dataset.key = p.key;
      b.dataset.read = !isPage || p.read ? 'yes' : 'no';
      b.setAttribute('aria-label', isPage ? caption + '. ' + text : text);
      b.title = text;
      b.classList.toggle('ep-focus', !!strong);
      b.classList.toggle('ep-comparison', !!p.focus);
      b.hidden = false;
      const target = { x: p.x, y: p.y };
      const collides = (q) => seals.some((m) => near(m, q, 20, 20));
      if (collides(target)) {
        const alt = [-29, 29, -45, 45]
          .map((i) => ({ ...target, y: p.y + i }))
          .find(
            (q) => inside(q, edge, h) && !collides(q) && !taken.some((r) => near(q, r, 32, 34)),
          );
        if (!alt) {
          b.hidden = true;
          return false;
        }
        target.y = alt.y;
      }
      b.style.transform = 'translate3d(' + target.x + 'px,' + target.y + 'px,0)';
      const tag = b.lastChild;
      if (tag.dataset.text !== caption) {
        tag.dataset.text = caption;
        tag.replaceChildren(document.createTextNode(p.print));
        const date = document.createElement('small');
        date.textContent = p.caption;
        tag.append(date);
      }
      const len = Math.max(53, Math.max(p.print.length, p.caption.length) * 4.5 + 11);
      const face = [-1, 1].find((sign) => {
        const q = { x: target.x, y: target.y + sign * 46 };
        return (
          q.x > len + 8 &&
          q.x < edge - len - 8 &&
          q.y > 87 &&
          q.y < h - 145 &&
          !(q.x < 330 + len && q.y < 124) &&
          !(q.x < reserved.right + len && q.y > reserved.top - 22) &&
          !taken.some(
            (t) => near(t, q, len + 19, 42) || (t.label && near(t.label, q, len + t.len + 8, 50)),
          )
        );
      });
      const show = !!(label && face);
      if (show) {
        target.label = { x: target.x, y: target.y + face * 46 };
        target.len = len;
      }
      b.dataset.side = face === 1 ? 'below' : 'above';
      b.classList.toggle('ep-named', show);
      taken.push(target);
      used.add(p.id);
      return true;
    }
    const main = plotted.find((p) => p.key === passage?.id && p.year === y);
    plot(main, true, true);
    if (main && roles[passage.id])
      for (const p of plotted)
        if (p.key === passage.id && p.year === y && p.id !== main.id) plot(p, false, true);
    for (const p of countries.filter((p) => p.focus)) plot(p, true, true);
    if (choice && !choice.bridge) plot(choice, true, true);
    const limit =
      main && reading && choice?.key === main.key && roles[main.key]
        ? taken.length
        : narrow
          ? 3
          : book.hidden
            ? 7
            : 4;
    let written = 0;
    for (const p of plotted) {
      if (
        written >= 2 ||
        taken.length >= limit ||
        p.age > (p.key === choice?.key ? 0 : 4) ||
        p.score > 0.53
      )
        continue;
      if (p.key === choice?.key || p.key === main?.key) continue;
      if (plot(p, false, p.age === 0 && written === 0)) written++;
    }
    for (const p of countries) {
      if (taken.length >= limit) break;
      if (taken.some((q) => q.label && near(q.label, p, q.len + 17, 44))) continue;
      plot(p, false, taken.length < (narrow ? 2 : book.hidden ? 4 : 3));
    }
    for (const [id, b] of markers) if (!used.has(id)) b.hidden = true;
  }
  return { prepare, draw, preview: detail.preview, reset };
}
