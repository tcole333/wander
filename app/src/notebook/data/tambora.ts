// The eruption and two scenes from the following summer. See stories/tambora/story.md
// for the longer accounts, source notes and locations.
import type { Draft } from '../catalog';

export const tambora = [
  {
    id: 'tambora',
    qid: 3591483,
    title: 'Three columns of flame',
    place: 'Sumbawa',
    anchor: 'Tambora',
    iso: '1815-04-10',
    at: [118, -8.25],
    viewKm: 1560,
    kind: 'volcanic eruption',
    paras: [
      'At about seven in the evening, the Rajah of Sanggar sees three columns of flame rise from Tambora’s crater and merge high in the air.',
      'Stones fall on the village. A whirlwind flattens nearly every house. On every side of the peninsula, glowing ash flows reach the sea.',
      'High above the ash, sulfur dioxide turns into droplets of sulfuric acid. The veil spreads around the world, dimming the sun.',
      'The next year, New England sees [[snow|snow in June]]. Across the Atlantic, rain keeps a circle of writers indoors by [[geneva|Lake Geneva]].',
    ],
    sources: [
      {
        title: 'Sophia Raffles, ed. · The Rajah’s account, pp. 248–250',
        url: 'https://archive.org/details/memoiroflifepubl00raff',
      },
      { title: 'H. Zollinger · Tambora, 1855', url: 'https://doi.org/10.3931/e-rara-10991' },
      {
        title: 'C. Raible et al. · The effects of Tambora, 2016',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6686350/',
      },
    ],
  },
  {
    id: 'snow',
    title: 'Snow in June',
    place: 'New England',
    anchor: 'Cabot',
    iso: '1816-06-06',
    end: '1816-06-08',
    at: [-72.2961, 44.4013],
    viewKm: 1510,
    kind: 'cold wave',
    paras: [
      'On 5 June, Salem, Massachusetts, bakes at 92 °F. By sunset the next day, the thermometer reads 43 °F.',
      'Snow falls across Maine, New Hampshire and Vermont. In Cabot it lies eighteen inches deep. In July and August, frost kills beans, corn and potatoes.',
      'New Englanders call 1816 the poverty year.',
      'That summer, a ghost story takes shape by [[geneva|Lake Geneva]].',
    ],
    sources: [
      {
        title: 'Sidney Perley · Historic Storms of New England, ch. 53',
        url: 'https://archive.org/details/historicstormsof00perl',
      },
      {
        title: 'Thomas Robbins · Diary, 4–5 September 1816',
        url: 'https://archive.org/details/diaryofthomasrob01robb',
      },
      {
        title: 'Samuel G. Goodrich · Recollections of a Lifetime, vol. 2',
        url: 'https://archive.org/details/recollectionsofl02good',
      },
    ],
  },
  {
    id: 'geneva',
    title: 'A summer indoors',
    place: 'Lake Geneva',
    anchor: 'Lake Geneva',
    iso: '1816-07-01',
    date: 'Summer 1816',
    at: [6.1833, 46.2203],
    viewKm: 1370,
    kind: 'natural disaster',
    paras: [
      'Rain keeps Mary Godwin, Percy Shelley and Lord Byron indoors for days. Byron proposes that each of them write a ghost story.',
      'Mary’s becomes Frankenstein. She recalls that wet summer in the novel’s 1831 introduction.',
      'To the north, in Aarau, it rains on twenty-eight of July’s thirty-one days.',
    ],
    sources: [
      {
        title: 'Mary Shelley · Introduction to Frankenstein, 1831',
        url: 'https://www.gutenberg.org/ebooks/42324',
      },
      {
        title: 'S. Brönnimann and D. Krämer · The year without a summer',
        url: 'https://doi.org/10.4480/GB2016.G90.02',
      },
      {
        title: 'A. Schurer et al. · The European summer of 1816',
        url: 'https://doi.org/10.1088/1748-9326/ab3a10',
      },
    ],
  },
] as const satisfies readonly Draft[];
