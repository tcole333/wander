# Miniature studies · Plate I

[Compare the four PNGs](studies.html) · [Generation prompts](prompts.md) · [Plate II](plate-ii.md) · [Plate III](plate-iii.md) · [Plate IV](plate-iv.md)

[See all sixteen on the globe and compare six 3D studies](globe/README.md)

One selected object, seen from a fixed angle. Each 1254 × 1254 transparent PNG can sit beside
a story or guide a model maker. The light comes from the upper left. The moving globe would
need its own geometry, contact shadows and checks under the scene lamp.

| [Oil tanker](oil-tanker.png) | [Steam locomotive](steam-locomotive.png) | [Lighthouse](lighthouse.png) | [Pumpjack](pumpjack.png) |
|:---:|:---:|:---:|:---:|
| <img src="oil-tanker.png" alt="Low hull with bridge forward and funnel aft" width="180"> | <img src="steam-locomotive.png" alt="Two coupled wheels and a flared stack" width="180"> | <img src="lighthouse.png" alt="Ivory tower with an amber lens" width="180"> | <img src="pumpjack.png" alt="Beam and curved horsehead over an open frame" width="180"> |

## Why these four

The order weighs how soon a story or layer can use the subject, how often it recurs and how
much its silhouette tells the visitor. The photographs guide the forms. Each placement and
date still needs its own source.

1. **Oil tanker.** The missing counterpart to the offshore platform. A tanker can carry the
   [oil story](https://github.com/tcole333/wander/issues/77) from production to
   [trade](https://github.com/tcole333/wander/issues/81). One means a documented shipment or
   passage by tanker. Country output and a camera flight between ports establish no voyage.
2. **Steam locomotive.** The same engine can introduce a railway opening and a later journey
   on the [connections layer](https://github.com/tcole333/wander/issues/84). Use it for
   North American wood-burning steam service of this period. A line opening alone establishes
   neither the engine type nor a train's position.
3. **Lighthouse.** A narrow silhouette leaves room for nearby ports. One tower can illustrate a
   [dated light station opening](https://github.com/tcole333/wander/issues/82) where this form
   fits. Separate the station's first light from subsequent towers and optics at the same site.
4. **Pumpjack.** A distinct land counterpart to the platform, for an onshore site with evidence
   of beam pumping. This comes fourth because the oil work on `codex/physical-settlement`
   records country totals and Norwegian fields. Neither series locates an individual pump.

Magellan already has a chart ship in `app/src/story/effects/ship.svg`. The platform already
has a master in the miniature skill. A single city skyline would imply the same architecture
across places and centuries. Keep the small city seal for population observations.

## Reuse

Start edits from these PNGs. Keep the view and anchor fixed. Positions are approximate
percentages across and down the **whole square** from its top left. Toggle **Show anchors**
in the comparison sheet. The pumpjack leaves most of its width to the left of the well.

| Master | View and anchor | Keep | May vary |
|---|---|---|---|
| Tanker | Bow toward lower right, middle of waterline at 50%, 58% | Long low hull, pipe deck between the pale bridge and aft funnel | Funnel band and hull paint |
| Locomotive | Front toward lower left, track center under the wheelbase at 54%, 81% | Flared stack, short cab, two large visible drivers linked below the axles | Cab finish and lamp housing |
| Lighthouse | Door slightly left, center of foot at 50%, 94% | Taper, projecting gallery and glass lantern | Daymark and roof finish where documented |
| Pumpjack | Horsehead right, foot of wellhead at 85%, 87% | Open frame, curved head and vertical rod | Enamel color and crank position if the whole linkage follows |

## Scale review

Open `studies.html` locally to switch materials and open each full-size PNG. The sheet uses
the walk's tokens and local fonts when available. The samples measure the full image in CSS
pixels. The app's [mark sizes](../../../../app/src/config/tunables.ts) run from 14 to 44 CSS
pixels with a floor of 16 device pixels.

- At 16 and 22 the tanker becomes a stroke and the locomotive a dark patch. Use the route or
  simple mark at distance. A sinking ship glyph would give the tanker the wrong meaning.
- At 32 and 44 the lighthouse and the pump's open triangle read first. Five copies in a row at
  44 make the engine wheels and deck fittings hard to follow. Keep neighboring marks simple.
- At 96 the paired wheels, lantern room and pump linkage separate. For the tanker's pipework
  or the engine's crankpins, allow a larger view. The pale tower loses contrast against vellum.
- The PNGs have real alpha through the rigging, cab windows, gallery rail and pump frame.
  The finial, roof, rod and masts clear the edges. Some background pixels retain traces of alpha,
  up to 1/255 on the outermost edge. No fringe stood out on lacquer, bronze or vellum.
  Allow padding around the cutouts, especially the cab roof near the right edge.

These are flat material checks. The study sets no runtime threshold and adds no app assets.
