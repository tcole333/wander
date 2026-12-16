/* global document, innerWidth, innerHeight, matchMedia, window */
import { FrameContext } from '/src/scene/frameContext.ts';
import { climateUniformsOf } from '/src/look/climateHook.ts';
import { dirOf } from '/src/story/effects/geo.ts';
import { output, oilAmount } from '/src/ground/oil.ts';
import { structureFor } from '/src/ground/shelf.ts';
import { shelfModel, placeJacket } from '/src/ground/shelfModels.ts';
import { library } from '../landfall/leaves.js';
import { eventNotes } from '../energy/guide.js';

export const widths = { world: 23400, region: 5600, routes: 2200, fields: 188, site: 60 };
const scales = Object.keys(widths),
  edges = [10900, 3360, 580, 84];
const factor = () => Math.max(0.29, Math.min(1.28, innerWidth / innerHeight / 1.6));
export const toKm = (k) =>
  k * Math.max(k <= 100 ? 1 : k <= 580 ? 0.8 : k <= 3360 ? 0.6 : k <= 7500 ? 0.44 : 0.29, factor());
export function scaleOf(km, last) {
  const width = km;
  let i = scales.indexOf(last);
  if (i < 0) return scales[edges.filter((t) => width < toKm(t)).length];
  while (i < 4 && width < toKm(edges[i]) * 0.94) i++;
  while (i > 0 && width > toKm(edges[i - 1]) * 1.06) i--;
  return scales[i];
}
export const fieldKey = (s, y) => 'well-' + s.id + '-' + y;
export function fieldEntry(key, fields) {
  const [, id, t] = key.split('-'),
    y = Number(t),
    s = fields.find((r) => r.id === id);
  if (!s || !output(s, y)) return;
  const name = s.name,
    amount = output(s, y),
    form = structureFor(name, y),
    format = (n) => oilAmount(n, 'fields').replace(' Sm³', ' standard cubic metres');
  const previous = output(s, y - 1);
  const pair = fields.find(
    (r) => r.name === (name === 'Ekofisk' ? 'Valhall' : 'Ekofisk') && output(r, y) > 0,
  );
  let echo = pair
    ? [
        pair.name === 'Valhall'
          ? 'How much oil did the newcomer bring?'
          : 'How much oil came from Ekofisk?',
        fieldKey(pair, y),
        pair.name + ' · ' + y,
      ]
    : null;
  const change =
    previous === null ? '' : ' A year earlier the figure was ' + format(previous) + '.';
  let start = 'In ' + y + ' the field produced ' + format(amount) + ' of oil.' + change;
  const refs = [
    [
      'Norwegian Offshore Directorate · Annual production by field',
      'https://www.sodir.no/en/facts/data-and-analyses/open-data/',
    ],
  ];
  let title = name,
    copy =
      'Look at the other drops. Nearness alone cannot tell us whose oil can use the same pipe.',
    next = ['Who had to bargain for a place?', 'valhall'],
    end = 'The figures cover oil alone. Gas is recorded separately.';
  if (name === 'Ekofisk') {
    refs.push(library.route, library.val, library.deal, [
      'Norwegian Petroleum Museum · Ekofisk 2/4 A',
      'https://ekofisk.industriminne.no/en/ekofisk-24-a-en/',
    ]);
    title = 'Who goes first?';
    copy =
      y >= 1982
        ? 'Oil from Valhall can reach shore through Ekofisk. If the line runs short of room, one producer has to give way. The answer lies in a clause agreed in 1982.'
        : 'A pipeline can earn its owner a return for decades. In the negotiations over the route to shore, Norway wants a share in the carrier.';
    next = y >= 1982 ? ['Which field has to stop?', 'clause'] : ['How much did Oslo get?', 'power'];
    end = form
      ? form.text
      : 'Test production began in 1971. The platform pictured in later years first produced in 1974.';
    if (y <= 1974 || key.endsWith('-site')) {
      title = 'Three years before the platform';
      refs.push(
        [
          'Norwegian Petroleum Museum · First oil from a fixed platform',
          'https://ekofisk.industriminne.no/en/first-oil-production-from-a-fixed-norwegian-platform/',
        ],
        [
          'Norwegian Petroleum · Development at Ekofisk',
          'https://www.norskpetroleum.no/en/facts/field/ekofisk/',
        ],
      );
      start =
        'In June 1971 wells on the seabed fed oil to a mobile rig, Gulftide. In that first year of test production Ekofisk yielded ' +
        format(output(s, 1971)) +
        ' of oil.';
      copy =
        'The steel legs went in the next year. In 1973 the crane ship Challenger lifted the deck into place. Platform 2/4 A produced its first oil on 25 April 1974.';
      echo =
        y === 1971
          ? ['Bring the platform into view.', fieldKey(s, 1974) + '-site', 'Ekofisk · 1974']
          : ['Take the platform away.', fieldKey(s, 1971) + '-site', 'Ekofisk · 1971'];
      next = ['Now follow the oil ashore.', 'power', 'North Sea · 1977'];
      end = 'The ' + y + ' total of ' + format(amount) + ' belongs to the whole field.';
    }
  } else if (name === 'Valhall') {
    refs.push(library.val, library.valdate);
    title = 'A place in someone else’s line';
    copy =
      'Valhall lies about 35 kilometres from Ekofisk. The field held enough oil to develop, too little to pay for its own line to shore. That gave its neighbour a say in the terms.';
    next = ['Who yields if the pipe fills up?', 'clause'];
    end = 'The distance on the map is short. The contract decides what can cross it.';
  } else if (form) {
    const slug = { Åsgard: 'asgard' }[name] || name.toLowerCase();
    refs.push([
      'Norwegian Petroleum · ' + name,
      'https://www.norskpetroleum.no/en/facts/field/' + slug + '/',
    ]);
    copy = form.text;
    end = 'The cast is enlarged. The annual figure belongs to the whole field.';
  }
  return {
    kind: 'field',
    id: key,
    name,
    year: y,
    tag: name + ' · ' + y,
    place: name + ' · Norwegian shelf',
    date: String(y),
    at: s.at,
    km: key.endsWith('-site') ? 60 : 188,
    title,
    start,
    copy,
    end,
    compare: echo,
    next,
    refs,
    series: s,
  };
}
function make(tag, cls, parent, txt) {
  const n = document.createElement(tag);
  n.className = cls;
  if (txt) n.textContent = txt;
  parent.append(n);
  return n;
}
const relevant = new Set([...Object.keys(eventNotes), 'Q49077', 'Q49100']);
export function instrument(app, mode, book, fields, refresh) {
  const controls = make('section', 'ps-key', mode);
  controls.setAttribute('aria-label', 'Energy map scale');
  const cap = make('div', 'ps-cap', controls);
  const name = make('strong', '', cap);
  const all = make('button', 'ps-events', cap, 'All events');
  all.type = 'button';
  all.setAttribute('aria-pressed', 'false');
  all.title = 'Include events outside this journal';
  const caption = make('div', 'ps-description', controls);
  const ticks = make('nav', 'ps-steps', controls);
  ticks.setAttribute('aria-label', 'Zoom here');
  const buttons = scales.map((level) => {
    const b = make('button', 'ps-level', ticks, level[0].toUpperCase() + level.slice(1));
    b.type = 'button';
    b.dataset.zoom = level;
    b.addEventListener('click', () => {
      const v = { ...app.control.current };
      v.viewKm = Math.max(app.control.minKmAt(v), Math.min(app.control.maxKm, toKm(widths[level])));
      app.control.go(v, matchMedia('(prefers-reduced-motion: reduce)').matches);
    });
    return b;
  });
  const marks = app.look.marks,
    names = app.look.names,
    nativeSet = marks.set.bind(marks);
  const climate = climateUniformsOf(app.look.material)?.lookClimateStrength;
  let full = false,
    active = false,
    events = window.__exploreEvents.marks(),
    last = '',
    stage,
    manual = new Set(),
    saved = [],
    oldNames,
    oldScale;
  const redraw = () =>
    nativeSet(
      'events',
      !active || full
        ? events
        : events.filter((m) => m.focal || m.hover || relevant.has(m.id.split('/')[0])),
    );
  marks.set = (source, specs) => {
    if (source === 'events') {
      events = specs;
      redraw();
    } else nativeSet(source, specs);
  };
  all.addEventListener('click', () => {
    full = !full;
    all.setAttribute('aria-pressed', String(full));
    all.textContent = full ? 'Energy only' : 'All events';
    all.title = full ? 'Keep only the journal’s events' : 'Include events outside this journal';
    redraw();
    refresh();
  });
  const inputs = [...document.querySelectorAll('.ground-row input[type=checkbox]')];
  const petro = inputs.find((i) => i.parentElement.textContent.includes('Petroleum assessment'));
  inputs.forEach((i) =>
    i.addEventListener('change', () => {
      if (active) manual.add(i);
    }),
  );
  const frame = new FrameContext();
  const models = new Map(),
    casts = fields.map((series) => ({ series, pt: dirOf(series.at) }));
  let currentCast = null;
  function show(on) {
    controls.hidden = !on;
    if (active === on) return;
    active = on;
    controls.hidden = !on;
    if (on) {
      saved = inputs.map((i) => i.checked);
      manual = new Set();
      oldNames = names?.params.names;
      oldScale = marks.params.markSize;
      inputs.forEach((i) => (i.checked = false));
      if (names) names.params.names = false;
      full = false;
      all.setAttribute('aria-pressed', 'false');
      all.textContent = 'All events';
    } else {
      inputs.forEach((i, k) => (i.checked = saved[k]));
      if (names && oldNames !== undefined) names.params.names = oldNames;
      if (oldScale !== undefined) marks.params.markSize = oldScale;
      if (currentCast) currentCast.mesh.removeFromParent();
      currentCast = null;
      stage = null;
      last = '';
      delete mode.dataset.scale;
    }
    redraw();
  }
  function paint(camera, y, draw) {
    const v = app.control.current;
    const next = scaleOf(v.viewKm, stage);
    if (next !== stage) {
      stage = next;
      mode.dataset.scale = stage;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.zoom === stage));
      refresh();
    }
    const local = stage === 'fields' || stage === 'site';
    if (petro && !manual.has(petro)) petro.checked = local || stage === 'routes';
    const visible = climate?.value;
    if (climate) climate.value = 0;
    if (currentCast) currentCast.mesh.visible = false;
    currentCast = null;
    if (local && (!book.hidden ? innerWidth > 800 : true)) {
      const globe = app.museum.globeMount;
      frame.place(camera, globe, { width: innerWidth, height: innerHeight });
      const center = dirOf([v.lon, v.lat]);
      let best;
      for (const { series, pt } of casts) {
        if (!output(series, y)) continue;
        const structure = structureFor(series.name, y);
        if (!structure || frame.camera.dot(pt) < 1 + 0.04 * frame.camera.distanceTo(pt)) continue;
        const score = pt.dot(center);
        if (best && score < best.score) continue;
        const pos = pt.clone().applyMatrix4(frame.toView),
          px = (-pos.z * 2 * frame.tanHalf) / innerHeight;
        pos.applyMatrix4(camera.projectionMatrix);
        const x = (innerWidth * (1 + pos.x)) / 2,
          fy = (innerHeight * (1 - pos.y)) / 2;
        const edge = book.hidden ? innerWidth : book.getBoundingClientRect().left;
        if (x < 70 || x > edge - 70 || fy < 165 || fy > innerHeight - 168) continue;
        best = { pt, structure, series, x, y: fy, score, px };
      }
      if (best) {
        let mesh = models.get(best.structure.model);
        if (!mesh) {
          mesh = shelfModel(best.structure.model);
          models.set(best.structure.model, mesh);
        }
        if (mesh.parent !== globe) globe.add(mesh);
        mesh.visible = true;
        const size = Math.min(
          best.y - 84,
          innerWidth < 700 ? 116 : 213,
          Math.max(44, Math.min(211, 11100 / v.viewKm)),
        );
        placeJacket(mesh, best.pt, frame, best.px * size);
        currentCast = { ...best, size, mesh };
      }
    }
    try {
      draw(camera);
    } finally {
      if (climate) climate.value = visible;
    }
  }
  function describe(title, legend, near) {
    const sig = [title, legend, near, stage].join('|');
    if (sig === last) return;
    last = sig;
    name.textContent = title;
    caption.textContent = legend;
    const text = near
      ? ['World', 'Region', 'Routes', 'Fields', 'Site']
      : ['World', 'Region', 'Area', 'Local', 'Site'];
    buttons.forEach((b, i) => {
      b.textContent = text[i];
      b.title = 'Zoom here · ' + text[i];
    });
  }
  return {
    show,
    paint,
    describe,
    controls,
    get scale() {
      return stage;
    },
    get cast() {
      return currentCast;
    },
    get full() {
      return full;
    },
    get geology() {
      return !!petro?.checked;
    },
  };
}
