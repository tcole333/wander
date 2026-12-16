# Miniatures on the globe

[Six places around Øresund](sound.md) · [Two places through time](growth.md) · [A journey, a battle and a sacred place](encounters.md) · [Scale and reuse study](scale/README.md) · [Four more models](four.jpg) · [Matched views](comparison.jpg) · [All sixteen placements](sixteen.jpg) · [Plate I](../README.md) · [Plate II](../plate-ii.md) · [Plate III](../plate-iii.md) · [Plate IV](../plate-iv.md)

Use the engraved mark at a distance. Give a selected object volume when its height, openings
or moving parts tell the visitor something. Keep an event symbol close to the surface. A
compass rose could sit in the bronze and a wax seal could stand just proud of it.

## Four more models

![Locomotive in the Sierra foothills, sakman off Guam, pumpjack in West Texas and merchant caravan in the Sahara](four.jpg)

These close views come from Explore. Each model also has a regional view and a second
heading. The objects are enlarged for legibility. The dates set the globe's clock and the
locations illustrate a composition. They do not identify a particular journey or well.

- **Steam locomotive · Sierra foothills, May 1869.** Keep the large driving wheels
  broadside to the viewer. The rods catch the light against the boiler and the spokes
  let the terrain show through. Leave a little room between the pilot and the river.
- **CHamoru sakman · Guam, March 1521.** Dark water between the hull and outrigger makes
  the sailing canoe particularly easy to read as the view turns. This study switches
  off bathymetry for Guam so the hull rests at sea level. Following the seabed tipped
  the model almost 13°.
- **Pumpjack · West Texas, June 1956.** From high above, the beam hides much of the
  mechanism. An oblique approach opens up the frame and separates the red horsehead
  from the polished rod and its shadow.
- **Merchant caravan · Sahara, June 1610.** Staggering the strides and alternating
  indigo and garnet keeps the two camels distinct. A side view leaves room for the
  guide and slack leads. At the regional scale the packs do most of the work.

## Lighthouse and waterwheel

![Fixed artwork and models in the scene, on the same coast and river](comparison.jpg)

Both rows use a 334 km view tilted 57° in Explore. The left column uses the original
transparent images over the captured map with a soft contact shadow. The right column
shows actual three.js geometry on the globe. Camera, date and lamp stay fixed across
each row. Both columns use illustrative placements and enlarged objects.

- **Lighthouse · Brittany, June 1895.** The fixed ivory remains bright all the way to
  the foot. In the scene, the gallery shades the enamel. The tower’s shadow falls across
  the headland and the viewer sees down into the rail. Look for the three windows as
  the camera goes around. Keep enough ivory to pick out the tower against dark water.
- **Waterwheel · English Midlands, June 1780.** The oak of the model is quieter than
  the painted wheel. The brass edges separate the two rims, the buckets have depth and
  four feet meet the ground. At a high viewing angle the near rim hides the axle.
  Favor an oblique inspection view and keep the river visible on both sides.

## Where to spend the geometry

![Sixteen fixed illustrations over local Explore views](sixteen.jpg)

The sheet above tests composition. The PNGs keep one perspective as the ground changes.
The placements illustrate possible uses. They establish no particular site, animal or route.

- **On the ground.** A locomotive, press, pumpjack, headframe or gate can use the same
  shadows and glints as the wheel. At York, lifting the gate clear of two event marks
  with a short leader preserves both readings. At West Texas scale, one raised beam is
  plenty. Keep neighboring pumps quieter.
- **On water.** The tanker and the CHamoru sakman need a hull meeting the surface.
  At Guam leave space for the existing chart ship and its course.
- **Along a journey.** Space caravan feet and wagon wheels along the relief. Save the
  tortoise for the close Galápagos view. The raised neck and the gap under its shell
  should cast different shadows.
- **Events.** Prefer shallow relief for the compass and treaty. Keep the seismograph for
  a close reading where its pen has room. The existing Tambora plume already shows the
  eruption in the walk. In Explore a small eruption mark preserves the islands at world scale.

## Reproduce the studies

From `app/` in a checkout with the local global surface and event build, Playwright Chromium
and Metal, run the following command. The orbits also need ffmpeg with libx264.

```sh
node ../docs/design/concepts/2026-12-13-miniatures/globe/capture.mjs --orbit --glb engine-near sakman-near pump-near caravan-near
```

Use `coast-near wheel-near` for the earlier pair. Omit all arguments for stills of all
thirty poses. The script serves the local data and the prototype on loopback. It adds
the study to the in-memory Vite page only for the capture and writes the frames to
`build/miniatures/globe/`. Each pair includes the model and the clear globe. The PNG
comparison uses the clear frame. Each film moves the camera around a stationary model
over 240 frames. Playback at 30 fps gives an eight-second loop. The optional GLB export
includes geometry and materials at model scale. The script loads each file back into
Three.js and compares its triangle count with the original.

[Views](views.json) gives longitude, latitude, width in km, tilt and heading. Model
positions use longitude and latitude. Scale gives kilometers per model unit.
[Models](models.mjs) uses local east, radial up and south, then turns about the vertical.
The lighthouse and wheel use hand-set offsets in meters. For the [four new models](casts.mjs),
the study samples the displaced surface under the supports once the view settles and
fits the height and pitch along the length of the model. The globe’s lamp, environment,
depth and lens apply. A 512 × 512 depth pass from the lamp direction shades each model
and the displaced surface beneath it.

| Miniature | Meshes by material | Triangles |
| --- | ---: | ---: |
| Lighthouse | 10 | 20,220 |
| Waterwheel | 7 | 42,832 |
| Steam locomotive | 9 | 38,856 |
| CHamoru sakman | 9 | 25,976 |
| Pumpjack | 6 | 12,224 |
| Merchant caravan | 12 | 36,628 |

These studies show one selection at a time. Check ground contact on uneven slopes,
selection, label behavior, a cheaper distant form and GPU cost before integration.
The films show the changing view. Playback speed says nothing about the renderer’s frame rate.
