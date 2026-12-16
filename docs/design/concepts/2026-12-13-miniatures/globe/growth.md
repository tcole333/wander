# A trading harbor and a settlement through time

![Singapore in 1830, 1913 and 1992. Kraków in 950, 1280 and 1500.](evolution.jpg)

Keep one landmark in the same place and let the visitor watch what happens around it.
The red roof on Singapore’s pier stays put as the ships change. Kraków’s hill stays in
the foreground while a second center forms around the market. In both scenes the ruler
can stop halfway through a change or run backward.

## Singapore · 1830–1992

Try 1875 and 1913. The junk and steamer share the waterfront long enough to see their
different silhouettes. Then run from 1960 to 1992. The wharf opens up, one gantry
reaches over the water and a second follows. At an 81 km view the gap between the
ships matters as much as the rigging. Looking along the booms closes the gap between
their rails, so the starting view looks across them.

The [National Library Board’s account of the shipyards](https://biblioasia.nlb.gov.sg/all-sections/vol-15-issue-2-jul-sep-2019-shipyards-keppel-sembawang/)
dates the coaling wharf at New Harbour to 1852 and King’s Dock to 1913.
[The port during the opening of the Suez Canal](https://www.nlb.gov.sg/main/article-detail?cmsuuid=15fcae20-2e3d-4eec-b5ab-2384f1aac2b9)
gives the overlap of sail and steam. [Singapore Nautilus, p. 40](https://www.mpa.gov.sg/docs/mpalibraries/default-document-library/who-we-are/newsroom-resources/singapore-nautilus/sn30-full-pdf.pdf?sfvrsn=76ee3dfc_2#page=42)
places the start of container operations at Tanjong Pagar in 1972. The
[National Library Board’s port photographs](https://curiocity.nlb.gov.sg/digital-stories/singapore-maritime-odyssey/singapore-maritime-odyssey-after-independence/)
include a 1992 view of containers and cranes.

The river trade, New Harbour and Tanjong Pagar share one invented waterfront on the
south coast. The old shed ties the views together. The numbers of boats, stacks and
cranes carry no cargo or traffic estimates. A vessel leaving the scene says nothing
about the last use of its kind.

## Kraków · 950–1500

Start at 950, stop at 1280, then drag slowly through 1290–1365. The market opens before
the walls close around it. The high spire comes last. The hill, market and gate are
separate shapes at a 106 km view. At 360 km keep the outline of the wall and high roof.
There is little room to pick out individual houses at that distance.

The [city history](https://www.krakow.pl/nasze_miasto/1115%2Cartykul%2Chistoria.html)
describes the timber enclosure on Wawel Hill, the early stone buildings and the
market plan of 1257. [The city’s account of the walls](https://krakow.pl/getHtml?dok_id=242308)
guides the turn from the late 13th to the 14th century. The parish records the
[building of St Mary’s](https://mariacki.com/en/st-marys-basilica/history-of-the-basilica/)
and dates the [taller tower’s Gothic spire](https://mariacki.com/en/st-marys-basilica/st-marys-towers/)
to 1478.

The town sits just inland so the enlarged gate reaches the Vistula. The street plan,
stonework, order of wall sections and number of dwellings are illustrative. The study
makes no population estimate. Both studies use the current globe relief. The dates
between milestones pace the changes. The ends of each study bound the example only.

## Run locally

From the checkout’s `app/` directory with the global build available, use the local
[study server](evolve.mjs). If the study lives in a different worktree, point
`study` to its absolute directory and stay in the app with the data.

```sh
study=../docs/design/concepts/2026-12-13-miniatures/globe
node "$study/evolve.mjs"
```

Open `/harbor` or `/town` at the printed loopback address. Use the brass ruler, a date
button or the small slider. Play runs through the dates in 15 seconds from the first
year. Dragging the ruler takes over. Recenter restores the starting camera and ruler
width, keeping an in-range date. Outside the study years, choose a date to return.

```sh
sh scripts/slot.sh heavy node "$study/evolve.mjs" --stills
sh scripts/slot.sh heavy node "$study/evolve.mjs" --film
```

Each command accepts an optional `harbor` or `town`. Output goes to
`../build/miniatures/growth` or `WANDER_STUDY_OUTPUT`. The first command captures five
dates per place and checks the day, view, visible groups, progress and projected extent
on rewind. The second writes 360 JPEG frames per place at 24 frames per second.
The controls appear only on the interactive page.

[The Vite plugin](studio.mjs) adds the models to the local Explore scene in memory.
[The controls](timeline.mjs) seek Explore’s clock. [The geometry](growth.mjs) reads
its absolute day. Each pier, house, wall or boat is built once and its shadow follows
the same transform. This study shows one selected place at a time. The ships,
storehouses, market stalls, cottages and wall sections can be reused where their forms
fit. The two layouts and the skyline on Wawel belong to these examples. A crowded
regional layer would need a simpler drawing at distance and its own measurement.
