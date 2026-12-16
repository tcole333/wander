# Miniature studies · Plate III

[Compare the four PNGs](plate-iii.html) · [Prompts and references](prompts-iii.md) · [Plate I](README.md) · [Plate II](plate-ii.md) · [Plate IV](plate-iv.md)

Three subjects for recurring events and one for a single stop on a voyage. Each master
is a fixed-view 1254 × 1254 transparent PNG, lit from high left.

| [City gate](city-gate.png) | [Drum seismograph](drum-seismograph.png) | [Sealed treaty](sealed-treaty.png) | [Giant tortoise](giant-tortoise.png) |
|:---:|:---:|:---:|:---:|
| <img src="city-gate.png" alt="Ivory tower with a round arch" width="180"> | <img src="drum-seismograph.png" alt="A brass arm traces a tremor on a paper drum" width="180"> | <img src="sealed-treaty.png" alt="Red wax seal below a scroll" width="180"> | <img src="giant-tortoise.png" alt="Bronze tortoise with its chin raised" width="180"> |

## Why these four

For reuse, count the 29,649 distinct events in the local `build/out/ev/events.tsv.gz` by
`display`, the class used to draw each mark. Favor a subject that adds something a visitor
can discover on closer inspection. The totals measure the size of each family. Actual uses
depend on the period, the place and what the source establishes.

1. **City gate · 3,402 sieges.** The arch of the existing siege mark opens all the way
   through a tower. The two high turrets borrow from York. Use this version for a walled
   town where the architecture fits. The event position alone cannot locate a particular
   gate. Keep the city population seal separate.
2. **Drum seismograph · 1,634 earthquakes.** Of those events, 1,261 have a `date` in
   1900 or later. The writing point meets a tremor on the drum. Use the instrument beside
   a story about recorded shaking. The trace is illustrative. A station location and a
   measured record each need their own source. Keep the fault mark for earlier events.
3. **Sealed treaty · 1,454 treaties.** The scroll and pendant seal continue the treaty
   mark. Look closely for a sprig pressed into the wax. The scroll stands for an agreement.
   It supplies no wording, signatures or official insignia. In this build, 1,305 treaty
   positions are inherited, so check the signing place before locating a scene.
4. **Galápagos giant tortoise · one stop.** The [Beagle opening](../../../../explore/openings.yaml)
   (`Q1564366`) sets the visit on 15 September 1835. Darwin later saw tortoises walking to
   water, as the [Galapagos Conservation Trust](https://galapagosconservation.org.uk/about-galapagos/historical-significance/)
   recounts. The lifted chin and the rings on the shell reward a pause here. Reserve it for
   this encounter. The voyage record supplies neither a particular animal nor its position.

## Reuse

The [map symbols](../../../../app/src/marks/symbols.ts) remain the distant view. For a
variation, start from the master and preserve its angle. **Show anchors** places a dot
at the suggested position, measured across and down from the top left of the whole square.

| Master | View and anchor | Keep | May vary |
|---|---|---|---|
| Gate | Right wall visible, threshold at 50%, 94% | Open arch, two round corners, stepped parapet | Stone color and window light |
| Seismograph | Spoked drum end right, center under chassis at 50%, 85% | High post, suspended arm, paper drum with trace around its circumference | Walnut tone and bearing finish |
| Treaty | Near frontal, wax center at 49%, 81% | Two rolled edges, separated cords, single hanging seal | Cord and wax colors |
| Tortoise | Walking right, ground below the shell at 47%, 75% | Domed shell, extended neck, stepping forefoot | Bronze patina and highlights |

## Scale review

Open `plate-iii.html` to change grounds or inspect the masters. Widths measure the whole
image in CSS pixels.

- The gate keeps its arch even at 16 and 22. The red seal is a dot and the drum loses
  its wire. At 32 and 44, the seal and the tortoise’s silhouette separate cleanly on
  lacquer. The pale sheet blends into vellum.
- In rows of five at 44 the gate and scroll repeat clearly. The instruments crowd one
  another and the tortoises lose their individual detail. Keep those for a selection.
- At 96 the drum and arm separate. Open a larger view to see the trace, the impression
  in the wax and the rings on the tortoise’s shell.
- The arch, cord loop, spokes and gaps under the tortoise show the ground through them.
  No clipping or visible fringe on lacquer, bronze or vellum. The outer edges carry at
  most 1/255 alpha. Preserve the padding, especially beside the instrument’s right foot.

These samples use flat grounds. Moving views need geometry and a lighting check on the globe.
