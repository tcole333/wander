/* global document, innerWidth, innerHeight */
import { dirOf } from '/src/story/effects/geo.ts';
import { Matrix4, Vector3 } from 'three';
import { chapters } from './leaves.js';

// Locations represent fields or towns. Oil fields use Wander’s local Norwegian
// Offshore Directorate series. The connecting threads are diagrams, not tracks.
const anchors = {
  ek: ['Ekofisk', 3.21854, 56.54031],
  va: ['Valhall', 3.39476, 56.27391],
  te: ['Teesside', -1.18, 54.63],
  em: ['Emden', 7.2, 53.36],
  ei: ['Eigerøy', 5.96, 58.46],
  st: ['Stavanger', 5.73, 58.96],
  sf: ['Statfjord', 1.88062, 61.27295],
  ka: ['Kårstø', 5.52, 59.28],
  br: ['Bradford region', -78.5, 41.91],
  wi: ['Williamsport', -77.0, 41.24],
  ph: ['Philadelphia', -75.16, 39.95],
};
const point = Object.fromEntries(
  Object.entries(anchors).map(([id, [, lon, lat]]) => [id, dirOf([lon, lat])]),
);
const target = {
  power: 'ek',
  bargain: 'ek',
  tide: 'br',
  rail: 'ph',
  spare: 'te',
  valhall: 'va',
  clause: 'va',
  depth: 'ei',
  coast: 'ei',
  cross: 'sf',
  south: 'em',
  concrete: 'ek',
  settle: 'ek',
  before: 'ek',
  tow: 'st',
  clearance: 'ek',
};
const NS = 'http://www.w3.org/2000/svg';
function svg(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function dom(tag, cls, text) {
  const n = document.createElement(tag);
  n.className = cls;
  if (text) n.textContent = text;
  return n;
}
function facts(key, lens, year) {
  const out = { dots: [], paths: [], legend: '', aside: '' };
  function mark(n, which, sub, side, to, heavy = false) {
    out.dots.push({ n, which, sub, side, to, heavy });
  }
  function link(a, b, style) {
    out.paths.push({ a, b, style });
  }
  if (year === 1879) {
    mark('br', 'gold', lens === 'materials' ? 'Wrought iron' : 'Oil country', 'up', 'tide', true);
    mark(
      'wi',
      'gold',
      lens === 'materials' ? '250 barrels per hour' : 'Pipe to railway',
      'up',
      'tide',
    );
    mark('ph', 'water', lens === 'energy' ? 'Rival carrier' : 'Refinery city', 'down', 'rail');
    link('br', 'wi', 'gold');
    link('wi', 'ph', 'rail');
    out.legend = 'Tidewater  ·  Pipe and rail';
    out.aside =
      key === 'rail'
        ? '20¢ per barrel  ·  Standard alliance freight rate'
        : 'The pipe stops at Williamsport';
    return out;
  }
  if (year < 1971 || year > 1985) {
    out.legend = 'Outside these pages';
    out.aside = 'Find this entry again at the foot of the page';
    return out;
  }
  const oil = year >= 1975,
    gas = year >= 1977,
    sign = year >= 1973;
  const paused = key === 'clause' && year === 1982;
  if (lens === 'energy') {
    const reserve = key === 'spare' && year === 1980;
    mark(
      'ek',
      'gold',
      paused
        ? 'First claim'
        : sign
          ? 'Norpipe'
          : year === 1971
            ? 'Test production'
            : 'Oil production',
      'up',
      'bargain',
      true,
    );
    if (sign) {
      mark('te', 'gold', oil ? 'Oil  ·  1975' : 'Oil approved', 'west', 'spare', reserve);
      mark('em', 'water', gas ? 'Gas  ·  1977' : 'Gas approved', 'east', 'bargain');
    }
    if (oil) link('ek', 'te', reserve ? 'spare' : 'gold');
    if (gas) link('ek', 'em', 'water');
    if (year >= 1982) {
      mark(
        'va',
        paused ? 'red' : 'gold',
        paused ? 'Would stop' : 'Joins in 1982',
        'leftdown',
        'valhall',
        true,
      );
      link('va', 'ek', paused ? 'red' : 'feed');
    }
    out.legend = paused
      ? 'If capacity runs short   ·   1982 clause'
      : reserve
        ? 'Teesside oil line   ·   1980'
        : 'Norpipe   ·   ' + year;
    out.aside = paused
      ? 'Ekofisk has priority   ·   Valhall would stop'
      : reserve
        ? 'More than half the capacity is idle'
        : !sign
          ? 'Before the vote on foreign landings'
          : !oil
            ? 'Two landings approved. Neither line is open.'
            : !gas
              ? 'Oil reaches England. The gas line is still to come.'
              : year >= 1982
                ? 'Valhall shares the two routes to shore'
                : 'Oil to England   ·   Gas to West Germany';
  } else if (lens === 'geography') {
    const linked = year >= 1985;
    mark('ek', 'gold', linked ? 'Gas junction' : 'Norwegian field', 'up', 'coast', !linked);
    if (linked) {
      mark('sf', 'water', 'Norwegian share', 'west', 'cross', true);
      mark('ka', 'water', 'Liquids removed', 'east', 'south');
      mark('em', 'water', 'Dry gas', 'east', 'south');
      link('sf', 'ka', 'water');
      link('ka', 'ek', 'water');
      link('ek', 'em', 'water');
      out.legend = 'Statpipe   ·   1985';
      out.aside =
        key === 'south' ? 'Dry gas crosses back to sea' : 'First Norway, then West Germany';
      if (key === 'south') out.paths[0].style = 'faded';
    } else {
      if (year >= 1972) {
        mark('ei', 'water', 'Norwegian option', 'east', 'depth');
        mark('te', 'gold', sign ? 'English landfall' : 'English option', 'west', 'coast');
      }
      if (oil) link('ek', 'te', 'gold');
      out.legend = 'Depth comparison   ·   in metres';
      out.aside = 'Teesside route 92 m   ·   Norwegian Trench 372 m';
      if (key === 'depth')
        out.chart = [
          ['English route', 92],
          ['Trench', 372],
        ];
    }
  } else {
    mark(
      'ek',
      'gold',
      year < 1973
        ? 'Tanker loading'
        : year === 1973
          ? 'Tank arrives'
          : year === 1974
            ? 'Storage in service'
            : key === 'settle'
              ? 'Water settles out'
              : 'Storage tank',
      'up',
      year >= 1975 ? 'settle' : 'before',
      true,
    );
    mark('st', 'water', year <= 1973 ? 'Concrete yard' : 'Where the tank was cast', 'east', 'tow');
    if (oil) {
      mark('te', 'gold', 'Oil by pipe', 'west', 'settle');
      link('ek', 'te', 'gold');
    }
    out.legend = 'The Ekofisk tank   ·   ' + year;
    out.aside =
      year < 1973
        ? 'Under construction in Stavanger'
        : year === 1973
          ? 'Six tugs bring the tank to the field'
          : year === 1974
            ? 'Up to a million barrels while tankers wait'
            : 'The pipeline changes the tank’s job';
    if (key === 'clearance')
      out.chart = [
        ['Draught', 66],
        ['Water depth', 70],
      ];
  }
  return out;
}
export function mapInk(app, mode, book, jump) {
  const overlay = dom('div', 'lf-ink');
  const drawing = svg('svg', { 'aria-hidden': true, class: 'lf-lines' });
  const keybox = dom('div', 'lf-caption');
  keybox.setAttribute('role', 'status');
  const cue = dom('span', 'lf-target');
  const legends = dom('div', 'lf-explanation');
  const marks = dom('div', 'lf-marks');
  keybox.append(legends, cue);
  overlay.append(drawing, marks, keybox);
  mode.prepend(overlay);
  let live = false,
    plan,
    pre,
    year,
    dirty = true;
  let dots = [],
    paths = [],
    signature = '';
  function decorate(key, lens, y) {
    year = y;
    overlay.dataset.entry = key;
    overlay.dataset.lens = lens;
    const f = facts(key, lens, y);
    plan = f;
    dots = f.dots.map((d) => {
      const b = dom('button', 'lf-bead ' + d.which + (d.heavy ? ' is-key' : ''));
      b.dataset.point = d.n;
      b.dataset.face = d.side;
      b.type = 'button';
      const tag = dom('span', 'lf-caption-name', anchors[d.n][0]);
      tag.append(dom('small', '', d.sub));
      const p = dom('span', 'lf-pearl');
      b.append(p, tag);
      b.addEventListener('click', () => jump(d.to));
      b.title = chapters[d.to]?.title ?? 'Look closer';
      b.setAttribute('aria-label', anchors[d.n][0] + ' · ' + d.sub + ' · ' + b.title);
      return { ...d, b };
    });
    paths = f.paths.map((p) => ({ ...p, node: svg('path', { class: 'lf-thread ' + p.style }) }));
    marks.replaceChildren(...dots.map((d) => d.b));
    drawing.replaceChildren(...paths.map((p) => p.node));
    legends.replaceChildren(dom('strong', '', f.legend), dom('em', '', f.aside));
    if (f.chart) {
      const chart = dom('div', 'lf-depths');
      for (const [label, value] of f.chart) {
        const bar = dom('span', '', label);
        const fill = dom('i', '');
        fill.style.width = (100 * value) / f.chart[1][1] + '%';
        const axis = dom('b', '');
        axis.append(fill);
        bar.append(axis, dom('span', '', value + ' m'));
        chart.append(bar);
      }
      legends.lastElementChild.replaceWith(chart);
    }
    if (paths.length)
      legends.append(
        dom('small', '', 'Schematic connections  ·  ' + (y === 1879 ? '1879' : 'year end')),
      );
    dirty = true;
  }
  function light(to) {
    pre = to;
    for (const d of dots) d.b.classList.toggle('is-asked', d.n === target[to]);
    for (const p of paths)
      p.node.classList.toggle('is-asked', p.a === target[to] || p.b === target[to]);
    dirty = true;
  }
  const loc = new Matrix4();
  const eye = new Vector3();
  const projected = new Vector3();
  function place(camera, folded) {
    if (!live || !plan) return;
    overlay.hidden = false;
    const w = innerWidth,
      h = innerHeight;
    const v = app.control.current;
    const id = [
      w,
      h,
      v.lon,
      v.lat,
      v.viewKm,
      v.heading,
      v.tilt,
      camera.projectionMatrix.elements[8],
      folded,
    ].join('/');
    if (signature === id && !dirty) return;
    signature = id;
    dirty = false;
    const bare = folded || w <= 800 || h <= 525;
    const edge = bare ? w : book.getBoundingClientRect().left;
    const gridH = h - (h > 600 ? 120 : 80);
    overlay.style.setProperty('--edge', edge + 'px');
    overlay.style.setProperty('--grid', gridH + 'px');
    const globe = app.museum.globeMount;
    globe.worldToLocal(camera.getWorldPosition(eye));
    loc
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(globe.matrixWorld);
    const pos = {};
    for (const [n, pt] of Object.entries(point)) {
      if (pt.dot(eye) < 1 + 0.015 * eye.distanceTo(pt)) continue;
      const z = projected.copy(pt).applyMatrix4(loc);
      if (z.z > 1.02 || z.z < -1.01) continue;
      const x = (w * (1 + z.x)) / 2,
        y = (h * (1 - z.y)) / 2;
      pos[n] = { x, y };
    }
    let count = 0;
    const boxes = [];
    for (const d of dots) {
      const p = pos[d.n],
        b = d.b;
      b.hidden = !p || p.x < 8 || p.x > edge - 8 || p.y < 24 || p.y > gridH;
      if (b.hidden) continue;
      count++;
      b.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
      let side = d.side;
      if (p.x < 145 && side === 'west') side = 'up';
      if (p.x > edge - 155 && (side === 'east' || side === 'right')) side = 'down';
      if (p.y < 95 && side === 'up') side = 'down';
      if (p.y > gridH - 104 && side === 'down') side = 'up';
      if (d.n === 'em' && p.y > gridH - 122 && p.x < edge - 142) side = 'east';
      if (d.n === 'va' && p.x < 100) side = 'right';
      if (d.n === 'va' && p.y > gridH - 170) side = 'east';
      b.dataset.face = side;
      const tag = b.lastElementChild;
      const dx =
        side === 'up' || side === 'down' || side === 'leftdown'
          ? Math.max(0, 80 - p.x) + Math.min(0, edge - 80 - p.x)
          : 0;
      tag.style.marginLeft = dx + 'px';
      b.classList.toggle('is-small', v.viewKm > 4900 && !d.heavy);
      tag.style.visibility = '';
      const rect = tag.getBoundingClientRect();
      if (
        !d.heavy &&
        boxes.some(
          (a) =>
            rect.left < a.right &&
            rect.right > a.left &&
            rect.top < a.bottom &&
            rect.bottom > a.top,
        )
      )
        tag.style.visibility = 'hidden';
      else boxes.push(rect);
    }
    for (const p of paths) {
      const a = pos[p.a],
        b = pos[p.b];
      if (!a || !b || v.viewKm > 5200) {
        p.node.removeAttribute('d');
        continue;
      }
      // An engraved connection between reported terminals, never a surveyed line.
      p.node.setAttribute('d', 'M' + a.x + ',' + a.y + ' L' + b.x + ',' + b.y);
    }
    keybox.hidden =
      (!count && year >= 1971 && year <= 1985) ||
      (!count && year === 1879) ||
      !!(
        count &&
        boxes.some((b) => b.top > gridH - 98 && b.left < edge / 2 + 195 && b.right > edge / 2 - 195)
      );
    keybox.classList.toggle('is-away', !count);
    const to = target[pre];
    const showHint = to && !dots.some((d) => d.n === to && !d.b.hidden);
    cue.hidden = !showHint;
    legends.hidden = !!showHint;
    if (showHint) {
      const ch = chapters[pre];
      cue.textContent = anchors[to][0] + (ch ? '   ·   ' + ch.date : '');
    }
  }
  return {
    emphasis: () => !!plan?.dots.length && !keybox.hidden,
    show: decorate,
    preview: light,
    draw: place,
    activate(v) {
      live = v;
      overlay.hidden = !v;
      dirty = true;
    },
    pause() {
      overlay.hidden = true;
      dirty = true;
    },
  };
}
