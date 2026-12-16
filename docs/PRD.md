# Wander: product requirements

Wander is a desktop web experience for exploring history on a 3D globe built like a brass museum
orrery. It launches as a public showpiece at `wander.traviscole.xyz` with five guided stories, and
grows into open-world exploration of everything that happened, everywhere, over time.

The visual and motion reference is the Game of Thrones title sequence: a clockwork map inside an
armillary sphere, with relief pushed far past reality so mountains and sea trenches read at a glance.
See `docs/reference/ui-inspo.jpg` for the target mood, and `docs/reference/spike-*.jpg` plus the
prototype source in `docs/reference/spike/` for the three.js prototype that proved the look.

## Goals

- **Delight on the first visit.** Someone who has never heard of Wander opens it, picks a story,
  and enjoys it without instructions.
- **Showpiece craft.** The globe, the instrument, the motion, and the sound feel like one crafted
  object. Nothing pops in, hitches, or shows a spinner mid-story.
- **Grounded in real history.** The narrative is sourced. The visuals may dramatize, the way a good
  documentary or museum diorama does.
- **Built to grow.** v1's data, time model, and rendering are the foundation for open-world
  exploration, which grows on the live site beside the stories.

## Experience

### First visit: the lobby

A short opening plays, a few seconds long and skippable: the armillary rings swing into place and
the globe settles. The visitor lands in the lobby: the instrument at world view, slowly turning,
with a question and one light naming a place and year. On the first visit the question opens
on Lisbon in 1755. The light and Explore the globe both lead there. Returning from Explore
offers another opening, avoiding recent choices. Guided stories sit below the question.
Choosing one flies the camera into its first beat. Releases without an event index offer
the guided stories alone.

### Stories

A story is a sequence of beats. Each beat sets:

- a date or date range
- a camera view
- a focal event
- a title and a short narrative of about a paragraph, with "Read more" for depth (60-120 words is
  a starting guide, not a limit)
- a framed image card (see below)
- which layers are on, and which effects play
- sources

Play advances through beats with camera flights between them; next and back step manually. At any
beat the visitor can break out: scrub time, spin and zoom the globe, open Elsewhere, toggle layers.
"Resume story" returns to the beat they left.

**Beat display.** Date, title, and narrative in a vivid, plain, present-tense voice ("On 10 April
1815, Tambora explodes."). Sources sit in a collapsed list under the text. The copy never talks
about what the app does or does not show.

**Image cards.** Most beats carry one historical image (painting, engraving, period map, or
photograph) from Wikimedia Commons, shown as a framed card with a one-line credit, and under it
the holding collection's own credit line where the collection asks for one. Framing and toning keep
images consistent with the brass look.

### Time and detail

Two controls, two axes:

- **Time** is a brass ruler along the bottom of the instrument. It zooms from centuries down to
  days and always labels in calendar terms (years, months, days), never decimal years. A compressed
  deep-time segment holds the few well-known events from before human history, such as the Ries
  impact. Story beats
  appear as pips on it. In a story the ruler animates between beats; dragging it breaks out into
  exploration. The span of time that counts as "now" follows the ruler's zoom, so there is no
  separate window-width control.
- **Space** is the globe. Zooming in reveals finer events.

What appears is decided by a **detail budget**: the most important events that are both in view
and in the current time window. Events nest (a war contains its battles), so at world scale the war
shows, and as the visitor zooms into the region the battles take over while the war remains as an
outline and label behind them. Events fade in and out with a little hysteresis so they never
flicker while scrubbing or zooming. A story's focal events always show.

In Explore, the pin alone burns orange. A few other subjects keep their full contrast.
Finer events come in more quietly and brighten when pointed at or reached with the keyboard.

Where the index supports a connection, the pin offers one more visit. A pale rim singles out
the destination when its seal has room. Otherwise a small brass tab can stand by the date or
the pin. Two battles may share a campaign. Two nearby earthquakes on different days invite
comparison without claiming that one caused the other. Following a suggestion moves the date
on arrival. Return restores the previous event, place, zoom and span of time. Every event
remains open to direct exploration.

### Field Notes

Field Notes are the field guide to Explore. A visitor can start anywhere on the globe.
Selecting an event while reading turns the guide to that event, even if it has only a name,
a date and a source in the index. Where a writer has followed the evidence further, a sketch
or a question in the margin can suggest a place to look next.

At Ekofisk the field produces oil in 1971. The platform in the sketch starts producing in
1974. How does oil reach the surface in the meantime? A visitor can turn the ruler, compare
the Energy and Materials notes, follow the deck back to Rotterdam or pick another event
entirely. Changing readers keeps the same place and time.

Following a link turns the page. **Show on globe** makes the trip. **Back** restores the
previous view, date, selection and passage. Closing the guide leaves the visitor where they are.

### Camera

Dragging spins the globe with north kept up. The wheel zooms continuously from the whole
instrument down to island scale. In Explore the ground under the pointer stays in place.
Over an event the wheel holds its seal steady. The armillary rings fade as the camera
passes through them. Named camera views exist only as story beats.

### Elsewhere

Elsewhere opens on request and lists notable events around the current date, with a compass
bearing for each. Choosing one closes the list and flies there. In a story, the card shows
the event and its source and the clock follows its date. Resume story returns to the
interrupted beat.

A connection within a story can also appear on the ruler when the visitor pauses. At the
Tambora eruption, “Snow in June” leads to New England in 1816 and offers a way back.
All beats remain available in any order.

### Layers

Every layer toggles independently:

- relief (land and sea floor, exaggerated)
- bathymetry (depth bands)
- coastlines
- land and sea tint
- rivers and lakes
- graticule
- ocean and sea names
- historical borders
- ecoregions and biomes
- petroleum provinces
- the 42 major mountain ranges
- critical-mineral deposits
- historical climate: monthly temperature anomalies, 1421-2008
- events

Borders are Cliopatria's polities as they stood at the current date, changing as the ruler moves;
a story's plate names the year they draw from, and in Explore the ruler carries the date.

Several layers are present-day data (coastlines, rivers and lakes, ecoregions, petroleum provinces,
mountain ranges, critical-mineral deposits). The Credits panel lists each source and its date once;
the rest of the interface stays free of caveats.

### The globe through time

Beyond the stories, the globe itself changes as time passes, so a visitor exploring without a story
still watches the ages go by and can notice why things happened where they did: where people lived,
which resources were worked and where their goods went, how borders and names changed. Where people
lived comes first, then resources through time. `docs/design/globe-language.md` sets how: the six
pace layers, the channel each is shown in, and how detail reveals itself.

### Effects

Stories use effects to show what happened: an eruption plume, a spreading epidemic, a fleet's
route, a year of cooling. Where real data exists it drives the effect (the ModE-RA reanalysis shows
the actual 1816 cooling after Tambora). Where it does not, the effect is illustrative. Effects are
functions of story time, so scrubbing backward and forward always shows the right state.

### Audio

- Mechanical interface sounds: gear detents as the ruler passes years and months, a soft whir on
  camera flights, a clunk on beat changes. They vary and stay restrained so they never become
  grating.
- An ambient bed per story: a low rumble for Tambora, surf and timber for Magellan, and so on,
  over quiet museum room tone.

Sound starts when the visitor enters from the lobby (browsers block audio before that) and has a
mute toggle. Sounds are mostly synthesized with Web Audio, plus a few CC0 recordings where
synthesis falls short. A music score and narration are candidates for after v1.

### Article view

Every story is also readable as a plain illustrated article: the same text, images, dates, and
sources on a normal web page. It is linkable and shareable, and it is what visitors see when WebGL
is unavailable. The lobby links to the reading index at `/stories/`. Each beat card links to its
place in the article. Before a story is chosen, a browser without WebGL opens the reading index.

### Credits

One panel lists every data source with its attribution and date, and every image with its credit.

## Visual direction

A crafted bronze globe with raised, engraved land, dark lacquered oceans, and relief exaggerated
far beyond reality, especially when zoomed out. Aged-brass armillary rings, a yoke, and restrained
gearwork, all lit by one warm museum lamp in a dark room. Engraved lines for coastlines, rivers,
graticule, and borders. The active event glows ember orange.

The emotional reference is Joseph Wright of Derby's *A Philosopher Lecturing on the Orrery*
(`docs/reference/a-philosopher-lecturing-on-the-orrery.jpg`): a hidden lamp lighting the faces
around an orrery in the dark. Which materials the globe's marks use is decided on renders; the first
idea to try is that material follows the pace of what it shows, the slowest history cast into the
bronze and the fastest on paper beside it (`docs/design/globe-language.md`).

Starting palette, carried over from the first prototype:

| Token | Value | Use |
| --- | --- | --- |
| ground | `#090c0d` | the dark room and negative space |
| ocean-lacquer | `#111b1b` | oceans |
| bronze-relief | `#8f6834` | land material |
| brass-lit | `#c09652` | lit edges, rings, ornament |
| verdigris | `#47746b` | patina and secondary state |
| vellum | `#d8c7a2` | narrative cards |
| ink | `#241d16` | text on vellum |
| garnet | `#702735` | time playhead and focus |
| ember | `#e8662c` | the active event |
| ivory-text | `#e8dcc5` | text on dark surfaces |

Type: a transitional serif with tabular numerals, starting with Libre Baskerville for display and
Source Serif 4 for reading (both OFL-licensed and self-hosted).

## v1 stories

Each story exercises something the others don't, so together they prove the engine.

1. **Tambora, 1815-1816.** The eruption, an illustrated ash plume, and ModE-RA's real temperature
   record through the "year without a summer." Built first, as the end-to-end slice.
2. **Magellan-Elcano circumnavigation, 1519-1522.** An animated route across open ocean and
   sea-floor relief.
3. **The Century of Oil, 1928-1974.** Who controls the oil, from the companies dividing the old
   Ottoman lands along the Red Line in 1928 to the producers setting the price themselves in 1973:
   Mexico's 1938 expropriation, oil as a cause of war in 1941, Iran's nationalization and the 1953
   coup, and the 1973 embargo, with steps between such as Suez and OPEC's founding. The petroleum
   provinces light with each country's production. Draws on the first prototype's three petroleum
   stories.
4. **The Black Death, 1346-1353.** An area spreading over time along trade routes, with ecoregions
   as backdrop.
5. **The California Gold Rush, 1848-1855.** Migration routes and the minerals layer.

Any of these can be swapped if it isn't landing, as long as the set still covers routes, spreading
areas, climate data, and the thematic layers.

## Content and sourcing

- A story is one Markdown file (`stories/<story>/story.md`, beside its datasets, audio and media
  lock): a small data block per beat (date, camera, focal event, layers,
  effects, image, sources) and the beat's prose. One schema validates every story at build time.
- Draft stories from real sources. The owner edits the voice and approves.
- Every beat cites at least one source (title, author or publisher, link). Dates, numbers, and
  quotes come from a cited source. Illustrative visuals do not need sources.
- Before a story ships, a separate fact-check pass verifies each claim against its cited source.
- A claim that one thing caused another cites a source that makes that claim. Where the globe links
  events it draws documented movement, and interpretation stays in the text
  (`docs/design/globe-language.md`).
- Stories stop where historians have some distance, so present-day disputes stay out of them.
- Stories may be more liberal in sourcing than the future open-world mode, which leans on Wikidata.

## Data

Raw sources live outside the repo in the raw-data folder `~/projects/wander-data`, described by its
`manifest.json` (source, license, attribution, checksum per file). The prebuild pins every input,
including those the folder lacks, in `pipeline/sources.toml`:

- GEBCO_2026: global land and sea-floor elevation at 15 arc-seconds (relief, and the contours of
  the bathymetry bands)
- Natural Earth: coastlines, land, lakes, rivers, and the bathymetry bands' depth intervals
- ModE-RA: monthly temperature anomaly reanalysis, 1421-2008
- RESOLVE Ecoregions 2017
- USGS World Petroleum Provinces (2000) and critical-mineral deposits (2017)
- GMBA mountain inventory (42 selected ranges)
- Cliopatria: polity shapes by year, 3400 BCE to 2024 (CC BY 4.0)
- Wikidata: events, from pinned QLever SPARQL exports

**Global event index.** v1 builds an index of dated, located Wikidata events across all eras,
ranked by notability (how many Wikipedia language editions cover each event) and linked through
"part of" relations (war to battle). It powers Meanwhile and the lobby's ambient events in v1 and
open-world exploration after. Cleaning its quality (junk events, wrong coordinates, fuzzy dates) is
ongoing work that starts in v1.

## Technical approach

- **App:** TypeScript, Vite and three.js's WebGLRenderer, with a plain-DOM UI. The approved
  Tambora walk is plain three.js, and its bundle is smaller without React, so react-three-fiber,
  drei and Zustand are no longer planned.
- **Prebuild:** Python (uv) turns raw sources into web-ready assets offline; the browser does no
  geographic processing.
- **Hosting:** Cloudflare Pages for the app at `wander.traviscole.xyz`; Cloudflare R2 for data
  assets; GitHub Actions CI on the public repo.
- **Asset delivery and streaming:** see [`docs/design/streaming.md`](design/streaming.md). In
  short: the globe surface streams as small cube-sphere tiles of elevation and coastline data styled
  live in the shader; overlays and events are prebuilt; every file is immutable and content-hashed;
  the next beat loads while the current one is read, and camera flights wait gracefully for it.

## Done for v1

- All five stories live at `wander.traviscole.xyz` in current desktop Chrome, Safari, and Firefox.
- First live frame in under 3 seconds on normal broadband (25 Mbps and 50 ms round trips, with a
  cold cache), and beats still land smoothly at 5 Mbps.
- At least 45 fps at 1440x900, measured as a 95th-percentile frame time of 22.2 ms or less, with
  quality stepping down automatically on weaker GPUs. During development this is measured on the
  owner's MacBook Pro (Apple M5); lower-end machines (an M1-class Mac and an Intel Iris Xe laptop)
  get checked before launch.
- Arrow keys step through beats and space plays or pauses.
- The reduced-motion setting is respected.
- Every story works as an article, which also serves visitors without WebGL.
- A fresh clone builds, runs, and passes its tests in minutes using small committed sample data.

## Out of scope for v1

- Phones and tablets.
- Search, accounts, saved views, and user-made stories.
- Translation.
- A music score and narration (decided after hearing v1's audio).

## Milestones

1. **Tambora slice, deployed.** Done, live since 27 September 2026: the lobby, the Tambora story,
   the globe around it, its climate and border layers, ocean and sea names, Meanwhile drawn
   from events worldwide during Tambora's years (out of the all-eras event index, which this
   milestone builds), synthesized sound, and deployment. The layers panel, polity names, Read more,
   the globe's events layer, and the time ruler's zoom out to centuries with its deep-time segment
   stay in v1 and move to later milestones, and the polish items to milestone 5.
2. **Magellan.** Live since 28 September 2026.
3. **Open world, live as it grows.** An Explore entry in the lobby, time free from 10,000 BCE to
   2000, and the globe's layers added one after another, each live once its renders are approved
   (`docs/design/globe-language.md`): events, borders through time, where people lived, nature's
   ground, connections, resources and what moves, the instrument, a wider event index, and
   culture.
4. **The Century of Oil, the Black Death, and the Gold Rush.**
5. **Polish to the v1 bar,** including the article view, reduced motion, deep links, quality tiers,
   and the checks on lower-end machines and in Safari and Firefox.

## Open questions

- Music score and narration, after hearing v1's audio.
