import type { Draft } from '../catalog';

const installation = {
  title: 'Norwegian Petroleum Museum · Building Ekofisk 2/4 A',
  url: 'https://ekofisk.industriminne.no/en/ekofisk-24-a-en/',
};
const firstOil = {
  title: 'ConocoPhillips Norway · Gulftide and well A-13',
  url: 'https://www.conocophillips.no/news-media/story/new-life-for-the-retired-christmas-tree-from-ekofisk/',
};

// July places the ruler in the year of the crossing. The two points represent
// the field and the port, not an individual well or a particular loading berth.
export const ekofisk: Draft[] = [
  {
    id: 'ekofisk',
    title: 'First oil at Ekofisk',
    place: 'Norwegian North Sea',
    anchor: 'Ekofisk',
    kind: 'field',
    at: [3.21854, 56.54031],
    viewKm: 1050,
    iso: '1973-07-01',
    date: '1971–74',
    paras: [
      'In June 1971, wells on the seabed feed a mobile rig called Gulftide. The field begins ordinary production in 1972. The steel legs of a new platform, Ekofisk 2/4 A, go in that same year.',
      'The crane ship Challenger is waiting. [[rotterdam-2-4-a-1973|What holds up the deck in Rotterdam?]]',
      'In June 1973, Challenger lifts the deck sections onto the legs. On 25 April 1974, the platform produces its first oil.',
    ],
    sources: [
      {
        title: 'Norwegian Petroleum · Ekofisk field',
        url: 'https://www.norskpetroleum.no/en/facts/field/ekofisk/',
      },
      {
        title: 'Norwegian Offshore Directorate · Annual field output',
        url: 'https://factpages.sodir.no/en/field/TableView/Production/Saleable/Yearly',
      },
      installation,
      firstOil,
      {
        title: 'Norwegian Petroleum Museum · First oil from a fixed platform',
        url: 'https://ekofisk.industriminne.no/en/first-oil-production-from-a-fixed-norwegian-platform/',
      },
    ],
  },
  {
    id: 'rotterdam-2-4-a-1973',
    title: 'The missing deck',
    place: 'Port of Rotterdam',
    anchor: 'Rotterdam',
    kind: 'port',
    at: [4.48, 51.92],
    viewKm: 740,
    iso: '1973-07-01',
    date: '1973',
    paras: [
      'In Rotterdam, a section of the deck for Ekofisk 2/4 A falls as workers load it onto a barge. A strike at the yard delays the work again. In April the tow finally gets under way, only for a storm to turn it back.',
      'The sections reach the field in May. In June, the crane ship Challenger lifts them onto the steel legs out in the North Sea.',
      'With the deck still in Rotterdam, [[ekofisk|how could oil already be flowing at Ekofisk?]]',
    ],
    sources: [installation, firstOil],
  },
];
