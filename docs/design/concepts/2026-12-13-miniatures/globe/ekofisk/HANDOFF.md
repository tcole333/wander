# Ekofisk 2/4 A

![Original, cast brass and rewind at shelf and field scales](views.jpg)

[The cast](ekofisk.ts) identifies a steel jacket. The open bays and fittings are
exaggerated for recognition. Keep output on the Energy chart.

## Placement

Copy `ekofisk.ts` next to `shelfModels.ts`. Import `ekofiskModel` and return
`ekofiskModel()` for `type === 'jacket'`. The field anchor sits between the feet at
`y = 0`. The cast rises 0.96 units with its turn baked in. Keep ShelfMap’s
camera-facing pitch, pixel scale and field position. Leave selection and dates to UI.

Each call returns one indexed mesh with one opaque, vertex-colored
`MeshStandardMaterial`. It uses the scene lamp and environment. The map can hide it
between dates. Dispose its geometry and material once when the map closes.

## Globe check

I swapped only the jacket in a local copy of the shelf study at `8b5c32f6`.
At 1440 × 900 in Chromium on Metal, the cast fits the existing hit box at both
widths and at 1× and 2× pixel density. Moving the rear braces to the sides
keeps the two crosses open under the deck.

| View | Width on Earth | Cast in CSS pixels |
| --- | ---: | ---: |
| Shelf | 2,816 km | 56 × 62 |
| Fields | 660 km | 77 × 85 |

In Materials, 1973 → 1974 → 1973 → 1974 alternates the field dot and the
same cast with no change in camera or anchor. The field already produces
in 1971. Use **1974** for
[production from 2/4 A](https://ekofisk.industriminne.no/en/ekofisk-24-a-en/).
The jacket was installed in 1972 and the modules lifted in 1973.

**UI follow-up.** The study’s leader runs across the lower cross. Its “Test
production” label also persists in 1972–73, when [ordinary field production](https://www.norskpetroleum.no/en/facts/field/ekofisk/)
has begun. Check both in the final Explore layout.

## Cost per visible cast

One draw, 1,324 triangles and 63,726 bytes of vertex and index data. The
original uses one draw, 840 triangles and 64,080 bytes. Packing the colors in
three bytes per vertex offsets the extra geometry. There are no textures or
extra passes. Driver overhead and frame time are unmeasured.
