# Ekofisk 2/4 A

![The revised cast in Explore at shelf scale](globe.jpg)

In Materials, show [the brass jacket](ekofisk.ts) from **round 3B** at the
[1974 start of production from 2/4 A](https://ekofisk.industriminne.no/en/ekofisk-24-a-en/).
The field already produces in 1971. The silhouette identifies a structure type.
The fittings, spacing and scale are illustrative. Keep volumes on the Energy chart.

## Adoption in Explore

Replace `app/src/ground/ekofisk.ts`. Keep `shelfModel('jacket')`, the existing
visibility check and zoom rule. Suppress the selected drop while the model is
visible. Keep its field anchor and label. Remove the old 23 px vertical offset.

Use **0.40 radians of camera-relative pitch**. The −0.55 radian turn is in the
geometry. The four feet meet `y = 0`. Move the origin toward the eye along the
field’s view ray to clear the back feet, reducing scale by the same fraction.
The waterline then stays centered on the original screen point.

```ts
// Once, in place of the 0.2 radian pitch in oilPanel.ts.
const pitch = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.4);

// In update(), with px measured at the field as before.
const size = px * Math.max(32, Math.min(124, 88 * Math.sqrt(2050 / km)));
const fraction = (0.36 * size) / frame.camera.distanceTo(this.#point);
cast.position.copy(this.#point).lerp(frame.camera, fraction);
cast.scale.setScalar(size * (1 - fraction));
cast.quaternion.setFromRotationMatrix(frame.toView).invert().multiply(pitch);
```

## Matched globe views

![Original, seated original, broad brace and selected open trusses](views.jpg)

The broad cross-brace fills the gap beneath the deck. Moving the lattice to
the legs lets the rear feet show through. The bevels pick up the museum lamp,
with darker joints and a narrow strip of shadow below each lip.

I tested a local copy of Explore at `6ca6ce7e` with the placement above in
Chromium on Metal, 1440 × 900 at 1× and 2×. The cast measures **81 × 94 CSS px**
at 2,090 km and **116 × 134 CSS px** at 660 km, with at least 8 px above the
caption. Rewind to 1973 restores the field drop. Returning to 1974 restores
the same mesh, camera and projected anchor. At 15,500 km the label can
disappear among other marks, and the small cast loses its fine detail.

## Cost and lifetime

One indexed mesh, one draw, 2,602 triangles and 92,920 bytes of vertex and index
data. The previous cast used 1,324 triangles and 63,726 bytes. The single
`MeshStandardMaterial` blends soft contact shadows at the feet via vertex alpha.
Keep depth testing and writing on. The metal has full opacity. The contact
shadow is fixed to this viewing angle. The cast adds no texture or shadow
pass. Frame time on other devices remains unmeasured.
Reuse the cast on rewind. Dispose its geometry and material once on teardown.
