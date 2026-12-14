import type { WebGLRenderer } from 'three';
import { output, type OilSeries } from '../ground/oil';
import {
  shelfQuantity,
  shelfYear,
  shelfYears,
  structures,
  type ShelfReader,
  type ShelfState,
} from '../ground/shelf';
import { button, el, svg } from '../story/ui/dom';
import { illustration } from './illustration';
import { makePaper } from './paper';
import energy from './shelfArt/energy.svg';
import geography from './shelfArt/geography.svg';
import materials from './shelfArt/materials.svg';
import './shelfPage.css';

export interface ShelfActions {
  reader(value: ShelfReader): void;
  seek(year: number): void;
  visit(name: string, year: number): void;
  preview?(name: string | null): void;
  compare(): void;
  reset(): void;
  close(): void;
}

const copies = {
  energy: {
    title: 'Energy and Power',
    label: 'Energy',
    art: energy,
    icon: 'M13 2C11 9 5 13 5 17a8 8 0 0 0 16 0C21 12 16 9 13 2ZM9 16q-1 4 3 5',
    question: 'How does Norway pump more oil\nwhile Statfjord pumps less?',
  },
  geography: {
    title: 'The Geography of Civilization',
    label: 'Geography',
    art: geography,
    icon: 'M13 2a11 11 0 1 1 0 22a11 11 0 1 1 0-22Zm0 0a5 11 0 1 1 0 22a5 11 0 1 1 0-22ZM2 13h22M4 7Q13 11 22 7M4 19Q13 15 22 19',
    question: 'Which field takes oil production\nnorth of the 62nd parallel?',
  },
  materials: {
    title: 'The Making of the Material World',
    label: 'Materials',
    art: materials,
    icon: 'M13 1L24 7V19L13 25L2 19V7ZM2 7L13 13L24 7M13 13V25M7 4L18 10v12',
    question: 'How far down do the legs go?\nWhen does it make sense to float?',
  },
};

/** Keep the Contents sketch while the engraving loads. A late print can only
 * replace its own sketch, even after a quick turn to another reader. */
export function showPrint(frame: HTMLElement, reader: ShelfReader) {
  const sketch = illustration('ekofisk');
  frame.replaceChildren(sketch);
  const print = el('img');
  print.alt = '';
  const { art } = copies[reader];
  print.addEventListener('load', () => sketch.replaceWith(print), { once: true });
  print.addEventListener(
    'error',
    () => {
      if (sketch.isConnected) print.src = art;
    },
    { once: true },
  );
  print.src = art;
}

export function readerTabs(choose: (reader: ShelfReader) => void) {
  const nav = el('nav');
  nav.setAttribute('aria-label', 'Switch notebook');
  for (const reader of Object.keys(copies) as ShelfReader[]) {
    const copy = copies[reader];
    const b = button('ns-copy', copy.title, () => choose(reader));
    b.dataset.book = reader;
    const icon = svg('svg', { viewBox: '0 0 26 26', 'aria-hidden': 'true' });
    icon.append(svg('path', { d: copy.icon }));
    b.append(icon, copy.label);
    nav.append(b);
  }
  return nav;
}

function control(name: string, text: string, action: () => void) {
  const b = button('ns-' + name, text, action);
  b.textContent = text;
  return b;
}

function preview(b: HTMLButtonElement, name: string, actions: ShelfActions) {
  const start = () => actions.preview?.(name);
  const end = () => actions.preview?.(null);
  b.addEventListener('pointerenter', start);
  b.addEventListener('pointerleave', end);
  b.addEventListener('focus', start);
  b.addEventListener('blur', end);
}

function sources() {
  const sheet = el('dialog', 'ns-sources');
  sheet.setAttribute('aria-label', 'Sources and method');
  const close = button('ns-dismiss', 'Close sources', () => sheet.close());
  close.textContent = '×';
  sheet.innerHTML = `
    <h2>A note on the figures</h2>
    <p>The <a href="https://factpages.sodir.no/en/field/TableView/Production/Saleable/Yearly">Norwegian Offshore Directorate’s annual records</a> cover the Norwegian continental shelf, including the Norwegian Sea. Oil volumes exclude gas, condensate and natural gas liquids.</p>
    <p>The unit is a million standard cubic metres (Sm³). A gap in a field’s line means no figure. The 1992 group follows the same twenty-one fields through time.</p>
    <p>Each dot on the latitude chart stands for a field producing oil in one year. Near neighbours can overlap. The 62nd parallel provides a point of comparison.</p>
    <p>The five structures date from their first oil. Ekofisk begins test production three years before its steel platform starts producing. Depths are approximate. The illustrations represent types of structures at field locations, with sizes and spacing for legibility.</p>
    <p><i>Field descriptions</i> &nbsp; <a href="https://www.norskpetroleum.no/en/facts/field/ekofisk/">Ekofisk</a> · <a href="https://www.norskpetroleum.no/en/facts/field/statfjord/">Statfjord</a> · <a href="https://www.norskpetroleum.no/en/facts/field/draugen/">Draugen</a> · <a href="https://www.norskpetroleum.no/en/facts/field/norne/">Norne</a> · <a href="https://www.norskpetroleum.no/en/facts/field/asgard/">Åsgard</a></p>
    <p><i>Norwegian Petroleum Museum</i> &nbsp; <a href="https://ekofisk.industriminne.no/en/ekofisk-24-a-en/">Ekofisk 2/4 A</a> · <a href="https://statfjord.industriminne.no/en/2018/04/04/building-the-statfjord-a-gbs/">Statfjord A</a> · <a href="https://draugen.industriminne.no/en/2018/07/02/squaring-the-circle/">Draugen</a></p>`;
  for (const a of sheet.querySelectorAll('a')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  sheet.prepend(close);
  sheet.addEventListener('keydown', (e) => e.stopPropagation());
  return sheet;
}

type Structure = (typeof structures)[number];

function depthLabel({ name, depth }: Structure) {
  return (name === 'Åsgard' ? '240–300' : depth) + ' m';
}

// The five sea levels line up. Only the distance to the bottom is to scale.
function section(item: Structure) {
  const { model, depth } = item;
  const bottom = 30 + depth * 0.121;
  const side = svg('svg', { viewBox: '-54 0 108 100', 'aria-hidden': 'true' });
  const supports = {
    jacket: `M-13 20l4 ${bottom - 20}h-6Z M11 20l4 ${bottom - 20}h-6Z`,
    fixed: [-10, 0, 10].map((x) => `M${x} 20l3 ${bottom - 20}h-6Z`).join(''),
    shaft: `M-6 21Q0 33 -5 ${bottom}h10Q0 33 6 21Z`,
    ship: `M-8 27Q-4 ${bottom} -27 ${bottom}M8 28 Q11 ${bottom} 28 ${bottom}`,
  };
  const deck =
    model === 'ship'
      ? 'M-25 23h51l-8 8h-39Z M-18 15h7v8h-7Z M-6 18h18v5h-18Z M3 18V6l11 6 M-15 15V8'
      : 'M-18 15h36v5h-36Z M-12 15l4 -12 4 12M10 16V6l13 5M-2 14v-4h8v4Z';
  side.innerHTML = `<path d="M-48 30h96V${bottom}h-96Z" fill="#2c615c" opacity=".15"/>
    <path d="M-48 30h96" stroke="#305e61"/>
    <path d="M-44 ${bottom}h88" stroke="#76532d" stroke-dasharray="1 2" stroke-width="4"/>
    <g stroke="#503316" stroke-width="1.4" fill="#714623">
      <path d="${deck}"/>
      <path d="${supports[model]}" ${model === 'ship' ? 'fill="none"' : ''}/>
      ${model === 'shaft' || model === 'fixed' ? `<path d="M-19 ${bottom}l4 -5h30l4 5Z"/>` : ''}
    </g>
    <text text-anchor="middle" y="${bottom + 18}">${depthLabel(item)}</text>`;
  return side;
}

function materialPlate(root: HTMLElement, actions: ShelfActions) {
  const row = el('div', 'ns-depths');
  const caption = el('div', 'ns-caption');
  root.append(row, caption);
  const controls = structures.map((item, i) => {
    const b = button(
      'ns-site',
      `${item.name} · ${item.year} · ${item.type} · ${depthLabel(item)}`,
      () => actions.visit(item.name, item.year),
    );
    b.dataset.case = String(i);
    b.append(section(item), item.name, el('span', undefined, String(item.year)));
    preview(b, item.name, actions);
    row.append(b);
    return b;
  });
  return ({ year, focus }: ShelfState) => {
    const active = structures.filter((item) => item.year <= year);
    const current = active.find((item) => item.name === focus) ?? active.at(-1);
    controls.forEach((b, i) => {
      b.classList.toggle('ns-later', structures[i]!.year > year);
      b.setAttribute('aria-pressed', String(structures[i] === current));
    });
    caption.textContent =
      current?.text ??
      'Test production begins at Ekofisk in 1971, ordinary production in 1972. Platform 2/4 A first produces oil in 1974.';
  };
}

// The marks of thirty years stay in place as the cursor moves over them.
function chartPlate(
  root: HTMLElement,
  fields: readonly OilSeries[],
  actions: ShelfActions,
  geo: boolean,
) {
  const years = shelfYears.map((year) => shelfYear(fields, year));
  const first = shelfYears[0]!,
    last = shelfYears.at(-1)!;
  const left = 40,
    right = geo ? 517 : 376;
  const x = (year: number) => left + ((right - left) * (year - first)) / (last - first);
  const y = (value: number) => (geo ? 119 - 9.65 * (value - 56) : 120 - value * 0.51);
  const plot = el('div', 'ns-chart');
  const graph = svg('svg', { viewBox: '0 0 539 158', 'aria-hidden': 'true' });
  for (const value of geo ? [56, 62, 66] : [0, 100, 200]) {
    graph.append(
      svg('path', {
        d: `M${left} ${y(value)}H${right}`,
        stroke: geo && value === 62 ? '#316864' : '#815b2d',
        'stroke-opacity': 0.6,
        'stroke-dasharray': '3 3',
      }),
    );
    const label = svg('text', { x: 31, y: y(value) + 5, 'text-anchor': 'end' });
    label.textContent = value + (geo ? '°' : '');
    graph.append(label);
  }
  for (const year of [first, 1980, 1990, last]) {
    const tick = svg('text', { x: x(year), y: 147, 'text-anchor': 'middle' });
    tick.textContent = String(year);
    graph.append(tick);
  }

  const slider = el('input');
  slider.type = 'range';
  slider.min = String(first);
  slider.max = String(last);
  slider.style.left = `calc(${(100 * left) / 539}% - 10px)`;
  slider.style.width = `calc(${(100 * (right - left)) / 539}% + 20px)`;
  slider.setAttribute('aria-label', 'Year on notebook chart');
  slider.addEventListener('input', () => actions.seek(slider.valueAsNumber));
  slider.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  const cursor = svg('path', {
    d: 'M0 9V125M-5 6H5L0 13Z',
    fill: 'currentColor',
    stroke: 'currentColor',
    'stroke-width': 1.5,
  });
  const action = el('button', 'ns-action');
  action.type = 'button';
  plot.append(graph, slider);
  root.append(plot, action);
  const update = geo ? latitude() : oil();
  graph.append(cursor);

  function latitude() {
    const columns = years.map(({ set, furthest }, i) => {
      const column = svg('g', { transform: `translate(${x(shelfYears[i]!)},0)` });
      for (const field of set) {
        const top = field === furthest;
        column.append(
          svg('circle', {
            cy: y(field.at[1]),
            r: top ? 3 : 2.25,
            fill: field.at[1] > 62 ? '#08484d' : '#744c1f',
            opacity: top ? 0.94 : 0.45,
          }),
        );
      }
      graph.append(column);
      return column;
    });
    const pin = svg('circle', { r: 5, stroke: 'currentColor', 'stroke-width': 2, fill: '#e4d2b4' });
    graph.append(pin);
    action.addEventListener('click', () =>
      slider.valueAsNumber === 1993 ? actions.visit('Norne', 1997) : actions.visit('Draugen', 1993),
    );
    return ({ year }: ShelfState) => {
      const index = year - first;
      const { furthest, north, set } = years[index]!;
      columns.forEach((col, i) => col.setAttribute('opacity', i > index ? '.32' : '1'));
      pin.style.display = furthest ? '' : 'none';
      if (furthest) {
        pin.setAttribute('cx', String(x(year)));
        pin.setAttribute('cy', String(y(furthest.at[1])));
      }
      action.textContent =
        year === 1993 ? 'Follow the fields to Norne · 1997' : 'Find the first field north of 62° N';
      slider.setAttribute(
        'aria-valuetext',
        `${year}, ${north.length} of ${set.length} fields north of 62 degrees`,
      );
    };
  }

  function line(ink: string, pos: number) {
    const path = svg('path', {
      stroke: ink,
      'stroke-width': 2.7,
      'stroke-linecap': 'round',
      fill: 'none',
    });
    const pin = svg('circle', { r: 4.9, stroke: '#f7e0ab', 'stroke-width': 1.5, fill: ink });
    const label = svg('text', { x: 398, y: 31 + pos, fill: ink });
    const reading = svg('text', { x: 398, y: 59 + pos, fill: ink, class: 'ns-value' });
    graph.append(path, pin, label, reading);
    return {
      draw(name: string, values: (number | null)[]) {
        label.textContent = name;
        // A zero touches the baseline, a missing observation breaks the line.
        path.setAttribute(
          'd',
          values
            .map((v, i) => {
              if (v === null) return '';
              const point = `${x(shelfYears[i]!)} ${y(v / 1e6)}`;
              return values[i - 1] == null ? `M${point}h0` : `L${point}`;
            })
            .join(''),
        );
      },
      move(year: number, volume: number | null) {
        pin.style.display = volume === null ? 'none' : '';
        pin.setAttribute('cx', String(x(year)));
        pin.setAttribute('cy', String(y((volume ?? 0) / 1e6)));
        reading.textContent = shelfQuantity(volume);
      },
    };
  }

  function oil() {
    const shelf = line('#45311b', 0),
      other = line('#932e24', 61);
    shelf.draw(
      'Entire shelf',
      years.map((d) => d.total),
    );
    action.addEventListener('click', () => actions.compare());
    let previous = '';
    return ({ year, focus, cohort }: ShelfState) => {
      const name = focus || 'Statfjord',
        label = cohort ? '1992 fields' : name;
      const field = fields.find((f) => f.name === name);
      const value = (i: number) =>
        cohort ? years[i]!.cohort : field ? output(field, shelfYears[i]!) : null;
      if (previous !== label) {
        other.draw(
          label,
          shelfYears.map((_, i) => value(i)),
        );
        previous = label;
      }
      const index = year - first,
        total = years[index]!.total;
      shelf.move(year, total);
      other.move(year, value(index));
      slider.setAttribute(
        'aria-valuetext',
        `${year}, entire shelf ${shelfQuantity(total)}, ${label} ${shelfQuantity(value(index))}, million standard cubic metres`,
      );
      action.setAttribute('aria-pressed', String(cohort));
      action.textContent = cohort ? 'Return to ' + name : 'Compare the 21 fields from 1992';
    };
  }

  return (state: ShelfState) => {
    slider.value = String(state.year);
    cursor.setAttribute('transform', `translate(${x(state.year)},0)`);
    update(state);
  };
}

/** The account, book and field links stay put when a different reader takes the pencil. */
export class ShelfPage {
  readonly element = el('section', 'ns-page');
  readonly #fields: readonly OilSeries[];
  readonly #actions: ShelfActions;
  readonly #renderer?: WebGLRenderer;
  readonly #title = el('div', 'ns-title');
  readonly #print = el('div', 'ns-print');
  readonly #question = el('span');
  readonly #plate = el('div', 'ns-plate');
  readonly #stamp = el('span', 'ns-stamp');
  readonly #sources = sources();
  #paper?: ReturnType<typeof makePaper>;
  #update?: (state: ShelfState) => void;

  constructor(fields: readonly OilSeries[], actions: ShelfActions, renderer?: WebGLRenderer) {
    this.#fields = fields;
    this.#actions = actions;
    this.#renderer = renderer;
    this.element.setAttribute('aria-label', 'Field notes on North Sea oil');
    const page = el('article');
    const nav = readerTabs((reader) => actions.reader(reader));
    const close = button('ns-close', 'Close notebook and return to Explore', () => actions.close());
    close.title = 'Close notebook (Escape)';
    close.textContent = '×';
    nav.append(close);
    const field = (name: string, year: number) => {
      const link = control('link', name, () => actions.visit(name, year));
      link.dataset.link = name;
      link.title = `${name} · ${year}`;
      preview(link, name, actions);
      return link;
    };
    const account = el('p', 'ns-account');
    account.append(
      'In 1971, ',
      field('Ekofisk', 1971),
      ' is the only field producing oil off Norway. By ',
      control('link', '1992', () => actions.seek(1992)),
      ' there are twenty-one. One field, ',
      field('Statfjord', 1979),
      ', supplies nearly a third of that year’s oil.',
    );
    const note = el('div', 'ns-note');
    const arrow = svg('svg', { viewBox: '0 0 51 54', 'aria-hidden': 'true' });
    arrow.append(svg('path', { d: 'M2 4 Q43 10 27 50L21 34M27 50L41 40' }));
    note.append(this.#question, arrow);
    const foot = el('footer');
    foot.append(
      control('refs', 'Sources & method', () => this.#sources.showModal()),
      el('span', undefined, 'Field Notes  ·  38'),
      control('reset', 'Start again', () => actions.reset()),
    );
    page.append(
      nav,
      this.#title,
      this.#print,
      el('h2', undefined, 'Oil in the North Sea'),
      account,
      note,
      this.#plate,
      foot,
    );
    this.element.append(page, this.#sources);
  }

  render(state: ShelfState) {
    const { reader, year, focus, cohort } = state;
    if (this.element.dataset.reader !== reader) {
      if (this.#paper) this.#paper.turn();
      else this.#paper = makePaper(this.element, this.#renderer);
      this.element.dataset.reader = reader;
      for (const tab of this.element.querySelectorAll<HTMLButtonElement>('[data-book]')) {
        tab.setAttribute('aria-pressed', String(tab.dataset.book === reader));
      }
      this.#title.textContent = copies[reader].title;
      showPrint(this.#print, reader);
      const heading = el('div', 'ns-heading');
      const label = el(
        'span',
        undefined,
        reader === 'energy'
          ? 'Annual oil'
          : reader === 'geography'
            ? 'Producing fields by latitude'
            : 'Water depth',
      );
      if (reader === 'energy') label.append(el('span', 'ns-unit', ' · million Sm³'));
      heading.append(label, this.#stamp);
      this.#plate.replaceChildren(heading);
      this.#update =
        reader === 'materials'
          ? materialPlate(this.#plate, this.#actions)
          : chartPlate(this.#plate, this.#fields, this.#actions, reader === 'geography');
    }
    let question = copies[reader].question;
    if (reader === 'energy') {
      if (cohort) question = 'How much oil comes from\nthose same twenty-one fields?';
      else if (focus && focus !== 'Statfjord')
        question = `What part does ${focus} play\nin the rise of Norwegian oil?`;
    }
    this.#question.textContent = question;
    this.#stamp.textContent = String(year);
    this.#update?.(state);
  }

  dispose() {
    if (this.#sources.open) this.#sources.close();
    this.#paper?.dispose();
    this.element.remove();
  }
}
