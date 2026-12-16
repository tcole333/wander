/* global document, innerWidth, innerHeight, window */
import { Matrix4, Vector3 } from 'three';
import { distances } from './distances.js';
import { dirOf, arcKm } from '/src/story/effects/geo.ts';
import { oilAmount, output } from '/src/ground/oil.ts';
import { bookIcon } from '/src/notebook/notebook.ts';
import { mapInk } from '../landfall/map.js';
import { anchors, pages, eventNotes, figure } from '../energy/guide.js';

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

import { instrument, fieldKey } from './lens.js';

function change(n) {
  if (!n) return 'No change';
  return (n > 0 ? '+' : '−') + oilAmount(Math.abs(n), 'countries', true);
}
const overlap = (a, b) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
function rect(x, y, r, b) {
  return { x, y, r, b };
}
function around(x, y, r) {
  return rect(x - r, y - r, x + r, y + r);
}
function box(node) {
  const r = node.getBoundingClientRect();
  return rect(r.left, r.top, r.right, r.bottom);
}
export function field(app, mode, book, rows, fields, visit, suggest) {
  const layer = document.createElement('div');
  layer.className = 'ep-map ps-map';
  layer.hidden = true;
  mode.prepend(layer);
  const rings = distances(layer);
  const detail = mapInk(app, mode, book, visit);
  const scenes = anchors.map((a) => ({ ...a, pt: dirOf(a.at) }));
  const series = [rows, fields].map((g) => g.map((s) => ({ s, pt: dirOf(s.at) })));
  const pool = new Map();
  let signature = '',
    last = '',
    pending = '',
    since = 0,
    scene = '',
    selected = '',
    enabled = false;
  const lens = instrument(app, mode, book, fields, () => {
    signature = '';
  });
  const clear = () => {
    signature = last = pending = scene = selected = '';
    detail.activate(false);
    layer.replaceChildren(rings.grid);
    rings.grid.style.display = 'none';
    pool.clear();
  };
  function prepare(on) {
    enabled = on;
    clear();
    lens.show(on);
    layer.hidden = !on;
  }
  function create(p) {
    const b = document.createElement('button');
    b.className = 'ep-marker ep-' + p.kind;
    b.type = 'button';
    const bead = document.createElement('i');
    if (p.kind === 'page') bead.append(bookIcon());
    const tag = document.createElement('span'),
      name = document.createTextNode(''),
      sub = document.createElement('small');
    tag.append(name, sub);
    b.append(bead, tag);
    b.dataset.anchor = p.id;
    b.addEventListener('click', () => visit(b.dataset.key, null, b.dataset.read === 'yes'));
    layer.append(b);
    const mark = { b, tag, name, sub };
    pool.set(p.id, mark);
    return mark;
  }
  function draw(camera, y, passage, reading, dock, watch, pin) {
    if (!enabled) return;
    const v = app.control.current,
      center = [v.lon, v.lat],
      w = innerWidth,
      h = innerHeight,
      k = v.viewKm,
      scale = lens.scale;
    const sig = [
      w,
      h,
      v.lon,
      v.lat,
      k,
      v.heading,
      v.tilt,
      scale,
      camera.projectionMatrix.elements[8],
      book.hidden,
      y,
      passage?.id,
      reading,
      pin,
      Math.round(watch),
      lens.full,
      lens.cast?.series.id,
      window.__exploreEvents.settled(),
    ].join('|');
    if (sig === signature && last === pending) return;
    signature = sig;
    const compact = w <= 800 || h <= 525;
    const edge = book.hidden || compact ? w : book.getBoundingClientRect().left;
    const globe = app.museum.globeMount;
    globe.worldToLocal(camera.getWorldPosition(eye));
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(globe.matrixWorld);
    const world = scale === 'world',
      region = scale === 'region',
      local = scale === 'fields' || scale === 'site',
      site = scale === 'site',
      routes = scale === 'routes';
    const dist = arcKm(center, [3.21854, 56.54031]);
    const north = dist < Math.max(150, Math.min(1850, k * 0.32)),
      penn = arcKm(center, [-76.9, 40.88]) < k * 0.31 + 75;
    const dated = north && y >= 1971 && y <= 1985;
    const topic = dated
      ? y >= 1982
        ? 'valhall'
        : y >= 1980
          ? 'spare'
          : y >= 1977
            ? 'power'
            : 'bargain'
      : penn && y === 1879
        ? 'tide'
        : null;
    const plan =
      topic && routes && (dist < k * 0.31 + 45 || topic === 'tide')
        ? passage?.detail && passage.year === y && passage.view === pages[topic].view
          ? passage.id
          : topic
        : null;
    if (scene !== (plan ? plan + y : '')) {
      scene = plan ? plan + y : '';
      detail.activate(Boolean(plan));
      if (plan) detail.show(plan, 'energy', y);
    }
    if (plan) detail.draw(camera, book.hidden);
    layer.hidden = !!plan || (!book.hidden && compact);
    const heading = world
      ? 'Oil production'
      : region
        ? 'Ten years of oil'
        : plan
          ? topic === 'tide'
            ? 'Tidewater'
            : 'Norpipe'
          : local
            ? 'Norwegian shelf'
            : 'Oil & power';
    const time = y < 1 ? 1 - y + ' BCE' : String(y);
    const inRange = y >= 1932 && y <= 2000;
    const exact = passage?.year === y;
    const books = [];
    const maxAge = Math.min(local ? 1 : routes ? 4 : 10, Math.max(1, Math.round(watch / 2)));
    for (const p of scenes) {
      const age = Math.abs(y - p.year);
      if (age > maxAge) continue;
      const xy = cast(p.pt);
      if (!inside(xy, edge, h)) continue;
      const score =
        arcKm(center, p.at) / k +
        age * (routes ? 0.074 : 0.045) +
        (p.echo ? 0.021 : 0) -
        (selected === p.id ? 0.036 : 0);
      const role = roles[p.key]?.[p.name];
      const roleLabel = age === 0 && role && (routes || local || p.key === passage?.id);
      books.push({
        ...p,
        ...xy,
        age,
        kind: 'page',
        read: age === 0 && !p.detail,
        priority: score,
        print: p.name,
        caption: roleLabel ? role : String(p.year),
        tag: p.name + ' · ' + p.year,
      });
    }
    books.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    const producers = [],
      wells = [];
    const unit = local ? 'fields' : 'countries';
    if (inRange && (world || region || local)) {
      for (const { s, pt } of series[local ? 1 : 0]) {
        const n = output(s, y);
        if (!n) continue;
        const xy = cast(pt);
        if (!inside(xy, edge, h)) continue;
        const focus = exact && passage?.series === s;
        const prev = output(s, y - 10);
        const dist = arcKm(center, s.at) / k;
        const active = lens.cast?.series.id === s.id;
        const total = oilAmount(n, unit, !local);
        const key = local
          ? fieldKey(s, y) + (site && s.name === 'Ekofisk' ? '-site' : '')
          : s.id + '-' + y;
        const diff = prev === null ? null : n - prev;
        const caption = local
          ? active && site
            ? lens.cast.structure.type + ' · ' + lens.cast.structure.depth + ' m'
            : total
          : region
            ? diff === null
              ? 'No earlier figure'
              : change(diff)
            : total;
        const priority =
          (world ? -Math.log(n) * 0.075 : region ? -0.048 * Math.log(1 + Math.abs(diff || 0)) : 0) +
          dist * (world ? 0.16 : region ? 0.56 : 1) -
          (focus ? 8 : active ? 5 : 0) -
          (selected === s.id ? 0.023 : 0) -
          (world && north && y === 1982 && ['NOR', 'GBR'].includes(s.id) ? 1.05 : 0) -
          (!site && local && s.name === 'Valhall' ? 0.6 : 0);
        const subject = {
          s,
          ...xy,
          year: y,
          id: s.id,
          key,
          kind: local ? 'well' : 'total',
          read: true,
          at: s.at,
          focus,
          active,
          priority,
          print: active && site && s.name === 'Ekofisk' ? 'Ekofisk 2/4 A' : s.name,
          caption,
          tag: s.name + ' · ' + time,
          value: n,
          dist,
          title:
            s.name +
            ' · ' +
            y +
            ' · ' +
            total +
            (region && y >= 1942 ? ' · ' + caption + ' since ' + (y - 10) : ''),
        };
        (local ? wells : producers).push(subject);
      }
    }
    producers.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    wells.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    const primary = books.find((p) => p.priority < 0.49);
    const related =
      pin &&
      eventNotes[pin] &&
      window.__exploreEvents
        .placed()
        .some((m) => m.id.split('/')[0] === pin && inside(m, edge, h) && m.alpha > 0.2);
    const lead = (() => {
      if (related)
        return { ...eventNotes[pin], id: pin, bridge: pin, tag: pages[eventNotes[pin].key].tag };
      if (local && wells.length) {
        const first = wells[0];
        if (
          !site &&
          y === 1982 &&
          wells.some((p) => p.s.name === 'Valhall') &&
          wells.some((p) => p.s.name === 'Ekofisk')
        ) {
          return {
            ...wells.find((p) => p.s.name === 'Valhall'),
            cue: 'A short hop to Ekofisk, a long way to shore. Whose pipe can Valhall use?',
          };
        }
        return {
          ...first,
          cue:
            first.s.name === 'Ekofisk'
              ? y <= 1973
                ? 'The field is producing. Where is platform 2/4 A?'
                : site && y >= 1974
                  ? 'This platform started in 1974. Where did the oil come from in 1971?'
                  : y >= 1982
                    ? 'Valhall needs these pipes. Whose oil gets through if they fill up?'
                    : 'A field offshore, a bargain on land. Who gets a say in the line?'
              : first.print === 'Valhall'
                ? 'Why bargain for space in a rival’s pipe?'
                : 'How much oil came out of ' + first.print + ' this year?',
        };
      }
      if (
        topic &&
        region &&
        dated &&
        y >= 1977 &&
        books.some((a) => a.key === topic || a.key === 'power')
      )
        return {
          ...pages.power,
          key: 'power',
          cue: 'Britain has oil of its own. Why does Norwegian oil come ashore there?',
        };
      if (plan)
        return {
          ...pages[plan],
          key: plan,
          read: pages[plan].year === y,
          cue:
            y === 1982 && plan === 'valhall'
              ? 'Two fields share a way to shore. Which one has to stop first?'
              : pages[plan].cue,
        };
      if (primary && (!world || !producers.length)) return primary;
      if (world && north && y === 1982 && producers.some((p) => p.id === 'NOR')) {
        return {
          id: 'NOR',
          key: 'NOR-1982-GBR',
          cue: 'In 1972 Norway produced more oil than Britain. Who leads ten years on?',
          tag: 'Norway & Britain · 1982',
          read: true,
        };
      }
      return producers[0] || primary;
    })();
    const stamp = [
      scale,
      lead?.id,
      lead?.key,
      y,
      passage?.id,
      reading,
      book.hidden,
      lead?.cue,
    ].join('/');
    if (stamp !== pending) {
      pending = stamp;
      since = performance.now();
    }
    if (last !== stamp && (!last || performance.now() - since > 190 || lead?.bridge)) {
      last = stamp;
      selected = lead?.id || '';
      if (lead?.s && !local) {
        const p = figure(rows, lead.s, y);
        suggest({ ...lead, cue: p.cue }, y);
      } else suggest(lead || null, y);
    }
    let title = heading + ' · ' + time,
      legend;
    if (plan) {
      legend =
        topic === 'tide'
          ? 'Pipe and rail · schematic connections'
          : 'Oil in gold · gas in blue · schematic at year end';
      if (y === 1982 && plan === 'clause') legend = 'If capacity runs short · Valhall yields';
    } else if (local && wells.length) {
      title = (site && lens.cast ? lens.cast.series.name : 'Norwegian fields') + ' · ' + time;
      legend =
        site && lens.cast
          ? 'Enlarged model · water depth in metres'
          : 'Field oil · Sm³ = standard cubic metres';
    } else if ((world || region) && producers.length) {
      title =
        region && y >= 1942 ? 'Oil output · ' + (y - 10) + '–' + time : 'Oil production · ' + time;
      legend =
        region && y >= 1942
          ? 'Change over ten years · Mt = million tonnes'
          : 'Selected producers · Mt = million tonnes';
    } else if (local || routes) {
      title = (books.length ? 'In the journal' : 'Petroleum geology') + ' · ' + time;
      legend = lens.geology
        ? 'Petroleum provinces · geology is undated'
        : 'Only documented places are marked';
    } else {
      title = 'Energy & Power · ' + time;
      legend = inRange ? 'No producing country labels in view' : 'Oil figures cover 1932–2000';
    }
    lens.describe(title, legend, north || !!wells.length);
    if (layer.hidden) return;
    const reserved = [
      box(dock),
      box(lens.controls),
      rect(0, 0, compact ? 175 : 330, compact ? 146 : 124),
      rect(edge - 540, 0, edge, 74),
    ];
    const pinned = mode.querySelector('.xl-plate.is-pinned.is-shown');
    if (pinned) reserved.push(box(pinned));
    const eventBoxes = window.__exploreEvents
      .placed()
      .filter((m) => m.alpha > 0.18)
      .map((m) => around(m.x, m.y, 13));
    const used = new Set(),
      occupied = [...reserved, ...eventBoxes],
      marks = [],
      labels = [];
    const current = lens.cast;
    const from = local
      ? wells.find((p) => p.active) ||
        wells.find((p) => p.focus) ||
        wells.find((p) => p.s.name === 'Ekofisk')
      : null;
    rings.render(from, scale, cast, edge);
    if (compact && current) {
      for (const p of wells)
        if (
          !p.active &&
          p.id !== lead?.id &&
          Math.abs(p.x - current.x) < 92 &&
          Math.abs(p.y - (current.y + 72)) < 47
        )
          p.shelve = true;
    }
    if (current)
      occupied.push(
        rect(
          current.x - current.size * 0.47,
          current.y - current.size,
          current.x + current.size * 0.61,
          current.y + current.size * 0.12,
        ),
      );
    const picked = [];
    const limit = compact ? 3 : site ? 1 : book.hidden ? (world ? 6 : 5) : 4;
    if (local && wells.length) picked.push(...wells);
    else if (world && producers.length) {
      // Keep the big producers in frame. Leave room for the current comparison
      // and up to two smaller producers near the visitor’s centre of interest.
      const major = producers.slice(0, compact ? 4 : 8);
      const near = producers
        .filter((p) => p.dist < 0.12 && !major.includes(p))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2);
      picked.push(...major, ...near);
    } else {
      const ideas = new Set();
      for (const b of books) {
        if (
          ideas.size >= (region ? 2 : 4) ||
          (ideas.has(b.key) && !roles[b.key]) ||
          (b.age > 0 && b !== primary)
        )
          continue;
        if (b.priority > 0.55 && b !== primary) continue;
        ideas.add(b.key);
        picked.push(b);
      }
      picked.push(...producers.slice(0, compact ? 5 : 8));
    }
    for (const p of picked) {
      const { x, y: py } = p,
        mark = pool.get(p.id) || create(p);
      if (p.shelve || used.has(p.id)) continue;
      const { b, tag, sub, name } = mark;
      const radius = world ? 6 : region ? 8 : 13;
      const spot = around(x, py, radius);
      if (!p.active && occupied.some((q) => overlap(q, spot))) continue;
      if (!p.active && marks.some((q) => overlap(q, spot))) continue;
      const key = p.key,
        question = p.cue || p.title;
      const caption = region && y < 1942 && p.s ? oilAmount(p.value, 'countries', true) : p.caption;
      if (b.dataset.key !== key || sub.textContent !== caption || name.nodeValue !== p.print) {
        b.dataset.key = key;
        b.dataset.read = p.read ? 'yes' : 'no';
        b.title = question;
        b.setAttribute('aria-label', p.kind === 'page' ? p.tag + ' · ' + p.cue : p.title);
        name.nodeValue = p.print;
        sub.textContent = caption;
      }
      b.classList.toggle('ep-focus', !!p.focus || (p.kind === 'page' && p === primary));
      b.classList.toggle('ps-cast', !!p.active);
      b.classList.toggle('ps-down', caption.startsWith('−'));
      b.classList.toggle('ps-up', caption.startsWith('+'));
      b.classList.toggle(
        'ps-keymark',
        (world && north && y === 1982 && ['GBR', 'NOR'].includes(p.id)) ||
          (local && y === 1982 && !site && p.s?.name === 'Valhall'),
      );
      b.hidden = false;
      b.style.transform = 'translate3d(' + x + 'px,' + py + 'px,0)';
      if (p.active) b.style.setProperty('--high', current.size + 'px');
      mark.spot = spot;
      mark.p = p;
      marks.push(spot);
      used.add(p.id);
      tag.dataset.role = p.kind;
    }
    let count = 0;
    for (const id of used) {
      const { b, tag, p } = pool.get(id);
      const { x, y: py } = p;
      const len = Math.max(41, Math.max(p.print.length * 4.9, p.caption.length * 3.9) + 14);
      const extra = p.active ? Math.max(26, current.size * 0.22) : 0;
      const offset = p.kind === 'page' ? 49 : world ? 38 : 43;
      const tries = p.active
        ? [
            [0, offset + extra],
            [len + current.size * 0.66 + 16, 13],
            [-len - current.size * 0.66 - 16, 13],
            [0, -current.size - 32],
            [0, offset + extra + 38],
          ]
        : [
            [0, -offset],
            [0, offset],
            [len + 22, 0],
            [-len - 22, 0],
          ];
      let placed = false;
      if ((count < limit || p.active || p.focus) && !(site && current && !p.active && !p.focus)) {
        for (const [dx, dy] of tries) {
          const cx = x + dx,
            cy = py + dy;
          const area = rect(cx - len, cy - 25, cx + len, cy + 25);
          if (area.x < 5 || area.r > edge - 6 || area.y < 53 || area.b > h - 125) continue;
          if (
            occupied.some((q) => overlap(q, area)) ||
            labels.some((q) => overlap(q, area)) ||
            marks.some((q) => overlap(q, area))
          )
            continue;
          tag.style.setProperty('--dx', dx + 'px');
          tag.style.setProperty('--dy', dy + 'px');
          labels.push(area);
          count++;
          placed = true;
          break;
        }
      }
      if (!placed) {
        tag.style.setProperty('--dx', '0px');
        tag.style.setProperty('--dy', py < 165 ? '48px' : '-48px');
      }
      b.classList.toggle('ep-named', placed);
    }
    for (const [id, m] of pool) if (!used.has(id)) m.b.hidden = true;
  }
  return { prepare, draw, paint: lens.paint, preview: detail.preview, reset: clear };
}
