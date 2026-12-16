// An entry is a short argument. Its glosses are invitations to inspect evidence.
// Bearings here are city/region anchors. No link is a survey of a pipeline.
const ek = 'https://ekofisk.industriminne.no/en/';
const eq = 'https://equinor.industriminne.no/en/';
export const library = {
  land: [
    'Norwegian Petroleum Museum · Ekofisk committee reports',
    ek + 'ekofisk-committee-reports/',
  ],
  vote: [
    'Norwegian Petroleum Museum · Storting approves landfalls',
    ek + 'storting-approves-landfalls/',
  ],
  deal: ['Kristin Øye Gjerde · Co-owner of oil pipeline', eq + 'co-owner-of-oil-pipeline/'],
  route: ['Norwegian Petroleum Museum · Pipelines', ek + '2315-2/'],
  gas: [
    'Norwegian Petroleum Museum · Gas starts flowing to Emden',
    ek + 'gas-starts-flowing-to-emden/',
  ],
  john: ['Norwegian Petroleum Museum · Statpipe, an achievement', eq + 'statpipe-an-achievement/'],
  spare: [
    'Norwegian Petroleum Museum · Norpipe 36/22 A booster platform unmanned',
    ek + 'norpipe-36-22-a-booster-platform-unmanned/',
  ],
  val: [
    'Norwegian Petroleum Museum · Transport of oil and gas from Valhall and Hod, “Using Norpipe”',
    'https://valhall.industriminne.no/nb/transport-of-oil-and-gas-from-valhall-and-hod-2/',
  ],
  valdate: [
    'Norwegian Petroleum Museum · Valhall, 1982',
    'https://valhall.industriminne.no/en/history/',
  ],
  rival: [
    'Encyclopedia of Greater Philadelphia · Pipelines',
    'https://philadelphiaencyclopedia.org/essays/pipelines/',
  ],
  rates: [
    'The Rise and Progress of the Standard Oil Company · p. 83',
    'https://tile.loc.gov/storage-services/public/gdcmassbookdig/riseprogressofs00mont/riseprogressofs00mont.pdf#page=95',
  ],
  tank: [
    'Gunleiv Hadland · Ekofisk 2/4 T, including the tow and positioning',
    ek + 'ekofisk-2-4-t/',
  ],
};
export const home = { energy: 'power', geography: 'coast', materials: 'concrete' };
export const titles = { energy: 'Energy & Power', geography: 'Geography', materials: 'Materials' };
export const chapters = {
  power: {
    reader: 'energy',
    where: 'North Sea',
    date: '1977',
    title: 'Who owns the way out?',
    view: 'sea',
    year: 1977,
    start:
      'Norway wants its oil and gas brought home. Follow both pipes from Ekofisk. One ends in England, the other in West Germany.',
    rows: [
      [
        'In America, Arve Johnsen learns how Rockefeller uses pipelines to squeeze rivals. Now Johnsen runs Statoil, Norway’s new state oil company.',
        'Why stop a pipeline so far from the sea?',
        'tide',
        'Pennsylvania · 1879',
      ],
      [
        'In 1973 the Phillips group needs Oslo’s consent to land abroad. Oslo insists that Statoil own half of Norpipe, the company behind both lines. Phillips agrees.',
        'You’ve struck oil just south of here. Who sets your terms?',
        'valhall',
        'Valhall · 1982',
      ],
    ],
    end: 'What is the empty space in a pipeline worth?',
    sources: ['land', 'deal', 'john', 'route', 'gas'],
  },
  tide: {
    reader: 'energy',
    where: 'Pennsylvania',
    date: '1879',
    title: 'A pipe to another railroad',
    view: 'usa',
    year: 1879,
    start:
      'To see what a second way out is worth, start in the Bradford oil country. Independent producers want to escape Rockefeller’s grip on rail freight.',
    rows: [
      [
        'Their new Tidewater pipe stops at Williamsport, far short of the Atlantic. There the crude goes straight back into railway tank cars.',
        'Follow the oil the rest of the way.',
        'rail',
        'Philadelphia · 1879',
      ],
      [
        'It sounds absurd until you ask which railroad gets the oil. The pipe puts it within reach of a rival carrier, the Philadelphia and Reading.',
        'Now look at a field with no rival carrier.',
        'valhall',
        'Valhall · 1982',
      ],
    ],
    end: 'The crucial distance is the distance to another bidder.',
    sources: ['rival', 'rates'],
  },
  rail: {
    reader: 'energy',
    where: 'Pennsylvania',
    date: 'June 1879',
    title: 'The price of a second route',
    view: 'usa',
    year: 1879,
    start:
      'At Williamsport a barrel that has come through the hills by pipe can leave for Philadelphia by rail. The old carriers face a choice.',
    rows: [
      [
        'In June the railroads cut the rate for Standard’s allies to twenty cents a barrel on crude from the oil country to Philadelphia, New York and Baltimore.',
        'Whose cargo comes first at sea?',
        'valhall',
        'Valhall · 1982',
      ],
      [
        'The independents have found another carrier. Standard’s allies answer with a cheaper rate for their own side.',
        'A century later, who wants half a pipeline?',
        'power',
        'Ekofisk · 1977',
      ],
    ],
    sources: ['rates', 'rival'],
  },
  valhall: {
    reader: 'energy',
    where: 'Valhall',
    date: '1982',
    title: 'The small print at sea',
    view: 'sea',
    year: 1982,
    start:
      'Valhall lies about 35 kilometres from Ekofisk. There is oil enough to develop the field, too little to pay for a separate pipeline to shore.',
    rows: [
      [
        'Phillips fears Ekofisk will need all the room. Talks break down. Norway’s industry minister presses both sides back to the table.',
        'How much room do they need in their best year?',
        'spare',
        'Oil line · 1980',
      ],
      [
        'Valhall wins passage. At Ekofisk its oil mixes with the rest. Once the barrels run together, there is no telling one company’s crude from another’s.',
        'Put a fault in the line. Whose wells go quiet?',
        'clause',
        'Test the contract',
      ],
    ],
    end: 'On 2 September 1982 the partners put the answer in writing.',
    sources: ['val', 'valdate', 'route'],
  },
  clause: {
    reader: 'energy',
    where: 'Valhall',
    date: '1982 contract',
    title: 'Who stops pumping?',
    view: 'sea',
    year: 1982,
    start:
      'If space runs short, Valhall must stop. The seven fields of the Ekofisk group have first claim on the pipelines.',
    rows: [
      [
        'Norpipe’s permit lets outsiders use the lines on certain terms. It still takes years of bargaining to settle whose oil can travel when something goes wrong.',
        'Was the fear of a full pipe borne out?',
        'spare',
        'Oil line · 1980',
      ],
      [
        'The map gives Valhall and Ekofisk the same ports. The contract gives them very different rights.',
        'Try giving a producer a second exit.',
        'tide',
        'Pennsylvania · 1879',
      ],
    ],
    end: 'The contract settles the question before a fault occurs.',
    sources: ['val', 'valdate', 'deal'],
  },
  spare: {
    reader: 'energy',
    where: 'Teesside oil line',
    date: '1980',
    title: 'Room to spare',
    view: 'sea',
    year: 1980,
    start:
      'The Greater Ekofisk fields reach their peak. Even now, more than half the capacity of the oil pipeline to Teesside stands unused.',
    rows: [
      [
        'The builders allow for new discoveries. They put two pumping platforms along the way to help push the oil to England. One proves redundant.',
        'Who should get the spare room?',
        'valhall',
        'Valhall · 1982',
      ],
      [
        'In the earlier talks, Phillips argues that Ekofisk may need all the room itself. The next producer still has to bargain for a place.',
        'Ask what happens if a pump fails.',
        'clause',
        'Contract · 1982',
      ],
    ],
    end: 'Who gets the spare room?',
    sources: ['spare', 'val'],
  },
  bargain: {
    reader: 'energy',
    where: 'Norway',
    date: '1973',
    title: 'Six seats apiece',
    view: 'sea',
    year: 1973,
    start:
      'On 26 April, Norway’s parliament votes 90 to 3 to let Ekofisk’s oil and gas land abroad. Work on the oil pipeline begins the very next day.',
    rows: [
      [
        'The partners are still settling a question a schoolchild could put to them. What happens if the vote is six against six?',
        'Follow the first line into service.',
        'spare',
        'Teesside · 1980',
      ],
      [
        'The Norwegian side holds six seats. Phillips and its partners hold six. The Norwegian chairman has no deciding vote. Decisions must be unanimous.',
        'Try getting a third party into that pipe.',
        'valhall',
        'Valhall · 1982',
      ],
    ],
    end: 'Each partner can hold up a decision. Neither can take one alone.',
    sources: ['deal', 'vote', 'land'],
  },
  coast: {
    reader: 'geography',
    where: 'North Sea',
    date: '1973–77',
    title: 'Which coast is nearer?',
    view: 'sea',
    year: 1977,
    start: 'Eigerøy lies closer to Ekofisk than Teesside does. Now give the same chart to a diver.',
    rows: [
      [
        'Off Norway the bottom falls away. In the Norwegian Trench the committee reports depths of 372 metres. The English route goes no deeper than 92.',
        'Measure the sea downwards.',
        'depth',
        'Compare depths',
      ],
      [
        'A pipe that breaks must be mended where it lies. In the early seventies that one condition puts the nearer coast beyond the repair crew’s reach.',
        'Another field. The same trench. Count the crossings.',
        'cross',
        'Statfjord · 1985',
      ],
    ],
    end: 'Gas poses another problem. Norway has too few buyers for all that Ekofisk can supply.',
    sources: ['land', 'vote', 'john', 'route'],
  },
  cross: {
    reader: 'geography',
    where: 'Statfjord',
    date: '1985',
    title: 'Twice across the trench',
    view: 'north',
    year: 1985,
    start:
      'In 1985 gas from Norway’s share of Statfjord crosses the Norwegian Trench on its way to Kårstø.',
    rows: [
      [
        'The plant takes out the natural gas liquids. The dry gas now goes to sea again, crossing the very trench that once kept Ekofisk’s oil from coming home.',
        'Follow it back out to sea.',
        'south',
        'Trace the dry gas',
      ],
      [
        'At Ekofisk the new system meets an old acquaintance. The line to Emden can carry gas from both fields.',
        'What made the nearer coast so hard to reach?',
        'coast',
        'Ekofisk · 1977',
      ],
    ],
    end: 'Norway gets a processing plant on the way to a foreign market.',
    sources: ['john', 'gas', 'land'],
  },
  concrete: {
    reader: 'materials',
    where: 'Ekofisk',
    date: '1973–77',
    title: 'Buying time with concrete',
    view: 'sea',
    year: 1977,
    start:
      'A storm can keep tankers from loading at Ekofisk. Where do you put the oil if the wells keep pumping?',
    rows: [
      [
        'In Stavanger, builders cast a tank big enough for a million barrels. They float it out to the field and sink it. In 1974 the wells can wait out a storm.',
        'How do you move a 215,000-tonne tank?',
        'tow',
        'Stavanger · 1973',
      ],
      [
        'Then, in October 1975, oil starts flowing to England by pipe. The tank loses its first job almost as soon as it begins. Why keep oil waiting now?',
        'Look for the heavier liquid.',
        'settle',
        'Ekofisk · 1977',
      ],
    ],
    end: 'The tank is still there in 1977.',
    sources: ['tank', 'route'],
  },
  tow: {
    reader: 'materials',
    where: 'Stavanger',
    date: 'June 1973',
    title: 'Four metres to spare',
    view: 'sea',
    year: 1973,
    start:
      'Six tugs take a floating concrete tank in tow at Stavanger on 21 June. Two pull ahead, two stand astern and one works on either side.',
    rows: [
      [
        'The floating tank draws 66 metres. The sea at the spot where it must stand is 70 metres deep. A last survey of the bottom has already delayed the tow.',
        'Compare the two measurements.',
        'clearance',
        'The last metres',
      ],
      [
        'On 1 July the tank reaches Ekofisk. The crew pumps water into it and checks the position one last time before it settles on the seabed.',
        'What happens when the pipeline comes?',
        'settle',
        'Ekofisk · 1977',
      ],
    ],
    end: 'At the field only four metres separate the floating tank from the bottom.',
    sources: ['tank'],
  },
  settle: {
    reader: 'materials',
    where: 'Ekofisk',
    date: '1977',
    title: 'A tank with a second job',
    view: 'sea',
    year: 1977,
    start:
      'For a tanker, oil in the concrete tank is a cargo waiting for fair weather. For the pipeline to Teesside it is time for water to settle out.',
    rows: [
      [
        'Leave the mixture still long enough and the last drops of water sink to the bottom. Gravity does the work inside the tank.',
        'Take away the pipe for a moment.',
        'before',
        'Ekofisk · 1974',
      ],
      [
        'The tank comes into service in 1974. A year later, the pipeline changes the reason for keeping it.',
        'Where does all that concrete come from?',
        'tow',
        'Stavanger · 1973',
      ],
    ],
    sources: ['tank', 'route'],
  },
};
chapters.pennCoast = {
  reader: 'geography',
  where: 'Pennsylvania',
  date: '1879',
  title: 'An inland port for oil',
  view: 'usa',
  year: 1879,
  start:
    'A pipeline built to get oil to the Atlantic comes to an end in the hills of Pennsylvania. At Williamsport, look for the road that is already there.',
  rows: [
    [
      'The Philadelphia and Reading Railroad can take the crude the rest of the way. A place with a choice of carriers can do business with the coast long before a pipe gets there.',
      'Find the other end of the railway bargain.',
      'rail',
      'Philadelphia · 1879',
    ],
    [
      'An oilman can think of Williamsport as a port. It is where one kind of transportation hands its cargo to another.',
      'Try measuring distance from an offshore well.',
      'coast',
      'Ekofisk · 1977',
    ],
  ],
  sources: ['rival', 'rates'],
};
chapters.pennIron = {
  reader: 'materials',
  where: 'Pennsylvania',
  date: '1879',
  title: 'Six inches of iron',
  view: 'usa',
  year: 1879,
  start:
    'A line of wrought iron only six inches across can move 250 barrels of oil an hour from the Bradford region to Williamsport.',
  rows: [
    [
      'A tank car carries one load away from the end of the pipe. The pipe keeps filling the next. At that rate, a full day’s flow amounts to six thousand barrels.',
      'See which railroad gets the loads.',
      'rail',
      'Williamsport · 1879',
    ],
    [
      'Where a continuous stream meets a succession of vehicles, somebody has to keep the two in step.',
      'Make those vehicles tankers in a storm.',
      'concrete',
      'Ekofisk · 1977',
    ],
  ],
  sources: ['rival', 'rates'],
};
