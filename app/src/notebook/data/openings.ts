// The two earthquakes invite comparison. The two Belgian towns share a march.
import type { Draft } from '../catalog';

const blanc = {
  title: 'P.-L. Blanc · Earthquakes and tsunami in November 1755 in Morocco, §4',
  url: 'https://nhess.copernicus.org/articles/9/725/2009/nhess-9-725-2009.pdf#page=4',
};

const blucher = {
  title: 'Fondation Napoléon · Blücher and the Prussians at Waterloo',
  url: 'https://www.napoleon.org/en/history-of-the-two-empires/timelines/blucher-and-the-prussians-at-waterloo/',
};

export const openings = [
  {
    id: 'lisbon',
    qid: 191055,
    title: 'The river rises',
    place: 'Lisbon',
    anchor: 'Lisbon',
    kind: 'earthquake',
    iso: '1755-11-01',
    at: [-9.13902, 38.70804],
    viewKm: 3000,
    paras: [
      'On the morning of All Saints’ Day, Charles Davy is finishing a letter. His papers tremble. There is no wind.',
      'The upper floors of his house fall in. Davy picks his way over the ruins of St Paul’s Church to the river, where a crowd kneels in prayer.',
      'Then the Tagus rises. Davy clings to a beam until the water rushes back.',
      'Reports from [[meknes|Meknes]] in Morocco describe a ruined convent. Which earthquake brought it down?',
    ],
    sources: [
      {
        title: 'Charles Davy · The Earthquake at Lisbon, 1755',
        url: 'https://sourcebooks.fordham.edu/Mod/1755lisbonquake.asp',
      },
      blanc,
    ],
  },
  {
    id: 'meknes',
    qid: 115809087,
    title: 'Two dates for one night',
    place: 'Meknes',
    anchor: 'Meknes',
    kind: 'earthquake',
    // Navigate to the index day, but keep the disagreement visible in the prose.
    iso: '1755-11-27',
    date: 'November 1755',
    // The town where the convent stood. https://whc.unesco.org/en/list/793/maps/
    at: [-5.55833, 33.88333],
    viewKm: 3000,
    paras: [
      'The Franciscan convent in Meknes lies in ruins. One account reports that the friars are safe.',
      'Some accounts blame the earthquake that struck Lisbon on 1 November. Reading the letters side by side, Paul-Louis Blanc finds evidence of a second quake inland, weeks later.',
      'European accounts put the quake on the night of 18 November. Arabic accounts place it nine nights later.',
    ],
    sources: [blanc],
  },
  {
    id: 'waterloo',
    qid: 48314,
    title: 'The road to Waterloo',
    place: 'Waterloo',
    anchor: 'Waterloo',
    kind: 'battle',
    iso: '1815-06-18',
    at: [4.41222, 50.67806],
    viewKm: 500,
    paras: [
      'At eleven on the night before the battle, a messenger reaches the Prussian commander Blücher. Wellington will stand his ground at Waterloo.',
      'Three Prussian corps set out in two columns from [[wavre|Wavre]]. A fourth stays behind.',
      'Wellington holds a ridge near Waterloo. The Prussians begin to arrive in the afternoon. That evening, with Napoleon’s army in flight, Wellington and Blücher meet near the farm of La Belle Alliance.',
    ],
    sources: [
      blucher,
      {
        title: 'National Army Museum · Battle of Waterloo',
        url: 'https://www.nam.ac.uk/explore/battle-waterloo',
      },
    ],
  },
  {
    id: 'wavre',
    qid: 920107,
    title: 'The bridge at Wavre',
    place: 'Wavre',
    anchor: 'Wavre',
    kind: 'battle',
    iso: '1815-06-18',
    end: '1815-06-19',
    at: [4.6, 50.71667],
    viewKm: 500,
    paras: [
      'The road from Namur enters Wavre by the Pont du Christ. Here on the Dyle, the Prussians who stay behind face the French under Marshal Grouchy.',
      'On 19 June, Grouchy wins the battle of Wavre. Napoleon has already lost at Waterloo.',
      'A metal figure of Christ still stands on the bridge. A small hole in its left side dates from the fighting.',
    ],
    sources: [
      {
        title: 'Ville de Wavre · Le pont du Christ',
        url: 'https://www.wavre.be/le-patrimoine-bati',
      },
      blucher,
    ],
  },
] as const satisfies readonly Draft[];
