# Six places around Øresund

![The three harbors and three towns in 1500 from a 138 km view](sound.jpg)

Leave the strait open. Set the date to 1500 and switch from Region to Strait,
then North and South. In North, drag back through 1429. A small landing faces
the brick tower before the larger wharf and its square sail appear. Return to Strait
and use Play to see how the two sides fill in at different times.

## How big?

![The same two groups at 70, 100 and 145 percent in 1500](sizes.jpg)

Start at **100%**. These crops hold the 138 km camera and the date still. The size
slider changes the pieces and their spacing within each town. The anchors stay fixed.
The percentages refer only to the chosen model size.

- At 70% there is plenty of water. In the wider 260 km view, small houses and boats
  become hard to distinguish.
- At 100% the sails, towers and the space between the shores survive the wider view.
  At 138 km, the projected boxes of the northern pair have 20 pixels between them
  horizontally in a 1440 × 900 window. The edge of the Copenhagen ship clears the
  nearby event.
- At 145% the northern ship nearly reaches the opposite bank. The boxes overlap
  by 27 pixels horizontally and the ship at Copenhagen crowds the event. The
  boxes include empty corners. Inspect the outlines before judging a collision.

The northern display anchors are spread along the coasts to leave the channel clear.
Town positions shift inland, and the landings follow the modern relief. The models
use an exaggerated size, and the order and duration of individual additions are
illustrative. They carry no estimates of people, cargo or the number of ships.
Each site shows one role. A port can also have houses and a town can also have trade.

## The weight of the metal

![The two finishes under the same lamp, with Helsingør and Helsingborg above, Copenhagen and Malmö below](finishes.jpg)

Compare **Original** and **Cast brass** in the panel. The switch holds the camera,
clock, placement, size and membership of every group still. Open `/brass` for the
heavier finish or `/sound` for the original on the local study server.

Give each building a dark bronze footing with a narrow catching edge. Use brass on
the joints, gunwales and rims. Leave the larger painted surfaces in colored enamel.
The red and green sails still tell the harbors apart. Let the raised edge pick up
the actual lamp as the globe turns. The deeper shadow is strongest beneath the
quay and hull. A continuous platform under a whole town would hide the ground
between the buildings.

The close views benefit most. At the scale of the whole strait, keep the dark base
and roof color. Fine rivets and the smaller fittings can wait until inspection.
The brass study uses one level of detail throughout to make those judgments
possible.

In 1500, the six sites together use 35,116 instanced triangles with the original
finish and 55,020 with brass. Both use 37 active surface groups before the shadow
pass. These counts cover the models alone. The study retains both sets of meshes
in memory to switch instantly and draws only the chosen set. Frame time and memory
on other devices are open questions. All 60 pairs of stills have matching camera,
day, model scale, screen centers and sets of objects.

## What sets the sequence

- [Copenhagen](<https://trap.lex.dk/Middelalderen_i_K%C3%B8benhavn>) grows from a landing into the larger harbor.
  [Malmö’s early history](<https://malmo.se/Uppleva-och-gora/Arkitektur-och-kulturarv/Malmos-historia/Stadens-historia/Stadens-ursprung.html>) places the coastal town in the first
  half of the 13th century. [Helsingør](<https://www.helsingor.dk/nyheder-og-fakta/nyheder-og-presse/nyheder/2026/juni/helsingoer-fejrede-600-aar>) has a smaller landing
  before its 1426 privileges and the Sound dues of 1429. The striped sails
  distinguish the three ports. The [Bremen cog](<https://www.dsm.museum/en/museum/exhibitions/bremen-cog>) informs the general
  merchant ship silhouette. No individual voyage or flag is implied.
- [Lund](<https://bevaringsprogram.lund.se/wiki/Stadsbildens_framv%C3%A4xt/Bebyggelsehistorik_1000-1700/1100-talet._Det_kyrkliga_byggandet_f%C3%B6r%C3%A4ndrar_staden>) opens with a stone church, after the cathedral’s consecration
  in 1145. The [brick cathedral in Roskilde](<https://whc.unesco.org/en/list/695/>) takes shape across
  the 12th and 13th centuries. [Helsingborg’s square brick tower](<https://www.lansstyrelsen.se/skane/besoksmal/kulturmiljoer/karnan-i-helsingborg.html>)
  replaces the earlier tower in the early 14th century. The buildings are
  recognizable types drawn for this view. The study ends in 1500.

## Run locally

From the checkout’s `app/` with the global data build available, run these commands.
If the models live in a separate worktree, use its absolute study path.

```sh
study=../docs/design/concepts/2026-12-13-miniatures/globe
node "$study/evolve.mjs" --sound
```

Open the printed loopback address. The upper panel takes the place of Meanwhile in
this study. The event marks, camera and brass ruler are Explore’s. The panel and
ruler seek the same clock. Change the size from 55% to 150%, click the size reading
to reset it, and turn Names off to judge the silhouettes alone. Only 1150–1500
has models. The four views are 260, 138, 60 and 74 km wide.

```sh
sh scripts/slot.sh heavy node "$study/evolve.mjs" --sound --stills
sh scripts/slot.sh heavy node "$study/evolve.mjs" --sound --film
```

[The capture script](sound-capture.mjs) writes to `../build/miniatures/sound` or
`WANDER_STUDY_OUTPUT`. Add `--brass` to either capture for the heavier finish,
which defaults to `../build/miniatures/brass`. The first command records four views, five dates and three
sizes. It checks the selected parts, bounds, labels, camera and day on rewind at
100%. The second records a 37.5 second sequence as 900 JPEGs at 24 fps.

[The regional scene](sound.mjs) instances [the common parts](sound-pieces.mjs)
across the six places. Each type shares its enamel and metal passes. The six sites
share one local shadow map. [The controls](sound-controls.mjs) change the view or
clock independently. Labels are placed for this small group. A persistent layer
would need to share space with event labels and the full instrument, and needs
its own performance measurements.
