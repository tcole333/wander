# A journey, a battle and a sacred place

![The salt caravan and the standards at Waterloo above matched views of Hagia Sophia in 1100 and 1650](encounters.jpg)

A repeated shape helps the eye find a familiar idea. A change to that shape can tell a second story. Each view above is a crop of Explore’s local globe. The objects are three-dimensional and enlarged for clarity. Their shadows fall on the relief. These are illustrative scenes, with hand-set views and dates.

## A route across the Sahara

**Try the carrier first.** The guide walks toward Walata. At a distance the line shows how two places connect. Up close the pale slabs distinguish this caravan from a train of cloth bundles. The same frame, harnesses and staggered gait work for both.

Ibn Battuta describes the labor of enslaved salt miners at Taghaza and the two slabs a camel can carry. He records the caravan’s arrival at Iwalatan, or Walata. The 1352 leg is documented. The bends and March position are illustrative. The line follows the bronze. Its width, the number of camels and the spacing of dashes give no measure of volume or speed. The guide is a generic figure.

See [Ibn Battuta, *Travels in Asia and Africa*, translated by H. A. R. Gibb, pp. 317–323](https://sourcebooks.fordham.edu/source/1354-ibnbattuta.asp), under the saltworks and arrival at Walata, and [UC Berkeley ORIAS, “Crossing the Sahara”](https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/journey-mali-1350-1351). The approximate stops use [Taghaza](https://en.wikipedia.org/wiki/Taghaza) and [Oualata](https://www.ksour.org/atlas/oualata).

## A battle at one spot

**Keep the engraving at a distance.** At Waterloo the nearby event marks already tell the eye that several things happened here. The raised flags compete with them. Save the paired standards for the selected event.

The crossed staffs share one socket at the anchor of [opening Q48314](../../../../../explore/openings.yaml). The colors and embroidery are symbolic. The two flags say nothing about a particular regiment, positions, troop numbers or losses. The [National Army Museum’s account of Waterloo](https://www.nam.ac.uk/explore/battle-waterloo?page=1) dates the battle to 18 June 1815 and names the leaders.

## One building over time

**Keep the dome in the same place.** In the first framing the enlarged building covered the Bosphorus. The final two views set the model inland with a fine line to the site. They share a footprint, camera, arcades and roof. Compare the silhouette in 1100 and 1650. The views stand for different uses of one building. A claim about the religious makeup of the city would require different evidence.

The church became a mosque in 1453 and acquired its minarets in stages. The 1650 silhouette would mislead in a scene of the conversion itself. Roof finishes, proportions and finials are illustrative. See [Archnet’s site history and architectural description](https://www.archnet.org/sites/1989?media_content_id=8072), especially the paragraphs on the conversion, dome and four minarets, and the [Ministry of Culture and Tourism’s account](https://www.ktb.gov.tr/EN-113776/ayasofya-hagia-sophia.html).

## Reproduce the views

Run from `app/` with a local global build and Chromium on Metal. The command writes the models and three views of each to `build/miniatures/globe/`, with matching bare frames. Add `--orbit` for an eight-second camera turn around each stationary close model with ffmpeg. Set `WANDER_STUDY_DPR=1.5` for the stills used here. The coordinates and illustrative offsets are in [views.json](views.json).

```sh
sh scripts/slot.sh heavy node ../docs/design/concepts/2026-12-13-miniatures/globe/capture.mjs --glb salt salt-near salt-turn standards standards-near standards-turn church church-near church-turn mosque mosque-near mosque-turn
```

The [shared workshop](casts.mjs) supplies the caravan and fittings. The [new models and globe inlays](encounters.mjs) use the same [surface and shadow pass](models.mjs). The GLBs contain just the models. The study checks the clock, camera and triangle counts on reimport. Shapes and dimensions are for inspection. A repeated regional layer would need simpler geometry, placement against other marks and a test while zooming and scrubbing.

| Cast | Meshes after grouping by material | Triangles |
| --- | ---: | ---: |
| Salt caravan | 13 | 36,628 |
| Paired standards | 9 | 26,072 |
| Hagia Sophia, 1100 | 9 | 43,768 |
| Hagia Sophia, 1650 | 9 | 49,824 |
