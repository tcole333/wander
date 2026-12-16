# How many miniatures fit?

**Proceed with ten designs as a pilot.** At a regional scale, try one detailed object
and up to seven smaller neighbors. Make room for the selected object, existing marks,
names and controls first. Keep engravings at a distance. When positions bunch together,
let a count open into the individual sites on approach.

## Where the view breaks down

![The same Ohio view with eight and twenty-four objects](scale.jpg)

The boiler and drivers stay visible on the left. A second locomotive covers the pilot
on the right. Both frames take 39 draws. The extra objects cost little to draw once
they share geometry, but they make the scene harder to read.

These are exaggerated, staged placements on the actual local Explore globe. The mixed
scene puts engines and waterwheels over Ohio in 1869. A second scene repeats pumpjacks
over West Texas in 1956. The positions test spacing and imply no historical locations
for machines, routes or mills.

At three camera angles in each scene, eight objects left the focus and neighbors clear
of one another and outside reserved instrument areas. The positions were deliberately
spaced, including moving one that originally reached the side panel. At 24, a neighbor
intersected the focus box at every angle. At 64 the smaller objects also obscured each
other. The bounds check approximates overlap. A label-aware placement system and a
visitor recognition test are still needed.

## A real cluster through time

![The Norwegian shelf in 2000, with individual field marks and with nearby fields counted together](oil.jpg)

The separate physical-settlement study at `69b64160` has 44 Norwegian offshore field
series in `fd/oil/4fda0720486c0fe4.json`. One drop stands for a field with positive net
oil output in the year shown. The field position does not locate a platform.
A numeral counts nearby fields. Its position represents the group.

| Year | Producing fields in this data | Marks after grouping |
| --- | ---: | ---: |
| 1970 | 0 | 0 |
| 1973 | 1 | 1 |
| 1980 | 8 | 2 |
| 1990 | 20 | 4 |
| 2000 | 36 | 8 |

The camera and grouping distance stay fixed across these years. In 1980 seven fields
sit close together. In 2000 the 36 fields yield 110 pairs of centers less than 35 pixels
apart. Merging the nearest neighbors until their centers are just over 43 pixels apart
leaves eight marks and no such pairs. Returning to 1980 and 1970 restored the earlier
groups. At a closer view of the southern cluster all eight fit individually, though the
grouping rule still joins two. Relax the spacing on approach. Eight is an upper bound
to try, never a quota.

## What the scale test covers

Explore’s release `d8cf0988` contains 30,070 event records. Of those, 25,666 overlap its
clock through 2000. At 240 centers evenly sampled by rank across those events, the
query engine returned the following counts with the opening 200-year ruler and its
20-year window. Each camera points down at an event at the midpoint of its date range.
The counts precede the final screen layout and include all kinds of marks.

| Width of view | Median | 95th percentile |
| --- | ---: | ---: |
| 325 km | 4 | 25 |
| 850 km | 12 | 68 |
| 3,000 km | 52 | 140 |

The timing test used headless Chromium 153 on an Apple M5 with Metal and the local
global build at `3abb4ab1`, with models from `6a470b4b`. Each case swept the same
camera arc over four windows of 48 frames in alternating order. The selected object
kept its shadow. Neighbors used a small contact shade. Below are median full-frame
counts for the mixed view at 1440 × 900.

| Mixed scene | Draws | Triangles | 95th percentile callback gap |
| --- | ---: | ---: | ---: |
| Bare globe | 18 | 138,257 | 16.7 ms |
| One selection | 36 | 215,969 | 16.8 ms |
| Selection and seven simple neighbors | 39 | 221,375 | 16.8 ms |
| Selection and 23 simple neighbors | 39 | 234,015 | 16.8 ms |
| Selection and 23 detailed neighbors, instanced | 53 | 1,157,415 | 16.7 ms |
| Selection and 23 detailed neighbors, separate draws | 220 | 1,157,415 | 16.7 ms |

Seven simple neighbors used another 167 KiB of geometry and instance arrays in the
mixed scene and 28 KiB in the single-family scene. At a 2160 × 1350 drawing buffer,
the mixed eight still gave a 16.7 ms callback gap at the 95th percentile. The timing
runs were warm. Building and seating the mixed group in this test took about 65 ms
before the sweep, with extra work for the full-detail comparison. Prepare models
and ground contact before reveal. A production decision still needs first-use,
eviction, lower-end GPU and presented-frame checks against the 22.2 ms target.

## What to make

Of the [25 openings reviewed](openings.csv), keep 20 engraved, try three reusable
symbols at four and reserve one bespoke discovery for the Beagle visit. With the six
existing models that gives a pilot of ten. Try the same eruption shape at Vesuvius and
Krakatoa, a folded document for the Declaration of Independence,
a bearing rose for the Lewis and Clark expedition and a Galápagos tortoise for the surprise. A symbolic rose does not claim a particular
instrument traveled with an expedition.

[Twenty-four candidate families](families.csv) plus 12–24 additional regional or period
forms and 4–8 special pieces give a planning range of 40–56 distinct designs.
This is a proposed scope for future stories and layers. Battles and sieges alone make
up 15,371 of the 25,666 in-range events. A large event index creates little demand
for a different physical object at every point.

**Reuse the meaning. Date the physical form.** Show a machine only where evidence
supports its place, working dates and local technology. A deposit cannot date a mine.
A steam engine can coexist with a caravan in another place. Keep a neutral symbol
when the clock spans several possible forms or the evidence cannot choose one.

Before expanding, show five people a symbol in one location, then show it elsewhere
without its label. Look for at least four who recognize the category and can tell the
two occurrences apart. Include a wrong-period and wrong-region control. Revise the
symbol if people read a shared shape as the very same object. Stop automatic placement
on any false match. This visitor check has yet to run.
