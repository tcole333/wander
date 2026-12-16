# Plate I · Generation prompts

Built-in ImageGen, one transparent edit per subject, with `transparent_background` set to
`true`. Each initial prompt used the shared text followed by the subject paragraph on a new line.
The photograph listed with the subject came first. The second reference was
`$CODEX_HOME/skills/wander-miniatures/assets/oil-platform.png` for finish and lighting.
`references/oil-platform-scene.png` in the same skill guided the review in context.

## Shared text

```text
Use case: style-transfer. Make a single high-resolution square transparent PNG for the miniature collection of Wander, a working museum brass orrery. Translate the object in reference 1 into an original physical jeweller’s miniature. Reference 1 sets only the form. Reference 2, the isolated offshore platform, sets the craftsmanship, contrast and light only. Carry over none of the platform hardware or architecture.
One warm museum lamp high left. Hand-finished satin brass, fine burnished highlights on bevels and pins, deep shadowed joints, selectively blued black steel. Restrained wear at working edges. Convincing manufactured scale, clean sculptural masses at 96 pixels, rewarding close detail at 400. All in sharp focus, long lens, mild perspective, unexaggerated proportions. Quiet and precious.
Isolate only the complete object. Genuine empty alpha around it and through all open spaces. Integral self-shading only. Float on transparency without ground, cast shadow, reflection, stand, plinth, outline, halo, matte, checkerboard, scenery, map, border or interface. No lettering, numbers, logos, flags, people, smoke, added gears or decorative filigree. Keep all extremities safely inside the canvas, center with at least 8% clear margin on every side.
```

## Oil tanker

[J. H. Senior](https://vesselhistory.marad.dot.gov/ShipHistory/Detail/8624), US Coast Guard, 16 November 1942. [Image 002](https://vesselhistory.marad.dot.gov/images/JHSenior_8624_002.jpg) supplies the profile.

```text
Subject: ONE mid-twentieth-century merchant oil tanker, a waterline model, as seen from high off the starboard bow, 26 degrees above, looking down the length. Bow points diagonally toward the lower RIGHT, stern recedes to upper left. Give it a substantial low, long, nearly black blue-steel hull ending cleanly at a narrow muted garnet boot stripe. A modest ivory bridge well forward of center, a separate ivory engine house far aft with a single black-capped ochre funnel. Preserve the big open interval between them. The tanker’s signature is the low clear working deck with a few beautiful parallel copper cargo pipes, manifolds and a raised central catwalk the length of the deck. Two slender brass pole masts, spare rigging, restrained railings. Open air between stays. Deliberately simplify small fittings. No sea, wake, keel, containers, barrels, exposed tanks, sails, oil rig or cranes. Keep the whole ship including mast tips.
```

## Steam locomotive

[Gen. Haupt](https://www.loc.gov/pictures/item/2014645120/), 1863, Library of Congress, [photograph on Commons](https://commons.wikimedia.org/wiki/File:%22Gen._Haupt%22_locomotive,_used_by_Gen._Herman_Haupt_during_the_Civil_War_%281861-1865%29_LCCN2014645120.jpg). The engine is isolated from its tender.

```text
Subject: ONE 1860s American wood-burning 4-4-0 steam locomotive. Select only the engine from the historic photograph, ending neatly behind its short cab. Omit the separate trailing wood tender. Elevated front three-quarter view from 19 degrees above, front pointing toward lower left, cab receding to upper right, broadside dominates. Preserve the striking flared spark-arresting stack, one horizontal gunmetal boiler with narrow brass straps, a little brass bell, a single steam dome and square headlamp over the circular smokebox door. Short open-windowed oxblood timber cab with a dark overhanging roof. Get the running gear right: on the visible side exactly TWO large, equal, open brass spoked driving wheels linked by one straight side rod between matching off-center crankpins, and TWO much smaller leading wheels together under the front. Real open air through the windows, spokes and slatted pilot. Keep all wheels and the front cowcatcher intact. No track, steam, trailing cars or locomotive name.
```

### Linkage correction

The first render put the rod through both axle centers. A second transparent edit took that
render alone as its reference. The [selected engine](steam-locomotive.png) includes the correction.

```text
Use case: precise-object-edit. Correct only the crank geometry of this transparent brass locomotive miniature. The long coupling rod was wrongly put across both wheel centers. REMOVE that rod from the centers. The two large wheels must each show a separate exposed circular central axle cap with absolutely nothing crossing it. Put a second, smaller round crankpin CLEARLY BELOW the axle cap on each of the two large wheels, at six o'clock, halfway down a bottom spoke toward the rim. A straight brass side rod connects ONLY these two lower offset pins across the lower thirds of the big wheels, parallel to the line between axle centers. A slim piston link slopes down to that first lower pin from the cylinder ahead of it. This way the drive can actually turn. Match both offsets exactly and keep a clear visible band of spokes between the new rod and the axle caps.
Keep every other part exactly as supplied: same two large and two small visible wheels, open spoked gaps, same angle facing lower left, size, wood cab, stack, pilot, boiler, brass and dark steel, shadowing and light direction. Keep every tip inside the canvas with some clear margin. Complete single engine on genuine transparent alpha with all open gaps transparent. No ground, cast shadow, rails, text, marks, people or new scenery.
```

## Lighthouse

[Ocracoke Lighthouse](https://commons.wikimedia.org/wiki/File:USCGOcracoke.jpg), US Coast Guard archive. The tower supplies the taper. The gallery and lamp are enlarged for the miniature.

```text
Subject: ONE coastal lighthouse tower. Use the plain tapering white masonry tower and small doorway in the Coast Guard photograph as the form reference. Omit every surrounding building, fence and landscape feature. Upright, elevated three-quarter view from 17 degrees above, doorway just left of center. A quiet flared foot, tall gently tapering shaft of warm ivory vitreous enamel on brass, a tiny dark walnut door with brass hinges, a few deeply inset narrow windows on one flank. The jewel at the top is a slightly enlarged projecting brass circular gallery with a delicate open rail, a dark metal faceted lantern room with glass panes and a finely ribbed amber Fresnel lens catching light inside, and a shallow cap of dark oxidized copper with a brass finial. Leave clear space between the rail bars. The dark foot ring fits the tower exactly. Restrained, elegant. No flashes, rays or glow beyond the glass. No stripes, stairs, rocks, island, platform legs or pier.
```

## Pumpjack

[West Texas pumpjack](https://commons.wikimedia.org/wiki/File:West_Texas_Pumpjack.JPG), Eric Kounce, 2008. The horsehead and beam guide the silhouette. The lower mechanism is illustrative.

```text
Subject: ONE conventional onshore oil pumpjack shown complete including its feet and wellhead. Use the first image for the curved horsehead, silhouette and hanging rod only. Show the entire mechanism in satin brass, blued steel and a restrained garnet enamel inset on the horsehead, fully lit. Nearly broadside three-quarter view from 16 degrees above, horsehead at RIGHT, crank at LEFT. A straight walking beam slopes gently upward to the right on a single bearing at the apex of a widely splayed open A-frame. At its right end one unmistakable tall curved horsehead carries taut bridle cables vertically down to a slim polished rod entering a small wellhead valve directly BELOW it. At the left a pitman links the beam tail to a round crankpin and a fan-shaped counterweight on a low gearbox. Large empty spaces under the beam on both sides of the fulcrum, clearly see through the frame. Two slim mounting runners on the machine only, no slab. Keep the entire silhouette, from counterweight through the right-hand wellhead, unclipped. No drilling tower, piping field, scenery, sun, backlight or silhouette lighting.
```
