import { chapters, library } from '../landfall/leaves.js';
import { scenes, eventNotes } from './readings.js';
import { oilAmount, output } from '/src/ground/oil.ts';

// Editorial locations are regional references for finding a page, never a track,
// a claim about the exact position of a ship or a country's production site.
const places = {
  a1: ['Ostend', 1928, 2.92, 51.22, 'Which company gains the most by leaving its name off a deal?'],
  a2: ['Bahrain', 1930, 50.55, 26.04, 'What can a geologist see across a border he cannot cross?'],
  a3: ['Jeddah', 1933, 39.18, 21.49, 'Why look for the signature on the opposite coast?'],
  a4: [
    'Washington',
    1948,
    -77.04,
    38.9,
    'How do you get into the Saudi oil business from Washington?',
  ],
  b1: [
    'Mexico City',
    1938,
    -99.14,
    19.43,
    'What would a seamstress give up for Mexico to own its oil?',
  ],
  b2: [
    'Le Havre',
    1939,
    0.11,
    49.49,
    'Can Mexico take over its oil industry and still lose a cargo in France?',
  ],
  b3: [
    'Abadan',
    1951,
    48.28,
    30.34,
    'A tanker is already full. How can a single line on a receipt stop it sailing?',
  ],
  b4: [
    'Tokyo Bay',
    1953,
    139.78,
    35.43,
    'Why does a Japanese buyer send its own ship all the way to Iran?',
  ],
  c1: [
    'Westminster',
    1956,
    -0.12,
    51.5,
    'Suez closes. How can Britain get more voyages out of the same ships?',
  ],
  c2: [
    'Kharg Island',
    1965,
    50.32,
    29.25,
    'Suez is open. Why send a tanker all the way round Africa?',
  ],
  c3: ['Suez Canal', 1967, 32.35, 30.55, 'Which tankers do you miss if you follow only the oil?'],
  c4: [
    'Europoort',
    1968,
    4.09,
    51.95,
    'A tanker can go around Suez. What can’t she go around at Rotterdam?',
  ],
  d1: [
    'Caracas',
    1949,
    -66.9,
    10.5,
    'Why would Venezuela want its oil laws translated into Arabic?',
  ],
  d2: [
    'Cairo',
    1959,
    31.25,
    29.96,
    'What brings a Venezuelan oil minister to a yacht club on the Nile?',
  ],
  d3: [
    'Baghdad',
    1960,
    44.37,
    33.32,
    'Four founders of OPEC face the same gulf. Where is the fifth?',
  ],
  d4: [
    'Kuwait City',
    1973,
    47.98,
    29.37,
    'Watch Iran. Why is it in the room one day and gone the next?',
  ],
  e1: ['Netherlands', 1973, 5.29, 52.1, 'On a car-free Sunday, what pulls up at a petrol pump?'],
  e2: [
    'Dutch border',
    1973,
    6.1,
    51.9,
    'Who can still sell fuel abroad when Dutch motorists are told to stay home?',
  ],
  e3: ['Rotterdam', 1974, 4.4, 51.94, 'When oil runs short in Rotterdam, why look west?'],
  f1: [
    'Cornwall',
    1967,
    -6.08,
    50.04,
    'Why does a tanker wreck make a prime minister defend his holiday plans?',
  ],
  f2: [
    'Brussels',
    1969,
    4.35,
    50.85,
    'What is a tourist attraction doing in a treaty on oil spills?',
  ],
  power: ['Ekofisk', 1977, 3.21854, 56.54031, 'Norway has the oil. Who owns the way out?'],
  tide: [
    'Bradford',
    1879,
    -78.5,
    41.91,
    'Why build a pipeline that stops so far short of the sea?',
  ],
  rail: [
    'Philadelphia',
    1879,
    -75.16,
    39.95,
    'What happens to the price of a train ride when a pipeline opens?',
  ],
  valhall: [
    'Valhall',
    1982,
    3.39476,
    56.27391,
    'What can the owner of a pipe ask of a rival who needs it?',
  ],
  clause: [
    'Valhall',
    1982,
    3.39476,
    56.27391,
    'When both fields want the pipe, whose oil comes first?',
  ],
  spare: ['Teesside', 1980, -1.18, 54.63, 'Who controls the empty space in an oil pipeline?'],
  bargain: [
    'Ekofisk',
    1973,
    3.21854,
    56.54031,
    'Who breaks the tie when the two sides have six votes apiece?',
  ],
};
export const themes = [
  ['Who gets a seat at the table?', ['d1', 'd2', 'd3', 'd4']],
  ['The voyage nobody counts', ['c1', 'c2', 'c3', 'c4']],
  ['Whose oil is it in a foreign port?', ['b1', 'b2', 'b3', 'b4']],
  ['The company outside the line', ['a1', 'a2', 'a3', 'a4']],
  ['Who owns the way out?', ['tide', 'rail', 'bargain', 'power', 'spare', 'valhall', 'clause']],
  ['A Sunday without cars', ['e1', 'e2', 'e3']],
  ['The beach and the treaty', ['f1', 'f2']],
];
export const pages = {};
for (const [id, [name, year, lon, lat, cue]] of Object.entries(places)) {
  const old = chapters[id];
  const article = old
    ? { ...old, place: old.where, refs: old.sources.map((k) => library[k]), detail: true }
    : scenes[id];
  pages[id] = {
    ...article,
    id,
    name,
    year,
    at: [lon, lat],
    cue,
    tag: name + ' · ' + year,
    km: old
      ? old.view === 'usa'
        ? 1060
        : 1815
      : { c2: 5600, b4: 4200, a2: 2400, a3: 4400, c3: 4750 }[id] || 3500,
  };
}
// An entry can be discovered where its consequences or counterparties appear.
// The named place on a cue and the destination printed below it stay distinct.
const echoes = [
  [
    'c2',
    'Cape of Good Hope',
    18.48,
    -34.36,
    'Suez is open. What brings a fully laden tanker round this cape?',
  ],
  [
    'c2',
    'Europoort',
    4.09,
    51.95,
    'How can a ship ride higher after a month at sea with her cargo intact?',
  ],
  ['c2', 'Suez Canal', 32.35, 30.55, 'This canal is open. Why does a tanker from Iran pass it by?'],
  ['b4', 'Sunda Strait', 105.9, -5.9, 'Who sent a tanker through here to buy directly from Iran?'],
  ['b4', 'Abadan', 48.28, 30.34, 'Which buyer sends its own ship to deal directly with Iran?'],
  [
    'b2',
    'Mexico',
    -99.14,
    19.43,
    'Whose oil does a French court think it is when the tanker arrives?',
  ],
  [
    'a2',
    'Dhahran',
    50.12,
    26.3,
    'What can a geologist see from a hill across the water in Bahrain?',
  ],
  [
    'a1',
    'Kuwait',
    47.98,
    29.37,
    'Why does a deal signed in Belgium leave Kuwait outside a red line?',
  ],
  [
    'd3',
    'Venezuela',
    -66.9,
    10.5,
    'Why is Venezuela signing a pact in Baghdad with four Gulf producers?',
  ],
  ['d4', 'Iran', 53.4, 32.4, 'Which decision in Kuwait does Iran join, and which does it sit out?'],
  ['power', 'Emden', 7.2, 53.36, 'Why does Norwegian gas come ashore in West Germany?'],
  ['power', 'Teesside', -1.18, 54.63, 'Why does Norwegian oil come ashore in England?'],
  ['f1', 'Kuwait', 47.98, 29.37, 'Where does this cargo end up while Suez is still open?'],
];
export const anchors = [
  ...Object.values(pages)
    .filter((p) => p.id !== 'clause')
    .map((p) => ({ ...p, key: p.id })),
  ...echoes.map(([key, name, lon, lat, cue], i) => ({
    key,
    id: 'ref' + i,
    name,
    at: [lon, lat],
    year: pages[key].year,
    cue,
    echo: true,
  })),
];
export { eventNotes };
const format = (n) =>
  oilAmount(n, 'countries', true).replace(' Mt', ' million tonnes').replace(/ t$/, ' tonnes');
const source = [
  'Michael Ross & Paasha Mahdavi, Oil and Gas Data, 1932–2014 · Harvard Dataverse',
  'https://doi.org/10.7910/DVN/ZTPW0Y',
];
const pct = (n) => n.toLocaleString('en-US', { maximumSignificantDigits: 2 });
const labels = (p, y) => p.name + ' · ' + y;
export function figure(rows, p, year, otherId) {
  const id = p.id + '-' + year,
    now = output(p, year);
  if (!now) return;
  const back = year - 10,
    then = output(p, back);
  const candidates = rows.filter((x) => x !== p && output(x, year) > 0);
  // A pair must have two actual observations at both ends to change places.
  // Judge a change in order only within one pair, never as a global ranking.
  const flipped =
    then > 0
      ? candidates.filter(
          (x) => output(x, back) > 0 && (output(x, back) - then) * (output(x, year) - now) < 0,
        )
      : [];
  const closest = (group) =>
    group.reduce(
      (a, b) =>
        !a || Math.abs(Math.log(output(b, year) / now)) < Math.abs(Math.log(output(a, year) / now))
          ? b
          : a,
      null,
    );
  const peer = candidates.find((x) => x.id === otherId) || closest(flipped) || closest(candidates);
  const swapped = flipped.includes(peer);
  const a = swapped && output(peer, back) > then ? peer : p,
    b = a === p ? peer : p;
  const cue = swapped
    ? 'In ' +
      back +
      ', ' +
      a.name +
      ' produced more oil than ' +
      b.name +
      '. Which leads ten years on?'
    : peer
      ? 'Where else produces about as much oil as ' + p.name + '?'
      : 'How much oil came from ' + p.name + '?';
  const here = {
    kind: 'figure',
    id,
    key: id,
    year,
    name: p.name,
    tag: labels(p, year),
    at: p.at,
    km: 5100,
    cue,
    place: p.name,
    date: String(year),
    refs: [source],
    links: [],
    series: p,
  };
  if (peer) {
    const value = output(peer, year),
      ratio = Math.max(now, value) / Math.min(now, value);
    if (!swapped && ratio > 1.15)
      here.cue = 'How far apart are ' + p.name + ' and ' + peer.name + ' in oil output?';
    here.peer = peer;
    here.title = swapped
      ? 'Two producers change places'
      : ratio < 1.15
        ? 'A near match in oil output'
        : 'The difference in output';
    here.start = swapped
      ? 'Look at ' +
        a.name +
        ' and ' +
        b.name +
        ' in ' +
        back +
        '. ' +
        a.name +
        ' produced ' +
        format(output(a, back)) +
        ' of oil that year. ' +
        b.name +
        ' produced ' +
        format(output(b, back)) +
        '.'
      : 'In ' +
        year +
        ' the estimate for ' +
        p.name +
        ' is ' +
        format(now) +
        ' of oil. For ' +
        peer.name +
        ' it is ' +
        format(value) +
        '.';
    here.copy = swapped
      ? 'By ' +
        year +
        ', ' +
        b.name +
        ' has pulled ahead. Its output is ' +
        format(output(b, year)) +
        ', against ' +
        format(output(a, year)) +
        ' for ' +
        a.name +
        '.'
      : ratio < 1.15
        ? 'The two estimates are within ' +
          pct(Math.ceil(100 * (ratio - 1))) +
          '% of each other. Do you see the same choices of route to the sea?'
        : 'The larger figure is about ' +
          pct(ratio) +
          ' times the smaller. How much of that oil could either producer send abroad?';
    here.peerCue = swapped
      ? 'What sort of coast does the other producer have?'
      : 'Look for the coast from here.';
    here.other = peer.id + '-' + year + '-' + p.id;
    if (then > 0) here.earlier = p.id + '-' + back + (output(peer, back) > 0 ? '-' + peer.id : '');
  } else {
    here.title = p.name;
    here.start = 'The estimate for ' + year + ' is ' + format(now) + ' of oil.';
  }
  here.comparison = swapped
    ? ['What did five producers promise to refuse?', 'd3']
    : ['Why stop a pipeline short of the sea?', 'tide'];
  here.end = swapped
    ? 'Does the larger producer get to set the terms? Look at what happened when oil companies offered one country a deal at the expense of the others.'
    : 'The figures tell us how much oil came out of the ground. To see what a choice of buyers is worth, try a place where one short pipe put a second railroad within reach.';
  if (peer && !swapped && now === output(peer, year))
    here.copy = 'The two estimates are equal. Would each producer have the same choice of buyers?';
  return here;
}
export function entry(key, rows) {
  if (pages[key]) return pages[key];
  const [id, year, peer] = key.split('-');
  return figure(
    rows,
    rows.find((r) => r.id === id),
    Number(year),
    peer,
  );
}
