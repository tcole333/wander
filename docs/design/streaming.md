# Wander: asset storage, delivery and streaming

Merged design, 2026-09-24, revised after a fact-check, a PRD-conformance audit and a buildability
review. It is written for whoever builds milestone 1 and what follows. It works under the owner's
decisions: every layer independently toggleable; an all-eras event index built for explore in v1;
desktop only; audio in v1; a museum-exhibit stance with exaggerated relief; beat stories with
break-out; framed image cards; borders from Cliopatria at every change year, empires far and their
members near (owner decisions 33-37); TypeScript, Vite and plain three.js with a DOM UI (owner
decision 20); a Python (uv) offline
prebuild; Pages at `wander.traviscole.xyz` and R2 at `wander-data.traviscole.xyz`; a public GitHub
repo with Actions CI.

Tags: **[M]** measured (file or source named; **[M proxy]** when the machine, browser or format differs
from the target), **[S]** docs or source code, **[D]** arithmetic from [M]/[S], **[model]** output of
`work/judge/beats_judge.py` (camera footprints × planning tile sizes, not a measured build), **[E]**
estimate that the first build or the named experiment replaces. Paths inside tags and in this key are
relative to `docs/design/measurements/`; every other path is relative to the repo root. Timing and feel constants
are named in `code` and listed once in section 10; they live in `app/src/config/tunables.ts`, and tests
read them from there. `app/src/config/tunables.test.ts` checks that file against section 10's table,
and `pipeline/tests/test_constants.py` checks `shared/constants.json` against the magics in section 3,
the cube constants in 3.0 and the layer order in 3.9, so renaming any of these means updating both.

Repo layout: `app/` is the npm project (the app); `pipeline/` is the uv project (the prebuild), with its
config, queries and test excerpts; `shared/constants.json` is read by both; `stories/<story>/` holds
each story's source; `build/` (git-ignored) holds prebuild output: one root per profile in the R2 key
layout (`build/out/` for global, `build/region/`, `build/fixture/`), stage records in
`build/stages/<profile>/` (7.2) and caches in `build/cache/`. `uv run prebuild` runs in `pipeline/`,
and `npm run <script>` in `app/`; both resolve `build/` from the repo root, whatever their working
directory.

---

## 1. Summary

The globe is an equiangular cube-sphere quadtree of 256-texel tiles with 4-texel borders: L0-L4
everywhere, L5-L6 over land and shelf, L7 only in listed story regions (~15.5K tiles). A tile holds
GEBCO height codes plus shoreline and rivers-and-lakes distance fields, and the shader computes the
brass look. Tiles sit in fixed GPU array pools drawn by one instanced draw; seam rules keep edges
closed and every node draws its deepest resident ancestor, so there are no holes. Thematic layers are
prebaked id + distance tiles in one overlay pool, toggled by uniforms. Borders are one global
two-plane distance field for each change year of Cliopatria's polities, streamed whole into GPU
slots, with signed previews while scrubbing. Events
cover all eras as paged columnar JSON held by one worker. ModE-RA ships per year on its native grid.
Stories compile in CI into bundled JSON; data is immutable whole files on R2, pinned by a bundled
`release.json`. Milestone 1 is a Tambora slice deployed end to end (section 8).

---

## 2. Decisions

| Area | Decision | Why |
|---|---|---|
| **Surface tiling** | Equiangular cube sphere, a quadtree per face, 256² tiles plus a 4-texel border of real neighbor data. Conventions in 3.0; `cube.py` and `cube.ts` are checked against each other in CI. | No polar singularity, small streaming units, and 25% fewer texels than equirect at equal density [D]. |
| **Surface content** | `.wst` (3.1): int16 height codes, u8 shoreline and u8 rivers-and-lakes distance fields, edge profiles. The shader computes color, roughness, normals and engraving (a port of the spike's `surface.js`). No KTX2, Basis, albedo or normal maps. | A palette change is a GLSL edit, and there is no transcoder or per-browser format split. GEBCO L6 height alone measured 25-37 KiB mean [M `alt/gebco_tiles.json`]. |
| **Levels and coverage** | L0-L4 everywhere. L5-L6 where the tile or its border touches land or shelf (GEBCO > −200 m, or a Natural Earth (NE) 10m land or minor-island polygon, dilated one texel). Minor islands (2 km² or smaller) count as land here and in the shore field (owner decision 12); NE 5.1.2 land already holds nearly all of them (2,709 of the 2,795 as identical parts), so joining them adds only slivers. L7 only inside `pipeline/config/l7.yaml` regions. About 15.5K tiles [M ETOPO estimate, `work/asset-sizing/cube-land-fraction.json`]. | A global L7 raises the median beat from 2.2 to 3.2 MB for a gain seen only on close views [model]. L6 (611 m) is a deliberate reduction from GEBCO's ~464 m spacing. |
| **Geometry and seams** | One instanced draw of a shared 33² grid (17² on lite) with skirts. Balanced levels, canonical edges, parent-position morphs and batched reveals (5.6). The `surfaceHeight()` GLSL is shared with attached geometry. | One level apart the seam step is 155-324 m p95; three levels apart it is a 4-6 km cliff at ×8 [M `work/critic-smoothness/seamstep*.json`]. |
| **Physical layers** | Independent uniforms: Relief (`kLand`), Bathymetry (`kSea` + depth bands), Coastline, Land/sea tint, Rivers & lakes, Graticule (analytic), Labels (ocean and sea names). Depth bands are GEBCO contours at Natural Earth's depth intervals, and the legend names both sources (owner decision 4). | Owner: nothing is always on. Contours cost 0 bytes and match the drawn seafloor; keeping the signed seafloor costs ~10 KB on coastal tiles [M]. |
| **Thematic overlays** | Prebaked `.wot` id + distance tiles (3.2) on the surface's cube addresses, L0-L5, in one shared overlay pool with a per-layer indirection texture. Constant and empty tiles get no file. | Independent toggles rule out one global 8192×4096 raster per layer (128 MiB of GPU each); tiles keep memory proportional to the view. |
| **Minerals, mountains, labels** | Minerals: JSON, 2,121 points, instanced markers on `surfaceHeight()`. Mountains: an overlay layer built from the legacy-derived 42-range GMBA v2.0 selection. Place labels: troika inlay text, at most `placeLabelsMax` shown; range names follow Mountains, and the state names follow Borders, cut by the surface look (3.3, Names). Ocean and sea names follow Labels: a curated list of modern English names bundled with the app (`app/src/look/seaNames.json`: text, place, em size in degrees, tracking, angle, and the view widths it shows within), lettered at boot into one canvas atlas (oceans in the display face's tracked capitals, seas in the reading face's italic) and inlaid by the surface look in the lacquer at sea level, as the graticule is. Each name fades in and out with its em on screen (7-48 px) and toward the limb, so a sea shows several names across zoom levels, each with its own size and place; of the names in the view, the 16 strongest are inlaid, so none beyond its edges holds back one on screen. Petroleum and minerals are present-day geology, dated in Credits. | A raster decal follows exaggerated relief for free; outline ribbons would need ~2 km densification not to cut through ridges. Inlaid in the look, the sea names never bend with relief and take the lamp, ash and climate as the lacquer does; they are lettered into one R8 atlas 2048 texels wide and as tall as the list needs (1638 for milestone 1's 50 placements of 42 names: ~4.3 MiB on the GPU with mips, plus the 3.2 MiB of texels three keeps; the lettering canvas is released), with nothing to fetch and no labels stage. |
| **Historical borders** | Cliopatria's polities (owner decision 33) in a step for every year a polity begins or ends, 3400 BCE to 2000: 523 steps, each holding from its year's 1 January in the historical calendar until the next (3.0), with no per-beat pins. Each step is one six-face field, 1024 texels a side, with two planes: outer borders, between empires and independent states and against land no state held, drawn at every scale; and inner borders, between an empire's members and around states under 50,000 km², which come forward as the view closes in. A state's edge against stateless land draws softer (owner decisions 34-36). A step streams whole into one of two GPU slots (one on lite) once the clock has rested in it for `borderRest`, and dissolves from the step before over `borderFade`; while Explore's clock moves, 512×256 signed previews, all resident, dissolve into each other over `borderScrubFade`. Explore names no step on a plate: the ruler and the Credits carry the dates (owner decision 39). A walk draws the steps of its border beats; a release that names none draws no borders (3.3). | A step at every change year rather than a grid or a fold: a grid of years shows states that had already ended in 29% of first-millennium years, and a fold hides 29 states [M Cliopatria v0.2.0]. 1024 texels: at world view 2048 fades its borders out (a pixel spans 4-5 of its texels, past the field's 8-texel reach), and at 800 km it is only slightly crisper, for 2.3× the bytes and 4× the GPU memory (owner decision 36). Whole fields keep one sampler and no indirection. A coarse global raster cannot hold island-scale shape, so previews stand in only while scrubbing. |
| **Event marks** | Cut into the globe by the surface look's own fragment shader (`app/src/marks/`), and compiled only where Explore stands: wherever the release names its event index (3.4), and where a page starts in Explore, as the dev shell does. Each frame the marks are sized for the view (`markPx`: one size at a given scale), faded toward the limb and binned into the viewport's 32 CSS px screen tiles, at most `markTileCap` a tile, focal first, each mark into every tile its drawing reaches or, when one is full, none. The look finds a fragment's tile from where the fragment stands on screen, so each mark's screen disc spans everywhere its drawing can stand: from its sea-level place up to where the highest ground its height can read lifts it (the terrain's ceiling about the texel it reads), and for a hovered ring, which is engraved on the relief, from the deepest sea floor to the highest ground. One RGBA32F table (512×16, 128 KiB), held only while some layer has marks set, holds the tiles' ranges, one texel per tile listing (its mark's screen disc and index) and four texels a mark, the last naming where the height pool holds the ground under its anchor (in the source tile the surface draws there), uploaded only when the view, a fade or the height pool under a mark changed. The look cuts each mark from a signed-distance glyph kept on a shelf of the sea-name atlas, whose one row of 96-texel cells holds 21 glyphs (a storm south of the equator reads its northern glyph mirrored rather than take a cell). Each pace layer's marks are one family with a material of its own (`app/src/marks/families.ts`): a seal standing on the relief, which it hides, casting a contact shadow and ringed by a polished brass bezel that catches the lamp, the seal green patina with a bright glyph for nature, dark niello with a gilt glyph for governance and a smaller gilt one with a niello glyph for infrastructure, its gilt lit partly as a diffuse surface so it reads gilt seen tilted, each glyph as large as its family's farthest-reaching glyph stays on the seal's face (`SEAL_INK`, 0.8 of its radius, inside the bezel and clear of the rim its bevel casts). Marks that would overlap on screen stand apart, 2.1 radii center to center (`fanOffsets`): each pair is pushed along the line between them, marks at one spot stand side by side on screen, the higher-scored to the left, a mark fading in slides out from under one standing, each by its own fade alone, and each moved mark's anchor moves with it on the globe, so it is drawn and picked where it stands; an event's solid and hollow marks crossfade on their place. Where marks still touch, the first in priority is drawn on top. Each seal lies flat at its anchor's height, read from the height pool (at sea level without one): a fragment is cut from where the view ray crosses that plane, so in a tilted view over mountains the seal keeps its round footprint rather than bend over ridges, and relief rising more than a seal's radius above the plane in front of it hides it, as a ridge does; a hovered parent's ring stays engraved on the relief. A mark spans at least `markMinDevicePx` device pixels, so where the globe is drawn at one device pixel a CSS px its marks at world view are 16 px and their glyphs read. Only the active event's ember reaches the bloom's threshold. A hovered expanded parent's extent is a dashed line engraved about 2 px wide at full weight: the graticule's brass over the sea and niello over land, between walls that slope into it and take the lamp. | Inlaid, the marks take the lamp, the shadows, the polish and the ridges' occlusion as the relief does, with no program, light, draw or precompile entry of their own; instanced markers would stand apart from the object and need all of those. The budget is 140 marks at world view within 0.6 ms of GPU time over `?marks=0` on the M5, which `scripts/exploreShots.ts --demo` times; `--events` renders Explore's own. Closer views cost more, their marks being larger: 150 marks (the dev page's `markDemo.stress` and `gpuAB`, at 1440×900 and one device pixel a CSS px) cost about 0.3 ms at world view, 0.55 ms at 1,700 km over Europe and 0.8 ms at 300 km over the Alps tilted 50 degrees, where each mark's screen disc spans the way its height can lift it. The seal is inlaid too, hiding the relief under it; a family whose material must stand proud of the relief would get an instanced backend then. |
| **Event index** | All eras in v1. Columnar JSON `.wev` (3.4): a 4,096-row stratified overview, then `all.wev`, or era pages once the corpus passes 100K rows or 16 MiB decoded. One event worker holds and queries it while Explore is open: bundled inline in the entry, started at each dive and terminated when Explore ends (5.3). | Under gzip, JSON is within ~14% of the best binary (1,032 vs 891 KB for 48.8K rows) [M `work/revision/evjson.json`, `work/wikidata/encode_results.json`] and needs no encoder/decoder pair. A worker keeps a ~10× explore corpus off the main thread. Inlined, it fetches nothing from Pages after boot. Ended with Explore, it holds nothing during a walk, whose memory already takes most of its CPU line (6). |
| **ModE-RA** | Native 192×96 Gaussian grid. One file per year per variable (mean, spread), u8 with a per-frame offset and scale (3.5), plus one annual-mean file. GPU: one monthly field the CPU blends, and three annual arrays. | Nothing clips (1814-1817 spans −15.57 to +7.74 K); the step stays ≤ 0.1 K in all but 30 of 7,056 months; 81-121 KB per mean year, 59-85 KB per spread year [M]. ES3 guarantees only 256 array layers [S]. |
| **Effects** | Pure functions of historical and presentation time, prepared one beat ahead, with programs compiled in the lobby. Spread: u16 arrival days (3.6). Route: a dated polyline densified to 2 km on land and 10 km at sea; land legs follow `surfaceHeight()`, sea legs sit at sea level. Plume: seeded analytic particles, noted as illustrative in Credits. | Scrubbing backwards needs no replay. u8 ten-day steps cannot hold 1346-1353 (2,921 days) [M `codex/review-events-climate-measurements.json`]. |
| **Story compile and media** | `uv run prebuild media --story <id>` on the owner's machine fetches and encodes media and resolves events into a committed lock. `npm run stories` is pure and runs in CI: zod schema, sanitized HTML, JSON bundled into the app, prerendered article pages. Source format in 3.9. | A text edit ships with a push; bundling the JSON removes the only Pages fetch after boot. Media prep is asset prep, so it sits in the uv prebuild with the event build it depends on. |
| **Per-beat planning** | `lod.ts` plans each beat at run time, at the real viewport and tier: critical set, then desired set (5.7). Residency and eviction rules are in 5.5. Flight-corridor and N+2 prefetch are deferred. | Keeping roots, view N and N+1 critical on the GPU peaks at 206 of 256 slots on the full tier; also keeping N+1's desired set and N−1 overflows on 10 of 41 transitions [model `work/critic-smoothness/poolpressure.json`]. |
| **Transitions** | van Wijk-Nuij flights with a readiness gate: a late beat slows into a short hold, then lands on ancestors (5.7). Optional refinement never blocks. | Flight + hold covers the largest critical set down to ~5.5 Mbps and the median down to ~2 Mbps [D from the model]. |
| **Audio** | Web Audio. The AudioContext is created and resumed in the handler of the click that chooses a plaque in the lobby, a story's or Explore's; a walk that starts on its beat (the dev shell) unlocks it on the visitor's first gesture anywhere (a key, a press, the end of a touch), in that gesture's own handler, and nothing sounds or warns before. Buses ui, bed and cue. In v1 every sound is synthesized on the audio clock in `app/src/audio/`: the UI sounds (`detents`; the flight whir via `setTargetAtTime`), each story's bed (`bed.ts`, the Tambora rumble a function of story day) and the beats' cues (`cues.ts`, by the names `story.md` gives them). `walkAudio.ts` plays them with the walk: a clunk on each beat change (at least 150 ms apart), the whir through every flight at the camera's pace, a detent for each day, month or year the ruler's playhead passes among the marks it engraves at that moment (`marks.ts`; heavier for a month, heaviest for a year), scheduled `detents.scheduleAhead` ahead and at most `detents.maxPerSecond`, a lighter one too soon after the last dropped, a heavier one waiting its turn, the bed following story time from the first landing, and each beat's cues from landing until the walk leaves the beat, fading over `bedCrossfade`, and 12 dB down while a Meanwhile entry has the camera far from the beat's place. `clockScore.ts` plays Explore's: museum room tone from the dive's landing, the whir through every free flight at the camera's pace, and a detent at each of the free ruler's days and months, or, coarser, at each year it labels (`TimeRuler.yearStep`: every year, or its labels' step of decades, centuries or millennia), in the historical calendar, walking from one labelled year to the next rather than day by day; a frame's move past more than 400 of its finest marks (a flight along the overview, or to history's ends) walks the next coarser ones instead. Each dive, a story's or Explore's, builds its bed's noise in slices of a few milliseconds between frames (`prepareBed`, through `SoundEngine.prepareNoise`), so its landing's frame builds none. Once a return lands, the engine releases the noise no sound plays, the cues' and the mechanism's; the room tone plays on in the lobby with its own (5.7). A brass knob at the walk's top right, over Meanwhile, and the M key mute it; the mute is remembered in `localStorage`. Beds change over `bedCrossfade` (3.9). Every level is in dB in `app/src/audio/mix.ts`, tuned by ear on the dev page `app/prototype-audio.html`, which copies the mix out whole. CC0 samples (short mono AAC loops joined with `loopCrossfade` at loop points from the lock, within `audioEncodedMax` / `audioDecodedMax`) wait for a sound synthesis cannot make. | The PRD puts synthesis first, and synthesis makes the Tambora bed and cues with nothing to fetch, decode or license; loops of prime lengths behind slowly swaying filters never repeat audibly. The levels sit apart from the tunables so the audition can replace them in one paste. AAC decodes in every target browser. Detents follow the ruler's own engraving, so what the visitor hears is what the band shows passing under the playhead. |
| **Hosting** | App on Pages at `wander.traviscole.xyz`: one entry bundle, no lazy chunks. The decode workers are same-origin files started at boot; the event worker, started later at each dive, is bundled inline in the entry and started from a Blob URL. Data on R2 at `wander-data.traviscole.xyz`: immutable whole files (2 KB to ~3 MB) under content-versioned keys. Binaries are gzip streams stored as `application/octet-stream` with no `Content-Encoding`, inflated by `DecompressionStream`; small JSON is plain and edge-compressed. | A first-level name is covered by Universal SSL. `new Worker()` needs a same-origin script, and a Blob URL the page makes counts as one. Inlining the one worker started after boot keeps every Pages fetch at boot, since an old tab can outlive its deploy. Whole files give simple cancellation and whole-response caching. Stored `Content-Encoding` passthrough on R2 is unverified. |
| **Browser caching** | The HTTP cache with `immutable`, plus an in-memory compressed-byte cache for the current story (16 / 32 MiB, lite / full). No Service Worker or Cache API in v1. | A SW brings update skew, and Safari clears script-writable storage after 7 days without interaction; a story's tiles fit the byte cache. |
| **Scheduling** | Main-thread fetches (so preloads apply) in three classes, with a stall watchdog and no throughput estimator. 2 decode workers, and 1 event worker while Explore is open. Uploads admitted by bytes (5.2, 5.4). | At 150 ms RTT six streams of ~45 KB objects top out near 14 Mbps [D], so 12 fetches run at once. Flights gate on readiness, so an estimator would only add false alarms. |
| **GPU pools** | Fixed pools allocated at boot and written through three's public `copyTextureToTexture`, one call per mip (recipe in 5.5). No private three fields. | It keeps one instanced draw, hardware mipmapping and exact `surfaceHeight()` on documented API [S three 0.186.1]. |
| **Quality tiers** | Two tiers, lite and full, fixed before a story starts, plus a render-scale governor (5.8). | No program compiles after the lobby. |
| **Anti-aliasing** | Canvas `antialias: false`; SMAA in the composer; MSAA only on full, and only if E1 shows headroom. | An antialiased canvas plus three's 4-sample output target would add ~60 MiB at 1440×900 [S three 0.186.1 `WebGLOutput.js`]. |
| **Context loss, deploys** | In-place restore by re-running the boot GPU init from the byte cache, with a reload as fallback (5.9); milestone 1 reloads once, then shows the story's card (owner decision 21). Nothing is fetched from Pages after boot. R2 keys are never overwritten or deleted in v1. `release.json` is bundled, with an immutable copy on R2. | With three-managed pools, restore is the boot path again, and it avoids the extra click a reload needs for audio. Old tabs can live for days. |
| **Fonts and labels** | Source Serif 4, the reading face (latin + italic), and Libre Baskerville, the display face, as woff2 on Pages; the display face is preloaded, since the poster's mark is cut in it. The sea names are lettered in those two faces, loaded at boot before the first frame. The state names' glyphs are lettered from the first frame on in Cormorant Garamond 700 and Cormorant SC 700, bundled through @fontsource, whose subsets load for the release's characters alone (3.3, Names). The troika label face for range names (`.woff`, subset to exactly the characters used) loads from R2 after the first frame. troika's `unicodeFontsURL` points at a same-origin 404, and the labels stage checks glyph coverage. Event labels are one DOM layer placed in one rAF pass. | troika reads `.woff` but not `.woff2` and otherwise fetches fallbacks from jsDelivr; a missing glyph would hang its label silently [S troika 0.52.5 `FontResolver.js`]. One pass reads every label's position and then writes them all, so layout never interleaves. |

---

## 3. Formats

All binary files are gzip streams of packed little-endian bytes with no implicit padding. Headers are
padded so every typed array starts at a multiple of its element size. Each file starts with a 4-byte
magic and a u8 format `version`. Key names are content hashes or layer versions:

- `<sha16>` is the first 16 hex characters of the SHA-256 of the file's stored bytes (for a binary,
  the gzip stream).
- `<ver8>` is the first 8 hex characters of the SHA-256 over one line `"<path> <sha256>\n"` per file
  of the layer, sorted bytewise: `<path>` is relative to the layer root (`7/1/103/50.wst`,
  `bounds.bin`) and `<sha256>` is the full hex digest of the stored bytes. The full key cannot be
  hashed, because it contains `<ver8>`. A layer is written to a temporary directory and renamed to
  its `<ver8>` once every file is hashed.

A format version is `version` in a binary header and `v` in JSON; `ver` is always a layer version.
Magics, sentinels, the layer order (3.9) and the cube constants (face table, tile size, border and
Earth radius, 3.0) live in one `shared/constants.json`, read by Python and imported by TypeScript.

### 3.0 Conventions

**Cube sphere** (`cube.py` and `cube.ts` implement exactly this):
1. Globe frame G, right-handed: +X = (0°N, 0°E), +Y = (0°N, 90°E), +Z = north pole. three.js space is
   (G.y, G.z, G.x): north is +Y and longitude 0 faces +Z. Distances use the mean Earth radius
   R = 6,371,008.8 m.
2. Faces as (center C, U, V):

   | Face | C | U | V |
   |---|---|---|---|
   | 0 (+X) | (1,0,0) | (0,1,0) | (0,0,1) |
   | 1 (+Y) | (0,1,0) | (−1,0,0) | (0,0,1) |
   | 2 (−X) | (−1,0,0) | (0,−1,0) | (0,0,1) |
   | 3 (−Y) | (0,−1,0) | (1,0,0) | (0,0,1) |
   | 4 (+Z) | (0,0,1) | (0,1,0) | (−1,0,0) |
   | 5 (−Z) | (0,0,−1) | (0,1,0) | (1,0,0) |

   U × V = C on every face. Faces 0, 1 and 4 meet at the Kirkuk corner (45°E, 35.26°N), so each
   level L has three corner tiles (x, y) there, with n = 2^L (item 4): face 0 (n−1, n−1), face 1
   (0, n−1) and face 4 (n−1, 0).
3. `p = normalize(C + tan(πs/4)·U + tan(πt/4)·V)`, with s, t in [−1, 1]. The inverse is
   `s = (4/π)·atan((p·U)/(p·C))`, and likewise t with V. A point belongs to the face of its largest
   |component| (the sign picks + or −); ties go to the lowest face index.
4. Tile (f, L, x, y): n = 2^L; x runs along U and y along V; y = 0 at t = −1; s spans
   [−1 + 2x/n, −1 + 2(x+1)/n], and t likewise.
5. Positions are exact binary fractions of face-global integers, so a border texel and the
   neighboring tile's interior texel at the same place get bit-identical coordinates (a per-tile form
   such as `s0 + (i + 0.5)·(2/n)/256` can round differently in the two tiles). With G = 256x + i
   (t likewise, from y and j):
   - texel (i, j), with i, j in −4..259, is centered at s = −1 + (2G + 1)/(256n)
   - height sub-sample a in 0..3 (4×4 per texel, 3.1): s = −1 + (8G + 2a + 1)/(1024n)
   - texel corner c in 0..256: s = −1 + (256x + c)/(128n)
   - shore and water subpixel A (3.1): s = −1 + (2A + 1)/(1024n). Sub-samples and subpixels are the
     same points (A = 4G + a).

   Border texels beyond a face edge use the same formulas (tan stays finite) and sample the source
   there. The stored index is i + 4; row 0 is j = −4 (smallest t); textures upload with
   `flipY = false`.
6. Tile-local τ in [0, 1] maps to `uv = (4 + 256τ)/264`, which is the same uv at mips 1 and 2 (and
   `(2 + 128τ)/132` for overlays). Mesh vertex k of 33 sits at texel corner 8k (16k on the 17² grid).
7. Edges: N is corner row 256 (t max), S is row 0, E is column 256, W is column 0. Entries run in
   increasing s (N, S) or increasing t (E, W). Across a face edge, each face meets this neighbor edge:

   | Face | N | E | S | W |
   |---|---|---|---|---|
   | 0 | 4 S | 1 W | 5 N | 3 E |
   | 1 | 4 E | 2 W | 5 E, rev | 0 E |
   | 2 | 4 N, rev | 3 W | 5 S, rev | 1 E |
   | 3 | 4 W, rev | 0 W | 5 W | 2 E |
   | 4 | 2 N, rev | 1 N | 0 N | 3 N, rev |
   | 5 | 0 S | 1 S, rev | 2 S, rev | 3 S |

   Eight of the 12 face edges run the same way on both faces. On the four reversed ones (2N–4N,
   3N–4W, 1S–5E, 2S–5S), entry k of a mip-m edge profile is the neighbor's entry (256 >> m) − k, and
   along-edge tile index a is the neighbor's n − 1 − a. On a face edge the build writes the shared
   values in each tile's own order.

   Edge profiles exist only on the sides that lie on a face edge (N when y = n − 1, E when
   x = n − 1, S when y = 0, W when x = 0), at mips 0-2: entry k of mip m sits at texel corner 2^m·k,
   for k in 0..(256 >> m). Each entry has one owner: the lowest-numbered face among the faces that
   meet at its corner point, read from this table, never from a float comparison (3.1, Edges). Its
   code is the owner's rha mean of the four owner-frame mip-m texel codes around the corner, and its
   shore byte the rha mean of their four shore bytes. The mip-m texels come from owner-frame mip-0
   texels by the decoder's `(a + b + c + d + 2) >> 2` over blocks aligned at multiples of 2^m in
   face-global texels, so they are the owner tile's own mips. Where two stored sides meet at a tile
   corner they hold the same code and shore byte at every mip. In-face tile edges carry no profile:
   they rely on border identity alone (5.6 rule 3), while the vertex mip rule (5.6 rule 2) and the
   land or sea choice (5.6 rule 7) need one canonical value per mip where two faces' texel grids
   meet at an angle.
8. Node index (availability bitmap, `index.bin`, `bounds.bin`) = `2(4^L − 1) + f·4^L + y·2^L + x`. Bit
   k is byte k>>3, bit k&7, least significant bit first.
9. Cross-check: the fixture build writes Python samples to
   `build/stages/fixture/expect/cube-samples.json`, with fields lon, lat, L, f, x, y, node, s, t, i, j
   and center (the texel-center vector in G). Vitest compares s and t in Python's face frame:
   `cube.ts` evaluates `faceSt(py.f, p)` on its own direction vector p, within 1e-9. f, x, y and node
   must be equal when the point is at least 1e-8 (in s and in t) from every tile edge, face edges
   included; i, j and the center vector (at most 1e-12 per component) must be equal when it is at
   least 1e-8 from every texel edge. Nearer an edge, numpy and V8 may differ in the last ulp of
   `atan` and pick different tiles or texels.

**Equirect rasters** (spread fields, border previews, ModE-RA): row 0 is the northmost. Texel (i, j) is
centered at lon = west + (i + 0.5)·(east − west)/w and lat = north − (j + 0.5)·(north − south)/h. West is
less than east, and east may run to 540 for boxes that cross the dateline. Previews cover −180..180
and 90..−90. ModE-RA columns are cell centers from −180° in 1.875° steps, and its rows are the 96
Gaussian latitudes.

**Time:** a date is a day number since 0001-01-01 in the proleptic Gregorian calendar with astronomical
years (1 BC is year 0). The build computes day numbers with integer arithmetic, never Python
`datetime` or JS `Date`, since neither reaches deep time. Event files and CPU code hold them as float64,
which is exact for integers to 2^53. Shaders get float32 days relative to an effect or beat epoch,
because float32 days since 0001 step by 1/16 day around 1815 [D].

**Calendar:** stories write and show their dates in that calendar. Explore's ruler, plates and
Meanwhile show the same day numbers as history writes them (`formatHistorical` in
`app/src/story/dates.ts`, mirrored by `pipeline/src/prebuild/events.py`): in the Julian calendar
before 15 October 1582 and the Gregorian from then on, with years before 1 CE in BCE, since sources
date the events before the reform in the Julian. Wikidata's export converts a day to the Gregorian
(Hastings, 14 October 1066, is exported as 20 October) but leaves a year or month as its source
wrote it, so the events stage reads a year or month in the historical calendar: 1066 runs from
7 January 1066 to 6 January 1067 (Gregorian), and a year- or month-dated event's date is its first
day. The days in `events-curated.yaml` are written as history writes them too. A story's Meanwhile
reads a year- or month-dated event by the year or month its source wrote, over the story's ISO days
(701 BCE from -0700-01-01 to -0700-12-31), as the story prints it; milestone 2 reconciles the
stories' calendar with the historical one. Explore's history starts on 1 January 10,000 BCE in the
Julian.

**Border years:** Cliopatria writes years before 1 CE as negative years BCE, so its −n is
astronomical 1 − n. Its 0 appears only as the last year of six rows, each followed by rows starting
at 1 [M Cliopatria v0.2.0], so it is read as 1 BCE, astronomical 0. `release.json` holds only
astronomical years. A border step holds from its year's 1 January in the historical calendar,
`dayFromHistorical({year, month: 1, day: 1})` (Julian before 15 October 1582), the day an era
edge of the event index starts on (3.4), until the next step begins; before the first step,
3400 BCE, none holds.

**Sentinels:** in u16 id and slot fields, `0xFFFF` means empty. `0xFFFE` means "has a file" in
`index.bin` and "constant tile, id in G" in the indirection texture. Feature id 0 means none, so real
ids run 1..0xFFFD. Spread days use 65535 for never.

### 3.1 Surface tile `surf/<ver8>/<L>/<face>/<x>/<y>.wst`

```
'WST1' u8 version | u8 face | u8 level | u8 flags (bit0 has inland water, bit1 all sea)
u16 x | u16 y
f32 qLand          meters per code at or above −200 m; one value per level
f32 qDeep          = 4·qLand, meters per code below −200 m
i16 codeMid        ⌊(codeMin + codeMax)/2⌋; the GPU stores code − codeMid
i16 codeMin | i16 codeMax          over the stored 264² and every stored profile entry; for
                                   decoding only (LOD uses the meter bounds in bounds.bin, 3.8)
i16 profile[n][451]  edge profiles of the n sides on a face edge, in N, E, S, W order (3.0 item 7):
                     mip 0 entries 0..256, then mip 1 entries 0..128, then mip 2 entries 0..64
u8  shoreProfile[n][451]  the shore byte of each entry, in the same order
u8  pad[n mod 2]     zero; keeps the height plane at an even offset
u16 height[264*264]  zigzag(code − pred), pred = left + up − upleft (0 outside the grid)
u8  shore[264*264]   (s − pred) mod 256; s = min(255, rha(128 + 16·d)), d = signed texels to the
                     NE 10m land ∪ minor-islands boundary, clamped ±8 (land > 0; lakes count as land)
u8  water[264*264]   same predictor and encoding; d = signed texels to lakes ∪ buffered rivers,
                     inside < 0
```

The format is version 2; version 1 stored one mip-0 profile on every side. The key gives n, 0-4, so
a payload is 26 + 1,353·n + (n mod 2) + 278,784 bytes: 278,810 inside a face, 280,164 along one face
edge, 281,516 at a face corner and 284,222 at L0.

- **Height values:** each texel is the mean of its 4×4 bilinear sub-samples (3.0 item 5) of GEBCO
  meters, taken from the coarsest source whose cell is no larger than the texel, or 15" where none
  is: 15" at L5-L7, a 1' block mean at L3-L4, 4' at L1-L2 and 16' at L0 (the coverage stage builds
  these overviews once). The 16 sub-samples are summed in a fixed order, t outer and s inner, then
  multiplied by 1/16.
- **Reading GEBCO:** rows run south first (row 0 is 89.998°S). Cells are center-registered, and
  centers are computed from the index (lon = −180 + (i + 0.5)/240, lat = −90 + (j + 0.5)/240), not
  read from the file. The build's own numpy bilinear sampling wraps longitude modulo 86,400 columns
  and clamps rows at the poles, which have no row of their own.
- **Coastal clamp:** where the unclamped shore distance has |d| ≤ 2 texels, d > 0 gives max(h, 0),
  d < 0 gives min(h, 0) and d = 0 gives 0. Inland depressions such as the Dead Sea keep their
  negative heights.
- **Rounding:** rha(x) rounds half away from zero, everywhere in the build: r = trunc(x), plus
  sign(x) when |x − r| ≥ 0.5. `np.round` rounds half to even and is never used.
- **Codes to meters:** `c200 = rha(−200/qLand)`. For `c ≥ c200`, `h(c) = c·qLand`; below it,
  `h(c) = c200·qLand + (c − c200)·qDeep`. A height's code is the rha of the inverse. qLand is chosen
  per profile and level: the smallest multiple of 1/64 m, starting from max(2 m, texelM/1000)
  rounded up, at which every tile the profile bakes at that level spans at most 4,096 codes over its
  clamped 264² and edge profiles, where texelM = (π/2)·R/(256·2^L). A conservative bound from the
  raw source is tried first, and a tile's exact fields are computed only when it fails. The coverage
  stage reports qLand per level. On the region bake every level keeps its starting value: 39.09,
  19.55, 9.78, 4.89 and 2.45 m at L0-L4 and 2 m at L5-L7 [M `work/surface-bake/region-bake.json`].
  The global bake takes every L5-L6 tile on land or shelf, the Himalaya's among them, and reports its
  own values there. Then `|code − codeMid| ≤ 2048`, which half-float holds exactly.
- **Flags:** bit0 is set when some texel has water d < 0, and bit1 when every texel has shore d < 0.
- **Vector preparation,** once per layer when it loads, in the parent process (workers receive WKB):
  1. `make_valid`
  2. drop Null island (a 1 km square NE places at 0°N 0°E) and apply the class filters; the NE land
     feature with no attributes (2,773 small islands) stays
  3. union the layer: NE land ∪ minor islands (owner decision 12) for the shore; lakes for water
  4. segmentize to at most 0.1° in lon and lat

  The union keeps overlapping features from canceling under even-odd fill, as they would at Georgian
  Bay, North Channel and Saginaw Bay inside Lake Huron, Whitefish Bay inside Lake Superior, and two
  small islands that overlap NE land. NE coastline and ocean are not read.
- **Per-tile clip:** the clip box is the raster's lon/lat footprint, padded by at least 0.1° plus the
  largest river half-width, and spans all longitudes when the tile holds a pole. Clipped geometry is
  segmentized again, which splits only the new clip-edge segments, so every segment that reaches a
  raster is the same whichever tile clipped it.
- **Shore and water fields:** each tile rasterizes 1152² subpixels, 4× over the 264² tile plus a
  12-texel margin (texels −16..271), at the face-global subpixel centers (3.0 item 5).
  - Vertices project to subpixel coordinates A_s = (s + 1)·512n − 0.5 and A_t = (t + 1)·512n − 0.5,
    the continuous form of 3.0 item 5's A (the center of subpixel A sits at A_s = A), with straight
    segments between them. Polygons fill by the even-odd rule. A subpixel is river when its center
    lies within the river's half-width of a segment, by an exact point-to-segment distance.
  - An exact Euclidean distance transform gives each subpixel E, the distance in subpixels from its
    center to the nearest center of the other class. D = +(E − 0.5) inside the mask and −(E − 0.5)
    outside it. The shore mask is land, so land is positive. The water mask is lakes ∪ buffered
    rivers, and the water field negates D, so water is negative (the header above). A texel's d is
    the mean D of its 2×2 central subpixels divided by 4 (subpixels to texels), and ±∞ when the
    raster holds only one class. The stored byte is min(255, rha(128 + 16·clamp(d, −8, 8))).
  - The margin exceeds the ±8 reach, so every value depends only on its position.
- **Water:** NE lakes and river lines, without canals or reservoirs. Reservoirs on an allowlist of
  natural lakes whose level a dam or control structure later raised, lowered or regulated stay, and
  a dropped reservoir's Lake Centerline still draws (owner decision 13). Lakes draw at every level.
  Rivers by level: scalerank ≤ 2 at L0-L1, ≤ 4 at L2, ≤ 6 at L3, and all at L4 and deeper.
  Half-width is `max(0.35 texel, halfWidthKm[scalerank] / texel_km(L))`.
  `pipeline/config/water.yaml` holds `halfWidthKm` for scalerank 0-12 and the allowlist, keyed by
  NE id. The shader holds on-screen line width with `fwidth`, and inlays rivers in blued steel
  (owner decision 42): polished deep blue metal (`#2250b8`, roughness 0.5) without the casting's
  grain, laid in a channel the relief cuts at 0.6 of its full depth, so the lamp lights it in blue
  between darker walls. The climate's wash leaves it bare (3.5).
- **Edges:** within a face, border texels equal the neighbor's interior values because both are the
  same function of position, and so do their mips, since a tile's stored array starts at face-global
  texel 256x − 4, a multiple of 4. A side inside a face therefore stores no profile. Across a face
  edge the texel grids do not line up, so a side on a face edge stores an edge profile at mips 0-2,
  and each entry is computed once, by its owner face (3.0 item 7): the rha mean of the four
  owner-frame mip-m texel codes around its corner, from the clamped field, and the rha mean,
  (T + 2) >> 2, of their four shore bytes, whose sum is T. Owner-frame texels, border texels past
  the face edge included, are computed by the same functions of position as strips that reach 4
  texels to either side of the face edge and 4 past each end of the side, their ends aligned to
  multiples of 4, then mipped with the decoder's rule, so the owner's tile need not be baked and the
  mips are the owner tile's own. Every tile that shares the corner writes that code and shore byte
  in its own order, and a tile's stored sides agree at their shared corners at every mip:
  N[0] = W[last], N[last] = E[last], S[0] = W[0] and S[last] = E[0], last = 256 >> m.
- **Decode (TS worker):** inflate, undo the predictor, then build mips 132 and 66 with integer
  arithmetic, `m = (a + b + c + d + 2) >> 2`, for codes, shore and water alike. Mips are built only
  here. Output: R16F offsets (code − codeMid) and RG8 (shore, water) for 3 mips, the RG16F edge
  texture, the meter bounds, a 33² Float32 meter grid, and the compressed buffer handed back (5.2).
  The edge texture is 257 wide and 12 rows: row 4m + e holds side e (N 0, E 1, S 2, W 3) at mip m,
  and column k its entry k as (code − codeMid, shore byte); the rows of in-face sides and the
  columns past 256 >> m are 0.
  In a decode worker on the M5 a tile takes 1.7 ms at the median in Chromium and 2 ms in Firefox
  and Safari [M `e1/results/decode-*.json`]. Safari ran the test in a hidden tab, and after the first
  60% of the tiles its decodes slowed from 1-2 ms to about 8 ms, while hidden Firefox did not; a
  foreground Safari run is still to come. A worker decodes one request at a time in arrival order,
  so tiles submitted coarsest first finish first.
  - R16F and RG16F values are f16 bits from an exact integer-to-half conversion (|v| ≤ 2048; Node
    22 has no `Float16Array`). The decoder is a pure function that does not import three; the
    worker wraps it and posts its results with `{ transfer }`.
  - The meter bounds are [floor(h(codeMin)), ceil(h(codeMax))] (3.8). In the 33² grid, vertex
    (k, l) sits at corner (8k, 8l). A vertex on a stored side is h of that side's mip-2 entry 2·(its
    index along the side), on which two stored sides agree at a tile corner; every other vertex, on
    an in-face side too, is h of the mean of the four mip-2 codes around it. Both are exact dyadic
    values, so Python and TypeScript agree bit for bit.
  - It rejects a wrong key, magic or version, a length other than the one the key's side count
    gives, a qLand that is not positive or a qDeep other than 4·qLand, any |code − codeMid| > 2048,
    a codeMin or codeMax that does not match the planes and stored profile entries, and stored sides
    that disagree at a shared tile corner at any mip, in code or shore byte.
- **GPU per slot:** R16F 178.7 KiB + RG8 178.7 KiB + edges 12.0 KiB (RG16F 257 × 12) = 378,240 B,
  **369.4 KiB** [D].
- **Size,** as stored (all three planes and the profiles, gzip), measured on the region bake's
  2,649 tiles [M `work/surface-bake/region-bake-v2.json`], and the planning sizes from here on:
  - L5-L6 land or shelf tiles: 46.1 KB p50, 68.0 KB p90 and 87.0 KB at most, 45.8 KB mean. The 91
    that reach 2,000 m: 61.4 KB p50 and 76.4 KB p90.
  - L0-L4, every tile: 44-52 KB p50 and 61-72 KB p90 per level, and 108 KB at most, in eastern
    Tibet at L4.
  - L7 around Sumbawa: 30.6 KB p50.
  - Against version 1 the bake is 2.6% smaller, 1.3 KB a tile on average: a tile inside a face
    sheds its four mip-0 profiles (1.5 KB mean), a tile along one face edge sheds 0.8 KB, a face
    corner tile stays within 0.7 KB either way, and an L0 tile, with all four sides stored at three
    mips, gains 0.9-2.0 KB.

  Levers if needed: a 5 m step at L6 (~20% smaller) and a coarser shore step.

### 3.2 Overlay tile `ov/<layer>/<ver8>/<L>/<face>/<x>/<y>.wot`

The layers are `ecoregions`, `petroleum` and `mountains`. Borders are whole fields instead (3.3).

```
'WOT1' u8 version | u8 face | u8 level | u8 flags | u16 x | u16 y | u16 layerId
four 132×132 planes (2-texel border of real neighbor data), each (v − pred) mod 256:
  idLo, idHi   feature id, u16, 0 = none, exact
  dist         min(255, 16·d), d = texels to the nearest boundary between different ids
  aux          mountains: spine distance, min(255, 16·d); otherwise 0
```

- **`ov/<layer>/<ver8>/index.bin`** (gzip): one u16 per node L0..maxLevel by node index (3.0): `0xFFFE`
  means a file exists, `0xFFFF` means empty, and any other value is a constant feature id (no file).
  That is 8,190 entries (16 KB raw) at maxLevel 5.
  ```
  'WOI1' u8 version | u8 maxLevel | u16 pad | u16 entry[2(4^(maxLevel+1) − 1)]
  ```
- **`meta.json`** holds the source, license and `features` array. Feature 1 is its first
  entry. Each entry carries a name and a longitude/latitude anchor in `at`. Ecoregions also
  carry the source's biome number and name.
- **GPU:** a 132² RGBA8 array plus a 66² mip. Ids are read with `texelFetch`; distance is read with
  filtered `texture()`. The mountain hatch is procedural from the fill id, and its outline comes from
  `dist`.
- **Indirection:** one RG16UI array texture, (6·2^maxLevel) × 2^maxLevel per layer at the deepest
  `maxLevel` of any layer (192×32 at L5), one array layer per active overlay channel (at most 6). R
  holds the slot (`0xFFFE` constant, `0xFFFF` empty); G holds the resident tile's level, or the
  constant id.
- **Tint:** fills stop one texel short of a boundary, so the id stair-steps sit under an untinted
  margin. Along coasts, fills are clipped by the surface's shore channel.

The current global bake has 847 RESOLVE ecoregions, 937 USGS assessment provinces and 42 named
GMBA ranges. Their indices, metadata and tiles total 33.3 MB on disk before filesystem overhead.
The three layers share a 21.3 MiB GPU pool. The indirection table at L5 takes 72 KiB. A constant
ecoregion stores its id in the low ten bits of G and its biome in the high six. Tiles supply the
same biome code from their feature id on decode. The separate USGS catalogue contains 2,121
known mineral sites. The assessment boundaries and mineral locations describe modern inventories.

#### Dated land use and cities

In `pipeline/`, `uv run prebuild thematic minerals settlement` builds both foundations from the
pinned sources. The settlement stage aggregates HYDE 3.2.1's baseline to a one-degree grid. Each
of the 75 observation years has one gzip file under `fd/settlement/<sha16>.bin`. Its ten-byte
little-endian header holds the magic `WSL1`, an i16 astronomical year, and a u16 width and
height. The 360 × 180 RGBA8 texels follow, north first from 180°W. Red and green hold total and
urban people per square kilometre, scaled by `log1p(density) / log1p(10000)`. Blue and alpha
hold the square root of the cropland and grazing fractions. Code 0 means missing, 1 means an
estimated zero, and 2–255 represent positive estimates. One active GPU field costs 253 KiB.

Explore and both walks read the last observation at or before their clock, within HYDE's span.
The Layers panel gives its source year. Scrubbing clears the former field while the new year loads.
The city catalogue in `fd/settlement/<sha16>.json` holds a name, location and dated population
samples per site. A seal quotes its source year. Between observations at most a century apart,
it quotes the earlier count.

Local names have their own switch and dates. The first selection covers five places in California
in 1846–48. These dates bound the selection, while each place has a longer history. Explore’s
California link lands on 29 January 1847. One day later the same seal reads San Francisco in
place of Yerba Buena, the day the ordinance appears. The population and land-use clocks hold
their separate observations. Credits identifies the sources and the approximate anchors.

The fixture's California land-use fields cover 1500, 1840, 1850 and 1900. To render the world
view, the Sacramento Valley before the gold discovery and the valley in 1900, run
`WANDER_GROUND_RENDERS=1 npm run e2e:gpu -- e2e/ground.spec.ts --workers=1` from `app/`
after `npm run fixture`. The test attaches these views and both sides of the name change,
then checks the clock in both walks.

### 3.3 Border steps `fd/borders/s/<sha16>.bin` and previews `fd/borders/p/<sha16>.bin`

The `borders` stage (`pipeline/src/prebuild/borders.py`, with the selection in `cliopatria.py`)
bakes Cliopatria v0.2.0's polities (CC BY 4.0, pinned in `sources.toml`; owner decision 33) into one
field per step.

**Steps.** A step begins in every change year: a POLITY row's first year, or the year after its
last, once corrections apply. From 3400 BCE, Cliopatria's first year, to 2000 its rows give 505, a
median of 5 years apart [M Cliopatria v0.2.0], and 529 with the corrections' years; a step whose
field equals the one before is dropped, which leaves 523 [M global bake, 1 October]. A step holds
from its year's 1 January in the historical calendar until the next step begins (3.0).
The stage record lists the step each story's border beats draw, and a beat before the first step
fails the build.

**Selection** (`cliopatria.py`): a step's leaves are the POLITY rows valid in its year whose names are
not in parentheses, the composites' form. Ids number the sorted names across all years from 2,
stateless land taking 1, so a polity keeps its id in every step. RELATION rows count only through
`hierarchy.yaml`. The selection hands the bake each polity's land with its overlaps settled, its
outer unit, and whether it lies in a minor piece. `polities.json` gives each polity its id, its
Wikidata ids and each run of steps it is drawn in under one outer unit, keyed by name, since 115
Wikidata ids are shared among names [M].

**Hierarchy.** Cliopatria's is thin: 43 composites, and in the median step 12% of leaves have a
parent; leaves become outer units almost one for one (130 → 125 in 1500, 74 → 68 in 1914), and what
merges is mostly the colonial blocs [M]. `pipeline/config/borders/hierarchy.yaml` classes each
composite and each vassalage relation, every entry with a `why` and a `source`:
- An `empire`'s members share one outer border, and the lines between them are inner. A
  `grouping`'s members stay apart: 16 of the 43 are groupings, among them the rivals of Warring
  States China and the Kalmar Union's kingdoms, separate states under one monarch.
- Membership comes from a valid composite's `Components`, then from `MemberOf`, which settles 26 of
  the 27 member-years whose `MemberOf` names a composite not valid that year [M].
- Each vassalage relation (six, such as Bohemia's to the Holy Roman Empire) is marked a membership
  or not. Alliance, allegiance and personal-union rows stay out, since they are not territory.
- **Dependent states** sit inside their paramount's outer border with their own inner line, by
  treaty only: protectorates, princely states and subsidiary allies, each cited and dated; tribute
  relations stay out (owner decision 34). Where Cliopatria lacks one's shape, a cited correction
  adds it.
- A composite the file does not class keeps its members apart, as a grouping's, and a vassalage
  relation it does not class makes no member. The stage record lists both as unclassified, and
  `npm run publish-data` refuses them, so the bake never waits for the history pass.
- A leaf's outer unit is the root among the empires above it that year; a leaf that reaches two
  roots fails the build. A composite's own land, the part of its shape no polity row holds, when at
  least `leftoverKm2` (100 km²), is drawn under the composite's name in the composite's root, so a
  grouping's leftover land is a polity of its own. Beyond its members alone it would take other
  polities' land: a composite's `Components` can lag its rows (the Delhi Sultanate's still lists
  the Tughlaqs under the Sayyids), and its shape can reach land another polity holds (the
  Portuguese Empire's covers New Netherland in 1622-26) [M].

**Planes.** R holds the borders between outer units and every edge against stateless land. G holds
the borders inside one outer unit, and a border between two outer units whose smaller side is under
`minorKm2` (50,000 km²), measured per piece, a connected part of a unit's land (parts within 0.01° of
each other count as one), so that small states and the small detached pieces of large ones come
forward only as the view closes in (owner decision 36). One raster of the selection's land makes
both planes, through a mask of the id pairs each plane keeps in `signed_subpixels`. `minorKm2`,
`leftoverKm2`, `sliverKm`, `pocketKm2` and the overlap thresholds `reviewKm2` and `duplicateShare`
live in `pipeline/config/borders/rules.yaml`.

**Stateless land** is Natural Earth land with the minor islands, less the lakes the globe draws (3.1)
and every polity, under one id, and draws no border of its own (owner decision 35):
- **Lakes stay empty,** so the fill below splits each among its neighbours and a border crosses a
  lake rather than ringing it.
- **Coast slivers** go to the nearest polity: the parts of a sea-touching stateless piece narrower
  than 2·`sliverKm` (28 km, measured on an equal-area projection about the piece). The opening runs
  on the piece's coast simplified to 2 km and cuts its result from the piece as drawn, which takes
  the 3400 BCE step from 100 s to 17 s [M]. Antarctica, which reaches a pole, keeps its slivers: no
  projection about its centroid holds it, and no polity lies near it.
- **A hole inside one state is its land** (owner decision 38): a stateless piece that touches no sea
  and whose edge runs along one outer unit's land alone, lakes aside, is filled as that state's,
  whatever its size, since most such holes are gaps in Cliopatria's shapes. The bake fills it from
  that state's land alone, among an empire's members each taking the part nearest it, before the
  other pockets and the fill below: across a lake another state's land, or stateless land, can lie
  nearer. Filled by nearness, lower Michigan, a hole inside the United States in 1822-33, split
  along Lake Michigan's east shore, 1796's hole in western New York left about 130 km² of its Lake
  Erie shore near Dunkirk to the British Empire across the lake, and the United States across the
  False Detour Channel took the west end of Cockburn Island, a hole inside British Canada from 1862.
  Against that fill, lines shift in 232 of the 520 steps, over 6 texels at most, at Cockburn Island
  [M global bake, 30 September]. Of the 78 places where a hole of 10,000 km² or more touching no
  lake stood stateless before this rule (a place counts again where its outline moves), 4 lie inside
  one state and are filled, three areas in all: the Khasi hills inside British India in 1825-34,
  counted twice since its outline moves in 1828, the hills of northern Odisha inside it in 1857-58,
  and eastern Henan inside the Qing in 1853-58. The other 74 each touch two to thirteen states, the
  one along most of its edge running along 22% to 87% of it [M global selection, 30 September], so
  they keep the rules below, and each was researched on its own (**Holes between states**, under
  Corrections). A place really without a state inside one stays stateless only through a cited
  `pocket` correction.
- **Pockets between states** go to their neighbours: a hole touching two or more states goes when it
  touches a lake and is under `pocketKm2` (100,000 km²; the old Aral bed and Victoria's shore are
  about 68,000 km² each), or when it is narrower than 2·`sliverKm` throughout. Such a hole that
  touches a lake is filled only under that cap (owner decision 36), since 1500 has a 260,000 km²
  stateless hole in the Urals beside a small lake. Such a pocket that touches a polity is filled
  from the polities alone, before the fill below, since across a lake stateless land can lie nearer
  than the polity beside it. One that touches none, an island in a lake among stateless shores, is
  left to the fill.
- **Other holes between states stay stateless,** however small, since they may be real stateless
  enclaves, until a cited `pocket` correction draws one as the land of the state that held it, or
  cites it as stateless (owner decision 38). The pockets given, each with its rule and a hole
  inside one state with that state, and the enclosed pieces kept, each with the outer units around
  it and whether a correction cites it, are listed per step, and a `pocket` correction overrides
  the rules, for a coastal piece too.
- **Land carried through a short gap is its state's** (owner decision 38): where one polity draws
  land in the steps on both sides of a stateless run of at most 25 years, each step of the run
  draws that land as the polity's, in its shape of the step before as far as the step after holds
  it, since that is how a row Cliopatria drops for a while shows. Indian Territory, which a cited
  `pocket` draws as the United States' in 1846-47 and Cliopatria from 1866, is the United States'
  in between. Every step is first selected without the rule, and its polities' land and its
  stateless land, less what a `pocket` keeps, are kept in the cache by its key, the stateless land
  cut into pieces of at most 1,024 vertices so the land beside a polity is found without the rest.
  The carry-through reads them in year order, and a step it reaches is selected again with that
  land, which the rules above then work around. A polity the step does not draw otherwise joins
  the outer unit both sides draw it in where the step draws that unit, and is its own otherwise.
  Land two polities hold on the two sides stays as the rules leave it, since which of them held it
  through the run, and when it passed, needs a source; so does land a stateless `pocket` keeps in
  any step of the run. So does a part narrower than 2·`sliverKm` throughout, as a narrow hole does:
  where two steps' outlines differ a little they leave slivers, 124,000 under 1 km² across the
  steps, one so thin that clipping it to a face fails the bake. Of the 529 steps, 198 carry land,
  331 pieces of 1,000 km² or more, 229 of them 10,000 km² or more; the largest are the Qing's
  Xinjiang in 1864-76, 1.7 million km², Mongolia in 1920-21 as Cliopatria's Great Mongol State of
  1919 and 1922, and the Umayyads' land in 682 as their shape of 674 and 692 [M global bake,
  1 October]. The review queue lists each piece of 1,000 km² or more with its polity and the
  steps on either side of its run.
- **The antimeridian:** Cliopatria's shapes stop at 180°, so land just across it that no polity
  holds, in pieces within 20° of it, goes to the one polity whose shape runs along the other side
  where the piece meets the meridian. Otherwise Chukotka east of 180° is stateless whenever
  Russia's shape reaches the meridian, from 1778, and a soft border runs down it.
- The sea and the drawn lakes are emptied, even where a polity's shape reaches over them, and they
  and every subpixel nothing holds then take the nearest id, stateless land's included, so no
  border follows a coast or rings a lake.
- **Lake shores:** so is the land within `sliverKm` of a drawn lake that lies within `sliverKm` of
  another id (a square of 13 subpixels on a face, 3 on the preview grid), since a shape that reaches
  over a lake onto a thin strip of the far shore would otherwise draw its border along that shore:
  Lake Urmia's west shore carried one for 126 km through the first centuries CE, and Balkhash's and
  the IJsselmeer's up to 93 km [M]. The fill then carries the border across the lake.

**Overlaps.** Of two overlapping polities the smaller keeps the land they share. That is
right for an enclave, such as Luxembourg in 1914, and wrong for a near-duplicate: 'Napoleonic
Batavia Republic' covers 98% of the Cape in 1815. 322 steps have overlaps over 2,000 km², and 41 row
pairs, across 92 steps, overlap by more than half the larger row, such as Algeria inside the French
Fifth Republic from 1963 [M]; they are 23 pairs of polities. Each such pair needs an `overlap`
correction naming the winner with a `why`: "smaller wins, checked" is one, and an entry that
overrides it cites a source. Each step records the pairs without an entry, `npm run verify:bake`
reports them and `npm run publish-data` refuses them, so the bake never waits for the history pass.
The era files settle all 23: most as smaller wins, some in parts where the rightful holder changes
(Norway under Cnut from 1029 to 1035, the Cape until the Batavian handover of March 1803, Iceland
until the union of December 1918), and two by a `give` instead (England's colonies are Britain's
from 1708, the Batavian Cape British again from 1807). Smaller overlaps go to the review queue
(7.2), with the 414 times a polity's rows stop and later resume, 143 of them after 1500 [M].

**Corrections** live in `pipeline/config/borders/<era>.yaml`, one file each for `bce`,
`0001-0999`, `1000-1499`, `1500-1799`, `1800-1913` and `1914-2000`, each correction in the file of the
era where it starts. A file holds `modified` and `corrections`, and each correction has
`years: [from, to]`, astronomical, a `why`, a `source: {title, publisher, url[, locator]}`, which
only an `overlap` naming the smaller may leave out, and one operation; a key none of these names
fails the build:
- `give: {polity, to, at | shape_from: {polity, year}, member_of}` moves all of a polity, the part
  holding `at`, or the part inside another polity's shape in another year, to a polity drawn
  already or a new one, optionally as a member;
- `carry: {polity, from}` draws a polity with its shape in another year where Cliopatria has no row
  of it; `add: {polity, shape, wikidata, member_of}` draws a cited shape, a GeoJSON file beside the
  era files; `drop: {polity, shape}` takes away the polity's pieces lying wholly inside a shape, as
  scraps its rows carry; `member: {polity, of}` adds a membership; `rename: {polity, to}` renames a
  polity and what names it;
- `pocket: {at, stateless}` keeps the stateless piece holding `at`, enclosed or on a coast,
  stateless whole or gives it whole to its neighbours, and fails the step when that piece is
  `pocketKm2` or larger; `pocket: {at, to, shape_from: {polity, year} | shape, within, wikidata}`
  draws it as the land of `to`, whole, or only its part inside another polity's shape in another
  year or inside a cited shape, with no cap, since one polity takes the land and no line runs
  through it. `within: {polity, year}` narrows `shape_from` to its part inside a second polity's
  shape that holds `at`: a gap is land the polities on the two sides of a stateless run held, and
  the free piece holding it often runs on into other gaps with other holders. These fills come
  first, in file order; a Cliopatria polity the step lacks is drawn from that land alone as its own
  outer unit, as is a state Cliopatria lacks, named with its `wikidata` item, which `polities.json`
  carries; a name Cliopatria never gives fails the step otherwise, as a slip would;
- `overlap: {polities, winner}` names which of two keeps the land they share.

A step shows the world as it stood on 1 January of its year, so a correction covers the years whose
1 January falls within its dates: the British took Java in September 1811, so their correction
begins in 1812. A correction that settles an owed place spans the steps it settles, from the
first one's year to the day before the step after, so it makes no step of its own, and its `why`
gives the state on that first 1 January, which the step draws until the next.

A correction must change every step in its range, or the build fails, naming the unchanged steps;
a `pocket` keeping a piece stateless changes a step whenever it finds its piece there, since it
cites it, even where the rules would keep it too. The era files hold 270 corrections, each cited.
Besides the 23 pairs:
- **Gaps and swaps:** Mexico carries its 1912 row through 1913-19. Kuwait, drawn as Ottoman, Omani
  and British in Cliopatria, carries its 1820-72 shape from 1873 to 1960 and the State of Kuwait's
  into 1990. Khiva, which fell in June 1873, carries its 1872 row into 1873, and Bukhara, which lost
  Samarkand in 1868 and became a protectorate in 1873, its 1867 row into 1868 and its 1918 shape
  through 1869-73. Poland (1946-52), Czechoslovakia (1946, 1969-90), Hungary (1946), Romania and
  Bulgaria (1945-46), which Cliopatria draws as Soviet, carry their own rows, and Persia and the
  Indies get back the names Cliopatria swaps in 1895-97. The Mughal emperor's Delhi, which
  Cliopatria keeps into 1858, is British from 1858, the British having retaken it in September
  1857. The Door Peninsula, east of Green Bay, is the United States' in 1834-35: the Menominee ceded
  it in 1831 (ratified in 1832), but Cliopatria's United States of those years stops at its base,
  so the peninsula went to the stateless land across the bay and a border ran along its shore.
- **The Indies:** the Dutch East Indies are British from 1812 to 1816: the British took Java in
  September 1811 and returned the Indies in 1816, and in 1812-13 Cliopatria's smaller Dutch row
  outdraws its British one. Sumbawa's six states of 1815 are drawn from Chambert-Loir's map as
  reproduced by de Jong Boers (1995), each cited to Hägerdal's *Held's History of Sumbawa*: Tambora
  and Pekat for 1815 only, since the eruption destroyed them and their land lay empty until 1866,
  and Sanggar, Dompu, western Sumbawa's sultanate and Bima's land on the island for 1815 and 1816.
  All six are Dutch members in those years (owner decision 37), members of the Netherlands while
  the rest of the Indies is British: they were bound to the Dutch by contract, which the Dutch
  extended in 1817 (de Jong Boers, pp. 41, 46). Each of their pieces is under `minorKm2`, so their
  lines with British land, the Indies' scraps on Sumbawa among it, are inner lines, as between two
  members of one empire: as Dutch members they draw the same lines as British members would.
- **Dependents by treaty:** the Carnatic (1793-1802), Awadh (1776-1802), Hyderabad (1799-1947),
  Mysore (1800-1947), Yogyakarta and Surakarta (Dutch from 1800, British from 1812 to 1816, Dutch
  again to 1829), the Batavian Cape (1804-06), Monaco under Sardinia (1816-60), Bukhara and Khiva
  (1874-1917), Afghanistan (1880-1919), Kuwait (1900-61) and Bhutan (1911-47) are members. The
  Mughal emperor, whom the Company took under its protection in 1803 as its pensioner by no treaty,
  is not: his Delhi keeps its own outer border until 1858, and whether that protection counts under
  decision 34 is a question for the owner. Hyderabad keeps its 1798 shape until the Ceded Districts
  pass to the Company in 1800 and then takes Cliopatria's own 1947 shape; Mysore's is traced from
  the Imperial Gazetteer's 1909 map; Bukhara and Khiva take their 1918 rows' shapes. Kedah and
  Chiang Mai, tributaries of Siam, stay out, and other princely states stay a listed gap.
- **Names:** the out-of-date names Cliopatria carries into 1914 are renamed over the years they are
  wrong: Denmark-Norway after 1814, the Kingdom of Great Britain after 1800, Serbs, the United
  Principalities, the Principality of Bulgaria, the First Hellenic Republic, the Empire of Haiti,
  the Kingdom of Monaco and the Argentine Confederation.
- **Scraps and bays:** every Nazi Germany row from 1936 to 1944 repeats 185 scraps far from the
  Reich, strips along the shores of Ladoga, Onega, Peipus, the IJsselmeer, Mälaren and the Sea of
  Galilee among them, which drew rings of inner border round those lakes; its 1936 row, when
  Germany held no land beyond its borders, already has them, and a `drop` takes away the rows'
  pieces inside them (`nazi-germany-scraps.geojson`, the 1936 row's pieces under 5,000 km² more
  than 1° from its larger ones). The Dead Kultuk, the Caspian's northeast bay that dries to a salt
  flat, is land in Natural Earth and sea in Cliopatria, so it stood stateless inside the state
  holding its shores, ringed by a soft border, from 750 to 2000; three `pocket` corrections give it
  to its neighbours in the years they enclose it.
- **Holes between states** (owner decision 38): each of the 74 places where a hole of 10,000 km² or
  more touching no lake stood stateless between states was researched and the verdict checked
  against its sources. 22 are drawn as the land of the state that held them and 2 in part, from
  Cliopatria's polities: among them Yunnan, Guangxi and eastern Kham as the Kuomintang's (its name
  for China) in 1917-26, south-eastern Angola as Portugal's in 1895-1913, Indian Territory and
  western Dakota as the United States' in 1846-47 and 1877-79, Basutoland as the Cape's in
  1877-84, Bosnia as its Banate in 1094-1168, and Prussia in 1864-65, which Cliopatria draws as the
  German Confederation until 1863 and not at all in 1864-70, from that shape of 1863. Where the
  holders' lines are documented, a hole takes the shapes of a year beside it: the band from Lokoja
  to southern Chad in 1900-04 the three colonies' of 1905, the Laos-Vietnam-Cambodia border in
  1967-72 the three states' of 1966, with South Vietnam, which Cliopatria draws as the United
  States in 1967-72, the Republic of Vietnam again, Manipur on 1 January 1825 Burma's of 1824, and
  the Upper Assam plains in 1828-33 British India's of 1827 (`assam-1827.geojson`, since the
  fixture holds only its own years' rows). Seven are cited as stateless: the Syrian Desert in
  1805-19 but 1811, the Chaco in 1814-19, the Arunachal hills in 1822-1913, the Pirara in
  1877-1904, the Minisink in 1677-82 and the Anti-Taurus frontier in 724-902. The other 43 went to
  the owed list (below), but for unoccupied Dutch New Guinea in 1943-44, which the carry-through
  draws as the Dutch East Indies', since they hold it in 1942 and 1946.
- **The owed places** (owner decision 38): each of the 222 places the bake owed, 61 holes and 161
  gaps, was researched and its verdict checked against its sources, and 108 corrections apply those
  that held. A gap's correction draws the land inside the shapes of the polities that held it on
  the two sides of its run, `within` keeping it to the part at its point, as the state that held
  it: among them Eshnunna as Babylon's, Xin China on 1 January 23, the Tang's Mongolia on
  1 January 682, the Western Turks' Dzungaria in 647-60, the Chagatai west in 1352-74, the
  Thirteen Colonies on 1 January 1775 as British, the United States' south-west from 1848,
  Manchuria as the Kuomintang's China in 1917-28 and Soviet Russia in 1918-19. Thirteen holders
  Cliopatria lacks are drawn under their Wikidata items: the Pechenegs, Hereti, the Bhatis'
  Jaisalmer, Ambadeva's Kayasthas, Loulan, Odoacer's kingdom, Muhammad's state at Medina, Pyinsa's
  Arakan, the Sambuvarayars, Abu Dhabi, Gambhir Singh's Manipur, the Taranchi sultanate and Rabih's
  Bornu. Five are cited stateless: Lykandos before its resettlement (903-10), the Amazon interior
  in 1769-77, the Hamad in 1794-1804 and 1811, and Aksai Chin in 1352-74 with the Karakoram valleys
  in its piece. Confederate Texas in 1862-65 is drawn inside its lines of 1850
  (`texas-1850.geojson`), since the United States held its Panhandle and Nueces Strip in 1861 and
  1866 and the carry-through would draw them as the Union's; Manipur and Liwa take shapes clipped
  from Cliopatria's rows (`manipur-1824.geojson`, `liwa-1814.geojson`), which the fixture's two
  steps can read. A margin no source covers, under about a quarter of a place, goes with the rest,
  and its `why` says so. The rest stay owed: the verdicts the check found uncertain or refuted;
  land the sources divide among holders with no line between them, such as Slavonia beside the
  stateless Sklavinia in 627-37, the Kalachuri kingdoms, Bengal and Sonargaon in 1344, the Sutlej
  in 1177-91 and the Enns in 911; two cited stateless places whose free land runs on into a
  continent's, Liguria in 205-188 BCE and Lower Nubia in 1519, since a stateless `pocket` would
  keep all of it whole; and the steps of a run a verdict does not settle, such as the Oghuz steppe
  before 900. Drawing a place can make the run beside it a gap, its land now held on both sides:
  four places owe a verdict so, the land south of Rabih's Bornu in 1895-97, Rayalaseema in
  1250-59, Sindh in 1579-94 and eastern Malwa in 49-31 BCE.
- **Northern Germany in 1866-70** lay along the coast, not in a hole: Cliopatria drops Prussia
  from 1864, Hanover, Hesse-Kassel, Nassau and Frankfurt from 1866, and Saxony, Hesse-Darmstadt and
  Austria's Bohemia in 1866-67, so most of northern Germany stood stateless. On 1 January 1866 each
  state takes its shape of 1865 (Prussia its 1863 one), Holstein Austria's and Schleswig Prussia's
  by the Gastein Convention; from 1867 Prussia also takes Hanover, Hesse-Kassel, Nassau, Frankfurt
  and Schleswig-Holstein, which it annexed after the Austro-Prussian War, in their 1865 shapes.
  Cliopatria's rows of 1870 also leave out north-eastern France and the Palatinate, which take the
  Second Empire's and Bavaria's shapes of 1869.
- **What the history pass owes** (owner decision 38): the record lists every stateless hole of
  10,000 km² or more that no correction cites, as a place over its run of steps, and every gap of
  that size: land held in the steps on both sides of a stateless run of at most 25 years that the
  carry-through leaves stateless, since two polities hold it there, as Prussia's was in 1864-70
  between Cliopatria's German Confederation and German Empire. Land stateless for longer is more
  often a state's real end, which decision 35 leaves blank. Each step records its stateless land,
  and the land stateless `pocket`s keep, on a half-degree grid for the gaps, and a gap that holds a
  listed hole, a stateless `pocket`'s point or land one keeps is not counted again. Each place has
  an id: its kind, its years and its centroid to the whole degree (a hole's in its largest step, a
  gap's over its cells), such as `gap 1344..1351 88E 24N` for Bengal, so a rebake that moves its
  outline a little keeps it; places that would share one take `#1`, `#2` in order. The global
  bake owes 42 holes, 16 of them beside a lake and past the 100,000 km² cap, and 91 gaps, among
  them the Balkans in 627-37, the Tarim in 78-90, Bengal in 1344-51 and Siberia's Ob in 1588-94
  [M global bake, 1 October].
- **Known gaps** (owner decision 41): `pipeline/config/borders/acknowledged.yaml` lists the owed
  places the owner acknowledged as known gaps, each by its id with `verdict: known gap`, the
  decision's date (`decided`) and a `why` saying what is missing; an id it lists twice, or a
  verdict other than `known gap`, fails the build. The owner acknowledged all 133 places the
  global bake owes on 1 October: they draw as the rules leave them, blank where nothing is cited,
  while the history pass keeps researching them, and a cited `pocket` that settles one takes its
  entry away.
  The record marks each listed place with its acknowledgment, and `publish-data` publishes the
  steps once every owed place is listed and refuses, naming each by its id, any it does not list,
  so a new hole or gap, or a place whose id a correction changes, still stops the publish.
  `verify:bake` reports how many owed places are acknowledged and how many are not, and fails on an
  entry the bake no longer owes (the record's `lapsed`).

**Field:**

```
'WBF2' u8 version | u8 faces (6) | u16 size (1024) | u16 apron (4) | i16 year | u8 channels (2) | u8 pad[3]
u8 rg[6][size][size][2]
  R: min(255, rha(128 + 16·clamp(d, −8, 8))), d in texels to the nearest R border, + on the higher outer id
  G: bit 7 soft, where the nearest R border has stateless land on one side;
     bits 0-6 rha(64 + 8·clamp(d, −8, 7.875)), d in texels to the nearest G border, + on the higher
     leaf id; 127 where the face holds none
```

- **Geometry:** each face is 1,016 texels across (about 9.8 km a texel) plus a 4-texel apron past
  each edge, computed from the same polygons, so lines run on across face edges; texel (i, j) is
  centered at s = −1 + (2(i − 4) + 1)/1016, t likewise, row 0 the smallest t. Leaves rasterize at
  4×4 subpixels per texel in face-global subpixels, as the shore field does (3.1). D = E − 0.5, E
  the distance to the nearest subpixel center across a border the plane keeps, signed + on the side
  of the higher id, and a texel's d is the mean of its 2×2 central subpixels over 4. A texel is soft
  when at least 3 of those 4 subpixels are. Where the nearest border changes, in a polity's middle,
  the sign flips without passing a border; there a texel takes the mean size of its subpixels, and
  the look treats four texels that span such a jump (more than 2 texels apart across zero) as far
  from any border.
- **Bake** (`step_fields.py`): one raster of the step's parts and stateless land, as raster ids,
  makes both planes through a mask of the id pairs each keeps. Signs compare the polities' ids,
  which number the sorted names, so a correction elsewhere in time that adds a name changes no
  other step's bytes. A step's key hashes its year, the POLITY and vassalage rows valid in it, the
  hierarchy's classes of those, the operations (not the `why` or `source`) of the corrections
  active in it, the rules, the land and lakes, the step code, and the land the carry-through
  carries in it; `build/cache/borders/` keeps each baked step under its key, each step selected
  without the carry-through under its key without that land, and what the carry-through found
  under every step's such key, so a rebuild selects and bakes only the steps whose key changed.
- **Size:** 12 MiB inflated; a step stores 15 KB (3400 BCE, a few borders) to 1.03 MB, 273 MB for
  all 523 [M global bake, 1 October]. A step takes about 22 CPU-seconds to select and bake: when
  every step's key changes, as a change to the code does, all 529 take about 41 minutes with 8
  workers on the M5, longer beside other work. The carry-through first selects every step, about
  6 minutes with 8 workers, then finds what it carries in under a minute; a rerun that changes no
  step reads both from the cache and takes 9 s [M].

**Previews,** in chunks of at most 16 steps, each starting at an even step index, so the two steps a
ring cell pairs (below) never span two chunks:

```
'WBP2' u8 version | u8 pad | u16 count (≤ 16) | u16 w (512) | u16 h (256) | i32 years[count]
u8 layer[count][256][512]   equirect (3.0); the first raw, each later one (v − previous) mod 256
  v = (q << 1) | soft, q = rha(64 + 8·clamp(d, −8, 7.875)),
  d in preview texels (78 km at the equator) to the nearest R border, + on the higher outer id
```

A preview is its own raster of the step's outer units at 4×4 subpixels a preview texel, with the
field's R mask, sea and lakes, wrapped 12 texels past ±180° so no line breaks at the seam.

The 33 chunks take 16-117 KB each, 1.9 MB in all [M global bake, 30 September].

**Keys** go through `write_object` (`layers.py`), named by content: `fd/borders/s/<sha16>.bin` for a
step, `fd/borders/p/<sha16>.bin` for a chunk, `fd/borders/m/<sha16>.json` for the polities and
`lic/<sha16>.txt` for the notice, about 540 files, each with an extension, since an object's headers
follow it (4.2). A correction uploads only the steps it changes and the chunks their previews fall
in; one that adds or removes a step moves every later chunk (≤ 1.9 MB).

**Look** (`app/src/look/bordersHook.ts`), on land and lakes, ending at the drawn coast, after the
climate wash and before the ash:
- `lookBorderDist` reads R, G and the previews with four `texelFetch` taps each and interpolates by
  hand, since a packed bit cannot be filtered; softness is the taps' bits interpolated, and preview
  taps wrap at the dateline inside their cell and hold at the poles. A preview's distance is baked
  in grid texels, whose columns narrow with the cosine of the latitude, so the look scales it to
  arc along the taps' own gradient, and a line keeps its width whichever way it runs.
- **One tap far from a line:** a source first reads the texel nearest the fragment, and where that
  texel lies farther from every line the source draws than a line reaches (2.5 px), with what a
  neighbor in its quad and the other taps can add (4 px and 2.5 texels in all), the fragment draws
  none and skips the other three taps. Most of the land takes the one tap, which halves a step's
  cost at rest close in, and a quad that draws keeps all its fragments, so the lines' derivatives
  hold.
- **Outer line** (owner decision 42): an etched cut through the patina, 1.25 CSS px wide, of
  polished metal lighter than the bronze (`#e4d2aa`, roughness 0.5), with a hairline shadow 0.75 CSS
  px wide beside it on the lamp's side, where the cut's near wall faces away from the lamp,
  darkening the metal by 0.7 and leaving it a touch rougher; the shadow fades as a line turns to run
  toward the lamp, whose direction the look takes from the scene's spot light. A cut reflects at
  most 0.7 in luminance, under the bloom's threshold, so it never glows. Lines are sized in CSS px,
  so they keep their size on screen at any pixel ratio. Light lines against the rivers' dark blued
  steel tell borders from rivers at a glance at every distance.
- **Inner lines** (owner decisions 34 and 42): a 0.75 CSS px cut at 0.45 of the outer cut's
  brightness, with a 0.5 px shadow darkening by 0.3, fading in as the view narrows from 9,000 to
  4,500 km across (`borderInnerKm`) and dimming on a log scale to 0.79 of that from 2,000 to
  1,000 km across and closer (`borderInnerCloseKm`): finer and fainter than the outer line, the
  empire far and its members near.
- **Soft edge** (owner decisions 35 and 42): where R's nearest border has stateless land on one
  side, the cut at 0.55 of its brightness and without its shadow.
- **Weight far out** (owner decisions 40 and 42): at 14,000 km across and closer the outer line is
  the one above; wider, it grows on a log scale of the view's width (`borderWeightKm`) to 1.27 times
  that size at 32,000 km and at world view, since under Explore's lighting the near line is hard to
  see that far out.
- **Fades:** both lines fade out as the view closes in from 400 to 220 km across (`borderCloseKm`),
  where a texel spans tens of pixels, and as it widens past 4 to 5 texels a pixel, where the field's
  reach of 8 texels no longer spans the line.
- **Dissolves** blend the drawn lines, not the distances. The program is compiled at strength 0 in
  the lobby's precompile.

**GPU:** one RG8 array of 1024² layers, allocated with the look where the release names the steps;
where it names none the look holds no array and draws no borders. The full tier holds slots A and B,
six layers each (24 MiB), and a two-layer preview ring (4 MiB); lite holds one slot and the ring
(16 MiB). Each ring layer holds 2×4 cells of 512×256, and a cell holds the previews of two
consecutive steps, the even one in R and the odd in G, since an upload writes every channel: 16
cells, 32 previews, 256 KiB an upload. The array takes the border field's sampler (5.8).

**Runtime** (`app/src/borders/`):
- `steps.ts` is pure: `stepAt(day)` returns the last step whose first day is at or before `day`, and
  none before 3400 BCE; `chunkOf` and `cellOf` locate a step's preview; and it finds the steps either
  side of one.
- `clockBorders.ts` follows `worldClock`, which the director or Explore's ruler writes, and the
  active mode says each frame whether borders draw and whether previews may stand in. A step in a
  slot draws from it, and a step moving to the other slot dissolves into it over `borderFade`. A
  step in neither, in Explore: its preview draws, and previews dissolve into each other over
  `borderScrubFade`; once the clock has rested for `borderRest`, the step streams in and the
  preview dissolves into it over `borderFade`. While the clock's step has no source yet, what is
  drawn holds for `borderScrubFade`, then fades out, so no borders of another time stay. A dissolve
  that turns back mid-way reverses where it stands. A clock crossing more than one step a frame
  fades borders out until it slows. Before 3400 BCE nothing draws. Rocking back and forth across
  one boundary swaps the slots without refetching; a third slot (+12 MiB) comes only if the rocking
  test lags.
- **Fetches:** only a beat that lists borders and Explore with borders on fetch borders, and, while
  the lobby stands with no mode running, its preload of the walk's first border step, the step of
  the story's first beat that lists borders, into a slot no source draws; the lobby's own clock
  fetches none. `fetchData` takes an `AbortSignal`, with no request classes (owner decision 30). A
  step is fetched once the clock has rested in it for `borderRest`, and a walk's beat that lists
  borders has its step fetched from the flight's start, wherever the clock is, as its readiness
  item (5.7): no new target aborts it, and no other step takes its slot until the walk moves on or
  breaks out. A new target more than a step away aborts any other fetch. A step loads into a slot
  no source draws, an empty one first; on lite, whose one slot draws, the preview (or, in a walk,
  nothing) stands in until it frees. On the full tier, once a step draws, the next step
  in the scrub direction fills the free slot, but never in place of the step across the boundary
  just crossed, which rocking needs. Explore fetches all 33 chunks after its dive, two at a time and
  the clock's own first, and keeps them compressed until `end()`, so scrubbing needs neither the
  network nor the HTTP cache; a cell decodes by streaming its chunk through one 256 KiB running sum,
  one cell at a time, the clock's own and then those either side, the scrub direction's first, into
  the least recently used cell no source draws. Walks never draw previews. A step or chunk that does
  not arrive logs once and waits `degradeFor`; one the data host lacks, or that does not decode,
  never comes back.
- **Uploads:** `inflateBands` yields 256 KiB bands, 128 rows of one face each, from
  `DecompressionStream`, since the surface decoder allocates its whole output, and the next band
  inflates only once fewer than two are in hand, so a step's peak is its compressed file and two
  bands. The bands and the cells join the streamer's `UploadQueue` behind its tiles (5.4), within
  `uploadAnimated` and `uploadIdle`: a field takes at least 24 frames on full and 48 on lite. Each
  writes through a staging texture, as the surface pools do (5.5).
- **Memory:** `borders.slots` and `borders.previews` count the array's CPU side, its mirror and its
  staging for bands and cells, empty between writes; `borders.cpu` counts the runtime's buffers:
  the step being read, its bands in hand, Explore's compressed chunks and a cell awaiting upload.
  Explore's `end()` empties the slots and the ring and drops the chunks.

**Stories and Explore.** The director writes the clock, and a beat draws borders only when its
layers list them. Tambora's border beat of 1815-04-01 draws the 1815 step, and its beats of
1816-07-01 and 1816-06-06 the 1816 step, which the corrections begin (Tambora and Pekat end, Serbia
is a principality), both with the Indies British; its Yunnan beat of 1817-08-28 draws 1817's, which
returns Java to the Dutch outside its view [M global bake]. Magellan's beats list none. The walks
draw the steps where the release names them (3.8), and no borders where it names none.
Explore (`app/src/explore/exploreBorders.ts`), where the release names the steps, draws borders from
its dive: they ease in over `borderFade` as it starts, the opening's step streams in once the clock
has rested, the chunks come once the dive lands, so they never crowd the tiles the landing view
needs, and the borders ease out as the lobby takes the view back. The state names come from the
`names` stage (Names, below), and Cliopatria gives no capitals.

**Measured** on the M5 at 1440×900, Chromium on Metal, the dev page on the global bake
(`scripts/bordersVideos.ts`) [M `borders/results/explore-2026-09-30.json`]:
- **CPU:** in Explore `borders.*` reached 3.2 MiB while a step and the chunks loaded and settled at
  1.8 MiB, the chunks. The Tambora walk reached 1.4 MiB while a step loaded and settled at 0.
- **GPU:** the array holds 28 MiB on full. Each figure is the difference between the 5th
  percentiles of GPU timer queries on a scene draw with the borders on and off, 300 samples of three
  draws each; the passes' medians move by 3-6 ms from run to run, too much to back any figure. At
  world view, and at 2,500 and 4,000 km over Europe, the borders add: a step at rest 0.20, 0.28 and
  0.38 ms; two slots mid-dissolve 0.35, 0.45 and 0.95 ms; two previews mid-dissolve 0.30, 0.98 and
  1.41 ms. The budget is 0.3 ms mid-dissolve (section 6), which only the previews at world view
  meet: whether to allow the rest or cut the cost is open for the owner. At Tambora's sixth beat a
  step at rest adds 0.27 ms.
- **The etched lines and the steel rivers** (owner decision 42) cost no more than a dotted groove
  and dark engraved rivers. Drawn in one program at 2160×1350 (a Retina display at the page's 1.5
  cap) and timed by the GPU process's own GPU time over interleaved windows, every look's median
  over three rounds lies within 0.25 ms a draw of theirs, over Europe at 4,750 km and at 3,000 km,
  as close as drawing no borders at all does (−0.11 and +0.26 ms), against 1.7-2.1 ms for the
  whole scene, so the budget question above is as it was. Firefox held the GPU at 86% throughout,
  so the timer queries, which count other processes' work, back nothing there
  [M `borders/results/etched-2026-10-01.json`].
- **Frames:** scrubbing through all the steps (521 in that bake) at world view, eight a second, and
  from 1900 to 1950 over Europe, five a second, no task passed 50 ms, and every frame at world view
  came within 16.8 ms. Over Europe at 4,000 km, 6% of frames come late (over 20 ms) with the borders
  off and 10% with a step at rest, in two runs of 400 frames each; at world view and at 2,500 km
  none do.

**Dates:** Explore draws its borders with no year plate: the ruler carries the clock's date, which
the step drawn, or the preview standing in while the clock moves, always holds at, and the Credits
carry Cliopatria's (owner decision 39). A story walk keeps its plate, which names the year its
beat's borders draw (`story/ui/bordersPlate.ts`).

**License:** the notice `lic/<sha16>.txt` gives Cliopatria's attribution from `sources.toml`, the
CC BY 4.0 URL, and every correction with its source. The credits page carries that attribution and
the license, marked for the release's `borderSteps`: the Credits panel shows it where the page's
release names the steps, and the credits page, plain HTML with no release, always. The credits link
the notice once the published release names it, which `credits.test.ts` asks for.

**Names** (owner decision 44), so every border says whose it is. The `names` stage
(`pipeline/src/prebuild/names.py`, its rules in `pipeline/config/names.yaml`) runs after `borders`
in the global and fixture profiles and places every step's state names:

- **Land:** each step as the bake draws it, read from the borders cache: the step's selection
  without the carry-through (its Plain, `build/cache/borders/plain/`) and the land the
  carry-through carries in it, so no step is selected again. Each polity's land is clipped to
  Natural Earth's coasts, simplified to 0.02°.
- **What is named:** an outer unit's name, a composite's parentheses stripped, on each region of its
  land (its pieces within 3° of each other), the largest always and the others from 50,000 km², on
  the region's largest piece and on any other at least 0.4 of it; on the outer plane where the
  region is at least `minorKm2` (50,000 km²), else on the inner, which comes forward with the inner
  lines. An empire's member is named alike on the inner plane, unless its name is its unit's.
- **Fit:** on an azimuthal equidistant projection about the piece, a name's capitals stand
  0.462 km × km²^0.38 high from its region's area (0.85 of that for an inner name), and shrink, halving
  first where the piece is thinner than the letters, until they fit a straight band 1.36 cap
  heights high across the piece, at the angle (−80° to 80°, every 5°) where they stand largest,
  nearest level, with room to spread; the letters then spread by tracking over up to 0.8 of the
  band's run, 0.32 to 1.04 cap heights between capitals (0.13 to 0.58 for an inner name). Big
  regions take the name again at levels 1, 2… in windows 2.8^k smaller than the piece, its letters
  as much smaller while they stay at least 18.5 km high, each window fitted on its own projection,
  so a zoomed view of Russia still reads its name.
- **Short far, full close:** where a name's short form differs, both are fitted at level 0: the
  short drawn far, the full close, and windows take the full name. The short form drops a trailing
  parenthesized qualifier, one leading title (`Kingdom of`, `Sultanate of`, `Principality of`,
  `Republic of`… in `names.yaml`) and a trailing `Dynasty`; `Commonwealth of` stays, since
  `Nations` alone would not name it. 556 of the 1,585 polities take a short form.
- **Faces:** the letters are fitted with the faces' own advances, read from the WOFF files the app
  bundles through @fontsource (`faces.py`): Cormorant Garamond 700's capitals for outer names and
  Cormorant SC 700, whose lowercase are small capitals, for inner names. A name with a character
  its face lacks fails the stage, naming it: both faces cover every name, Vietnamese included.
- **Cache:** each name's placements on a piece are kept in `build/cache/names/` by a key over the
  piece, its texts, plane and area to three significant digits, the rules, the faces and the stage's
  code, so steps that keep a polity's land reuse them. Consecutive steps' equal placements merge
  into one with a run of steps. The stage keeps a key of its own: the steps' keys never hash its
  code, so changing it rebakes no step.

```
fd/names/<sha16>.wsn: gzip-in-file JSON, one chunk per `per` steps (the previews' chunks):
{"version":1, "first":<its first step's index>, "years":[…its steps' years],
 "fields":["name","s0","s1","lon","lat","angle","em","span","km2","flags","group"],
 "names":[[full, short], …], "place":[…11 integers a placement]}
  name        index into names                 s0, s1   its first and last step in the chunk
  lon, lat    anchor, centidegrees             angle    baseline at the anchor, decidegrees from east
  em          the face's em, 1e-4 degrees      span     the letters' span, 1e-3 degrees of arc
  km2         its region's area, km²: a larger region's name keeps its place first
  flags       bit 0 inner plane, bit 1 member, bit 2 short form, bits 3-4 level
  group       its region within the chunk: a region draws one level and form of its name at a time
```

A chunk holds every placement whose run meets its steps, its run clipped to them, so a walk reads
the chunk of its beat's step alone and Explore all of them. The stage record (7.2) gives the
release's `names` section (3.8), the polities a step draws but names nowhere, with why, and the
names still longer than 30 characters after the short-name rule, for the owner: the rule leaves
them whole rather than inventing shorter ones.

**Measured** on the global bake [M global bake, 1 October]: 27,551 placements over the 523 steps,
a step drawing 202 on median and at most 418, in 33 chunks of 1.8-32.7 KB, 530 KB in all (the
largest inflates to 101 KB of JSON; decoded into typed columns, all 33 hold 0.95 MiB, a walk's
chunk at most 0.1 MB). Every polity a step draws is named. 21 names stay over 30 characters,
from *Sovereign Principality of the United Netherlands* (48) to *Taifa of Santa Maria do Algarve*
(31). The stage takes 5.2 minutes with 8 workers when no placement is cached, 24 CPU-minutes, and
53 s when all are; the fixture's two steps take 11 s.

**Drawing.** The look cuts the names into the globe with its own fragment shader
(`app/src/look/stateNames.ts`, `stateNames.glsl.ts`), wherever and as strongly as the borders draw:

- **Glyphs:** every character the release's `names.glyphs` lists, Cormorant Garamond 700's capitals
  and Cormorant SC 700's small capitals, is a signed distance field in a fixed cell, 40 texels an
  em and 14 of spread, on rows of the sea-name atlas below the marks' glyphs
  (`app/src/look/nameGlyphs.ts`): the cells are fixed, so the atlas keeps their rows from boot,
  and the faces load and the glyphs are lettered after the first frame, a glyph a turn, then
  written in at once. The atlas is the sampler they share; the release's 128 characters take 5
  rows of 70×78-texel cells.
- **Following the borders:** the names' runtime (`app/src/borders/clockNames.ts`) fetches the
  chunks of the steps the borders draw or wait for, two at a time, and decodes each once into typed
  columns. A walk's beat that lists borders is ready only once its step's names are in, a walk keeps
  the last three chunks it used, and its return to the lobby gives them back; the lobby fetches
  none. Explore fetches every chunk once its dive lands, nearest the clock first, and drops them
  all when it ends. Each frame the layer takes the names of the steps the borders draw: of a
  preview, the outer names alone, so while the clock scrubs the outer names follow the previews and
  the inner ones wait for the step to rest; a name both steps of a dissolve hold stays, and the
  others dissolve with their step, per name.
- **Which show:** a name fades in with its em on screen over 7-9.5 CSS px (9-12 for an inner
  name), is drawn at most 26 px (20), so an empire's name never outweighs the map, and fades out
  over 44-58 px (32-44) as its region's smaller windows take over (`namePx`); toward the limb; and
  an inner name with the inner lines. A region shows one form and level at a time: its short name
  until its full name's em reaches 12 px (13), and the lowest level standing at full strength, each
  choice kept until the view has moved past it by a margin. Names give way to stronger ones, the
  outer plane's first, then a region's own name before another's window, then the larger region's,
  their footprints, the letters and the calm band, kept apart; none stands over a sea name, a
  walk's callout or Explore's plates, which may lie over a calm band but not its letters; a name
  kept needs 6 px less room to stay than a new one needs to come, and each fades in or out over
  `nameFade`. A name repeats on screen only half the screen's diagonal from its other copies. The
  event marks are no obstacle: they lie over the names like seals, covering only the letters they
  overlap, the look drawing a name under a mark's cover and the mark's contact shadow on its letters
  (owner decision 44).
- **Tiles:** the names drawn are binned into 32 CSS px screen tiles, at most `nameTileCap` a
  tile, each over everywhere the look may draw it, or not drawn. One RGBA32F table, 512×21 (168
  KiB), holds the tiles' ranges, their slots, four texels a name and a texel a letter (its pen's
  place along the baseline, its glyph's cell and advance); it exists only while names are drawn and
  is uploaded only when what they draw changes. The look finds the letter a fragment falls under by
  halving its name's letters, reads its field (and the neighbor's near a letter's edge) and cuts
  the letters as polished V-grooves: the etched borders' pale cream floor, half of it diffuse, under
  the cut's cap with a small lift of its own light; walls sloping down from the edge a pixel and a
  half or 0.07 em either side, which the lamp lights on one side; a fine dark rim; and a calm band
  about the letters, full to a tenth of an em, gone at a fifth (or 3 CSS px, about the capitals'
  box, where the name is small), where the relief and grain lie flatter, the ground 25% darker and
  darker still by the climate's wash.

**Measured,** drawing, on the M5 at 1440×900, Chromium on Metal, the dev page on the global bake,
against the approved option-2 Cormorant renders (`scripts/namesShots.ts`) [M renders, 2 October]:
- **Contrast:** at Tambora's sixth beat every name drawn clears 3:1 against the ground 4-8 device
  px about it, from 5.3 (Bavaria) up; *Netherlands* 5.6, *Spanish Empire* 7.5, and *Bourbon Kingdom
  of France* 6.7, which gives way to the *Villa Diodati* callout and is measured with the beat's
  callouts off. In Explore every name drawn clears 3:1 but *Tibetans* in 1200, 2.8 on the plateau's
  bright worn brass, which the climate's wash alone darkens more.
- **Names drawn,** under the event marks: 18 of 43 names in view over Europe in 1810, 5 of 8 at
  world view in 1914, 7 of 16 over the Mediterranean in 100, 14 of 43 over East Asia in 1200, and 19
  at Tambora's sixth beat. Given way to the marks, as first built, the 1810 and 1914 views drew 5
  and 2.
- **CPU:** in Explore, all 33 chunks decoded hold 0.95 MiB (`names.cpu`) and the table and its
  staging 0.33 MiB (`names.layer`); a return to the lobby leaves both at 0, as the lobby held them
  before the dive.
- **GPU:** the glyph rows add 0.8 MiB to the sea-name atlas, 1.1 MiB with mips, and the table 168
  KiB. Over interleaved 2 s windows at 2160×1350, the GPU process's own GPU time a frame with the
  names on was within the windows' spread (±0.6 ms) of off, at Europe 1810 and at the sixth beat's
  19 names; Firefox held 79-84% of the GPU throughout.

### 3.4 Event files `ev/<ver8>/{overview,all,p00..p23,long}.wev`

The `event-files` stage writes these into every profile's output root, including the fixture.
They are gzip'd UTF-8 JSON, one object of parallel arrays, in score order within each file. The
current global build has 30,070 rows (29,649 table events and 421 recovered ancestors), a 142 KB
overview and a 779 KB `all.wev`; together they occupy 2,241,992 B of worker arrays
[M `e5/results/runtime-2026-09-29.json`].

```
{ "v": 1, "rows": n, "classes": [...],        // classes only in the overview
  "row":   [...],   // global row id (rank in the full score order); the unique key across files
  "qid":   [...],   // Wikidata Q-number as an integer
  "lon":   [...], "lat": [...],               // degrees × 1e5, integers
  "t0":    [...], "t1":  [...],               // day numbers (3.0); [t0, t1] covers the date's precision
  "prec":  [...], "cls": [...], "score": [...],   // Wikidata precision 0-14; display class index; score 0-1000
  "flags": [...],   // bit0 location inherited (P276/P131), bit1 derived parent position,
                    // bit2 multi-location, bit3 date conflict resolved by rule, bit4 curated,
                    // bit5 no English Wikipedia article in the export
  "unc":   [...],   // location uncertainty radius in km (0 = point)
  "parent":[...],   // global row of the display parent, −1 = none
  "ext":   [[row, w, s, e, n], ...],   // bbox × 1e5 for parents and multi-location events
  "label": [...] }
```

- **Typed arrays in the worker:** Float64 for t0 and t1 (Int32 days wrap silently before about
  5.88 Myr BCE, and Wikidata holds events at −15 Myr); Int32 for row, qid, lon, lat and parent;
  Uint16 for score and unc; Uint8 for prec, cls and flags; labels as one UTF-8 blob with Uint32
  offsets, plus a Uint32 index sorted by qid for binary lookup. The sorted index costs 4 B per
  row and avoids a JS Map entry per event. All resident buffers, including labels and sparse
  extents, average about 75 B per row [M `e5/results/runtime-2026-09-29.json`]. Compressed bytes,
  JSON and per-row strings are released after packing, to stay within section 6. The build
  asserts that every t0 and t1 round-trips exactly.
- **No titles:** the files carry no Wikipedia title, since Wikidata's
  `Special:GoToLinkedPage/enwiki/Q<qid>` finds the English article from the Q number and follows
  its moves. About a fifth of the events have no English article, and that link shows them
  Wikidata's bare form, so bit5 marks them, table rows and recovered ancestors alike, and their
  plates link the Wikidata item instead (5.3). The bit costs about 85 B gzipped on the overview
  and 2.6 KB on `all.wev`, and nothing in the worker, where flags are already a byte; every title
  would cost 36 and 184 KB gzipped and 111 and 551 KB of worker memory (link audit, 2026-09-30).
- **Split rule:** `overview.wev` holds 4,096 quota rows, with equal quotas per era bin ×
  macro-region cell (~21 rows each), filled by score, and leftovers by score, plus Explore's
  openings (below). If the corpus is at most 100K rows and 16 MiB decoded, the rest goes into
  `all.wev`. Otherwise it is split into `p00..p23` by era bin: a row goes into every bin it
  overlaps, except rows spanning more than 3 bins, which go into `long.wev`. Rest files exclude the
  overview's rows, and empty non-overview files are omitted so small fixtures need no empty fetch.
  The 100K row limit decides paging, never truncation. Overlapping pages retain the same global row
  ids for deduplication.
- **Overview regions:** eight rectangles cover the whole sphere, including oceans: North and
  South America, Europe, Africa, North Asia, South Asia, East/Southeast Asia and Oceania. These
  are sampling cells, so simple complete coverage matters more than political borders; their
  exact edges live in `macro-regions.geojson`. A shared edge takes the first covering feature;
  a gap fails the build with the event and coordinate. The chosen date determines the era and
  the placed point the region. Each of the 24 × 8 cells gets up to 21 rows by score, then unused
  capacity fills by global score, so a dense recent European era cannot take the whole overview.
- **Openings:** the events Explore opens on are listed in the repo-root `explore/openings.yaml`,
  outside `stories/`, where tests expect a `story.md` in every folder: about two dozen of the
  best-known events up to 2000 across pace layers, continents and eras, each with its qid, a
  present-tense line in the walk's voice and the source it rests on (title and https URL), in the
  form of a story's `meanwhile.yaml`, with an optional `date` (ISO day or month, proleptic Gregorian
  as the index's) where a source dates the event more finely than the index, within the index's span
  for it. The place is always the index's, and a date or place the index has wrong is curated in
  `events-curated.yaml`: the overview's mark keeps the index's dates and place, and the lock draws
  the same mark until the overview decodes. `uv run prebuild openings`, named-only, reads the list
  with Meanwhile's readers and writes the committed `explore/openings.lock.json`, `{table, openings:
  [{qid, label, date, precision, at, line, source: {title, url}, class}]}`, `table` being the sha256
  of the `events.tsv.gz` it checked and `class` the display class its mark draws. It stops on a qid
  the index lacks, a written date outside the index's span or any written `at`, an opening part of
  another (P361 through the index's parents, since two of one family open on one view), a start
  after 2000, an index built from another export or other configs, or a line naming a day and month
  other than the event's date as its sources give it (Julian before 15 October 1582) or a day where
  the date is a month or year. `event-files` forces every opening into `overview.wev` on top of its
  quota, so the first view never waits on a rest file: an opening the index lacks fails the global
  and region builds and is left out of the fixture's slice with a logged count, and a lock checked
  against another table fails them, naming the stage. Its record's `inputs` hold the lock's sha256,
  and the release (`publish-data`, the data server) stops, naming `event-files`, until they match
  the committed lock; `explore` joins the fixture stamp's paths. So after a change to
  `events.tsv.gz`, run `openings`, then `event-files`, and commit the lock. The app bundles the lock
  (`app/src/explore/openings.ts`). On first arrival the lobby offers Lisbon. Later it picks
  from outside the visitor's last `openingsRecent` choices. Previewing one leaves that history
  untouched. Choosing it records it in `localStorage` (`wander.openings.recent`) where available.
  On loopback `?opening=Q…` pins the preview and the dive. An unknown pin fails the dive. Until the overview decodes, or if it fails, the lock draws the opening's mark. The dive
  lands with the opening focal and its plate pinned, its written line and source on it, unasked.
- **Committed config:** `pipeline/config/era-bins.yaml` (24 bins in astronomical years, edges −∞,
  −1e5, −4e4, −1e4, −5000, −3000, −2000, −1000, −500, 0, 250, 500, 750, 1000, 1200, 1400, 1500, 1600,
  1700, 1800, 1850, 1900, 1950, 2000, +∞, each finite edge its year's 1 January in the historical
  calendar, where an event dated to that year starts); `pipeline/config/macro-regions.geojson`
  (8 macro-regions);
  `pipeline/config/event-classes.yaml` (the class allowlist and weights, which keep out sporting
  seasons and similar noise); `pipeline/config/events-curated.yaml` (hand-set score boosts, the
  days a better source dates an event to or ends it on where Wikidata's are wrong, the events
  whose date the sources dispute, the places a better source puts an event, and sourced placement
  fallbacks for unlocated parents, each with its reason);
  `pipeline/queries/events.rq`, the one query, run once per class.
- **Export:** `uv run prebuild wikidata` runs `events.rq` for each class against QLever's public
  Wikidata endpoint, one request at a time with a pause between them, and writes the rows as gzip
  TSV with the export's timestamp to `$WANDER_DATA/sources/wikidata-events-<date>/`, which it pins
  verify-only in `pipeline/sources.toml`. One export is pinned at a time: the step refuses to start
  until the maintainer deletes the last one's pin, a hand edit made about once a milestone that
  spares the step a TOML editor. The export stays out of the repo with the other raw data; the pin
  makes every build from it reproducible. Wikidata is CC0. A row is one dated statement that is
  not deprecated (P585, P580 or P582, with its precision) of an event, with its English label and
  Wikipedia title, its coordinates and its location's, its count of Wikipedia editions and its P361
  parents.
- **Events table:** the `events` stage writes the cleaned, scored table `ev/events.tsv.gz` (7.1),
  one row per event, which Meanwhile and the lobby's glows draw from. It keeps statements dated to
  the year or finer, and events with an English label, a place other than 0°, 0° (their own, else
  their location's, flagged) and a Wikipedia edition. An event takes its heaviest class, which
  weighs its score, and is displayed as the most specific of its classes nested within that one.
  The export takes each class with its subclasses, so a class is nested within another when every
  event exported under it is exported under the other too. So the 1815 eruption of Tambora,
  exported as a volcanic eruption and a natural disaster, is scored as the heavier natural
  disaster and its mark draws an eruption, since the export gives every volcanic eruption as a
  natural disaster. Wikidata does not nest every class within the one it belongs to, so
  `event-classes.yaml` declares those `within` it, and each event counts under that class too, as
  though the export had: the index's 353 events scored as battles that were also exported as
  sieges draw the siege, and its 22 natural disasters also exported as tropical cyclones draw the
  cyclone, rather than the broader class's glyph. Classes that only share events are not nested,
  however rare either
  is: a riot that is also a massacre keeps the massacre's glyph and pace layer, and a battle that
  is also a shipwreck the battle's. Among classes the export cannot tell apart, or nested within the
  heaviest but not in one another, the heavier shows, then the first listed; a slice of the
  export, the fixture's, nests its own events. Its date is its point in time, else its
  start, else its end, the most precise and then the earliest, or
  the day `events-curated.yaml` gives where a better source shows Wikidata's wrong; and its span
  `t0`-`t1` runs from the earliest of its date and starts to the latest of its date and ends,
  widened to their precision, so a war dated at its armistice still spans its years, leaving out
  the statement a curated day corrects, and ends on a curated end where one is given. In
  milestone 1 the span only keeps a long event out of a short window's Meanwhile (3.9). Its score
  is `log2(1 + editions)` times the class weight plus curated `legacyBoost`, unscaled. Parents stay
  as Wikidata gives them. The table is TSV with a
  header line, in score order, keeping every accepted row, with the columns qid, label, enwiki,
  class, display, date, precision, t0, t1, lon, lat, inherited, editions, score and parents; dates are ISO days in
  astronomical years, as `dates.ts` reads them. The table remains build-only.
- **Separate runtime stage:** `event-files` follows `events` and verifies the table's export and
  config inputs before reading it and that same pinned local export. The export supplies parents
  and alternate claims that the table omits. Keeping runtime scoring and hierarchy here preserves
  Meanwhile's table scores and lets paging grow independently. A row's score is weighed by its
  heaviest class and its `cls` is its display class, the one its mark draws. The stage now builds
  `.wev`; details files remain future work.
- **Cleaning (build):**
  - **Dates** are normalized to proleptic Gregorian. The original string, calendar and alternate claims
    go to `details/<n>.json` (built in v1, loaded once exploration shows an event's details).
  - **Places:** direct coordinates first, then inherited ones (flagged), to prefer the event's
    own evidence, unless a curated `place` under `places` in `events-curated.yaml`, with qid, why
    and source, puts the event where a better source does: the events stage takes it for the
    table, so Meanwhile, the glows and the `.wev` agree, and the row is flagged curated: the 1755
    Lisbon earthquake stands at Lisbon, the city it destroyed, rather than at Wikidata's estimate
    of its epicentre, about 200 km out in the Atlantic, whose position is debated. Unlocated
    parents take a spherical centroid of located children, walking through unlocated
    descendants; this respects the dateline. Antipodal children use the first point in
    longitude/latitude order for a deterministic fallback. Next is a sourced P17
    `countryCentroid`, then a last-resort `at`, under curated `places`, each with qid and why. The
    pinned export carries no P17, so these are supplied explicitly rather than guessed from a
    label; none is listed yet. Such a fallback can also admit an exported parent whose children
    are unlocated. Still-unplaceable parents are omitted and leave children eligible.
  - **Hierarchy:** choose one accepted P361 parent: prefer containment of the child's whole span,
    then the shortest span, then higher score and numeric qid. This selects the nearest useful
    historical context. Assign in qid order and reject cycle-closing edges so source cycles
    cannot hide a whole family. A missing parent leaves the event at the root.
  - **Extents:** cover observed source places and canonical descendants with the smallest
    longitude arc. West stays in [−180, 180]; east may pass 180, so a dateline family stays narrow.
    Source coordinates absent from the export cannot contribute. For derived positions, `unc`
    is the greatest descendant distance, rounded up in km and capped at 65,535. Other positions
    retain 0 because the export supplies no accuracy radius; the build invents none.
- **Score:** rank Wikipedia edition counts within the chosen date's era, equivalent to ranking
  their monotonic `log2(1 + editions)`. Equal counts take the upper cumulative rank (the fraction
  of rows at or below the count): tied leaders and singleton eras reach 1 rather than losing
  prominence to arbitrary tie order. Add curated `boost` in percentile points, clamp to [0, 1],
  then multiply by class weight and 1000 / maximum class weight and round. This keeps a boost in
  the percentile's units and respects class weights. Score ties use numeric qid for stable rows.
  Waterloo's boost is 76 / 2551 = 0.029792238337906744: the old +1.5 moved it from rank 104 to 28
  in the table's 1800–1850 era. Its separate `legacyBoost: 1.5` keeps the TSV and Meanwhile
  unchanged. With the new cap-before-weight rule its runtime score is 550, the maximum for a
  battle, rather than tying wars at 1000. Owner decision 3 adopts the quotas above.
- **Deep time:** storage and bins take any date. Owner decision 2 admits only well-known deep-time
  events, such as the Ries impact at −15 Myr, shown in a compressed deep-time segment of the time
  ruler. The fixture has a −15 Myr row.

### 3.5 Climate `fd/modera/<ver8>/{mean,spread}/<year>.bin` and `annual.bin`

```
'WCY1' u8 version | u8 variable (0 mean, 1 spread, 2 annual mean) | i16 firstYear | u16 frames
u16 nlat (96) | u16 nlon (192) | u16 pad
f32 scale[frames] | f32 offset[frames]    K = u8·scale + offset; 255 = missing
u8 data[frames][96][192]    native grid (3.0): row 0 = 88.57°N (Gaussian latitudes in release.json)
```

- **Scaling:** per frame, offset = the frame's minimum and scale = max(0.1 K, (max − min)/254), so
  nothing clips. The step is 0.1 K except in 30 of 7,056 mean months (up to 0.137 K, February 1984);
  spread always takes 0.1 K. The build reports the largest step. The coldest 1814-1817 month is
  December 1817, at −15.57 K. Measured with gzip-9: 81-121 KB per mean year (106 KB for 1815),
  59-85 KB per spread year, 2.98 MB for `annual.bin` and 99 MB for the layer's 1,177 files [M,
  `uv run prebuild modera`].
- Year files have 12 frames. `annual.bin` has 588 frames, 1421-2008, each the unweighted mean of the
  year's 12 monthly means. Months follow the source's `(year, month)` indexing; its hour offsets are
  not reinterpreted through dates.
- **The field:** monthly means only, for now. Each month's frame stands at its middle day, and the
  CPU blends the two around the day into one 192 × 96 RG16F field (anomaly × coverage, coverage;
  72 KiB), which the look samples with a B-spline, mapping latitude to rows by a straight line
  through the Gaussian latitudes, under a diverging palette that saturates at `climateRangeK`,
  independent of the data values. The field is one per look (`app/src/climate/field.ts`): it
  remembers which months of which year files it holds and rewrites and uploads only for another
  blend, so a story drawn after Explore redraws its own month. It knows a file by a number rather
  than holding it, so a year its owner drops is freed. The look's program always holds the layer,
  so the walk's precompile builds it at strength 0, and it eases in and out over 0.5 s.
  Without a `modera` section, or once a file fails, a story logs once and draws no climate, and
  Explore likewise until its next dive.
- **In a story** (`app/src/story/effects/climate.ts`), the field shows the story day on the beats
  whose layers carry `{climate: {mode: monthly}}`. The walk loads the years those beats reach, from
  the beat before each (a flight sweeps story time from its date) to the end of the beat's window,
  and a year a scrub reaches beyond them when first asked for; past the data's years the layer
  eases out. Its months are Gregorian, as stories write their dates.
- **In Explore** (`app/src/climate/clock.ts`, `app/src/explore/exploreClimate.ts`), it shows the
  world clock's date while the ruler's visible width is at most `climateMonthlySpan` and both
  months lie within 1421-2008, and eases out otherwise. The source indexes its frames by year and
  month alone, so Explore names them as its ruler does, Julian before the reform. It keeps its own
  years: the day's and `climatePrefetchYears` either side (about 1.1 MiB inflated), fetched two at
  a time with the blend's own years first, dropped as the day leaves them and emptied when Explore
  ends (`explore.climate` in the memory account). At most one year is inflated and the field
  rewritten once a frame. While the years a distant day needs are on their way, the layer eases
  out rather than show a month more than one away from the day, and the legend leaves at once.
- **Annual means** come later (`annual.bin`, 10.8 MB inflated): drawn when the ruler is wider than
  `climateMonthlySpan`, crossfading over `climateSwitchFade`, with the legend reading "Annual mean"
  whenever they are.
- **Look** (owner decision 22): a frost and verdigris wash on the metal
  (`app/src/look/climateHook.ts`). Cold land takes a blue-green patina that tints the metal rather
  than covering it, so its wear and coast still show, and loses some of its polish (rougher, less
  metallic); warm land takes a rosy copper blush; the sea's lacquer takes a third of either. The
  rivers' blued steel takes no patina: the wash lies on the bronze around it, so a river stays
  deep blue against cold land's blue-green (owner decision 42).
  It saturates at `climateRangeK`. Where the climate is drawn, the illustrative veil gives way to
  it, keyed on the data being drawn rather than on the beat's layers. Explore's marks keep their
  families' materials over it: the wash lies on the casting around a mark, not on the mark.
- **Legend:** a small plate of Meanwhile's cast brass, in Meanwhile's column over the ruler's right
  end, while climate is drawn: the month ("July 1816"), an enamel strip in the look's colors as the
  key lamp shows them, "Colder" and "Warmer" at its ends, ticks at 0, ±½ and ±1 of the range (−4 to
  "+4 °C"), and "than the 1901–2000 average". In a story it rises into view once a flight has
  landed, since a flight sweeps story time through months the ruler's date plate already names;
  Explore's shows at once, as its flights leave the clock where it stands.

### 3.6 Effect data

- **Spread `fx/<sha16>.bin`:**
  ```
  'WFX1' u8 version | u8 kind (1 = spread) | u8 planes (1 arrival; 2 arrival + clearing) | u8 pad
  i32 epochDay | u16 w | u16 h | f32 bbox[4] (west, south, east, north; equirect, 3.0)
  u16 days[planes][h][w]    days since epochDay; 65535 = never
  ```
  - **GPU:** R16F, with "never" mapped to 65504 (the half-float maximum). It is exact to 2,048 days,
    then in 2-day steps to 4,096 and 4-day steps to 8,192; the build warns past 8,192 days (~22 years).
  - **Shader:** `coverage = smoothstep(arrival − wDays, arrival, t)`, with `t` in days since the epoch
    and `wDays` the front width from the story (3.9). The glowing front is the contour of `arrival`
    at `t`. With two planes, a cell shows while `arrival ≤ t < clearing`.
  - **Grid:** 0.1° by default, 0.05° where needed. One u16 plane at 0.05° over a 72° × 40° box measured
    417 KB gzip on a synthetic field [M `work/story-first/spread.json`]. The build reports each size,
    and the story core absorbs it.
  - **Credits:** the field is noted as an authored reconstruction, not an observed daily front.
- **Route `fx/<sha16>.json`:** `{"v":1, "epochDay":…, "pts":[[lon,lat,dayOffset,flags],…],
  "labels":[{"i":…,"text":…}]}`. Densified along great circles, with dates interpolated by distance.
  flags: bit0 uncertain leg, bit1 sea.
- **Plume:** parameters only, in the story JSON:
  `{at:[lon,lat], start, peak, end, heightKm, drift:[e,n], seed}`.

### 3.7 Compiled story JSON (bundled into the app, one per story)

```
{ "v":1, "id":"tambora", "title", "blurb", "credits":[…], "eventsVer":"…",
  "core": [{"key":"img/<sha16>-256.avif","bytes":…}, {"key":"fx/<sha16>.bin","bytes":…},
           {"key":"fd/modera/<ver8>/mean/1815.bin","bytes":…},
           {"key":"fd/borders/s/<sha16>.bin","bytes":…}, {"key":"aud/<sha16>.m4a","bytes":…}, …],
  "bed": {"synth":{…}, "loops":[{"key","gain","loopStart","loopEnd"}], "oneShots":[…]},
  "beats": [{
    "id", "date": {"t", "t0", "t1", "precision"},           // day numbers (3.0)
    "camera": {"target":[lon,lat], "viewKm", "tilt", "heading", "drift"},
    "focal": {"qid", "label", "t", "at":[lon,lat]},
    "html": "<p>…</p>",
    "sources": [{"title", "author", "publisher", "year", "url"}],
    "image": {"preview", "avif", "jpg", "w", "h", "crop":[x0,y0,x1,y1], "alt", "credit",
              "collection"?, "license", "source"},
    "layers": {"relief":true, "bathymetry":false, "coastline":true, "landSea":true, "water":true,
               "graticule":false, "labels":true, "borders":true, "ecoregions":false,
               "petroleum":false, "mountains":false, "minerals":false,
               "climate":{"on":true, "mode":"monthly"}, "events":true},
    "effects": [{"kind":"plume", …params, "assets":[…]}],
    "audio": {"cues":[…]},
    "meanwhile": [{"qid", "label", "t", "at"}],
    "core": [indexes into story.core] }] }
```

The border step is not in the beat: the runtime finds it from the date (`stepAt`, 3.3), and the
story's core takes the steps its border beats draw from the borders record. Events are named by qid
only. The planned story index carries titles, plaque text and beat 1's date, camera and layers. Today
the lobby and the illustrated articles share the catalog order. Vite builds `/stories/` and
`/stories/<id>/` from the walk's story parser and lock join. Each beat's id is a fragment in the
static HTML. The baked images use the bundled release's data host. Reading a page needs neither
JavaScript nor a WebGL context.

### 3.8 `app/src/generated/release.json` (committed and bundled; copy at `rel/<id>.json`)

`npm run publish-data` is its only writer; it merges the stage records (7.2).

```
{ "id":"<sha16 of this JSON's canonical form without the id field>", "built":"…",
  "dataHost":"https://wander-data.traviscole.xyz",
  "surface": {"ver", "maxLevel":7, "qLand":[…per level], "c200":[…], "avail":"<base64, 1 bit per node>",
              "bounds":"surf/<ver8>/bounds.bin"},
  "thematic": {"ecoregions":{"ver","maxLevel":5}, "petroleum":{…}, "mountains":{…}},
  "settlement": {"years":[…75, astronomical], "keys":["fd/settlement/<sha16>.bin", …],
                 "cities":"fd/settlement/<sha16>.json"},
  "borderSteps": {"ver", "size":1024, "apron":4, "years":[…523, astronomical],
                  "keys":["fd/borders/s/<sha16>.bin", …], "bytes":[…],
                  "previews":{"per":16, "keys":["fd/borders/p/<sha16>.bin", …], "bytes":[…]},
                  "polities":"fd/borders/m/<sha16>.json", "notice":"lic/<sha16>.txt"},
  "names": {"ver", "steps":"<borderSteps' ver>", "per":16, "keys":["fd/names/<sha16>.wsn", …],
            "bytes":[…], "placements", "faces":{"outer", "inner"}, "glyphs":{"outer", "inner"}},
  "events": {"ver", "overview", "rows", "eraEdges":[…23 finite day-number edges],
             "files":[{"key","t0","t1","rows","bytes","decoded","jsonBytes","bin"?}]},
  "modera": {"ver", "years":[1421,2008], "lat":[88.57, …], "lon0":-180, "dlon":1.875,
             "bytes":{"mean":{"1815":…}, "spread":{…}, "annual":…}},
  "fx": {"<name>":{"key","kind","epochDay","bbox","w","h","bytes"}},
  "minerals":"pt/<sha16>.json", "labels":"lb/<sha16>.json",
  "fonts": {"display":"fn/<sha16>.woff2", "labels":"fn/<sha16>.woff"},
  "media": {"images":["img/<sha16>-1024.jpg", "img/<sha16>-256.jpg", …]} }
```

`borderSteps` names every step's field and every preview chunk, in step order, with their stored
sizes, the polities and the notice (3.3), about 6 KB under Brotli. `ver`, the layer version over all
of its files (section 3), names the set, while each key is its own file's content hash, so a
correction uploads only what it changes. A release without the section draws no borders.

`names` names the state names' chunks (3.3, Names), with their stored sizes, the placements in all,
the faces their letters were fitted in and the characters each face letters across every chunk,
whose glyphs the app makes at boot. Its `steps` is the `borderSteps` section's `ver`: the
names are placed on those steps alone, so a release whose names record was placed on other steps
stops, naming the `names` stage, and a release without border steps names no names.

`events` is optional until the `event-files` stage has run. Its record is copied into the release:
`rows` counts unique events, `eraEdges` converts the ruler window to bins, and `files` includes the
overview and every nonempty rest file. Each file carries its inclusive time bounds and row count,
stored gzip `bytes`, resident-array `decoded` bytes, inflated `jsonBytes`, and, for an era page,
its zero-based `bin`. These sizes bound admission and inflation; keeping the edges in the release
avoids duplicating Python configuration in TypeScript. Publishing takes exactly these keys and
checks their stored sizes. The TSV is never published.

`media` lists every key the stories' committed locks name (3.9), sorted, so `publish-data` uploads
the images and `npm run check-release` reads each story's first image. It comes from the locks
rather than a stage record, because the lock is what the app bundles: the release names exactly the images the
bundled stories show.

The availability bitmap is 131,070 bits at L7 (16 KB raw) and sparse, so it compresses well inside the
bundle. At run time a node uses its parent's height bounds until its own tile loads.
`surf/<ver8>/bounds.bin` (gzip) holds every available node's bounds for the warm planner in Node:

```
'WSB1' u8 version | u8 maxLevel | u16 pad | u32 count (available nodes)
i16 bounds[count][2]   min and max meters per available node, in node order (3.0 item 8)
```

LOD bounds are meters everywhere. A node's bounds are [floor(h(codeMin)), ceil(h(codeMax))], where
h(c) maps codes to meters (3.1): the same values the decoder returns for a loaded tile.

### 3.9 Story source

- **`stories/<story>/story.md`:** front matter (id, title, blurb, credits), then per beat one H2, one
  fenced YAML block tagged `beat`, and 60-120 words of text. The folder's name is the story's id.
- **Schema:** until `npm run stories` compiles stories, `parseStory` (`app/src/story/story.ts`)
  holds the schema below, and Vitest runs it over every `stories/*/story.md`. A key the schema does
  not name fails, anywhere in a beat, so a misspelled field is caught rather than read as its
  default. Beat ids are unique within a story.
- **Beat fields:**
  - `id`
  - `date`: ISO-8601, proleptic Gregorian, astronomical years (for example `-0099-03-01`);
    `window: <start>..<end>`, the stretch of time the beat covers, which holds its date; optional
    `precision`: day (the default), month or year
  - `camera`: `target` [lon, lat] in degrees; `viewKm`, the visible width at the target; `tilt` in
    degrees from nadir; `heading` in degrees clockwise from north; `drift`, none or slow
  - `focal`: `{qid, at?, date?}` (overrides Wikidata)
  - `image`: `{commons, sha1, crop: [x0, y0, x1, y1], alt, credit?, license?, collection?}`, on
    every beat, with alt text that describes the image for a reader who cannot see it. `credit`
    names the makers where Commons' Artist field names an uploader instead (the Internet Archive's
    Flickr account for a book's engraving) or spells a name otherwise than the credits page
    ('J.A.Gradmann' for J. A. Gradmann); `license` gives the source's own rights statement where
    Commons gives only its template's short name ('No restrictions' for No known copyright
    restrictions). Otherwise both come from Commons. `collection` is the holding collection's own
    credit line where it asks to be credited so: the David Rumsey Map Collection asks for 'David
    Rumsey Map Collection, David Rumsey Map Center, Stanford Libraries', which the card's caption
    (under the makers), the credits page and the Credits panel give in full.
  - `layers`: the listed layers are on and anything omitted is off. The canonical order, which is also
    the `?l=` bit order: relief, bathymetry, coastline, landSea, water, graticule, labels, borders,
    ecoregions, petroleum, mountains, minerals, climate, events. The schema takes the names and
    their order from `shared/constants.json`. `climate` names its mode, as
    `{climate: {mode: monthly | annual}}`.
  - `effects`: a list of `{plume | spread | route | pulse | callout: params}`; spread and route take
    `{dataset, wDays, style}`
  - `audio: {cues: [...]}`
  - `meanwhile: auto | {pin: [qids], hide: [qids]}`: `auto`, the default, takes the rule's picks;
    pins come first whatever the rule says, and hides stay out
  - `sources`: a list of `{title, author?, publisher?, year?, url}`, at least one, each with an
    https link, since the card's sources are the beat's grounding and the card links every one
- **Datasets:** `stories/<story>/data/<name>.geojson`, with kind, epoch and grid in top-level properties
  that Python reads. A spread is isochrone polygons, each with a `by` date. A route is a LineString with
  a per-vertex date array.
- **Beds and cues:** in v1 both are code: a story's bed in `app/src/audio/bed.ts`, and every cue a
  beat's `audio: {cues: [...]}` names in `app/src/audio/cues.ts`, where a test checks that each has
  a sound. `stories/<story>/audio/bed.json` (`{synth: {...}, loops: [{src, gain}], oneShots: [...]}`,
  with the CC0 WAV sources committed beside it) and the lock's `audio` entries arrive with the first
  CC0 sample.
- **Meanwhile, auto:** the `meanwhile` stage (7.1) picks three events per beat from the event index
  (3.4): dated inside the beat's window, widened where needed to 45 days either side of the beat's
  date (a date of year or month precision counts as its whole year or month); spanning no longer
  than the window or 92 days, whichever is longer, so a decade's war does not stand for a month of
  it; more than 2,000 km from the beat's target; never the beat's focal event or its part-of
  relatives, and never a parent with its child; never an event whose date the sources dispute
  (`contested` in `events-curated.yaml`), since Meanwhile prints one date for each; with an English
  Wikipedia article or a written line, so a writer can cite it. It takes first those dated within 45
  days of the beat's date, greedy by score, then those within 90 days, nearest the date first, each
  2,000 km from those taken. While enough others qualify, a beat shows none of those the beats
  before it took from their own 45 days, nor any the next beat pins or would show dated nearer to
  it; where too few do, it repeats the ones shown least, so no entry runs through three beats in a
  row when a neighbour's would do. Only then does it reach further into its window, nearest the date
  first, since Meanwhile is what happens at the beat's date, which the ruler reads, not anywhere in
  its window: a beat of April 1815 whose window runs into 1816 repeats an entry of March rather than
  show November's. The same rule picks three per month of the story's years (from January of the
  year its beats' windows open to December of the year they close) for scrubbing: first those dated
  in the month, then those within 45 days of its middle, so an event borrowed from a neighbouring
  month only fills a thin one; the target of the beat dated nearest it; none of the story's focal
  events and nothing a beat hides. A month still short of three relaxes a step at a time until it
  holds three: the spacing between its entries to 1,000 km, then 500 km, then its reach to 60, 75
  and 90 days either side of its middle, keeping 2,000 km from the target, since a month of one
  entry reads as a quiet world. No writer reads a month's picks, so they are events with a written
  line, or with an English article and a place of their own, since an inherited place is often a
  region's middle (three battles of 1816 stand at one point, the middle of Rio Grande do Sul).
- **Meanwhile's lines:** `stories/<story>/meanwhile.yaml` gives each event a beat shows a
  present-tense line in the story's voice and its source (`qid: {line, date?, at?, source:
  {title, url}}`). `date` gives the day (`YYYY-MM-DD`) or month (`YYYY-MM`) the source dates the event
  to where Wikidata's differs (or knows only the year), preserving the source's precision, and `at`
  its place where Wikidata's is its location's middle; the rule picks by both, so a rising Wikidata
  dates only to 1815 leaves a June beat once its line dates it
  to November. Every entry, a beat's or a month's, shows the written line where there is one, else
  the Wikidata label (its first letter capitalized, without a title's year in brackets), and cites
  the written source, else its Wikipedia article, or its Wikidata item when it has no English
  article. Each list is in date order. The stage names any beat entry without a line.
- **Lock** (`stories/<story>/story.lock.json`, written by the media and meanwhile stages,
  committed): `{images: [{commons, sha1, crop, files: [{key, w, h, bytes}], credit, collection?,
  license, source}], audio: [{key, bytes, loopStart, loopEnd}], meanwhile: {beats: {beatId: [entry,
  …]}, months: {"YYYY-MM": [entry, …]}}, glows: [{qid, label, at}]}`, an entry being `{qid, label,
  date, precision, at, line?, source: {title, url}}`: an ISO date and its precision (day, month or
  year), which the app prints with `dates.ts` as it prints a beat's ('18 June 1815', 'June 1815',
  '1816'). Each stage rewrites its own sections and keeps the rest. An image's entry is found by its
  sha1 and crop, so a recrop needs a new bake. `credit` is the makers: the story's own `credit` when
  the beat gives one, else the Artist field's names (a catalog's 'Pinkerton, John, 1758-1826' as
  'John Pinkerton'), else Commons' Credit; `collection` is the story's own, when the beat names one;
  `license` is the story's own `license` when the beat gives one, else Commons' LicenseShortName as
  it stands; `source` is the file's page. `glows` are the lobby's: the 120 best-scored events of
  every era with a place of their own (an inherited place is often a continent's or an ocean's
  middle), each 450 km from the others. `eventsVer` joins with the events layer's `.wev` files and
  `audio` with the first CC0 sample. Until `npm run stories` compiles the story, the app joins the
  lock to the parsed story itself (`app/src/story/lock.ts`), and the card reads its image from the
  data host and its credit from the lock, so a visitor's browser never calls Commons; Meanwhile and
  the lobby's glows read the lock too (`app/src/story/meanwhile.ts`).

---

## 4. Delivery

### 4.1 R2 keys (bucket `wander-data`)

```
surf/<ver8>/<L>/<face>/<x>/<y>.wst | bounds.bin        surface tiles, per-node height bounds
ov/<layer>/<ver8>/index.bin | meta.json | <L>/<face>/<x>/<y>.wot     thematic overlays
ev/<ver8>/overview.wev | all.wev | pNN.wev | long.wev | details/<n>.json
fd/modera/<ver8>/mean/<year>.bin | spread/<year>.bin | annual.bin
fd/borders/s/<sha16>.bin | p/<sha16>.bin | m/<sha16>.json border steps, preview chunks, polities (3.3)
fd/names/<sha16>.wsn                                    the state names, a chunk per previews' chunk (3.3)
fx/<sha16>.bin | fx/<sha16>.json                        story datasets
pt/<sha16>.json  lb/<sha16>.json                        minerals, place labels
img/<sha16>-1024.jpg | -256.jpg                         story images (AVIF deferred)
aud/<sha16>.m4a    fn/<sha16>.woff | .woff2
lic/<sha16>.txt                                         the steps' CC BY notice: attribution, license URL, every correction and its source (owner decision 33)
rel/<id>.json                                           immutable copy of each release.json
_smoke/<sha16>.*  _e4/…                                 hosting checks (issue #1), E4 test objects; in no release
```

### 4.2 Hostnames, zone settings and headers (Free plan)

- **App, `wander.traviscole.xyz` (Pages project `wander`, default host `wander-7z4.pages.dev`):**
  - `index.html` is served `max-age=0, must-revalidate`; `/assets/*` and `/fonts/*` are
    `public, max-age=31536000, immutable`.
  - A top-level `404.html` makes a missing asset a real 404; without it, Pages serves `index.html` for
    any path [S].
  - A build hook writes `Link: <url>; rel=preload; as=fetch; crossorigin=anonymous` lines for the L0
    tiles into `_headers`, which Pages sends as Early Hints; Pages does not turn `<link crossorigin>`
    elements into hints [S Pages Early Hints doc]. The HTML keeps matching
    `<link rel=preload as=fetch crossorigin>` elements and a preconnect. The app fetches with
    `{mode: 'cors', credentials: 'omit'}`, so the preloads are used.
- **Data, `wander-data.traviscole.xyz` (R2 custom domain):** a first-level name, so Universal SSL
  covers it. Never `r2.dev`, which is rate-limited and uncached [S].
  1. **Cache Rule:** `http.host eq "wander-data.traviscole.xyz"` → eligible for cache, edge TTL from the
     origin. Custom extensions and `.json` are not cached by default [S].
  2. **Response Header Transform Rule:** `Access-Control-Allow-Origin: *`, `Timing-Allow-Origin: *`.
     Every request is a simple GET with no Range header, so none needs a preflight.
  3. Smart Tiered Cache on and HTTP/3 on. Origin Range Requests stay off, because nothing uses ranges.
- **Object headers** (set by `publish-data` at upload, from the table in
  `app/scripts/objectHeaders.ts` that the local data server also serves):
  `Cache-Control: public, max-age=31536000, immutable` and an explicit Content-Type:
  `application/octet-stream` for `.wst`, `.wot`, `.wev` and `.bin`, then `application/json`,
  `text/plain; charset=utf-8` (the `lic/` notices), `image/avif`,
  `image/jpeg`, `audio/mp4`, `font/woff` and `font/woff2`. Custom extensions keep dev servers from
  guessing an encoding.

### 4.3 Publish order and retention

1. `uv run prebuild` on the owner's machine (GEBCO is 7.47 GB inflated [M]) builds the global
   profile (owner decision 17), running every stage except `excerpts` and `media` (7.1): `fetch`
   fills `$WANDER_DATA/sources/`, and the build stages write `build/out/` in the R2 layout and their
   records in `build/stages/global/` (7.2).
2. `uv run prebuild media --story <id>` when images, audio or event references change, or the events
   version changes. It writes `img/` and `aud/` into `build/out/` and the committed lock.
3. `npm run publish-data`, which takes the same `--profile` as the prebuild, global (the default) or
   region, so a region bake and a global bake never mix in one upload; the fixture never leaves the
   machine, and the local data server serves its release (7.3). It signs R2's S3 API itself
   (aws4fetch) with the credentials in `~/.config/wander/r2.env`, so it needs no rclone or AWS
   profile:
   - merges the stage records into the release and takes exactly the keys it names from the
     profile's output root, so versions left there by older builds stay local
   - lists R2 under each section's prefix; a key R2 holds at another size stops the run before any
     upload, because keys are content-versioned and a mismatch means a broken build or upload
   - stops, before it reads R2, when the borders record lists an overlap pair that no `overlap`
     correction acknowledges, a composite or relation `hierarchy.yaml` does not class, or a
     stateless hole or gap no correction gives a verdict and `acknowledged.yaml` does not list as a
     known gap (3.3), naming each place by its id, so `--dry-run` refuses them too
   - uploads the canary first, `bounds.bin` and the L0 tiles, and checks the headers R2 stored with
     them over the S3 API before anything else goes up, since a key is never overwritten and the
     edge keeps whatever it sees for a year; `npm run check-release` reads the same keys through the
     data host with the app's `Origin` (7.3)
   - uploads the rest of what R2 lacks, 24 at a time. Every PUT sends `If-None-Match: *`, which R2
     refuses with 412 when the key exists, so nothing is overwritten; a 412 is checked by size.
   - writes `release.json` and uploads `rel/<id>.json` last

   The publish check (GET 20 random new objects twice, expecting `HIT` on the second, a byte-exact
   sha, CORS and the right Content-Type) and the one-shot warm (4.4) are deferred past go-live, which
   comes early: the canary and `npm run check-release` cover the headers and liveness a first release
   needs, and a warm reaches only the owner's nearest data center and the upper tier.

   `--dry-run` lists R2 and reports the keys and bytes an upload would send, writing nothing.
4. Commit and push. CI tests, compiles the stories, builds, checks with a HEAD request that
   `rel/<id>.json` is live on the data host, and deploys Pages last, so HTML never names data that is
   not live.

- **R2 writes happen on the owner's machine,** because CI needs none. CI holds only a Pages-scoped
  API token, the `CLOUDFLARE_API_TOKEN` repository secret. Long-lived R2 API tokens scope to whole buckets; if CI ever needs to write, a temporary credential can
  be limited to a prefix [S R2 temporary credentials].
- **Retention:** no key is overwritten or deleted in v1. Overwriting is unsafe because 404s and old
  bodies get cached at the edge and in browsers, and edge caches cannot be purged reliably (on Free,
  hostname, prefix and tag purges are limited to 5 a minute, and single-file purges must list every
  URL) [S]. Clean-up is deferred (section 9).
- **Rollback** is a Pages rollback: the older bundle names an older release whose data is still there.

### 4.4 Warming and cost

- **One-shot warm in `publish-data`** (deferred past go-live, 4.3; ~200-300 MB [D]): surface L0-L4
  (2,046 tiles); every story's core and per-beat critical and desired sets for both tiers at
  1440×900, 1536×864 and 1920×1080 CSS (computed by `lod.ts` in Node from `bounds.bin`); overlay
  L0-L2 for every layer; border previews, indexes and metas; events; the climate years stories use.
- **What warming covers:** the owner's nearest Cloudflare data center and the Smart Tiered upper tier
  only [S `work/cloudflare/tiered.md`]. Visitors elsewhere miss their local data center and pay the round
  trip to the upper tier. The flight hold and prefetch are sized against a fill (E4's ~500 ms break
  point), not against a local HIT; E4 measures fills from the owner's machine only (owner decision 9). The 17 ms HIT and 152 ms cold R2 figures are
  curl range requests from Boston to another host [M proxy `work/cloudflare/`].
- **Freshness is not residence.** A one-year TTL sets freshness only; unpopular objects can be evicted
  sooner [S Cloudflare retention-vs-freshness]. E4 saw it: objects left unread since the warm were
  all still at the Boston edge at 72 h and all gone at 7 d, when they filled under the break point,
  so no cron re-warms them (8.2).
- **Cost:** storage is ~1 GB per release, with unchanged layers shared, free up to 10 GB and then
  $0.015/GB-month [S]. A full publish is ~0.1M Class A operations (~15.5K surface + ~60-100K overlay
  tiles [E]) against 1M free a month, and misses stay within the free 10M Class B. Edge HITs carry no
  Class B charge per the docs, unverified (E4). There are no Workers. Expected running cost at showpiece
  traffic: $0 a month.

---

## 5. Runtime

### 5.1 Threads

| Thread | Owns |
|---|---|
| Main | `lod.ts` (≤ 0.5 ms), the scheduler and every `fetch`, the byte cache, GPU uploads, instance buffers, the marks' placement and table (≤ 0.3 ms; the look inlays them, so they have no instances), event-label placement, the DOM UI |
| Decode workers × 2 | stateless: inflate and decode `.wst`, `.wot`, `.bin` and climate files; results and the compressed buffer come back as transferables |
| Event worker × 1 | parses `.wev` into typed arrays, holds the resident pages, runs the detail-budget and Meanwhile queries |
| Audio render thread | beds and synthesized UI sounds |

- **Worker boundary:** worker `onmessage` handlers only push to a ready queue, which the frame loop
  drains.
- **UI:** plain DOM. Each frame the walk's UI reads the walk's state and writes only what changed;
  the camera, date and ruler write straight to uniforms and the DOM.
- **Idle work:** budgeted queues run inside rAF and yield through `MessageChannel`, because Safari
  lacks `requestIdleCallback` and `scheduler.postTask` [M `e1/results/browser-features-safari.json`:
  Safari 26.5].

### 5.2 Requests: classes, cancellation, stalls

| Class | Contents, in order | In flight |
|---|---|---|
| **now** | missing roots (L0-L1); the current view's desired set with ancestors, coarsest first; a toggled layer's view tiles; the current beat's core and critical items; a Resume, Back or jump target; the predicted resting view of a zoom gesture; a border step once the clock has rested in it for `borderRest` (3.3) | up to 11 while background has queued work, else 12 |
| **next** | the hovered story's core and beat-1 critical set; the rest of the story core; N+1 critical; N+1 desired | ≤ 4, shared with background |
| **background** | L2; the event overview, then event pages (5.3); Explore's border preview chunks, the clock's own first; for each thematic layer, `index.bin` and `meta.json`, then its L0 tiles; label and display fonts; `annual.bin` once climate is first shown (the monthly years are fetched outside the scheduler, two at a time, 3.5); on full, the next border step in the scrub direction | ≥ 1 whenever it has work |

- **Concurrency:** `inFlight`, split as in the table.
- **Fetch:** `fetch(url, {priority, mode: 'cors', credentials: 'omit'})`, with priority `high` for now
  and `low` otherwise. Bodies are read through a stream reader.
- **Byte cache and workers:** the main thread transfers the fetched buffer to a decode worker, which
  returns it with the decoded result; the main thread stores the returned buffer in the byte cache. A
  transferred buffer is detached, so the cache cannot keep the original.
- **Ancestor chains:** a child can be requested once its parent is *requested* (not resident), so a
  whole chain loads in parallel.
- **Motion LOD:** while the camera moves faster than `motionLodRate`, requests are capped at
  desired−2.
- **Cancellation:** queued requests not wanted for `queueDrop` are dropped. Superseded next and
  background requests are aborted unless more than `finishIfReceived` of the body has arrived. A
  generation counter drops decode results nobody wants before they are uploaded.
- **Watchdog:** no bytes for `stallBytes`, or no headers for `stallHeaders`, means abort and retry.
  Retries follow `retryDelays` with jitter; after that the object is degraded for `degradeFor` while
  its ancestor keeps drawing. Milestone 1 has this without the classes: `fetchData`
  (`app/src/data/surfaceLayer.ts`) watches every data fetch, tiles, roots and `bounds.bin` alike.
  It starts `stallBytes` and `stallHeaders` at 10 s: twelve requests share one queue with no fetch
  priority, so on a slow link a healthy request can go seconds without a byte, and aborting it
  throws away what has arrived. A tile that still fails is wanted again after `degradeFor`, rather
  than failing for the session, and a failed request whose tile nobody wants any more gives up
  instead of retrying, so it does not hold a fetch slot the next view needs. Roots that fail bring
  the data plate (owner decision 21). Borders through time use the same `fetchData` with an
  `AbortSignal` and no classes: a step's fetch starts once the clock rests, and a new target aborts
  it (3.3).
- **A 404 on an immutable key** is a release bug: log it, and do not retry. The tile's node keeps
  drawing its ancestors, as it does for a tile that does not decode, since a retry would fetch the
  same bytes.
- **No throughput estimator:** flights gate on readiness, so a sample that reads low during a stall
  degrades nothing.

### 5.3 Events at run time

`app/src/events/` contains the worker, its main-thread `EventClient`, and plain modules for
packing, residency, projection and queries. These modules run in Vitest without a worker. The UI
queues `client.query({t0, t1, view, tier, focalQids?})` and consumes `client.drain(rAFTime)` replies;
`onready` requests a frame. `EventQueryEngine.query(request, now)` is the synchronous counterpart.
Results contain `markers`, `labels`, parent `outlines` and `missingFocal`, with fade states on each
rendered item. `EventView` and `EventClient` TSDoc specify the matrix, CSS pixels and day numbers.
`client.meanwhile(question)` and `client.description(row)` ask the worker's two other questions,
below. `EventClient.create` starts the worker from the entry's inlined copy at each dive, and
`dispose()`, at Explore's `end()`, terminates it with its index and the client's caches. A failed
query, Meanwhile question or description returns an error naming its request and frees its slot;
only a failed start or a worker error ends the worker.

- **Residency:** decode the overview before fetching anything else, so a useful global sample
  arrives first. If the corpus fits the 16/24 MiB index cap (lite/full), keep every page. Otherwise
  pin the overview and `long` when a window is known: broad events must not disappear at an era
  boundary. Keep every bin overlapping the ruler window, plus one bin on either side, and
  prefetch one further bin in the last nonzero scrub direction when it fits. This halo avoids
  fetching anew on each small scrub. Stale pages stay cached until capacity is needed, then leave
  in LRU order. A required set exceeding the cap returns `plan.error` and `complete: false`;
  capacity failure must be explicit rather than silently thinning historical coverage.
- **Query and transport:** the main thread uses the existing fetch watchdog, transfers each
  compressed buffer, and queues arrivals until `drain()`, so asynchronous callbacks do not alter
  frame state. Keep one fetch/decode and one query in flight to bound temporary memory and stale
  work. A query can use current residency while another page awaits inflation. Coalesce requests
  to the newest view and send near `eventQueryHz`, allowing half a frame of slack to avoid losing
  a frame to fractional rAF timestamps. Assign generations on dispatch and deliver every reply
  newer than the last delivered; comparing against unsent requests would starve a continuous
  scrub. A failed file stays failed until explicit `retry()` clears it, avoiding a retry loop.
  A timed retry after `degradeFor` (5.2) remains to be added, including a failed overview.
- **Detail budget:** lite/full target 80/140 markers and 24/40 labels, each with at most two per
  square cell `declutterCellMarks` marks across at the size the look draws them (`cellPx` in the
  query; 64 CSS px where marks are 16 px, 176 where they are 44), so larger marks keep as far
  apart. Resident focal Q numbers bypass time, nesting, cell and count budgets
  because a story names them explicitly; view and horizon culling still apply. Missing focal Q
  numbers are returned so the story can use its compiled place while loading.
- **Nesting:** a parent shows until its projected extent exceeds 150 px, and returns below
  120 px. Measure the largest width/height of a 5 × 5 extent lattice, through the horizon and
  outside the viewport: clipping those samples first can collapse a large parent over a close
  island view. Only split with a visible child available. Missing/out-of-window parents and
  collapsed parents with invisible anchors never suppress a visible child. Expanded ancestors
  return an outline with a context label, keeping the family readable while children replace
  its point. Outlines take no point slots; context labels share the label budget. Clip outline
  geometry independently from its label anchor's `anchorVisible`.
- **Stability:** a newcomer displaces an incumbent at exactly +20 score points; the tie goes to
  the newcomer so the stated margin is sufficient. Other ties use global row order. Fades are
  linear over 300 ms in presentation time, reversing from their current opacity. Exits overlap
  the target budget during those 300 ms so removing an event never makes it pop out; focal events
  are additional. Interpolate fades on every frame between query replies, discard completed exits,
  and keep frames running while fades move. Subsequent queries reproject exiting anchors.
- **References:** story JSON and locks name qids. Each page's sorted typed qid index (3.4) resolves
  them without a per-event JS object or Map; merging resident pages by global row deduplicates
  overlaps without retaining a second copy of the corpus.
- **Descriptions:** markers carry no text, so a plate asks `client.description(row)`. The worker's
  `describe` returns the row's label, its display parent's label when that parent is resident, and
  its `t0`, `t1` and `prec`. Rows asked for between frames go in one message, one message in
  flight. The main thread keeps the last 256 rows answered, least recently used out first, until
  `end()`, so a plate hovered again needs no round trip. A row no resident page holds comes back
  missing and is asked again only after another page loads. A row whose parent no resident page
  holds comes back partial, without the parent's label, and is asked again after the next page
  loads (the overview's children whose parents only `all.wev` holds); its cached answer stands
  until the new one arrives, so a plate does not blink.
- **Explore's time:** the ruler (`app/src/explore/timeRuler.ts`) is one 114 px brass stock with two
  scales, as a slide rule has. The tape on top is linear over the span it shows, from
  `exploreMinSpanDays` to `exploreMaxSpanYears`, always centred on the needle's day, which stays
  within history while the span may run past it (`app/src/time/exploreTime.ts`); the needle and the
  glass over the now window, a tenth of the tape, never move, so a zoom pivots on the needle and
  never moves the date. Under it the overview holds all of history on a logarithmic scale in the
  years before 2000's end plus `overviewWarpYears`, 1 CE at 36% and 1500 at 63%, a lens over the
  tape's days. Every jump (an overview press, a click on the tape, a typed date, Home and End,
  Backspace, the bookmark, a double click) flies for `timeFlightS`, its date moving evenly on the
  overview's scale and its span rising by (distance/span)^0.6 at its middle; one longer than half
  a span leaves a return point, which Backspace toggles. A pull moves the tape 1:1 and a fast
  release coasts (`timeFlickTauS`, at most `timeFlickMaxSpans`), stopping at history's ends with a
  short rubber band; the wheel changes the span about the needle at `timeWheelRate`, a pinch at
  `timePinchRate`, and a sideways swipe travels. With nothing focused the arrow keys move time
  (`app/src/explore/timeKeys.ts`): Left and Right land on the tape's next tick and glide when held
  (`timeHoldGlide`), Up and Down step the span's detents, and the globe keeps + and - and takes
  the arrows from a tab stop of its own. Through a flight the events keep their question and the
  climate its field, each asking for where the flight lands, so nothing is fetched for eras flown
  past. The dive's landing zooms the tape in from its widest to `exploreOpenYears`, so the ruler
  shows it zooms. The tape's engraving is cut into a buffer three spans wide that slides by a
  compositor rotation about the arc's centre, cut again only on a zoom or near its edge. A fixed
  needle, an overview of all of history, typed dates and a span named in words reach any date in
  an action or two, where the walks' ruler, whose plaque rides the playhead, took many presses and
  hid its zoom; the stock is 56 px lower than the walks' ruler.
- **Marks:** Explore (`app/src/explore/exploreEvents.ts`) asks again whenever the now window, the
  view or the focal event has changed, with the view the frame draws (`eventViewOf`: the camera's
  projection, lens offset included, times the globe frame as the camera sees it), and hands the
  marks layer the markers and expanded parents. Each takes its class's glyph and its pace layer's
  family (`app/src/marks/eventSymbols.ts`) and the worker's fade, interpolated every frame; an
  expanded parent is hollow, a mark of its own (`Q…/outline`) beside its solid one so the two
  crossfade as it splits or merges, the farthest reach of its extent the ring a hover draws, and
  it fades out while a mark of another event stands within a mark's width of it on screen, where
  their seals would overlap, the highest-scored parent standing first, so parents sharing a borrowed
  place draw one glyph, while other events at one place stand side by side (section 2, Event marks);
  the layer's `data-explore-marks` counts the events marked in view, each once; an inherited or
  derived place (flags bit0 or bit1) or a date known only to its year (precision 9 or coarser) is
  soft: its seal's outer edge spreads up to a fifth of its radius, so a 14 px seal keeps its shape,
  while its face, bezel and glyph are drawn as a sure mark's, so a war, whose place is nearly always
  borrowed, keeps its family's dark niello. The focal event, the opening until a pin replaces it,
  passes the query's budgets while its dates are on the ruler's tape (`tapeWindow`), at half
  strength while they stand outside the glass's now window, then drops to an ordinary mark; until
  the index holds it, or once the worker has failed, the openings lock draws it. A failed worker (an
  error naming neither a file
  nor a request) logs once and takes the index's marks off, and nothing more is asked of it; a
  window the index cap cannot hold logs its plan's error once, from a result as from a state. The
  marks ease in with the dive and out with the lobby's glows as Explore leaves, and
  `explore.events` counts the index the worker holds. The now window stays within history,
  10,000 BCE through 2000, the years Explore's plaque names (`exploreWindow`,
  `app/src/time/exploreTime.ts`): near either end the ruler's width reaches past them, and the
  index holds later events, the Arab Spring and the Syrian Civil War among them, that would
  otherwise be marked, stay focal or reach Meanwhile. The event client keeps every query and
  Meanwhile question within history too.
- **Labels:** once the dive has landed, a mark the pointer rests on for `hoverQueue` brings a vellum
  plate beside it (`app/src/explore/labels.ts`): the event's name as the index labels it, a trailing
  parenthesis cut, its date as history writes it (`formatHistorical`), and for a child the event it
  is part of, from the worker's description; a hovered hollow parent also draws its extent's ring.
  `marks.hit` picks among the placed discs, and over land along the segment from a mark's sea-level
  place to where the highest ground its height can read would lift it, since its seal lies flat at
  its anchor's height somewhere between; of the marks whose segment reaches the pointer, the one
  nearest the segment's middle, its likeliest place, is picked. A click (a press moving less than
  4 px) pins the plate, adds its source and makes the event focal: "Wikipedia", the English article
  through Wikidata's `Special:GoToLinkedPage`, or "Wikidata", the item's page, which lists its
  articles in other languages, when flags bit5 says it has none in English (3.4), never an article
  guessed from the label; or for an opening its written line and the source that line rests on. A
  click on bare metal, Escape while the pinned plate stands in view, another pin, or the event's
  dates leaving the ruler's tape unpins it (its plate dims while they stand outside the glass), and
  Escape with no pinned plate in view (none pinned, or its mark panned away)
  returns to the lobby. One listbox, hidden from sight, holds the worker's labels for the events
  marked in view behind one tab stop, reached once the dive has landed: its active option shows its
  plate as a hover does, or rings the pinned plate when it is the pinned event's, and while it has
  the focus a small tag at the top of the view names it, so the focus shows though no mark is in
  view; the arrow keys move to the nearest mark that way on screen without panning the view, Enter
  pins, and a live region reads each pinned plate. At most two plates stand, the pinned and the
  hovered, each on the first side of right, left, above and below that stays in view and clear of
  the other, the ruler, Meanwhile, the legend, the page's mark and sound knob, the listbox's tag
  while it shows and the focal ember, keeping its side while it serves within 8 px
  (`platePlacement.ts`); where no side is clear, the hovered plate stands over the pinned one. A
  plate and the ember's keep-out take their mark as the segment `marks.hit` picks along
  (`MarkLayer.span`), so over land in a tilted view a plate stands clear of all the way the relief
  may lift its mark; the arrow keys take each mark halfway along it.
- **Meanwhile panel:** its lists remain outside the globe budget. A story reads its lock: a beat's
  list while the beat shows, and while scrubbing, the month's or the nearest month's it holds
  (3.9). Explore asks the worker. It stands `client.meanwhile({t0, t1, center, view, count,
  exclude, focalQids})` each frame with the now window, the view's center, the query's
  `EventView`, `meanwhileCount`, the Q numbers the globe draws and those of its focal and pinned
  events; the client sends a question once it has stood unchanged for `meanwhileRest`, so the
  clock and view are at rest, in a slot and generation of its own beside the query's, and asks
  again after a page loads. The worker walks the resident rows in score order and returns the
  first `count` that overlap the window and span no longer than it or 92 days (3.9's rule: a
  decade's war does not stand for a month of it), that the globe does not draw, that the screen
  does not show (past the limb or the viewport's edges, by the query's own projection), that have
  a place of their own (neither inherited nor derived, flags bit0 and bit1 in 3.4: 3.9's rule for
  a list no writer reads, since a borrowed place is often a region's middle and Meanwhile flies
  there), that lie at least `meanwhileMinKm` from the view's center and from each other, never a
  focal or pinned event's part-of kin (its ancestors and descendants, as 3.9 keeps a beat's focal
  event's), and never a parent with its child. Each pick carries its description and place, and
  the client keeps the description. At world view the screen shows the near side of the globe, so
  Meanwhile names what happens on the far side. Explore's panel (`app/src/explore/exploreMeanwhile.ts`)
  is the stories' list (`MeanwhileList`) with its own entries: each pick named as its plate names
  it, dated by `formatHistorical` and sourced as its plate is (Wikipedia or Wikidata), set in the
  label family; it stands its question only once the dive has
  landed, keeps an answer's entries until the next, and drops at once an entry whose dates the now
  window has left. Choosing one flies there with a free flight, keeping the view's tilt and
  heading, to 1,500 km wide, and pins it on landing; input during the flight takes the view and
  pins nothing. A keyboard visitor on an entry keeps their place as the list changes, a story's as
  Explore's: on that entry where the new list has it, else on the one now standing where it stood,
  and once Explore's list empties, on the events' listbox.

### 5.4 Uploads per frame

- **Admission is by bytes:** `uploadAnimated` per animated frame, and `uploadIdle` when nothing
  animates.
- **Stopping early:** admission stops after `uploadStopMs` of measured time, or after any single call
  over `uploadSlowCall`, because a timer cannot bound one synchronous driver call.
- **Staging:** a surface slot (369 KiB) may take two frames, height first. A tile becomes drawable only
  when every part is uploaded. On the M5, with nothing drawn between frames, a tile publishes in two
  frames at the median in all three browsers and at both tiers. Slow-call stops push some tiles to
  three: rarely in Chromium, and often in Safari and Firefox, whose 1 ms clocks read any write that
  crosses a tick as slow [M `e2/results/surface-upload-*.json`, with format v1's 359 KiB slot]. v2's
  slot adds 10 KiB of edges; the second frame still carries 195,288 B, under lite's 256 KiB [D].
- **Order:** roots, the current view coarsest first, a toggled layer, N+1 critical, then the rest.
  The border steps' bands and preview cells (3.3) queue behind every tile and run only once no tile
  has a part left, within the same frame's budget.
- **Tuning:** the caps rise only from E1/E2 measurements on the target machines (see the hardware
  note in 8.2).

### 5.5 Pools, residency, eviction

- **Pool recipe (`app/src/gpu/gpuPool.ts`):**
  1. `new DataArrayTexture(null, 264, 264, slots)` (132² for overlays). The constructor takes no
     format or type, so set the channel's `format` and `type` after construction.
     - Set `generateMipmaps = false` and `mipmaps` to real level descriptors,
       `{data, width: size >> l, height: size >> l}` (size 264, or 132 for overlays) with an empty
       `data` array of the channel's type, one per level (three; two for overlays). Three reads only
       their count and allocates that many levels in `texStorage3D`. The descriptors must still be
       real, because `@types/three` types `Texture.mipmaps` and `[{}, {}, {}]` fails `tsc`.
     - Set `magFilter = LinearFilter` and `minFilter = LinearMipmapLinearFilter`. The default
       Nearest magnification returns one texel at lod 0 instead of the mean at a texel corner, where
       mesh vertices sit, which breaks seams.
     - `source.dataReady = false` (no full-array upload), `needsUpdate = true` (otherwise three
       binds its placeholder texture) and `flipY = false` (3D uploads reject it) are all required.
     - Call `renderer.initTexture(pool)` at boot. Filters, wrap, format, type, internal format,
       `generateMipmaps`, `flipY`, unpack alignment, color space and premultiply are fixed from then
       on: a later change is either ignored or reallocates the array and empties every slot.
  2. Uploads go through per-size staging `DataTexture`s (264, 132, 66), each the size of its level,
     that stay unknown to the renderer: never given to a material, a uniform or `initTexture`.
     `copyTextureToTexture(staging, pool, null, (0, 0, slot), 0, mip)`, with `srcLevel` 0, then
     takes its `texSubImage3D` path and does not regenerate mips. The framebuffer path would also
     work, since three enables `EXT_color_buffer_float`, but it adds a GPU copy and framebuffer
     attach calls to every write [S three 0.186.1 `WebGLTextures.js` L296-318, L1168, L1174, L1178;
     `WebGLRenderer.js` L3336, L3460, L3521, L3562, L3605-3607].
  3. The level count relies on `getMipLevels` returning `mipmaps.length` in the pinned three version.
     The pool smoke test (7.3) writes mip 2 of one slot, samples it back with `textureLod`, checks
     the exact GL calls three makes, and asserts `gl.getError() === 0`.
- **Allocation:** every pool, the climate field (and, once they come, the annual arrays), the
  border array (3.3), and the indirection and draw-index textures are allocated at boot. Each is
  touched once behind the poster (a pool's `warm()` step, one draw), because ANGLE may zero-fill
  lazily on first use [E]. None is ever reallocated.
- **Sizes:** surface 160 / 256 slots (lite / full), with the edge profiles in a 257 × 12 RG16F
  array (Nearest, one level, 12,336 B a slot; 378,240 B, 369.4 KiB, per surface slot in all, 3.1).
  Overlay `overlaySlots` to start; E3 counts the peak with every layer on and resizes to the peak
  plus 25%. No array may exceed 256 layers, the ES3 minimum [S]; a peak above that is absorbed by
  the coarser-ancestor rule below, not by a second array (which would cost a sampler).
- **Fixed slots:** L0-L1 (30 tiles) sit at slots 0-29. The shader reads the L1 ancestor's shoreline for
  the broad coastal bevel, whose weight fades in over `bevelFade` once all 24 L1 tiles are resident.
- **Slot safety:** to publish a tile, upload all its parts, write its residency or indirection entry,
  then rebuild the instance buffer. To evict one, remove it from the draw set, rebuild, then quarantine
  the slot for `slotQuarantine` frames. `codeMid` travels in instance data, so it never falls out of
  step with a slot.
- **Surface eviction:** the least recently drawn unprotected tile goes first, and N+1 critical goes
  last.
  - **Protected:** the roots; anything drawn or fading; the parent of every drawn source, plus other
    ancestors within 3 levels; the current beat's critical set.
  - **LOD bias** rises by `lodBiasStep` only when the drawn set cannot fit, and steps back after
    `lodBiasRelax`.
- **Overlay eviction:** disabled layers' tiles go first, then tiles out of view. Every thematic layer's
  L0 tiles (loaded in the background after the lobby) are protected, so a first toggle draws at once, as
  are the current view's tiles of enabled layers. If the pool is still full, the view draws coarser
  overlay ancestors (the indirection's G already carries the level); a layer is never turned off for
  lack of slots.
- **Byte cache** (16 / 32 MiB): the current story's compressed surface and overlay tiles, climate years
  and effect files, in LRU order.
  - **Protected:** the roots, the story core, and the N−1, N and N+1 sets.
  - Back, Resume and context-loss restore decode from it with no network.
  - The HTTP cache is a third level that nothing relies on.
- **Attached geometry:**
  - An R16UI draw-index texture at the deepest shipped level (6 × 128² at L7, 192 KiB) maps each cell to
    the instance drawn there; coarser instances fill every cell they cover. The instance data is
    mirrored into a float texture.
  - `surfaceHeight(dir)` evaluates exactly what the globe draws (source, fade partner, morph, edges), so
    ribbons, medallions, labels and the plume emitter stay on the surface mid-fade.
  - The CPU `heightAt()` uses the 33² grids. It serves event-label anchors, where a few pixels of error
    do not show. Camera clearance comes from the ceiling field (5.7) instead, which does not move as
    tiles land.
- **Debug key check** (debug builds only): a one-row RGBA8 texture holds each slot's tile key, written
  when the tile is published. The fragment shader outputs magenta where a slot's key differs from the
  key the instance expects, and a magenta sphere at 0.98 R shows any hole.

### 5.6 Geometry and seams

- **Instance data (2 × uvec4 of integers, 32 B; `app/src/globe/instances.ts`):**
  - `wanderNode`: the key (face, node level N, x, y) and source level s; the source's slot and codeMid,
    and the up tile's (the source's parent, level s − 1) when a seam flag reads it; 24 seam flags.
  - `wanderPrev`, for rule 6 and the reveals: one previous state (source, up, flags) and a transition
    (kind, start, duration). `lod.ts` gives every instance whose seam state changes in one event the
    same start and duration, so both sides of a seam blend alike.
  - Sub-rects, mips, expected keys and the L1 bevel slot are exact integer functions of these fields
    (the key, the source level and the seam flags), so the shader derives them: float sub-rects are inexact (1/264 is not dyadic), and six vec4 per
    instance would crowd the attribute budget.
- **Seam flags (`app/src/globe/seamFlags.ts`, which `lod.ts` calls):** a point on a node's boundary is
  shared with every drawn node whose closure holds it, found through FACE_EDGES and integer lattice
  coordinates, never float comparisons. Per edge: the node across is one level coarser (cN), and the
  coarsest source on each half of the edge is s − 1 (cS0, cS1; the halves differ only on the coarse side
  of a 2:1 edge whose two finer neighbors have different sources). Per corner: the coarsest source there
  is s − 1 (cS), and the coarsest node is dN (0-2) levels coarser. From its own bits every node sharing a
  point derives the same coarsest node and source for it. A random-cover property test checks that
  against the true groups.
- **Rules:**
  1. **Balance.** `lod.ts` balances twice, across face edges too: nodes that share an edge differ by at
     most one node level, and nodes that touch at an edge or only at a corner differ in source by at most
     one level. It demotes the finer source, or splits the coarser node. A diagonal node may then be two
     levels coarser at a corner, which dN carries, so node levels need no balance at corners.
  2. **Vertex mip:** `m = clamp(7 − log2 G − (coarse − lv), 0, 2)` with G the grid's segments (32 full,
     16 lite): the vertex spacing in source texels, log2, less one. Inside a node, coarse is its level and
     lv its source; at a shared point they are the coarsest node and source of the group, so every node
     sharing the point takes the same m.
  3. **Shared-edge heights:** a shared point on a face edge takes its code and shore byte from the
     group's level-lv tile's profile on that face-edge side at the vertex mip m (row 4m + e of the
     RG16F edge texture), so the faces meeting there read the owner's one value (3.0 item 7). Any
     other shared point, in-face tile boundaries included, samples the level-lv tile's 2D texture at
     its m, which border identity makes the same from every tile that holds it.
  4. **T-junctions:** on the finer side of a 2:1 node edge, odd vertices sit at the midpoint of their two
     even neighbors' final displaced positions and take no height sample. The shader evaluates both
     neighbors through the same code as every other point.
  5. **Diagonal:** every quad of the shared grid (`app/src/globe/tileGrid.ts`: (G + 1)² vertices and 4G
     skirt bottoms) splits along corner (k, l)–(k+1, l+1), counter-clockwise seen from outside.
  6. **Morph start:** a new child's vertex is the barycentric blend of its parent triangle's three
     vertices, each computed with the parent's own source, mip and edge rules. That is why
     `wanderPrev`, with kind 2, carries the parent's source (slot, level, codeMid), its up tile and its
     seam flags in the parent's own frame; the parent's sub-rects follow from its key (face, N − 1,
     x >> 1, y >> 1) and that source level, as for the current state. (Parent heights alone miss the
     parent's chords, by ~1.9 km on a coarse root grid.)
  7. **Land or sea:** the shore channel, sampled at the same source, uv and mip as the height (on a
     face edge, the profile's shore byte), selects the factor. Land displaces by `kLand·max(h, 0)`, so lake beds, depressions such as the Dead Sea and
     coastal dips sit flat at sea level (owner decision 18); sea displaces by `kSea·min(h, 0)` when
     Bathymetry is on, and by 0 otherwise. Turning Relief off animates `kLand` to 0. Depth bands use the
     same sea mask.
  8. **Skirts:** each boundary vertex has a skirt bottom `skirtTexels` of its node's texels below it,
     lowered radially. Shared points are bit-identical, so skirts only cover sub-pixel gaps: a
     T-junction midpoint rounds off the coarse chord by half a float32 step per component.
- **Exactness:** every drawn tile that holds a shared point gives it the same bits, so seams need no
  tolerance. The vertex shader and its CPU mirror (`app/src/globe/vertexMirror.ts`, step for step
  the same) keep every step up to a point's code, shore and direction exact:
  - The group's lv and m, the slot, and whether the point lies on a face edge come from integers
    and seam flags that every node sharing the point derives alike (rules 1-2).
  - The point's corner coordinates in the lv tile, its texel coordinates and its s and t are exact
    dyadics, integers up to 8,192 times powers of two. Powers of two are built from their bits
    (`uintBitsToFloat`), since ES 3.00 has no `ldexp` and `exp2` need not be exact.
  - Geometry reads texels with `texelFetch` and weights them itself, never through hardware
    filtering, which lands a quarter code off at texel corners in Safari and Firefox on the M5
    [M `e2/results/gpu-pool-safari.json`, `gpu-pool-firefox.json`]. Nodes stop at L7, so a point
    lies at most 7 levels under its source, each texel fraction has at most 4 bits (3 on lite) and
    each weight at most 8. Offsets are integers within ±2048, so every weighted code and partial
    sum is a multiple of 2^-8 within ±2048, and the sum plus codeMid a multiple of 2^-8 below
    2^16, at most 24 significant bits: float32 holds every one exactly, in any order and under FMA
    contraction, and shore bytes likewise. A level-8 node would break this. Tiles offset their
    codes by different codeMids, but the weights sum to exactly 1, so every tile reaches the same
    code. A face-edge point reads one profile entry, or at m = 0 deep under its source lerps two
    with a fraction of at most 4 bits, exactly; a reversed edge lerps the same two from the other
    end and gets the same value.
  - Meters take one correctly rounded multiply of an exact bracket (3.1, Codes to meters).
  - Each component of the unnormalized direction is ±tanQ(s), ±tanQ(t) or ±1, since the face frames
    are signed permutations. tanQ(s) = sign(s)·tan(π|s|/4) is odd and exactly ±1 at |s| = 1, where
    a tan of float32 π/4 may land an ulp off 1, so every face writes the same vector at a face edge
    or cube corner. Its tan is Cephes' float32 `tanf` polynomial, which the shader and the mirror
    evaluate alike and which lands within a float32 step of tan at every s a node takes: GLSL
    leaves `tan`'s precision open, and SwiftShader's misses by 6e-5 of the value, which put its
    positions 1.7e-5 R (100 m) off the mirror's in the GPU readback (7.3).
  - The inexact tail (displacement, `normalize`, the radius) then runs on equal inputs, through the
    one call site that also evaluates both T-junction neighbors, and `invariant gl_Position` keeps
    the main and depth programs in step.

  So a GPU's code, shore, land and h equal the mirror's bit for bit at every point, shared or not,
  and its positions lie within 1e-6 R of the mirror's (the readback measures 1.2e-7 R, a float32
  step, on SwiftShader and on Metal). On the mirror, Vitest proves the seams of the fixture's
  scenarios and `npm run verify:bake` those of every same-level pair of the selected bake (7.3); the
  GPU readback proves them on the GPU.
- **Reveals:** on a still camera (no flight or gesture; a slow drift counts as still), new tiles wait
  until every visible desired tile of that level is ready, or `revealHold`, then morph together over
  `revealMorph`. While moving, each tile crossfades on its own over `tileFade`.

### 5.7 LOD, prefetch and readiness

- **`lod.ts` is a pure function** of camera, viewport (CSS px), tier, exaggeration, availability and
  per-node meter bounds (3.8), with frustum and horizon culling. In milestone 1 it is
  `app/src/stream/selectNodes.ts` (`NodeSelector`), promoted from the prototype under its own name.
  - **Refine** while a texel covers more than `refinePx` (1.5 CSS px lite, 0.83 full); **merge** below
    0.7× that. These are the beat model's Low and Medium profiles, so changing them invalidates the
    budgets in section 6 and the pool sizes.
  - Viewports over 1440×900 CSS scale the threshold by √(area ratio), so tile counts stay inside the
    pools.
  - **Camera clearance** (`app/src/globe/clearance.ts`, `viewCamera.ts`): a ceiling field built at boot
    from `bounds.bin` and availability bounds how high the drawn surface can reach near a direction.
    A node with a tile of its own counts the highest bound in its available subtree, since its finer
    tiles draw there at close views and reach higher (a coarse tile's texels average their peaks
    away); a coarser source or the up tile at a seam draws averages of the same ground. A node without
    a tile counts its deepest available ancestor, which draws there. Times `kLand`, nodes enter with
    weights that fade out between one and two cap radii of their boundary, and levels blend by the
    cap's size, so the field is continuous and never changes as tiles land. A view becomes a pose:
    the target sits on the ceiling at the view's center; the camera slides back along its ray until it
    is `cameraClearance` above the ceiling over its footprint, repeating until the ceiling it read
    covers where it ends up; the tilt is capped so the line from the target back to that camera
    clears the ceiling under it by `cameraClearance.lineDeg`, counting curvature; near is half the
    remaining gap and far reaches the displaced horizon. So the camera never sits in the terrain and
    never jumps when tiles land, whatever the exaggeration.
  - **Zoom floor** (owner decision 1): it follows the data. The closest view is `zoomFloorKm`
    (30 km across) over the deepest level the view center has, L7, and doubles for each level
    coarser: 60 km over L6 land and shelf, 240 km over the L4 deep ocean. Closer, magnified texels
    read as soft or molten.
- **Per-beat plan:**
  - **Critical** = the beat's story-core items + surface tiles at desired−1 + the beat's overlay tiles
    + its border step when it lists borders + the decoded card.
  - **Desired** = the desired level.
  - **On landing at N:** the rest of the core, then N+1 critical, then N+1 desired, then background. N−1
    stays compressed in the byte cache.
  - **Layers:** every beat transition (Next, Back, Resume) applies the beat's layer set; toggles made
    during break-out last until then.
- **Zoom prediction:** at the start of a wheel or trackpad gesture, predict the resting view and request
  its chain. If that view is not ready when the gesture ends, inertia eases over the last one or two
  levels.
- **Lobby:**
  1. The poster paints (in milestone 1, the CSS room with the mark; owner decision 21).
  2. The live instrument crossfades in once programs are compiled and L0 is resident.
  3. The globe refines from L0 to L1 to L2.

  Hovering a story plaque for `hoverQueue` queues that story's core and beat-1 critical set at the head
  of next; hovering another plaque cancels it.

  In the shipped app (`app/src/lobby/`) the production entry boots into the lobby on every fresh load,
  and a reload returns to it:
  - **Boot:** the roots (L0-L1) load into their fixed slots while every face the lobby, the walk
    and the Credits panel draw loads for the characters of both stories, their Meanwhile entries
    and the credits (`story/ui/fonts.ts`): a browser fetches a face, and each of its subsets, only
    when some text first needs it, and nothing is fetched from Pages after boot (section 2). The boot waits at most
    3 s for them, so a face that stalls arrives late rather than holding the room. The precompile
    follows, then the first frame. The climate's years, which only the 1816 beats draw, load the
    first time the view settles with the streamer idle, after the tiles in view.
  - **Opening (~4 s):** it starts at that first frame, and the room crossfades into it, its Wander
    mark gliding onto the lobby's at the top left, so one mark stands throughout. L2 streams in
    during the lamp-up, which starts dark, so the room opens within the live-frame budget
    (section 6). The lamp comes up out of the dark room from the first moment, so the poster
    dissolves into it rather than into black; both rings swing into place from nearly edge-on with
    a small overshoot, as pendulums do; and the globe coasts in from a spin of 24° into the lobby's
    turn without stopping or swinging back, as a heavy globe on its bearings does, the gears
    following it. One progress value gives the whole pose (`opening.ts`): the scene's `lamp`
    and ring-swing params and the view's longitude, so the opening needs no program of its own. Any
    press, key or wheel runs the rest of it in 250 ms.
  - **Lobby.** The globe turns slowly, pauses at any input and resumes after 5 s without one.
    Resting the pointer on the light holds the turn for a click. The lens shifts right by half
    the reach of the left column. Wider windows bring the globe closer. Explore the globe leads
    the column with a question about one event in the openings lock (3.4). A light on the turning
    globe names its place and year. Both controls lead to that event. The guided stories follow,
    each with its medallion, title and years. Short windows scroll the column. A release without
    the event index offers the guided stories alone.
    The ambient events merge both locks' glows (3.9), alternating their ranked picks, keeping
    each at least 450 km from those already taken and stopping at 120 across the whole lobby:
    small hazes of pale brass with no core and a slow, shallow breath, additive and unlit, in
    three's built-in points material, compiled in the precompile. They stay faint and apart, so the
    opening's light stands out. There is no hover queue yet; the dive's readiness gate covers
    beat 1. The walk's knurled brass sound knob stands at the top right beside Credits. It and M
    show and change the same remembered mute before any audio context exists; neither unlocks
    sound in the lobby. One mark and one knob stay mounted for the whole visit (`story/ui/chrome.ts`).
  - **Credits:** an engraved link in the lobby, and the card's Credits link in the walk, open the
    PRD's Credits panel in place: the credits page's own sheet (`app/credits.html`, one source for
    both) in the card's brass frame, on the room darkened as if the lamp had turned to the sheet.
    Its attributions open in a tab of their own, so the walk keeps its place. `/credits` stays for
    direct links and new tabs.
  - **Story card and Elsewhere.** Read more opens the full narrative, illustration and its credit.
    Sources remain available at either depth. The brass knob folds the card to its date and title.
    A folded card's reach counts as zero for the lens shift. The fold holds across beats and stories
    in `localStorage` (`wander.fold.card`), or for the visit where storage refuses. Under
    `prefers-reduced-motion` a fold and its lens shift are instant. Elsewhere starts closed. Choosing
    one of its entries closes it, flies there and, in a story, dates and marks the visit and gives
    its source. Resume returns to the original beat. A dated cue on Tambora's ruler links the
    eruption to New England, with a return cue for visitors who follow it.
  - **Return.** WANDER at the top left and Escape bring the lobby back from a beat, a break-out or
    an unfinished dive. An open disclosure or Credits panel takes Escape first. The ruler lowers
    and the story's effects fade as the ambient glows return. A story returns to the previous
    lobby pose. Leaving Explore frames the next invitation if it has changed. Both use the walk's
    van Wijk-Nuij path and easing, with the plaques and Credits returning at landing.
    The turn resumes after the usual five seconds without input. The knob moves back beside
    Credits in one motion. The flight whirs while the cues and volcanic bed fade to museum room
    tone, which plays on in the lobby; at the landing the sound engine forgets the noise no sound
    plays, keeping the room tone's (after a Tambora walk, its bed's five loops, 9.2 of about
    25 MiB). The next plaque choice starts its story paused on beat 1, with a fresh director,
    cards, ruler and Meanwhile. Focus returns to the plaque last chosen. The lobby's DOM and
    glows, sound controller, compiled effects and loaded climate and borders are reused. The bed
    is reused for the same voice; choosing another story, or Explore, whose voice is the
    museum's, crossfades beds at its landing. Magellan's bed is its own: the room tone, with open
    water under the hull, creaking timbers and air in the rigging. The story's
    keys stop at takeoff; the departing director, card images and callbacks, ruler listener and UI
    are released at the landing, and the surface's story layers and callouts clear.
    A dev walk (`prototype.html?story=tambora|magellan`) starts on that story's beat 1 and returns
    to the lobby with both plaques at its initial world view; every subsequent return goes to
    the view left at the plaque choice.
  - Deep links (the Continue plate) and reduced motion wait for milestone 5 or later.
- **Dive (~3 s):**

  | Time | On screen | Loading |
  |---|---|---|
  | 0 s (click) | rings swing open; unlock sound | the AudioContext resumes in the click handler; beat-1 core and critical move to now |
  | 0.4-2.6 s | flight into beat 1; the ruler slides to the story date | beat-1 core, critical, then desired |
  | 2.2-3.0 s | the title plate engraves in once `document.fonts.load()` resolves (fallback after `titleFontWait`); the text card slides in | beat 2 enters next |

  The dive is the walk's own flight into the chosen story's beat 1 (`createWalk` with `arrive: 'fly'`),
  through its readiness gate, from wherever the visitor left the lobby's view. Both entries read
  `story/catalog.ts`: the stories' bundled text and locks joined once, with no image or route data
  in the bundle. Boot keeps a prepared effects set per story and compiles with only that story's
  lights present; only the chosen set draws on the shared globe, and the return clears it.
  Magellan's route draws the fleet's dated trace and its ship (`story/effects/route.ts`,
  `ship.ts`; the voyages below), and its other effects, cameras, images, Meanwhile and 1519–1522
  ruler follow its beats. The walk starts in
  the click that chose the plaque, and the page's sound controller creates and resumes the
  AudioContext in that click's handler (`walk/boot.ts`), once the walk has been built successfully,
  with the remembered mute already applied. The whir carries the flight, and the bed's noise builds
  between its frames; the bed and beat 1's cues come in at the landing. The plaques slide away, the
  turn stops, the glows go as
  the story's ember and pulses come up, the time ruler rises from below the page during the flight
  with its plate on beat 1's date as the card gives it, the lens eases from the column's shift to
  the card's, and the card and Meanwhile come in at the landing. The mark stays in place; the same
  sound knob stays visible, sliding from beside Credits to its place over Meanwhile in 0.8 s.
  The rings do not swing open; the camera passes through them as on any flight.

- **Ready for landing at beat N:** N's core items (preview, effect datasets, climate years) are
  resident and prepared, N's critical surface and overlay tiles are uploaded, its border step is in
  a slot when it lists borders, and the 1024w card is decoded with `img.decode()` (or its preview
  stands in). The walk's `ready()` (`story/contract.ts`) checks tiles and, where the release names
  the border steps, the beat's border step (`WalkEffects.ready`, 3.3); the page's own readiness,
  which scripts and tests wait on, counts the step too, so a border beat settles only once its step
  is drawn.
- **Flights:** a van Wijk-Nuij path lasting `flightDuration`, with ρ = 1.42.
  - **Voyages:** between adjacent beats that show the same loaded route, the path follows the
    fleet. It lifts from the departing view to a north-up view centered on the ship, which the lens
    shift keeps clear of the card, holds the ship there as it sails the leg, and settles onto the
    destination's view; each end blends over `voyageBlend` of the path. Progress mixes sailed
    distance with elapsed days (`voyageDistanceWeight`), so a stay in port passes quickly without
    stalling the ship, and the path gives the director the day at each point, so the ruler, the
    trace and the ship move together, forward or back. The view's width and the flight's duration
    grow with the leg's sailed distance (`voyageWidth`, `voyageDuration`). A jump across beats, the
    lobby's dive, a resume from break-out, a free flight and a route still loading keep the direct
    path. The ship is a brass chart nao above the inlay's ember light: upright, facing its course,
    hidden at the horizon as the callouts are, and fading with its route.
  - **Gate:** at `gateAt` of the flight, if N is not ready, a critically damped time-warp eases toward
    zero and holds just above the target for at most `holdMax`. The camera then lands on ancestors, and
    refinement continues in place. A missing core item shows its fallback (the preview, or a caption
    plate) and fades in when it arrives.
  - **Retargets** blend over `retargetBlend`; rapid presses coalesce to the latest target, and the text
    card follows the target at once.
  - **During a flight** the ruler sweeps the date and borders dissolve if the step changes. N's
    effects fade out at takeoff, and N+1's fade in from `gateAt` or whenever `prepare` completes. The
    whir runs through every flight, to a beat or to a Meanwhile entry, its pace following the
    camera's speed along the path (its van Wijk-Nuij length per second, which counts zooming as
    well as panning).
  - **Reduced motion:** a shutter dissolve of `rmDissolve`, holding up to `rmHoldMax`.
- **Break-out:** dragging, zooming or scrubbing away from the beat pauses the story and shows a Resume
  plaque. The same streamer serves the free view. Resume and Back are ordinary beat transitions.

### 5.8 Frame loop, shaders, quality

- **Frame loop:** `frameloop="always"` runs only while something animates: a flight, gesture, drift,
  time-dependent effect, or the instrument's motion. Otherwise it is `"demand"`, and every stream
  completion calls `invalidate()`. The delta is clamped after idle or a hidden tab.
- **Lobby precompile,** behind the poster:
  - **Render target:** compile with the composer's input target bound, because three 0.186.1 keys programs
    on the bound target's tone mapping and color space [S `WebGLPrograms.js`].
  - **Scene state:** include the real lights and shadows, an off-screen label, the depth pass, and every
    effect program for the tier.
  - **API:** use `compileAsync` where `KHR_parallel_shader_compile` exists. Firefox on macOS lacks it
    [M `e1/results/browser-features-firefox.json`: Firefox 156; the pre-launch rerun checks
    Windows], so there one material compiles per frame.
- **Fragment samplers:** the full surface uses 15. Height and shore, the sea-name atlas,
  climate, borders, route geometry and state, the environment, three's DFG table and the lamp's
  shadow take ten. Explore's marks and the state names take one each. The physical overlays
  share a pool and an indirection table, and dated land use takes one field. The vertex stage
  also reads the edge table, bringing the program to 16 texture units. `e2e/marks.spec.ts`
  checks both counts. The static route texture holds a pair of floats per cell (offset and
  count), four RGBA texels per arc, then a float per arc reference. Only the small state
  texture changes with time.
- **Marks:** Explore's marks are part of the surface program (section 2, Event marks), so they add
  no program to compile, and read the height pool the look already samples for each seal's
  anchor; `lookMarksOn` false skips them, and where the release names no event index (and the
  page does not start in Explore) the program and the sea-name atlas are exactly the look's
  alone.
- **Anti-aliasing:** the canvas is created with `antialias: false`, and the composer runs SMAA (FXAA on
  lite if E1 shows SMAA costs too much). MSAA 4× on the composer input is used only on full, and only if
  E1 shows headroom (~+60 MiB at 1440×900).
- **Tiers:** two, lite and full. The renderer string gives a first guess (Apple or discrete NVIDIA/AMD →
  full; Intel, AMD integrated or unknown → lite). After the precompile, the lobby renders `probeFrames`
  animated frames at render scale 1.0 and switches full → lite if timer-query GPU p90 exceeds
  `probeGpuMs` (or, without timer queries, if more than `probeMissFrac` of vsyncs are missed); lite's
  programs then compile before Enter goes live. The tier is fixed once a story or explore starts.
- **Runtime knobs never compile:** render scale (starts at 1.0; `renderScale` range per tier, changed
  only when no flight or gesture runs, never past the GPU cap), plume count, shadow refresh, and LOD
  bias +0.25 at the next beat. The plume starts at `plumeParticles` and rises only if E1 shows
  headroom. The governor steps per `governor`; a fixed Energy Saver frame cap is not a miss.

### 5.9 Failures, slow networks, hidden tabs

- **Slow network:** there is no mode switch. Ancestors draw, flights hold for at most `holdMax`, and
  refinement continues in place.
- **Other failures:** a failed image shows its caption plate, a failed effect `prepare` is skipped with
  a log line, failed audio leaves silence, and a label whose troika sync has not resolved within
  `labelSyncTimeout` is logged and skipped.
- **Unusable renderer:** no WebGL2, or `failIfMajorPerformanceCaveat` failing, sends the visitor to the
  article pages. A missing WebGL 2 context or a shader link failure opens the illustrated story
  index, or the chosen story if there is one. The major-performance-caveat check and its
  `?gl=software` override remain part of the quality-tier work.
- **Context loss:** call `preventDefault`, then show the instrument backdrop with the story text still
  readable. On `webglcontextrestored`, re-run the boot GPU init (pools, programs, roots and the current
  view) from the byte cache, which keeps audio, story, camera, time and layers. With no restore within
  `restoreTimeout`, reload to the URL state. Milestone 1, which has no byte cache, reloads once
  instead, and a second loss within five minutes brings the story's card (owner decision 21).
- **Tab hidden:** ramp the master to 0 over `hideRamp`, then suspend the AudioContext. One ramp
  after the mix is simpler than ducking each bus, and nothing is heard of a hidden tab either way.
  Pause the story clock and stop decoding and uploading; fetches continue into the bounded byte cache.
- **Tab visible:** resume the AudioContext and fade the master in over `showFade`, a clamped delta,
  and the queue resumes.
- **URL state:** `history.replaceState` writes `?s=<story>&b=<beat>&t=<date>&c=<lon,lat,km>&l=<layer
  bits>` on every beat and whenever the camera or ruler settles. A load with `?s&b` lands on the
  Continue plate (one click unlocks audio), which also covers Chrome Memory Saver discards [S].
- **Stale chunks:** a `vite:preloadError` handler reloads to the URL state. It covers dev and lab chunks
  only, since the visitor path has none.

---

## 6. Budgets

Rows marked "reported" are not gates. E3 records each beat's fetched bytes; the story walks that
will print beats and stories above these lines in `npm run e2e:gpu` come with the per-beat plans
(7.3, 8.1). The full tier's entry and transfer rows take milestone 1's live measurements: the room
opens within the PRD's 3 s at cold 25 Mbps / 50 ms, and every beat lands whole at 5 Mbps / 150 ms
while refinement arrives [M `e3/results/live-2026-09-28.json`].

| Budget | Number | Basis |
|---|---|---|
| **Before the first live frame** | **2.20 MB** [M `e3/results/live-2026-09-28.json`]. The requirement stays a live frame < 3 s at cold 25 Mbps / 50 ms (owner decision 5). | The room waits for L0-L1 and the page's fonts: 0.515 MB from Pages and 1.684 MB from the data host arrive before it opens. Where the release names its event index, the fonts include Explore's label family, Source Serif 4 400 and 600 in Latin and Latin Extended (`story/ui/fonts.ts`): four woff2 files, 78 KB, the same the reading face already fetches for the page's own text, so they add no bytes. Keep the entry's ≤ 500 KB br and the worker modules' ≤ 40 KB allowances for growth; the instrument and environment are procedural. |
| **First paint / first live frame** | **0.19 s / 1.24 s** cold at 25/50; live frame **< 3 s** required | Medians of three cold live loads [M `e3/results/live-2026-09-28.json`]. The CSS room covers pool allocation, compiles and L0-L1. At 5/150 the medians are 0.47 s / 4.51 s; that connection's requirement is whole beat landings. |
| **Lobby settle** (background) | later layers ≤ 3 MB [E], alongside surface refinement | L0-L1 are already in the first-frame row. Milestone 1 starts L2 during the lamp-up. The later layers' allowance covers the event overview 142 KB [M `e5/results/runtime-2026-09-29.json`], thematic indexes, metas and L0 tiles ~0.15 MB [E], label fonts ≤ 160 KB and the lobby's preload of the walk's first border step (≤ 1.2 MB); Explore's 1.9 MB of preview chunks and 0.53 MB of state names' chunks arrive after its dive (3.3). |
| **Story core** | ≤ 3 MiB, reported | previews ~15 KB × beats; climate years ~110 KB each per variable; spread fields as built (0.1-0.4 MB each); routes ≤ 100 KB; the border steps its beats draw (0.92-0.93 MB each around 1815 [M global bake]); audio samples ≤ `audioEncodedMax`. Tambora ≈ 1.3 MB [D] before its three border steps (2.8 MB together), which put it over the line. |
| **Critical set per beat** | planning line: (median flight 1.7 s + `holdMax`) × the floor bandwidth, 2.0 MB at 5 Mbps (owner decision 5) | For the per-beat plans deferred in 8.1: model, full, median 0.8 / p90 1.9 / max 2.2 MB; lite: 0.32 / 0.8 / 0.98 [model, planning tile sizes], +30% on mountains. At the floor, beats above it land on ancestors, as milestone 1's queue already does. |
| **New bytes per beat** | reported above **10 MiB** | Beats 1, 2, 6 and 7 fetch 8.3-9.5 MiB each on the full tier [M `e3/results/live-2026-09-28.json`]. Round the measured maximum up to a whole MiB to flag growth in later walks. Every beat lands whole at 5/150, so this line reports refinement traffic without holding navigation. |
| **Per story** | reported above **48 MiB** (full) / 18 MiB (lite, model) | Tambora fetches 47.8 MiB across its eight beats, rounded up to a whole MiB for the full tier's reporting line [M `e3/results/live-2026-09-28.json`]. The lite tier is unmeasured; its planning allowance remains: model tiles 7.5-11.3 MB ×1.3 for mountains, images ~1.2 MB, audio ≤ 0.32 MiB, overlays and effects 0.5-2 MB, about 18.2 MB at the upper estimates [D]. |
| **Reading pace** | navigation stays on ancestors while refinement arrives | The measured 9.5 MiB maximum needs about 16 s at 5 Mbps before round trips, so a 15 s read need not hide all refinement [D from `e3/results/live-2026-09-28.json`]. Next-beat prefetch remains deferred (8.1); its later plan must account for that transfer time. |
| **GPU** | full ≤ **320 MiB**, lite ≤ **192 MiB** | full at render scale 1.0: surface 92 (256 slots of 369.4 KiB) + overlay 21 + borders 28 (two step slots and the preview ring, 3.3) + climate 12 + effects ≤ 8 + noise/LUT/indirection/draw-index ~2 + labels ~5 (the sea-name atlas with the marks' and state names' glyphs, and the names' table) + instrument/env ~30 + framebuffers ~35 (HDR input + depth, bloom, SMAA, output; no MSAA) + shadow 16 ≈ **248**. MSAA 4× would add ~60. Each +0.25 render scale adds ~10-30 MiB of framebuffers, and the governor never passes the cap. lite at 1.25: surface 58 (160 slots) + 13 + borders 16 (one slot and the ring) + 12 + 6 + 2 + 4 + 20 + framebuffers ~40 + shadow 4 ≈ **175**. Iris Xe shares system RAM. The spike used 240-280 MiB with no streaming [M]. |
| **CPU** (all threads, incl. audio and decoded images) | full ≤ **288 MiB**, lite ≤ **192 MiB**; main JS heap ≤ 140 MB | main: three/app 60-80 [E] + byte cache 16/32 + grids 1.1 + staging ≤ 4 + borders, in a walk ≤ 2 while a step loads and 0 once it is uploaded, in Explore ≤ 6 loading and ≤ 4 settled, its preview chunks held compressed (3.3); the state names, decoded chunks and their table, 1.3 in Explore and ≤ 0.7 in a walk, and 0 in the lobby (3.3, Names); event worker: resident index ≤ 16/24 MiB (paged, 5.3) + ~8 working; decode workers 2 × ≤ 16; decoded audio ≤ `audioDecodedMax`; decoded cards ~13. Totals at the upper estimates ≈ 180 (lite) and 200 (full) [D]. E5 records the decoded MiB. The spike measured 451-459 MB [M]. The full line is 288 MiB, room for the layers still to come, and no walk may leave memory behind, so the number of walks never raises it (owner decision 43). With the border steps live, ten walks hold the renderer at 235-259 MiB on the live site, and at 216-231 MiB on a local production build, 225-229 before the ruler's labels took quarter-degree turns (8.2); after each return the lobby holds the same nodes and account [M `e3/results/live-2026-10-01-borders.json`, `e3/results/local-2026-10-01-leak-before.json`, `e3/results/local-2026-10-01-leak-after.json`]; about 25 MiB of a walk's is cached audio noise, past `audioDecodedMax` [M `e3/results/live-2026-09-28-trims.json`, `e3/results/local-2026-09-28-cpu-after.json`]. Once a return lands, the lobby keeps only the noise of the room tone playing on in it, 9.2 MiB after a Tambora walk, so Explore opens from a lobby a walk has visited without the rest. |
| **Frame time** | gates: p95 ≤ **22.2 ms** presented at 1440×900 on the target machines (full and lite tiers; see the hardware note in 8.2), all layers on; no rAF gap over 2× the refresh interval during flights; no task over 50 ms while animating | Tasks over 8 ms are investigated. Allocation guesses, not gates: main thread scene and walk ≤ 2 ms, lod + scheduler + instances ≤ 1, uploads ~1, event-label placement ≤ 0.5, UI ≤ 1.5; GPU [E] globe with overlays and climate ≤ 8 (borders ≤ 0.3 ms of it mid-dissolve, which Explore's borders miss at 0.35-1.41 ms, open for the owner, 3.3), instrument ≤ 3, effects ≤ 2, post ≤ 3, uploads ~1. CPU and GPU overlap, so the presented frame is the measure. |
| **Scrubbing** | uniforms + a worker query at ≤ `eventQueryHz` | at most one climate year inflated and one 72 KiB climate field uploaded per frame; border previews dissolve over `borderScrubFade` from Explore's resident chunks with no fetch, and a step streams in only once the clock rests (3.3) |

---

## 7. Build pipeline

### 7.1 Stages, in order

`uv run prebuild [--profile global|region|fixture] [--jobs N] [stage …]` runs the named stages, or,
when none is named, every prebuild stage from `fetch` to `minerals` in the order below except
`wikidata`, `excerpts`, `openings`, `media` and `meanwhile`, which run only when named: `wikidata`,
`excerpts` and `openings` because they rewrite committed files, and `media` and `meanwhile` because
each builds one story, named with `--story <id>`. A bare run builds the global profile (owner
decision 17). Each profile has its own output root: `build/out/` for global, `build/region/` for the
milestone-1 bake (8.1) and `build/fixture/` for the fixture (7.3); `publish-data` takes the same
`--profile` (4.3). The fixture profile skips `fetch`, `wikidata` and `excerpts`, so it needs no raw
data. It runs `events`, `modera`, `borders` and `names` on committed excerpts (7.3); `borders`
bakes two steps there, and `names` names them. The region profile bakes no borders or names.
`meanwhile` stays disabled until
a fixture story has its own lock, so the fixture cannot rewrite Tambora's global-build lock, and
`openings` never runs there, since it checks its list against the whole index. `--jobs` defaults to
min(8, CPUs), with spawn-context worker processes. `media` also takes `--offline`.

| Stage | Input → output | Expected runtime | Where |
|---|---|---|---|
| `fetch` | `pipeline/sources.toml` (owner decisions 10 and 11): per source, keyed by its raw-data manifest id, the manifest's fields plus a version or commit, and per file its `path`, `bytes`, `sha256` and `source_url` (a file without one is verify-only: checked, never downloaded); an `unzipped` table pins the GEBCO `.nc` beside its zip. It holds GEBCO_2026 (zip, `.nc` and PDFs), NE 10m land, minor islands, lakes and rivers from the NE 5.1.2 release path, ModE-RA's temp2 ensemble mean and spread with the project readme from NOAA's paleo archive, Cliopatria v0.2.0's polities for the borders through time, the Wikidata events export (verify-only, pinned by `wikidata`), and the open-world layers' sources ahead of their stages (Reba, Reitsma and Seto's historical cities, HYDE 3.2.1's baseline population and land-use grids from DANS, RESOLVE Ecoregions 2017, and the USGS petroleum provinces and critical minerals), and the instrument's and the room's series (NOAA NCEI's Antarctic CO2 composite and Law Dome record, NOAA GML's Mauna Loa monthly and annual CO2, Our World in Data's long-run population and the Maddison Project Database 2023; GML and OWID rewrite their files in place, so those pins are renewed when a fresh download no longer matches); later issues add the inputs their stages read → downloads what is missing into `$WANDER_DATA/sources/<id>/`, unzips GEBCO beside its zip, and verifies every sha256 | minutes (network) | local |
| `wikidata` | `pipeline/queries/events.rq` once per class of `pipeline/config/event-classes.yaml`, against QLever's public Wikidata endpoint, one request at a time with a 5 s pause, waiting 1, 3 and 10 min on a 429, a 5xx or a dropped connection → `events.tsv.gz` and `export.json` in `$WANDER_DATA/sources/wikidata-events-<date>/`, pinned verify-only in `sources.toml` once the last export's pin is deleted (3.4) | 6.5-17 min for 39 classes and 94K rows (2.3 MB), as busy as the endpoint is [M] | local |
| `excerpts` | verified sources → ≤ 3 MB committed excerpts, Cliopatria's rows for the fixture's border steps among them (7.3) | minutes | local |
| `coverage` | GEBCO + NE land and minor islands (owner decision 12) + `pipeline/config/l7.yaml` (`[{name, lon, lat, radiusKm: {L: km}}]`), plus `regions-milestone1.yaml` in the same form (region profile, owner decision 16) or `fixture.yaml` (fixture profile, 7.3) → the 1', 4' and 16' overviews (cached in `build/cache/gebco/<sha16>/`, the first 16 hex characters of the `.nc`'s sha256 pinned in `sources.toml`), L5-L7 availability, qLand and c200 per level, tile counts | 36 s with 8 workers when it builds the overviews, 30 s once they are cached (region profile) [M `work/surface-bake/region-bake.json`] | local |
| `surface` | GEBCO_2026.nc (`elevation` int16 43200×86400; 7,466,018,396 B, unzips in 36 s [M]) + NE → `.wst` + `bounds.bin` | 95 s for the region profile's 2,649 tiles with 8 workers in format v2 [M `work/surface-bake/region-bake-v2.json`]; at that rate the global profile's ~15.5K tiles take ~9 min [D] | local |
| `borders` | Cliopatria v0.2.0's polities + `pipeline/config/borders/` (`hierarchy.yaml`, `rules.yaml`, the era correction files and `acknowledged.yaml`) + NE land and lakes → a WBF2 field per step (`fd/borders/s/`), WBP2 preview chunks (`fd/borders/p/`), `polities.json` (`fd/borders/m/`) and the CC BY notice (`lic/`), skipping steps whose inputs are unchanged (`build/cache/borders/`), the review queue and the lakes and land `verify:bake` reads (3.3, 7.2). The global profile bakes every step, the fixture two from its excerpt, and the region profile none | about 22 CPU-seconds a step: about 41 min for all 529 with 8 workers on the M5 when every key changes, after 6 min selecting every step for the carry-through, 9 s when none changed; 38 s for the fixture's two steps with 8 workers [M] | local |
| `names` | the borders record and cache (each step's Plain and carried land) + NE land + `pipeline/config/names.yaml` + the faces' WOFF files in `app/node_modules/@fontsource/` → the state names' chunks (`fd/names/`), each name fitted on its pieces, short and full, at its levels, its placements kept in `build/cache/names/`; fails on a character a name's face lacks (3.3, Names). The global and fixture profiles name every step they bake, the region profile none | 5.2 min for all 523 steps with 8 workers when nothing is cached (24 CPU-minutes), 53 s when everything is; 11 s for the fixture's two steps [M] | local |
| `thematic` | RESOLVE, USGS petroleum, the 42 ranges → `.wot` + index + meta | RESOLVE `make_valid` 36 s + `coverage_simplify` 14 s [M]; rasterize + EDT ~2-5 min per layer [E] | local |
| `settlement` | HYDE 3.2.1 baseline and Reba, Reitsma and Seto’s city tables → 75 dated fields (3.1 MB) and 1,744 city sites (231 KB), section 3.2 | dominated by unpacking the global HYDE grids | local |
| `labels` | The first regional range labels use the anchors in the mountains’ metadata and the walk’s display face. The planned lettered labels use `lb/*.json` and a fontTools `.woff` subset. State names come from `names`. | seconds | local |
| `events` | the pinned export + `event-classes.yaml` + `events-curated.yaml` → the scored table `ev/events.tsv.gz` for Meanwhile and lobby picks (3.4), with all accepted rows | 1 s for 29,649 events [M] | local |
| `openings` | `explore/openings.yaml` + `ev/events.tsv.gz` in the profile's output root → the committed `explore/openings.lock.json` (3.4); it stops, naming `events`, when the events record's `inputs` differ from the current export and configs | under 1 s [M] | local |
| `event-files` | that table and its pinned local export + the event, era and region configs + `explore/openings.lock.json`, whose openings join the overview → versioned overview and all-events `.wev`, or era pages above the thresholds, with percentile scores and display parents (3.4); runs for the fixture too | about 1 s for 30,070 rows [M] | local |
| `modera` | the ensemble mean and spread NetCDFs (520 MB each, `temp2` float32 7,056×96×192), read with netCDF4 a year at a time → 1,176 year files + `annual.bin` (3.5); reports the largest step per variable | 48 s [M] | local |
| `fx`, `minerals` | story GeoJSON, USGS points | seconds | local |
| `media --story <id>` | Commons originals by title, the revision with the pinned sha1 (cached in `build/cache/commons/`), crop, JPEG 1024w and 256w at quality 85, never wider than the crop (AVIF waits until JPEG's weight shows a need); later, mono AAC with loop points and focal resolution against the current events build → `img/` and `aud/` in the profile's output root + the committed lock (3.9). An image's `<sha16>` is the first 16 hex characters of `lines_sha` over its files' sha256, keyed `1024.jpg` and `256.jpg`, so a key names its bytes; a key already written is kept only when its bytes match. `--offline` reads the committed test image and its metadata in `pipeline/tests/data/media/` instead. | 7 s for Tambora's 8 images, downloading their 76 MB of originals; 2.5 s once cached [M] | local |
| `meanwhile --story <id>` | the story's beats + `ev/events.tsv.gz` in the profile's output root + `stories/<id>/meanwhile.yaml` + the `contested` events of `events-curated.yaml` → the lock's `meanwhile` (each beat's three entries and each month's of the story's years) and `glows` (3.9); it stops, naming `events`, when the events record's `inputs` differ from the current export and configs | 1 s [M] | local |
| `npm run poster` | Deferred past milestone 1, whose poster is the CSS room (owner decision 21). Playwright renders the lobby at 1440×900 → `app/src/generated/poster.avif` (≤ 40 KB), committed and inlined by a Vite plugin. The lobby camera frames the instrument to the viewport height, and the poster uses `object-fit: cover` with the same center. | seconds | local |
| `npm run publish-data` | stage records → `release.json`; uploads (4.3) | minutes | local |
| `npm run stories` | `story.md` + lock + `release.json` → bundled JSON + article pages | seconds | CI and dev |

- **`npm run stories` fails** with "run `uv run prebuild media --story <id>`" when the Markdown
  references something the lock lacks, or when `lock.eventsVer` differs from `release.events.ver`. It
  warns when a beat has `viewKm < l7WarnViewKm` with no L7 region covering its target, when a
  flight would exceed 4.5 s, and on an image under 1024 px or without a license.
- **Sources:** stages check only the byte size of each source they read, which catches a missing or
  truncated file; `fetch` alone computes sha256, because hashing the 7.47 GB `.nc` again in every
  stage would only repeat the check `fetch` makes. GEBCO is credited with the citation its
  documentation gives.
- **Availability** (`coverage`): L0-L4 everywhere; L5-L6 on land or shelf, and for the region
  profile only inside its regions; L7 inside `l7.yaml` regions, also on land or shelf. The fixture
  profile takes the tiles `fixture.yaml` lists. Availability is built top down, so L6 and L7 need
  their parent, and asserted closed upward. A tile is in a region when one of its 33² mesh corners
  lies within the region's radius for that level, or the region's center lies in the tile.
- **Python stack:** the surface core runs on Python 3.14.6 with numpy, netCDF4, PyYAML, shapely,
  pyogrio and scipy, pinned exactly in `uv.lock` (owner decision 14). `modera` reads its NetCDFs with
  netCDF4 too, so xarray is not needed; each later stage pins what it adds, such as fontTools for
  `labels`.
- **Incremental builds:** each stage is deterministic: sorted iteration, gzip level 9 with mtime 0,
  and libraries pinned in `uv.lock`. A layer's version is a hash of its output bytes (`<ver8>`,
  section 3), so an unchanged layer reproduces its version and uploads nothing. A story text edit
  needs only CI.

### 7.2 Stage records

Every stage writes its profile's output root in the exact R2 key layout, plus a record at
`build/stages/<profile>/<stage>.json`, outside the tree `publish-data` uploads, so records never
become R2 keys. `fetch`, `wikidata`, `excerpts`, `openings`, `media` and `meanwhile` write no
record: `wikidata` pins its export in `sources.toml`, `openings` and `meanwhile` write their
locks, and `media` lists what it wrote in the committed lock (3.9), which `npm run stories` reads,
and the release's `media` section lists every key the locks name (3.8).

| Stage | Record |
|---|---|
| coverage | `{qLand[L], c200[L], counts[L], avail, inputs}` |
| surface | `{ver, maxLevel, avail, bounds, inputs}` |
| borders | `{steps, beats, unacknowledged, unclassified, owed, inputs}`: `steps` is 3.8's `borderSteps` section as is; `beats` gives the step each story's border beats draw, `{story: {beat: year}}`; `unacknowledged` lists the overlap pairs no `overlap` correction names, each with the steps it needs one in, `unclassified` the composites and vassalage relations `hierarchy.yaml` does not class, and `owed` the stateless holes and gaps no correction gives a verdict, `{holes: [{at, km2, years, states, lake, id, acknowledged?}], gaps: [{at, km2, years, id, acknowledged?}], lapsed}`, each place's `acknowledged` the `{verdict, decided, why}` of its entry in `acknowledged.yaml`, and `lapsed` the ids that file lists that the steps no longer owe, which `verify:bake` fails on; `publish-data` refuses the pairs, the unclassified entries and the owed places not acknowledged (3.3); `inputs` holds the code tree hash and the sha256 of the Cliopatria file read, which `verify:bake` checks. The global and fixture profiles write the record. Beside it go the review queue, `borders-review.json`: the steps that fail and the corrections that leave a step unchanged, the unclassified entries, the members whose `MemberOf` names no valid composite, the overlap pairs, the names that vanish and return, and each step's leaves, leftovers, pockets given with their rule (a hole filled as the land of the state around it names that state), the land carried through (each piece of 1,000 km² or more with its polity and the steps on either side of its run, the rest counted), enclosed pieces kept with the outer units around them, and corrections applied, with the record's `owed`; and what `verify:bake` checks the steps against, face after face at their texels: `borders-lakes.bin`, the signed distance to the drawn lakes' shores as R stores it, and `borders-land.bin`, a byte per texel, 1 on land less lakes. `uv run python -m prebuild.cliopatria` writes the queue alone, selecting every step and then again the 198 the carry-through reaches, without baking, in about 9 minutes with 8 workers [M] |
| names | `{names, unnamed, longNames, inputs}`: `names` is 3.8's `names` section as is; `unnamed` lists each polity a step draws but names nowhere, `{polity, reason, years}`, its reason no land on Natural Earth's coasts or no fit for any of its names, and its years the runs of steps it is so in; `longNames` lists each name still over `longName` (30) characters after the short-name rule, `{name, full, length, years}`, for the owner; `inputs` holds the hash every placement's key joins, of the stage's code, rules and faces, and the `borderSteps` section's `ver` the names were placed on. The global and fixture profiles write the record |
| thematic | `{layer: {ver, maxLevel}}` |
| labels | `{labels, font}` |
| events | `{key, export, exported, rows, bytes, decoded, classes, inputs}`: the build-only table's key, export id/timestamp, row count, stored and decoded TSV bytes, rows per class, and export id plus config sha256s for freshness checks |
| event-files | `{ver, overview, rows, eraEdges, files[{key, t0, t1, rows, bytes, decoded, jsonBytes, bin?}], inputs: {openings}}`: copied, less `inputs`, as the optional release `events` section (3.8); counts unique rows, lists the overview and nonempty rest files, and supplies exact byte sizes and bin edges for the worker's admission and inflation limits; `inputs.openings` is the sha256 of the openings lock the overview holds, which the release checks against the committed lock (3.4) |
| modera | `{ver, years[first, last], lat[96], lon0, dlon, bytes{mean: {year}, spread: {year}, annual}}`: 3.8's `modera` section as is, the latitudes north first to 6 decimals |
| fx | `{name: {key, kind, epochDay, bbox, w, h, bytes}}` |
| minerals | `{key}` |

- **Freshness:** the coverage record's `inputs` hold the pinned source hashes and `code`, a tree hash
  of `pipeline/src`, `pipeline/config`, `pipeline/pyproject.toml`, `pipeline/uv.lock` and
  `shared/constants.json`. `surface` refuses to run when those inputs have changed since coverage
  ran, and copies them into its own record. `npm run verify:bake` (7.3) requires the surface and
  coverage `inputs` to match each other and the working tree, so after a coverage rerun on changed
  code the bake stays stale until a surface run completes. The fixture build also writes
  `build/stages/fixture/stamp.json`, a hash over the same paths plus every other input the fixture
  build reads (`pipeline/tests/data`, `stories`, `explore`, `pipeline/sources.toml` and
  `pipeline/.python-version`), which the Vitest fixture loader checks (7.3). The fixture's events
  record also hashes its excerpt TSV and sidecar in `inputs`, so it cannot be mistaken for an index
  of the full export.

### 7.3 Fixture, dev and CI

- **Excerpts** (committed, ≤ 3 MB, `pipeline/tests/data/`): GEBCO source pyramids at Sumbawa (an
  L2-L7 chain: 4' over L2-L3, 1' over L4-L5, 15" over L6-L7) and at the Kirkuk corner, where three
  faces meet (4' over L3-L4, 1' over L5-L6, 15" over L7; owner decision 15); the 0.5° global grid;
  NE land polygons (tiered), minor islands, lakes and rivers; ModE-RA monthly mean and spread for
  all of 1815-1817; and a slice of the pinned Wikidata export. ModE-RA keeps the original float32
  cells centered inside 15°W–35°E, 35–65°N on its 96 × 192 native grid, marking other cells missing.
  Its excerpts are gzipped NetCDF classic files, so the stage uses the same NetCDF reader, quantizer
  and annual means as a global build. The events excerpt keeps every statement of events with any
  date in 1815-1817, and all their ancestors present in the export, in source order: 394 statements
  for 239 events. Cliopatria's excerpt keeps the POLITY rows valid in 1815 or 1830, 246 rows in
  0.56 MB of gzipped GeoJSON [M Cliopatria v0.2.0], so the fixture bakes those two border steps with
  the real selection, hierarchy and field code, and names them with the real placement code and
  faces, in one chunk; the 1,073 rows valid in 1790-1830 would take 4.3 MB,
  past the cap. The source pins, licenses, credits and selection rules sit in JSON sidecars. The
  ModE-RA and events excerpts take 139 KB; all excerpts took 1.98 MB [M] before Cliopatria's. GEBCO
  rasters are int16 gzip and NE vectors gzipped WKB, each with a JSON sidecar; FlatGeobuf output is
  not deterministic. An ecoregion sample, the deep-time/BCE event cases and the 3-beat
  mini story in `stories/_fixture/` (3.9), with a public-domain JPEG, CC0 WAV, route and spread,
  remain later fixture work. Deep-time and BCE dates are currently tested on synthetic inputs.
- **Fixture sources and tiles:** `pipeline/config/fixture.yaml` gives the fixture its own source
  per level and window: L0-L1 and the Kirkuk L2 tiles from the 0.5° grid, and the pyramids above
  elsewhere. Only the sources differ from 3.1's rule; the real encoder runs. It lists 55 tiles: all
  of L0-L1, the Sumbawa chain `2/1/3/1` to `7/1/103/50` plus its L7 neighbor `7/1/102/50`, and the
  18 Kirkuk corner tiles (faces 0, 1 and 4 at L2-L7).
- **Mesh scenarios** (`app/src/globe/meshScenarios.ts`, test data the app never imports): drawn
  sets on the fixture's tiles, each a cover `checkCover` accepts, which the vertex mirror runs in
  Vitest and the GPU readback draws:
  - `l1-globe`, the 24 L1 nodes, and `l0-l1-mixed`, faces 0, 2 and 4 at L1 against 1, 3 and 5 at
    L0: 2:1 across eight face edges, the reversed 3N–4W and 2S–5S among them
  - the Kirkuk corner, each face refined toward it to one of the 15 corner-level triples within one
    level of each other around L3 and L6, with per-face source caps of 0-2 levels; and its L7
    blocks on L4 and L2 (d = 3 and 5)
  - the reversed corner of faces 2, 3 and 4, L1-L5 nodes on L0 and L1 sources: all on one level, a
    checkerboard in either phase, which splits coarse edges, and L0 at a given level and finer
  - `corner-span2`: a node, its two neighbors through one corner a level coarser and the diagonal
    two levels coarser, inside face 0, on 0E–1W, and beside Sumbawa's L2 tile on 1E–2W
  - `sumbawa-l7`, `7/1/102-103/50` at d = 0 with `7/1/102-103/51` at d = 1, and `sumbawa-l2`,
    `2/1/3/1` drawing itself beside L1 nodes

  Together they reach, on both tiers, every combination of 5.6's rules at a shared point: at an
  edge point the seam (inside a face, on a face edge, on a reversed one), the node across (same
  level, coarser, finer), the cS bits (clear, set, split) and the mip; T-junctions on each seam; at
  a corner its kind (four nodes in a face or on a face edge, three at a cube corner or at a coarse
  edge's midpoint), dN, cS and mip; and profile lerps on both kinds of face edge. A point counts
  only where every node around it is drawn. `EXCLUDED` gives the reason for each of the 83 of 316
  no scenario reaches. No balanced cover allows 81: a split on the fine or same-level side, dN 2 at
  a cube corner, dN other than 1 at a midpoint, and m 2 on full where the coarsest node reads its
  source's parent. The fixture cannot form the other 2, in-face corners at m 2 on full with cS 1,
  since below L1 it bakes only the nested Kirkuk and Sumbawa chains.
- **Fixture build:** `uv run prebuild --profile fixture` writes `build/fixture/` in the R2 layout,
  its stage records in `build/stages/fixture/`, and test sidecars (expected values and the cube
  samples, 3.0 item 9) in `build/stages/fixture/expect/`. It runs `coverage`, `surface`, `events`,
  `modera` and `borders` (the 1815 and 1830 steps). Off CI, each full build also goes into the
  fixture store, `~/.cache/wander/fixture/<inputs>/` keyed by the stamp's tree hash (7.2), when no
  input changed while it ran; a build whose inputs the store holds replaces both folders with that
  copy, stamp last, in about a second instead of building
  (`pipeline/src/prebuild/fixture_store.py`), and `--rebuild` builds anyway and replaces the stored
  copy. The store keeps the 16 most recently used builds. Pytest checks the real excerpts' cold
  European summer of 1816, monthly and annual climate output, Waterloo's date, place, score and
  parents, and a curated date correction; Vitest decodes and blends the built climate and decodes
  the two border steps and their preview chunk. Synthetic tests still cover edge cases, and for
  borders: the year mapping; the hierarchy rules, the size-tier mask and a leaf reaching two roots
  failing; every unclaimed-land rule, a large stateless enclosure staying among them; the overlap
  records; every correction operation, and the coverage check failing; the planes' masks and signs,
  the soft bit and the preview's wrap; WBF2 and WBP2 round trips; keys stable across an unrelated
  correction; and the stage on the fixture's excerpt at 64 texels a face, from the cache on a second
  run. `meanwhile` remains disabled until the fixture has a story and lock of its own and the stage
  validates excerpt inputs; Tambora's committed lock changes only from its global build.
  Until the fixture story lands (#9), the fixture bakes no story images; it will bake them with
  `media --story _fixture --offline`. `--offline` reads the committed test image and the metadata
  Commons would give it (`pipeline/tests/data/media/`), and pytest runs the stage that way on a
  one-beat story, touching neither Commons nor R2. The smoke test answers the fixture data
  host's `img/` keys with the same test image and fails on any request to a Wikimedia host.
- **Release selection:** the app bundles `app/src/generated/release.json`. A page served from
  loopback may name a local data server instead, with `?data=<origin>` or
  `?data=fixture|region|global`, and reads that server's `/release.json`
  (`app/src/page/dataOrigin.ts`); the public page ignores the query and never probes localhost. So
  one build serves both the public page and the smoke test, which reads the fixture this way.
  `npm run stories` compiles against the bundled release.
- **Dev:** `npm ci && npm run dev` runs against production data (CORS `*`), so a fresh clone needs no
  download. `npm run dev:fixture` builds the fixture and serves `build/fixture` on :8791 with production
  headers.
- **Local data server:** `npm run data -- --profile fixture|region` serves `build/<profile>/` in the
  R2 key layout on its own origin (:8791 for the fixture, :8792 for the region bake), with 4.2's
  headers and Content-Types and nothing outside the build, so local pages fetch data cross-origin
  exactly as they fetch R2. It also serves `/release.json`, the build's release merged from its stage
  records as `publish-data` merges them (3.8), with the server as `dataHost`. That route is not an R2
  key; it lets lab and dev pages read a local build before any release is published.
- **CI** (GitHub Actions, Linux, per PR and per push to `main`; `.github/workflows/ci.yml`) runs
  in parallel jobs: Pipeline (ruff, pytest), App checks (lint, Vitest, build), one E2E job per
  Playwright shard, and the release check, then the Tested build check; a push to `main` then
  deploys. A newer push to a ref cancels that ref's older run, on `main` too, since the newer
  commit contains the older one. Every job logs its runner's CPU model: runner speed varies about
  2x between runs, so a timing compares only against the same CPU.
  1. Lint: `ruff check` and `ruff format --check` in `pipeline/`; ESLint and Prettier in `app/`.
  2. `uv run pytest` on the excerpts, plus a synthetic global `.nc` through the production GEBCO
     reader.
  3. The fixture build above, using the real encoders. The app checks job and each E2E job install
     uv after `npm ci`, run `uv sync --locked` in `pipeline/`, then `npm run fixture` before their
     tests, so no test compares against a hash computed on another machine. A Vitest suite that
     needs `build/fixture` fails, naming `npm run fixture`, when the fixture is missing or its
     stamp (7.2) is stale; none is skipped.
  4. **Vitest:**
     - fixture decode: the Tambora summit decodes between its texel mean less qLand/2 and GEBCO's
       highest cell; the shore sign is right at known points; cube keys round-trip; `cube.ts`
       matches the Python samples (3.0 item 9)
     - within a face, mip 0-2 border texels equal the neighbor's interior bit for bit, and sides
       inside a face leave their edge-texture rows at 0; across face edges (all of L0-L1 and the
       cube-corner fixture), edge profiles are bit-identical at every mip, codes and shore bytes
       alike, reversed edges included; a tile's stored sides agree at their shared corners at every
       mip, and so do the three tiles at each cube corner (all eight at L0 and L1, the Kirkuk
       corner at L2-L7); each entry lies within 0.5 of the owner tile's own mip-m corner mean, as a real
       (|entry − sum/4| ≤ 0.5), and its shore byte is (T + 2) >> 2 of the owner's four; the border
       texel k columns past a face edge maps into the neighbor's texel column k (the perpendicular
       coordinate is continuous), and each border code lies within the neighbor face's 3×3 code
       range around the mapped point, widened by 2 codes plus an eighth of its width, and to 0
       where the coastal clamp reaches the border texel. The grids meet at an angle, so their texels
       cover different ground, and a high or low inside one texel can fall outside the 3×3 range,
       further where the relief is steeper. In the fixture, the range ±2 codes misses 39 of 110,592
       border texels (1 at L0, 38 at the Kirkuk corner at L2-L7), by up to 14 codes where it spans
       153; the largest miss past ±2 codes is 10.3% of the range's width, so an eighth passes every
       texel and a tenth does not [M, fixture bake]. The bound guards against mapping bugs; whether a
       shading seam shows at a face edge is E2's call, on the real bake (normals within ~2°).
     - pure logic: `lod.ts` (balancing) and the seam flags it calls (`seamFlags.ts`), the scheduler
       (fake clock, network shim), the flight time-warp, the event query and page residency, date
       conversion including the −15 Myr row, and `stepAt` across 1582, year 0 and 3400 BCE
     - borders (3.3): the state machine (rest, abort, bands, dissolve, previews, scrub fade,
       reversal and rocking), `inflateBands`, the shared upload queue and cell pairing, the WBF2 and
       WBP2 decoders, the plate's labels, and every `borders.*` memory owner at 0 after `end()`
     - the vertex mirror (`vertexMirror.ts`, 5.6's rules as the shader runs them, in float32), on
       the mesh scenarios and both tiers: every instance holding a shared lattice point gets its
       code, shore, land, h, direction and position bit for bit; every T-junction lies within
       2^-24 R per component of the midpoint of the coarse chord it splits; flipping one cS bit, cN bit or
       corner dN makes a shared point differ in every family that can flip it (where the field is
       linear, as on the L1 tiles at 0°N 0°E, every mip holds the same code, so not in every
       scenario); the scenarios reach every combination but the excluded ones, and none of those;
       with a tanQ an ulp off ±1 at |s| = 1, as a GPU's tan may give, every face-edge point of
       `l1-globe` splits across faces; `wanderTan` lands within a float32 step of `Math.tan` at
       every argument tanQ takes; a node drawing its own tile with no seam flags samples every
       fixture tile's 33² grid bit for bit; each L7 tile drawn 1, 3 and 5 levels under its source
       samples the source's mip-m codes and shore bytes bilinearly at its corner coordinates, and
       lerps the profile on a face edge; and skirt bottoms sit `skirtTexels` node texels radially
       below their tops
  5. Compile the stories, then build the app.
  6. **Playwright** (`npm run e2e`): Chromium with
     `--use-angle=swiftshader --enable-unsafe-swiftshader`, ~960×600, lite tier; the production
     build, which the script builds first, under `vite preview` on :6273, the Vite dev server on
     :6274 and `build/fixture` on :6275 with production headers, ports no manual command defaults
     to. Locally the script runs Playwright under a machine-wide lock (`app/scripts/slot.sh`), so
     one run at a time holds those ports and the GPU, and stops any server a killed run left on them
     first; no run reuses a server already listening. It checks: the one-frame render smoke test
     (8.1 step 0); zero key-check magenta at each beat once ready; no new program after the lobby;
     landing at desired−1 or finer, no hold over `holdMax`, and fetched object counts per beat
     within 10% of the plan (bytes reported); an injected 3 s stall still lands; a seam depth scan;
     in-place context-loss restore decoding from the byte cache with the network blocked, and a
     reload with `?s&b` landing on the Continue plate; no request to the Pages origin after boot;
     each L0 URL fetched once (the preload is used); every label renders; reduced motion, the
     article page and the no-WebGL2 redirect; the pool smoke test (5.5); the surface vertex readback
     (5.6); borders, failing on any console error: an 1815 opening draws the 1815 step from its slot
     with no plate of its own, a scrub to 1830 draws 1830's, and Tambora's beat 6 draws borders
     under the walk's plate; and the borders probe (`e2e/borders.html`, on synthetic fields, on
     SwiftShader and Metal): only outer lines at 10,000 km across and inner lines too at 2,000 km,
     soft edges dimmer, half strength mid-dissolve, both previews of a cell decoded, and no seam at
     ±180°. The pool, readback and probe tests run test-only pages on the Vite dev server, not the
     production build, so nothing of them reaches the bundle. CI runs it as one E2E job per shard
     that `app/e2e/shards.ts` names from the specs' CI times: `magellan` (story-selection), `lobby`
     (lobby-round-trip, globe-mesh), `explore` (explore-entry, marks), `ruler` (explore-ruler),
     `touch` (explore-ruler-touch), `borders` (the borders probe, explore-borders), `memory`
     (catalog-round-trips) and `rest`, every spec the others do not name, so a new spec lands there;
     a Vitest test holds `ci.yml`'s lists of the shards to that module. `WANDER_E2E_SHARD` picks
     one; unset, every spec runs. Each job runs one test at a time, since two SwiftShader walks
     starve a four-core runner, and builds its own dist, recording its sha256. A page that draws the
     globe closes only once the GPU process has drawn the frames it queued (`e2e/idle.ts`), and the
     probes stop their walks once measured: on a runner's four cores SwiftShader draws those frames
     seconds apart, and a page closed while drawing left the next test's browser context waiting on
     them past its 30 s. The dev server scans the test pages at startup (`optimizeDeps.entries`), so
     each job's cold server bundles their imports before a test loads them.
     - **Surface vertex readback** (`e2e/globe-mesh.spec.ts`): the page decodes every fixture tile
       in the decode workers, uploads it through the upload queue into the real pools, packs every
       mesh scenario against the slots its tiles landed in, and reads the vertex stage back on both
       tiers (`meshReadback.ts`): points drawn over the grid and the instance words, each vertex
       writing its results flat to pixel (gl_VertexID, gl_InstanceID) of an RGBA32F target, one
       pass per group of outputs. Against the other instances and the mirror run on the same
       decoded tiles, it checks that every vertex is drawn once; every instance holding a shared
       point writes its position, code, shore, land and h bit for bit; every T-junction is
       fround(fround(P0 + P1)·0.5) of the coarse instance's read-back chord within a float32 step;
       code, shore, land, h, m and class equal the mirror's bit for bit at every vertex, and
       positions and uv lie within 1e-6 of it; skirt bottoms hang `skirtTexels` node texels
       radially below their tops; one flipped cS, cN and dN bit, with the up slot filled, splits
       exactly the shared points it splits on the mirror; the scenarios that matched reach every
       required combination but the excluded ones; and the programs link, with at most four
       active attributes, all of position, normal, wanderNode and wanderPrev (WebGL 2 also lists
       the built-in gl_VertexID and gl_InstanceID the readback reads, which take no slot), and no
       GL error. All 419 scenarios on both tiers take about 16 s on SwiftShader and 13 s on Metal
       on the M5.
  7. `npm run check-release` (`app/scripts/checkRelease.ts`): HEAD `rel/<id>.json` on the data
     host and, once it answers, GET `bounds.bin`, the six L0 tiles, when the release has a
     `modera` section the climate years the walk loads as it starts (`fd/modera/<ver>/mean/`
     1815-1817), when it has a `borderSteps` section the 1815 step, its preview chunk and the
     notice (3.3), each story's first image (its opening beat's 256w JPEG, which the release's
     `media` must name, 3.8) and, when it names the event files, their overview (3.4), with the
     app's `Origin`, checking R2's headers (4.2): one missing year turns the walk's climate off, and
     a missing overview leaves Explore only its opening's mark. It runs as its own job on every pull
     request and push, so a page naming data that is not live cannot merge, and the Pages deploy on
     `main` waits for it.
  8. **Tested build**, after the app checks and E2E jobs, on every run: the sha256 each E2E job
     recorded for the build it tested must equal the app checks job's, so a pull request proves
     that every shard tested the build `main` would deploy.
  9. **Deploy** (`main` only), after every other job passes: it ships the app checks job's build,
     and refuses it unless its sha256 is the one the app checks job recorded. The deployment is
     then checked for `/`, `/credits` and a real 404.
- **Bake check (local):** `npm run verify:bake -- [region|global] [surface|borders]` decodes every
  tile in `build/region/` (the default) or `build/out/`, reading `build/stages/<profile>/`, and
  checks, with the fixture's seam code (a second argument runs one part's checks alone):
  - within a face, mip 0-2 border identity for every pair of available neighbors; across a face
    edge, edge-profile identity at every mip, codes and shore bytes alike, for every pair of
    available neighbors, and each entry within 0.5 of the owner tile's own mip-m corner mean where
    the owner tile is baked; and each tile's stored sides agreeing at their shared corners at every
    mip
  - the cross-face border bound above on every face edge, widened for real terrain: 2 codes plus a
    third of the range's width, and a border texel the coastal clamp reaches is not compared when
    none of the neighbor's 3×3 lies on its side of the shore (the two grids then disagree about a
    feature narrower than a texel). The region's 15″, 1′ and 4′ sources are rougher than the
    fixture's excerpts: away from the shore the largest miss past ±2 codes is 30.8% of the range's
    width, so a third passes all 849,920 border texels, a quarter misses 11 and an eighth 122, and
    the shore rule excuses one 44 m islet in Korea Bay [M `work/surface-bake/region-bake.json`].
    A one-texel slip along an edge still misses hundreds of texels, and a reversed edge far more.
    Whether a shading seam shows stays E2's call; if it does, face-edge border texels can be
    resampled from the neighbor's grid.
  - the vertex mirror (5.6) on every same-level pair of available neighbors, both drawn as nodes of
    their own level at d = 0 on the full tier: within faces and across all 12 face edges at L0-L4,
    and every baked pair at L5-L7, 5,134 pairs in the region bake. Both tiles give each of the
    shared edge's 33 vertices the same code, shore, land, h, direction and position, bit for bit
    (169,422 vertices), so they choose land or sea alike at all 13,695 face-edge vertices, where each tile's own grid
    would split 13 [M `work/surface-bake/face-edge-crease.json`]. The global bake gives the same
    exact agreement on 29,118 pairs and 960,894 shared vertices [M
    `work/surface-bake/global-verify-2026-09-28.json`]
  - the non-owner crease: a face-edge vertex takes its owner's profile entry, while the non-owner
    tile's vertices beside it follow that tile's own grid, so the edge creases by the gap between
    the entry and the non-owner's own mip-m corner mean there. Its p95 and max per level go to
    `build/lab/crease-<profile>.json`, and a comparable level fails when either grows more than
    10% past the values measured on the region's version 2 bake: p95 44.2 / 24.5 / 16.0 m and max
    345.9 / 98.0 / 118.5 m at L4 / L5 / L6, up to p95 156.4 m and max 469.1 m at L0, where the
    grids are coarsest. At ×16 the L4-L6 p95 is 0.24 / 0.27 / 0.35 px where each level refines,
    but 34 / 19 / 12 px when a tile of
    that level draws in a 30 km view at 1440 px, which happens only where nothing finer is baked or
    resident; E2 judges it (8.2). Global L0-L4 keep that gate. Global L5-L6 cover more terrain
    and use different qLand, so their creases are measured for E2 without the region's regression
    bound: p95 26.4 / 17.7 m, max 217.3 / 117.4 m [M
    `work/surface-bake/global-face-edge-crease.json`]
  - each header's codeMin and codeMax against its planes and stored profile entries, and
    `bounds.bin` against the decoded meter bounds
  - availability against the files present, which hash to the layer's version
  - known places: Georgian Bay and Lake Huron's main body are water; the texel on the dateline on
    faces 2, 4 and 5 at L0-L4, and its neighbors on either side of it, decode within half a code
    step of GEBCO's lowest and highest cells around them, read on both sides of ±180°; Tambora's
    summit texel at L7 decodes no lower than its texel mean (2,586.3 m) less qLand/2 and no higher
    than GEBCO's 2,605 m there, since a texel mean cannot reach the highest single cell
  - borders, global only (`src/data/borderSteps.verify.ts`, reading the record, the review queue,
    `polities.json` and the lakes and land beside the record; a record built from other pipeline
    code or another Cliopatria is stale, naming `uv run prebuild borders`):
    - every step and preview chunk decodes, with the years and sizes the record gives;
    - no border, R or G, runs within one texel of a lake's shore on land for more than 50 km (its
      run's bounding diagonal), where the lake reaches at least a texel from its shore within
      three texels: a lake narrower than about two texels holds any border that follows it within
      a texel of both shores, as the St Lawrence does the US-Canada line. A run the check names is
      excused, with why, only while each plane's own run there stays within the line, and one the
      bake no longer has fails: Lake Sevan's north shore in 1734, where Cliopatria's Georgia-Ottoman
      line, an inner one, and the Ottoman-Afsharid outer line meet at the lake from either side,
      each running under 45 km beside it, though their texels joined span 53 km. A ring planted
      along every lake shore of one face of a real step is found;
    - each preview agrees in sign with its field on land 2 to 7 field texels from an R border and
      at least half a preview texel from one, where the field keeps one sign across the preview
      texel (a sign jump between two borders in it is no disagreement), in at least 99% of such
      texels in every step;
    - each step draws as many leaves, `polities.json`'s names not in parentheses, as Cliopatria has
      rows valid in its year, with those its corrections and the carry-through add and less those
      they take away, which the review queue lists, each a polity a correction the step applies
      names or the carry-through draws; and the steps holding 1000, 1500, 1800, 1815 and 1914
      have task 0's 126, 130, 121, 139 and 74 rows valid;
    - the overlap pairs no `overlap` correction acknowledges are listed with their steps (3.3).

    On 1 October the 523 steps and 33 chunks decoded and passed every check in 7 s. The longest
    border beside a lake shore runs 44 km, and Lake Sevan's excused run is still there with no one
    border in it past the line; the previews agreed on 366,808 of 366,948 texels; every step drew
    its rows' leaves with its corrections' and the carry-through's, 183 of the 529 with leaves they
    add or take away, each named by a correction or carried, and the compared years had task 0's
    rows; no pair awaits acknowledgement, and 42 holes and 91 gaps await a verdict [M]. The
    lake-shore rule (3.3) removed Lake Urmia's 126 km run, the pocket fill Lake Michigan's east
    shore in 1822-33 and Green Bay's in 1836, the drop of Nazi Germany's scraps Ladoga's west shore
    in 1936-44, and the Door Peninsula's correction Green Bay's 53 km in 1834.

  Global uses `l7.yaml` and `water.yaml`; only region also checks `regions-milestone1.yaml`,
  which limits its L5-L6 coverage. All the known-place checks apply to both. On 28 September the
  region's 2,649 tiles passed all 31 checks in 33.38 s. That global run checked the shipped bake,
  built from the surface code at `3aca3c2`, which the provenance note shows unchanged in the
  run's working tree [M `work/surface-bake/provenance.md`]. Its 15,740 tiles took
  152.41 s: 30 checks passed, but 12 border texels on eight L5-L6 tiles fell outside the unchanged
  cross-face terrain bound. A later raw-source replay reproduced all 12 border heights and
  their 108 neighbor heights, with the shore bytes: three misses come from different GEBCO
  sampling footprints, six from the coastal clamp's two-texel reach and three from its land/sea
  sign. Neither side departs from the encoder's rules. The evidence records each tile's center,
  three footprint comparisons and each miss's geometric normal changes at ×8 and ×2 [M
  `work/surface-bake/global-verify-2026-09-28.json`]. The bound needs to account for those
  differences; rendered shading remains E2 work. The exact shared-vertex checks passed.

  Re-verifying global needs `uv run prebuild --profile global coverage surface` first, and its
  borders `uv run prebuild borders`, which takes the unchanged steps from its cache: each check
  requires the working tree's exact pipeline hash. It fails, naming the command, when the bake
  is missing or was built from other pipeline code, configs or pinned sources (7.2). It covers
  what the fixture never exercises: the overviews, global reads
  with the longitude wrap and pole clamp, full NE data, and owner-frame rasters on real face edges.
  Building the bake needs the raw data, so the check stays out of `npm test` and CI. Verification
  reads only the built files and their records; it does not rehash raw sources. It checks owner
  means only where the owner tile is baked, and the mirror covers same-level neighbors at d = 0.
  The mixed-level, moving and GPU checks remain with the fixture and E2.
- **GPU matrix (local):** `npm run e2e:gpu` on the target machines, against production data. It
  starts as Chromium on Metal in two local Playwright projects, `gpu-chromium` and, after it,
  `gpu-alone`, which runs the tests tagged `@alone` one at a time: a GPU timer query counts
  whatever else the GPU draws during its pass. It grows into the matrix as WebKit and Firefox
  projects join. `npm run gate` runs it before every push that
  touches the app's inputs, and it runs at milestone releases; when renderer, streaming or format
  code changes, results go in the PR description. It covers frame p95 across
  every story walk; seams at Sumbawa, the Strait of Magellan, Florence, the Sierra Nevada, the Kirkuk
  corner and a pole; and throttled walks at 10 Mbps / 60 ms and 5 Mbps / 150 ms through the app's
  fetch shim (`?net=…`, dev and test builds only). The 30-minute soak runs in E1, and again only if
  the governor changes.
  SwiftShader e2e belongs to CI, where a failure blocks the merge; it runs locally only to
  reproduce a CI failure or for a change to walk pacing, e2e timeouts or the swiftshader project.
- **Lab (local):** `npm run lab` runs the `*.lab.ts` files: the experiments' measurements and
  cross-browser checks. Chromium runs on Metal through Playwright. The installed Safari and Firefox,
  which Playwright does not drive, open lab pages with `open -a`, and the pages post their reports to
  the Vite dev server, which writes them to `build/lab/`. Results the design cites are copied to
  `docs/design/measurements/`.

---

## 8. Milestone 1 and experiments

### 8.1 Milestone 1: a Tambora slice deployed end to end

0. **Infrastructure (E4 setup):** the bucket, custom domain, Cache Rule, Transform Rule, Smart Tiered
   Cache and HTTP/3, plus a placeholder Pages project with `404.html`. This starts E4's 7-day clock. Set
   up the repo, the uv and npm projects, `shared/constants.json`, `app/src/config/tunables.ts`, and an
   Actions CI that runs lint, Vitest and a one-frame SwiftShader smoke test, then deploys the
   placeholder.
1. **Surface core:** `sources.toml` and `fetch`; `cube.py` and `cube.ts` with the cross-check; the
   `.wst` encoder; the `excerpts` and `coverage` stages and the fixture;
   `uv run prebuild --profile region`, which builds L0-L4 globally from GEBCO plus L5-L6 inside
   `pipeline/config/regions-milestone1.yaml` (the tiles the Tambora beats refine to at the full tier,
   with separate L5 and L6 radii, and the Kirkuk corner; owner decision 16) and L7 inside `l7.yaml`
   (Sumbawa, 118.0°E 8.25°S, 150 km); the decode worker; `gpuPool.ts` with its pool smoke test.
2. **E1 and E2** on that set, with synthetic overlay, climate and spread textures in the production
   formats (random ids, noise fields), so neither waits for those pipelines. They decide material (a) or
   (b), the lite tap count, the seam rules and the AA method, and give the owner a zoom-floor look.
3. **Globe runtime:** `lod.ts`, the scheduler, the byte cache, the instanced globe, and the lobby with
   its poster and precompile.
4. **Data stages:** borders (3.3), labels, modera, events
   (run E5 here), and fx for Tambora.
5. **Story:** the story compiler, media, the Tambora story (owner decision 7), the director and flights,
   and audio (UI synthesis and the Tambora bed).
6. **Publish:** `publish-data`, `release.json` and the Pages deploy. E3 on the real hostname is
   milestone 1's acceptance test.

After milestone 1: E6 with the other thematic layers, then the other four stories.

#### Milestone 1 as shipped

Milestone 1 went live on 27 September 2026. E3, its acceptance, passed on the live site on 28
September, and its leak walks held under the CPU line again on 1 October, with the border steps
live (8.2). Where it departs from the design, a simpler piece carried the Tambora walk:

- **Surface:** the global bake (15,740 tiles: L5-L6 on all land and shelf, L7 at Sumbawa), not the
  region bake, since the look prototype had baked it and a break-out can reach anywhere.
- **Heavy runtime** (owner decision 30): `lod.ts`'s per-beat plans, request classes and
  cancellation, the byte cache, quality tiers and the governor, hover prefetch, zoom prediction
  and 5.6's reveals wait. `stream/selectNodes.ts` picks the drawn nodes each frame, one queue of
  12 fetches what they want, coarsest and nearest the view center first, and a tile draws once it
  is uploaded. At 5/150 every beat still lands whole on ancestors (E3).
- **Readiness gate:** at 0.9 of the flight, holding at most 0.4 s until the streamer has been idle
  for 1 s (`story/director.ts`), not `gateAt` and `holdMax` against a critical set: without
  per-beat plans the streamer finishes only near the destination's view, where a short hold reads
  as a slower settle rather than a stall in mid-air.
- **One tier:** the full tier's pools and grid, with the pixel ratio capped at 1.5 on the
  production page, lobby included (2 only on a dev page with no story), since at 2 the plume and
  the flights miss frames on a Retina display. Tiers wait for the lower-end machines.
- **Anti-aliasing:** MSAA 4× on the composer's input below a pixel ratio of 1.5 and none from 1.5
  up, with no SMAA or FXAA: at Retina ratios the pixels are fine enough, and MSAA's fill of
  targets that large costs the frame rate.
- **Frame loop:** it draws every frame, since the lobby's turn, a beat's drift and its effects
  keep something moving.
- **First frame:** the CSS room is the poster (owner decision 21), and it opens once L0-L1 and the
  page's faces are in, with L2 streaming during the lamp-up. There are no Early Hints or preloads
  for the L0 tiles, only a preconnect, since the room already opens 1.24 s after navigation cold
  at 25/50.
- **Context loss:** a reload, then the story's card (owner decision 21), since in-place restore
  needs the byte cache. With two stories, a failure before a choice shows both titles and blurbs;
  a failure in a dive or walk shows the chosen story. No WebGL offers no Reload; other failures
  retain their existing Reload plates.
- **Sea names:** inlaid by the look from a bundled list (section 2; owner decision 25), not troika
  labels from a `labels` stage: at sea level they never bend with relief, take the lamp, ash and
  climate as the lacquer does, and cost nothing to fetch. Polity and range names wait for the
  labels stage.
- **Events and Meanwhile:** the `events` stage writes one scored table (3.4), and the `meanwhile`
  stage compiles each beat's and month's entries and the lobby's glows into the story's lock
  (3.9). No `.wev` is built and there is no event worker, since milestone 1's lists are short and
  fixed, and only the globe's events layer queries the index at run time.
- **Climate:** monthly means on the 1816 beats, blended on the CPU into one small field; the annual
  arrays and the span switch come later (3.5).
- **Effects:** the plume, ash and veil are functions of story time in the app (`story/effects/`,
  `look/ashHook.ts`), illustrative as the story's credits say, so there is no `fx` stage yet; the
  spread datasets the story names wait for the first effect drawn from data.
- **Story:** no compiler. The app bundles `story.md`, parses it with a strict schema (`parseStory`,
  which Vitest runs over every story) and joins the lock itself, since this small catalog needs
  no compile step; `npm run stories` comes with the article pages. Issue #63 adds Magellan–Elcano
  after milestone 1: the shared catalog feeds both plaques and both entry points, and every
  choice starts its own walk at beat 1. Magellan draws its route and ship
  (`story/effects/route.ts`, `ship.ts`) and plays its own ocean bed (`audio/bed.ts`). Credits lists
  both stories' sources and images, and `check-release` probes the first image of each by joining
  its opening beat to its lock.
- **Publish:** `publish-data` signs R2's S3 API with aws4fetch (4.3), and CI's `check-release`
  gates the deploy; the publish check and the one-shot warm are deferred past go-live (4.3, 4.4).
- **Fixture and CI:** the fixture builds surface, real ModE-RA mean and spread over Europe for
  1815-1817, the scored events slice with its exported ancestors and the border steps of 1815 and
  1830 (7.3). Meanwhile awaits a fixture story and lock of its own. There is no
  `npm run dev:fixture` (`npm run data -- --profile fixture` with `?data=fixture` serves the fixture
  to the app). CI's Playwright runs the smoke tests, the pool smoke test and the vertex readback;
  7.3's other checks come with what they test.
- **Later** (owner decision 30): reduced motion, the article view with the no-WebGL redirect, URL
  state and deep links. The lobby's shared sound knob and WANDER/Escape return are implemented
  (5.7); a return disposes the walk's UI and director, and the next plaque choice starts at beat 1.

### 8.2 Experiments

**Hardware note (owner decision 8, 2026-09-24).** Until lower-end hardware is available, the target
machines are the development MacBook Pro (Apple M5): run each check at 1440×900 with the full tier,
then again with the lite tier forced as a rough low-end proxy. Rerun E1-E3 on an M1-class Mac and an
Intel Iris Xe laptop before launch. "The target machines" below means these two runs until then.

**Milestone 1's disposition (2026-09-28).** What milestone 1 settled, and what moves to the
pre-launch checks or a later milestone:

| | In milestone 1 | Left |
|---|---|---|
| **E1** | Re-scoped to the look prototype (owner decision 27) and answered by what shipped: material (a), relief normals from the fragment and four taps around it in the spike's look; the zoom floor and relief by zoom, judged by eye on the global bake (owner decisions 1 and 19); MSAA as shipped (8.1). In the lab no browser flattens a branch on a uniform that is off, and a tile decodes in 1.7-2 ms at the median [M `e1/results/`]. In the look reviews, headless rAF on Metal showed no missed ticks (not presented frames). Compression stays gzip-9 and zstd is dropped: no browser's `DecompressionStream` takes zstd [M `e1/results/`], so it would need a decoder of its own. | For the pre-launch checks: the factorial run, headed, with presented-frame p95 on both tiers, unmeasured until then (owner decision 29); compile times; the soak; the AA and material comparisons; and the Windows checks on the Iris Xe laptop. |
| **E2** | Every shared point is exact (5.6), proven on the vertex mirror in Vitest, on every same-level pair of both real bakes by `npm run verify:bake`, and on the GPU by the fixture readback on SwiftShader and Metal. The 28 September run checked the shipped global bake, built from the surface code at `3aca3c2` that the provenance note shows unchanged [M `work/surface-bake/provenance.md`]. Its 15,740 tiles took 152.41 s: 30 of 31 checks passed, with 12 border texels on eight L5-L6 tiles outside the cross-face terrain bound (7.3); the region passed all 31 [M `work/surface-bake/global-verify-2026-09-28.json`]. The raw-source replay found three footprint differences and nine coastal-clamp differences, with every sampled height and shore byte reproduced, so the encoder stays unchanged. The pool path holds in Safari and Firefox, and uploads fit the admission caps in all three browsers [M `e2/results/`]. The look reviews saw no crack, hole, skirt or face-edge seam, the Kirkuk corner at a 75° tilt included. | Re-verifying needs `uv run prebuild --profile global coverage surface` first; the cross-face bound still rejects these source-correct samples. For the pre-launch checks: the torture script (delayed children, reverse zoom, ×8 and ×16, toggles while moving), the key check and render scan, the global L5-L6 crease and coastal shading at the classified misses, and upload timing on the target machines. |
| **E3** | Passed on the live site [M `e3/results/`], its CPU line (section 6) holding on every leak walk. Releasing the sources the walk has uploaded and never reads again (the 1815 field, the instrument's canvases and vertices, the label and puff atlases) brought a local production build from 282-288 to 250-253 MiB and the live site to 252-258 MiB [M `e3/results/local-2026-09-28-cpu-before.json`, `local-2026-09-28-cpu-after.json`, `live-2026-09-28-trims.json`]; with the border steps live, ten walks hold the renderer at 235-259 MiB on the live site, under the line of 288 MiB that owner decision 43 sets [M `e3/results/live-2026-10-01-borders.json`]. The GPU cap and the lite tier were not measured, since the GPU process's ~1.0 GB footprint and 750 MB of graphics memory cannot be split into the app's share. In a run by hand, with no record in the repo, headless WebKit 26.6 and Firefox 155 walked the live lobby, dive and beats 1-3 on WebGL 2 with no console error or failed request. | For the pre-launch checks: margin under the CPU line, with the lower-end machines (owner decision 32), frame times, the lite tier, tilt, GPU memory, the overlay pool peak (after E6), in-place restore, reload with URL state, and the loop seams by ear in Safari and Firefox. |
| **E4** | At 24 h and 72 h after the warm, all 50 first reads of each cohort hit at the Boston edge: wait p50 27 ms, TTFB p90 128 and 79 ms. By 7 d the edge had dropped the cohort: all 50 first reads missed and filled with wait p50 219 ms and TTFB p90 393 ms, under the 500 ms break point, and one read of the 50 went over it at 612 ms [M `e4/results/`]. E4 passes, so there is no scheduled re-warm and there are no quad packs. | The 1 h cohort was not read, and HTTP/3 (the probe runs over HTTP/2), browser revisits and Class B charges were not measured. |
| **E5** | 30,070 runtime rows, 921,182 B gzip and 2,241,992 B resident arrays; overview 142,271 B gzip / 332,381 B arrays. Whole-history queries p95 5.42/5.58 ms (lite/full), Node 22 on the M5 [M `e5/results/runtime-2026-09-29.json`]. | Worker arrival/main-thread cost and browser memory, the 465K-row broad set, target machines, and a real-file paged run remain unmeasured. |
| **E6** | Not run. | With the other thematic layers, before the other stories (8.1). |

**E1. Surface shader cost, on the target machines, with a real GEBCO Sumbawa patch.**
- **Setup:** port `surface.js` to the `onBeforeCompile` material. Render the same cameras, lights and
  geometry with three materials:
  - (a) normals from height (5 taps + bicubic; 3 taps on lite)
  - (b) height plus an RG8 slope texture rendered at upload
  - (c) baked normals, as a reference

  Views: the whole instrument, 1,500 km, Sumbawa at 300 km, and close looks at 100, 50 and 30 km for the
  zoom floor, each with all layers off and then all on (borders, three thematic layers, climate, spread,
  labels).
- **Measure:** presented-frame p95; GPU time (timer query in Chrome); compile time, and whether ANGLE
  flattens uniform branches; first-touch and resize hitches; a 30-minute soak; SMAA, FXAA and MSAA cost
  and memory; troika atlas time. Also: zstd-19 against gzip-9 on the region bake's tiles (3.1 has
  their gzip sizes); `.wst` decode time on the target machines; and
  `requestIdleCallback` and `scheduler.postTask` in shipping Safari. The Windows checks (compile time on
  ANGLE D3D11 and in Firefox, and `KHR_parallel_shader_compile` in Firefox) wait for the Iris Xe laptop
  in the pre-launch rerun.
- **Pass:** the intended look, judged against the spike's shots, and p95 ≤ 22.2 ms at 1440×900 with
  all layers on, on the target machines. Compiles stay hidden behind the poster.
- **If it fails:** ship material (b). If ANGLE flattens uniform branches, precompile variants and choose
  one in the lobby. If a compile takes more than ~1 s, draw a small lobby program until the full one is
  ready. Lite then drops bicubic, then plume particles, then shadow refresh.

**E2. LOD seams and the pool path across a cube edge.**
- **Setup:** the three tiles meeting at the Kirkuk corner (3.0 item 2) with three source levels, the
  pool recipe (5.5) and the seam rules (5.6), plus an L7 cell at Sumbawa for the attachment check.
- **Script:** delayed children, mixed neighbor densities, reverse zoom, exaggeration ×8 and ×16, and
  layer toggles while moving, at 300 km and 30 km views (30 km may need a debug override of the zoom
  floor).
- **Measure:** key-check magenta; exposed skirt walls; the screen offset of child vertices at morph
  start against the coarse mesh; depth and normal discontinuity along edges; the non-owner crease
  along face edges in px at ×8 and ×16, seen grazing along a face edge (`npm run verify:bake`
  measures it in meters, 7.3); attached geometry on the L7 cell; per-slot upload time and
  `gl.getError()` in Chrome, Safari and Firefox on the target machines.
- **Pass:** zero magenta and no skirt walls; morph-start offset < 0.1 px; depth discontinuity < 0.5 px;
  normals within ~2°; attached geometry on the drawn surface; uploads fit the admission caps.
- **If it fails:** fix edge ownership and morphing before any bake. If the face-edge crease shows,
  make each profile entry the mean of every meeting face's own corner mean, so that along an edge
  each side creases by half the gap instead of the non-owner by all of it. If per-mip
  `copyTextureToTexture` fails or is slow on WebKit, use per-tile `DataTexture`s with precomputed
  mipmaps (three allocates `texStorage2D` levels from `mipmaps.length`), one draw per tile, and the
  CPU `heightAt()` for attached geometry.

**E3. Story readiness under hostile interaction, across a deploy, on the real hostname (milestone 1
acceptance).**
- **Setup:** a three-beat story, Sumbawa → Europe → California, with previews, a card, ModE-RA
  1815-1816, a spread field, a route and the Tambora bed. Assets are served from
  `wander-data.traviscole.xyz`.
- **Script:** press Next and Back every 200 ms; interrupt and retarget flights; disconnect after entry;
  force `WEBGL_lose_context`; deploy a new release with an old tab open, then visit an unvisited beat in
  that tab; reload with URL state. Run cold at 25 Mbps / 50 ms, then at 5 Mbps / 150 ms.
- **Measure:** also the overlay pool peak with every layer on, at every beat view (sets the overlay
  slot count); pool pressure with tilt and exaggeration; the entry bundle size; per-beat object
  counts and bytes; AAC loop seams in each browser.
- **Pass:**
  - essential text, previews and effects are always there, and no optional refinement holds navigation
    beyond `holdMax`
  - camera, time, layers and story position survive context loss
  - the old tab loads its old dependencies, with no Pages request after boot
  - GPU stays within 192/320 MiB and CPU within 192/288 MiB, with tilt
  - the first live frame comes in under 3 s cold at 25/50
  - at 5/150, every landing is on ancestors with no holes
- **If it fails:** grow the story core (for example, with beats 1-2 critical tiles). If the pools
  overflow under tilt, drop N+1 critical to desired−2. Move any fetch that breaks across a deploy to R2.
- **Milestone 1's run (2026-09-28):** `app/scripts/e3.ts` ran on the live site at release
  9b3f8312bae73f83, over the eight-beat Tambora walk rather than the three-beat setup above, on
  the full tier only [M `e3/results/live-2026-09-28.json`]. Cold at 25/50, the room opens 1.24 s
  after navigation (4.5 s at 5/150), after 2.20 MB, since the first frame waits for L0-L1. At
  5/150 every beat lands whole, on coarser ancestors where its tiles are still arriving. Each
  observable flight lands 0.28-0.35 s late, within about 70 ms of the director's full hold, and
  never past `holdMax`. Unthrottled, 44 of 69 observed flights also hold, and the median lands
  265 ms late, so the gate's hold is close to a fixed landing delay. Hostile input, a dropped
  connection and two context losses leave the card and the globe whole, or bring the card as
  decided (owner decision 21). Nothing is fetched from Pages after the room opens, and ten walks
  leave memory flat. In a check by hand, an old tab loaded on release d2c7ca91d12a3ec4 walks on
  and breaks out after 9b3f8312bae73f83 deploys [M `e3/results/old-tab.json`].
  - **Transfer lines** (section 6): beats 1, 2, 6 and 7 fetch 8.3-9.5 MiB each, and the story
    47.8 MiB. The reporting lines take those measures, rounded up to 10 MiB per beat and 48 MiB
    per full-tier story, since every landing holds at 5/150. The lite tier keeps its model until
    it is measured.
  - **CPU memory:** on 28 September the renderer held 270-288 MiB, against what was then a line of
    256, and 252-258 MiB once the walk released the sources it had uploaded and never reads again [M
    `e3/results/live-2026-09-28-trims.json`]. The line is now 288 MiB (owner decision 43), and with
    the border steps live the ten leak walks held the renderer at 235-259 MiB on the live site [M
    `e3/results/live-2026-10-01-borders.json`]. No walk leaves memory behind. On a local production
    build, after each of ten returns the lobby holds the same 326 nodes and 56 listeners and the
    same account by owner, and beat 1 of every dive holds the same 1,660 nodes; the JS live set
    after a full collection moves less than 1 MiB over the ten returns (14.2 to 15.1), and Oilpan's
    live objects stay at 4.1 MiB, though its pages (`blink_gc`) climb from 10 to 22-23 MiB, free
    space the allocator has not returned. The node counter the live run read at beat 1 (1,817 to
    1,867) is Blink's, which also counts nodes it has not yet freed: locally it read 1,789-1,823
    over those 1,660. What grew with the walks was a Chromium cache, the glyphs it rasterizes for
    each turn a text is drawn at: the ruler's labels turned a little more every frame of a flight.
    They now take the nearest quarter degree (`turnDeg`, under a tenth of a pixel from their place),
    which holds the malloc heap at 55-62 MiB where it held 64-72, and the renderer at 216-224 MiB,
    bar one sample at 231, where it held 225-229 [M `e3/results/local-2026-10-01-leak-before.json`,
    `local-2026-10-01-leak-after.json`]. `app/e2e/catalog-round-trips.spec.ts` holds the rest in CI:
    it visits every story in the catalog twice, and fails when the second pass's returns hold more
    nodes, or more bytes in any owner, than the first's.
  - **Not measured:** the GPU cap, since the GPU process reads about 1.0 GB of footprint and
    750 MB of graphics memory, which cannot be split into the app's own share; the lite tier;
    frame times; tilt; and overlays. They wait for the pre-launch checks.

**E4. Cold-edge retention and fill latency on a low-traffic domain.**
- **Setup:** the infrastructure from 8.1 step 0. Upload 200 × 40 KB gzip-in-file objects under `_e4/`
  and warm them once from the owner's machine. The objects fall into four cohorts of 50, and each is
  read only at its own checkpoint, so an early probe never re-warms a later one
  (`docs/design/measurements/e4/e4.py`).
- **Measure,** from the owner's machine only (owner decision 9): TTFB and `cf-cache-status` at 1 h,
  24 h, 72 h and 7 d, recording local HITs separately from upper-tier fills (by timing or zone
  analytics, since the client sees MISS for both); that HTTP/3 negotiates, bodies are byte-exact, and
  CORS and Content-Type are right; HTTP-cache revisits in Chrome, Firefox and Safari; Class B charges on
  HITs in the R2 metrics.
- **Break point:** a beat's largest critical set is ~2.2 MB, about 48 tiles of ~45 KB [model]. At 12 in
  flight that is 4 waves, each costing one miss plus ~0.2 s of transfer at 25 Mbps. Four waves fit the
  median flight plus the maximum hold (1.7 + 1.5 = 3.2 s) only while a miss costs under ~0.6 s, so
  ~500 ms per miss is the break point.
- **Pass:** at 72 h and 7 d, the p90 TTFB of warmed objects stays under the break point. Fills for
  visitors in other regions are not measured (owner decision 9).
- **If it fails:**
  - on decay, re-warm the story hot set (~50 MB) every 6-12 h from an Actions cron. The cron needs a
    keep-alive, because GitHub disables schedules in public repos after 60 days without activity [S].
  - if misses from this machine exceed the break point, publish L5-L6 surface tiles as 2×2 quad packs
    (4× fewer requests)

**E5. Event corpus and query cost.**
- **Setup:** build the accepted corpus (all eras) from the pinned exports, and record its rows and
  decoded MiB. This sets the event worker's index cap and whether pages are evicted.
- **Measure:** the full worker query (window, cone, extents, hierarchy, declutter, hysteresis) on both
  target machines, over that corpus and over the 465K-row broad set.
- **Pass:** results reach the main thread within 2 frames (~33 ms) of a camera or ruler change, at no
  more than 0.5 ms of main-thread work per result. Overview decode time is reported.
- **If it fails:** add spatial sub-pages (cube L2 cells) inside the busiest era bins.
- **Milestone 1's light answer (2026-09-28):** the export `wikidata-events-20260928` (39 classes,
  94,025 dated statements) gives an accepted corpus of 29,649 events: 1.18 MB stored as the table
  `ev/events.tsv.gz` and 3.77 MB decoded. Node 22 on the M5 inflates and parses it into typed
  columns in 31-39 ms [M `e5/results/light.json`]. That is under a third of the split rule's 100K
  rows, so it motivated the single `all.wev` path.
- **Runtime corpus and query (2026-09-29):** the same table plus 421 recovered ancestors gives
  30,070 rows in an overview and `all.wev`: 921,182 B gzip, 2,696,426 B inflated JSON and 2,241,992 B
  resident arrays (2.14 MiB, about 75 B/row including labels). The 4,096-row overview is 142,271 B
  gzip and 332,381 B in arrays; its first decode took 11.11 ms. At 1440×900, after 50 warm-ups,
  300 moving-view queries per case had whole-history p95 5.42 ms lite / 5.58 ms full, Europe 1815
  0.37/0.38 ms, and Asia 1900–2000 1.39/1.41 ms [M `e5/results/runtime-2026-09-29.json`].
  `app/scripts/benchmarkEvents.ts` records machine and method with the output. These are Node
  query costs, excluding fetch, messaging and rendering; they do not establish the two-frame
  arrival or 0.5 ms main-thread gates. Both tiers hold this whole corpus. Synthetic tests exercise
  paging; a real-file paged run and the 465K-row set remain to be measured.

**E6. Overlay fidelity at island zoom.**
- **Setup:** bake ecoregions, petroleum and mountains as L0-L5 `.wot`.
- **Measure:** view Sumbawa close and the Sierra Nevada at 300 km; report the bytes per layer.
- **Pass:** the owner accepts the edges and fills by eye.
- **If it fails:** use `maxLevel` 6 (1.22 km) for the failing layer (the indirection is sized by
  `maxLevel`, 3.2), or a finer distance step.

---

## 9. Deferred, and the hook v1 leaves

| Deferred | Hook in v1 |
|---|---|
| Hover and click on layer features | `.wot` ids are exact, `meta.json` names them, and picking is one `texelFetch` or 1-pixel read at the cursor. |
| Flight-corridor prefetch, N+2, promote-on-hover-Next | The same enqueue API with class and generation; `lod.ts` can plan any camera. |
| Event detail panel (descriptions, sources, alternate dates) | `details/<n>.json` is built and published in v1, just not loaded. |
| Spatial paging of events | Era pages and their file list carry bounds, so cells can be added without changing columns (E5 may pull this into v1). |
| Offline "keep this story" | Immutable URLs, and the byte cache's key list per story. |
| L7 beyond the listed story regions | The availability bitmap, `lod.ts` and the draw-index texture already handle L7. |
| Locator maps in article pages | The compiled JSON has cameras and keys. |
| More stories than fit in the bundle (more than ~10) | Move story JSON to R2 via `publish-data`; the app already fetches everything else from there. |
| R2 clean-up | Keys are never deleted. Revisit at 10 GB with a dry-run script that keeps every key named by a retained `rel/*.json`. |
| Scheduled re-warm | E4 passed without one: objects the edge drops within a week fill under the break point (8.2). An Actions cron over the story hot set is the fix if fills slow. |
| WebGPU | The data formats do not depend on the renderer. |

---

## 10. Tunables

Starting values, in `app/src/config/tunables.ts`, except the borders' build rules, which live in
`pipeline/config/borders/rules.yaml`. "Eye" or "ear" means tuned by looking or listening; an
E-number means that experiment sets it. Paired values are lite / full.

| Name | Start | Controls | Tuned by |
|---|---|---|---|
| `refinePx` | 1.5 / 0.83 CSS px; merge at 0.7× | LOD refinement | fixed: the beat-model profiles; changing them invalidates section 6 |
| `zoomFloorKm` | 30 km across over L7, doubling per coarser level | closest view | owner decision 1 |
| `kLand`, `kSea` | ×8, ×8 at 3,000 km across and wider, easing log-linearly to ×2 at 100 km and closer | relief and bathymetry exaggeration (5.6 rule 7) | owner decision 19 |
| `skirtTexels` | 1 node texel | skirt depth below a node's boundary, lowered radially (5.6 rule 8) | fixed: shared points are bit-identical, so the only gaps are T-junction midpoints rounding off the coarse chord, by half a float32 step per component, under 1.1e-7 R (0.7 m); one texel is 305 m even at L7, over 400 times that, so only a ray within about 2 mrad of the radial wall passes a gap without meeting a skirt |
| `cameraClearance` | 2 km or 0.25 of the view distance; the view line 2° above the terrain | camera height and tilt cap (5.7) | eye, E2 |
| `revealHold`, `revealMorph` | 300 ms, 700 ms | still-camera batched reveal | eye, E2 |
| `tileFade` | 250 ms | per-tile crossfade while moving | eye |
| `bevelFade` | 400 ms | L1 coastal bevel fade-in | eye |
| `borderFade`, `borderRest` | 400 ms, 250 ms | a step's dissolve into the next, and a beat's borders easing in and out; the clock's rest in a step before the step streams in (3.3) | eye |
| `borderScrubFade` | 120 ms | border previews dissolving into each other while the clock moves | eye |
| `borderCloseKm` | 400 to 220 km across | borders fading out as the view closes in | owner decision 36 |
| `borderInnerKm` | 9,000 to 4,500 km across | the inner border lines fading in as the view narrows | owner decision 42 |
| `borderInnerCloseKm` | 2,000 to 1,000 km across | the inner border lines dimming to 0.79 of their brightness as the view closes in (3.3) | owner decision 42 |
| `borderWeightKm` | 14,000 to 32,000 km across | the etched outer border line growing from its near size to its world-view size (3.3) | owner decisions 40 and 42 |
| `minorKm2`, `pocketKm2` | 50,000 km², 100,000 km² | build rules in `pipeline/config/borders/rules.yaml` (3.3): a piece of an outer unit under `minorKm2` draws its borders with other outer units as inner lines; a hole between states that touches a lake goes to its neighbours under `pocketKm2`, while a hole inside one state is its land whatever its size | owner decisions 36 and 38 |
| `sliverKm`, `leftoverKm2` | 14 km, 100 km² | build rules in `rules.yaml` (3.3): stateless land narrower than 2·`sliverKm` goes to its neighbours, and land within `sliverKm` of a lake and of another polity is emptied for the fill; a composite's own land is drawn from `leftoverKm2` | eye, on the still renders |
| `reviewKm2`, `duplicateShare` | 2,000 km², 0.5 | build rules in `rules.yaml` (3.3): two polities overlapping past `reviewKm2` go to the review queue, and past `duplicateShare` of the larger need an `overlap` correction | the history pass |
| `l7WarnViewKm` | 400 | build warning: close beat outside L7 regions | author note |
| `eventQueryHz` | 30 | event query rate while moving | E5 |
| `eventWorld` | 4 marks at 5.9 globe radii above the surface | includes visible parent outlines and excludes the pin. A fourfold drop in height doubles the allowance up to the tier ceiling | eye, when Explore opens |
| `eventMarkers`, `eventLabels` | 80 / 140, 24 / 40 | event detail ceilings | eye, when Explore opens |
| `parentSplitPx`, `parentMergePx` | 150, 120 px | parent → children switch | eye |
| `declutterPerCell`, `declutterCellMarks` | 2 per cell, 4 marks across (64 CSS px at 16 px marks, 176 at 44) | event declutter: the cell scales with the marks' size | eye |
| `hysteresisScore` | 20 on the 0-1000 score scale | margin to displace an incumbent | eye |
| `eventFade` | 300 ms | event fades | eye |
| `nowShare` | 0.1 of the ruler's visible width, at least a day | the now window events, Meanwhile and focal drops read | eye |
| `exploreOpenYears` | 200 years, centered on the opening event | the ruler's span as Explore opens | eye |
| `exploreMinSpanDays`, `exploreMaxSpanYears` | 10 days, 5,000 years | the narrowest and widest Explore's tape shows | eye |
| `overviewWarpYears` | 100 years after 2000's end | the log scale of Explore's overview: 1 CE at 36%, 1500 at 63% | eye |
| `timeWheelRate`, `timePinchRate` | 0.004, 0.01 per px | span change per wheel and pinch pixel over Explore's ruler | eye |
| `timeFlickTauS`, `timeFlickMaxSpans` | 0.3 s, 2 spans | a flicked tape's coast | eye |
| `timeFlightS` | 0.22-0.9 s | a flight between dates in Explore | eye |
| `timeHoldGlide` | after 300 ms, 0.25 rising to 0.85 spans/s over 2 s | a held arrow's glide through time | eye |
| `markPx` | 14 CSS px at 12,000 km wide and wider, 22 at 3,000, 32 at 1,000, 44 at 300 and closer, log-interpolated | a mark's diameter | eye |
| `markMinDevicePx` | 16 device px | the fewest device pixels a mark spans, over `markPx`: at one device pixel a CSS px, marks at world view are 16 CSS px so their glyphs read | eye |
| `markTileCap` | 8 per 32 CSS px tile | marks the look inlays in one screen tile | eye |
| `markRoughMin`, `markSpecMax` | 0.35, 0.9 | a mark's roughness floor; the cap on its lit luminance, under the bloom's 1.05 | eye |
| `namePx` | outer names fade in over 7-9.5 CSS px of em, drawn at most 26 px, fading out over 44-58 px; inner names 9-12, 20 and 32-44 | a state name's size on screen (3.3, Names) | eye, on the state names renders |
| `nameFullPx` | 12 CSS px of em, 13 for inner names | where a region's full name takes over from its short name | eye |
| `nameFade` | 250 ms | a state name fading in as it takes a place, or out as it gives way | eye |
| `nameTileCap` | 6 per 32 CSS px tile | state names the look cuts in one screen tile | eye |
| `meanwhileCount`, `meanwhileMinKm` | 3, 2,000 km from the target and between entries (a sparse month's down to 500 km apart, reaching up to 90 days) | Meanwhile rule: the `meanwhile` stage's constants, and Explore's worker query (5.3) | eye |
| `meanwhileRest` | 250 ms | clock and view at rest before Explore's Meanwhile asks the event worker | eye |
| `openingsRecent` | 5 | the visitor's last openings Explore does not open on again | eye |
| `placeLabelsMax` | 30 | place labels shown | eye |
| `flightDuration` | `clamp(S/1.2, 1.6, 4.5)` s, ρ = 1.42 | flight length | eye |
| `voyageDistanceWeight` | 0.9 distance, 0.1 days | a voyage's progress through sailing and stays | eye |
| `voyageWidth` | 0.8 × the leg's sailed distance, within 1,500–6,500 km (wider views blend toward the orrery's world framing) | a voyage's following view | eye |
| `voyageDuration` | 4 s + sailed distance / 1,200 km/s, within 6–18 s | a voyage's length | eye |
| `voyageBlend` | 0.15 of the path at each end | a voyage's lift and settle | eye |
| `gateAt`, `holdMax` | 0.7 of the flight, 1.5 s | readiness gate and hold | E3, E4 |
| `retargetBlend` | 300 ms | mid-flight retarget | eye |
| `rmDissolve`, `rmHoldMax` | 400 ms, 2.5 s | reduced-motion shutter | eye |
| `hoverQueue` | 150 ms | plaque hover before queueing; a mark's hover before its plate in Explore | eye |
| `titleFontWait` | 1 s | title plate font fallback | eye |
| `inFlight` | 12 total; next + background ≤ 4; background ≥ 1 | fetch concurrency | E3, E4 |
| `queueDrop`, `finishIfReceived` | 300 ms, 70% | cancellation | E3 |
| `stallBytes`, `stallHeaders` | 10 s, 10 s | watchdog | E3 stall test |
| `retryDelays`, `degradeFor` | 0.5, 2, 8 s with jitter; 30 s | retries | E3 |
| `motionLodRate` | 1 screen or 1 level per second | request cap at desired−2 | E2, E3 |
| `uploadAnimated`, `uploadIdle` | 256 / 512 KiB, 1 / 2 MiB | upload admission | E1, E2 (idle caps are a guess) |
| `uploadStopMs`, `uploadSlowCall` | ~1 ms, 0.5 ms | early stop | E1, E2 (guess) |
| `slotQuarantine` | 2 frames | slot reuse delay | E2 |
| `lodBiasStep`, `lodBiasRelax` | 0.25; after 5 s below 80% occupancy | pool-pressure LOD bias | E3 |
| `overlaySlots` | 160 / 256 | overlay pool | E3 count, peak + 25% |
| `probeFrames`, `probeGpuMs`, `probeMissFrac` | 120, 12 ms, 10% | lobby tier probe | E1 |
| `governor` | down at > 10% missed vsyncs over 120 animated frames; up after 10 s with GPU p90 < 55% of the interval, or a 30 s probe with no misses; revert if > 5% missed within 5 s, then back off 2 min | render-scale governor | E1 |
| `renderScale` | full 1.0-2.0, lite 0.75-1.25, steps of 0.25, start 1.0 | render scale range | E1 |
| `plumeParticles` | 1,500 / 4,000 | plume count | E1 |
| `restoreTimeout` | 3 s | context-loss restore before reload | E3 |
| `labelSyncTimeout` | 3 s | troika label sync before logging | E1 |
| `climateMonthlySpan`, `climatePrefetchYears` | 20 years, ±2 years | monthly vs annual; prefetch | eye |
| `climateSwitchFade`, `climateRangeK` | 300 ms, ±4 K | switch crossfade; palette saturation | eye |
| `detents` | ≤ 25/s, scheduled 50 ms ahead | scrub detent sounds | ear |
| `loopCrossfade`, `bedCrossfade` | 50 ms, 750 ms | loop joins; bed changes | ear |
| `hideRamp`, `showFade` | 100 ms, 300 ms | tab hide and show audio | ear |
| `audioEncodedMax`, `audioDecodedMax` | 320 KiB per story, 8 MiB at once | sample allowance | ear, after the Tambora bed |

---

## Review notes

Review items not taken as written, one line each:

- **Event date floor at −5 Myr (buildability):** not taken. Float64 t0/t1 costs 8 B per row and leaves
  the content question (deep-time geology) to the owner instead of the storage type; owner decision 2
  settled it.
- **Per-mip `DataArrayTexture` + `addLayerUpdate` fallback (prior merge, from Fable):** removed. It needs
  a full CPU copy of each array (~92 MiB for the surface pool) and takes the samplers to 17 of 16.
- **Media step as `npm run media --offline` (buildability):** applied as `uv run prebuild media
  --story <id> --offline`, because the stated stack puts asset prep in the Python prebuild and media
  needs the events build; full schema validation stays in `npm run stories`.
- **Cut the doc 30-40% (audit):** partly taken. Lineage, the Populations bullet, the KTX2 note,
  restated rules and the Known-unknowns table are gone, but the critical and high buildability fixes
  (cube conventions, seam rules, build contract, fixture, story source, milestone order) and the
  tunables table add more, so the doc grew about 30%.
- **Event density, Meanwhile during break-out, place-label toggles, beat layers on Next/Back, AA method,
  per-story caps, data hostname, milestone 1 surface scope (raised as owner questions):** decided in
  the doc, as technical choices or direct consequences of the owner's rules.
- **Border pins as an open owner question (audit):** not reopened. A beat draws the step that holds
  at its date (3.3), and the borders record lists the step each border beat draws.
- **Border steps on a grid of years, or folded (#80):** not taken. A grid shows states that had
  already ended in 29% of first-millennium years, and a fold hides 29 states, while a step at every
  change year costs only storage, 273 MB for 523 steps [M].
- **Sparse border tiles (#80, Design 2):** not taken at 1024 texels, where two whole-field slots fit
  the GPU budget with one sampler and no indirection. They return if the fields go to 2048 texels,
  where two slots would reach the 320 MiB line.
- **Request classes for border fetches (#80):** not taken (owner decision 30). `fetchData` takes an
  `AbortSignal`: a step is fetched once the clock rests in it, and a new target aborts it.

## Owner decisions

Decided 2026-09-24 (starting values, tunable). The rest of the doc cites these by number.

2. **Deep-time geology:** include only well-known deep-time events (such as the Ries impact at
   −15 Myr), shown in a compressed deep-time segment of the time ruler.
3. **Era and region balance:** equal quotas across era bins and macro-regions for the overview, with
   per-era percentile scores and class weights.
4. **Bathymetry source:** GEBCO contours at Natural Earth's depth intervals; the legend credits both.
5. **"Normal broadband":** 25 Mbps / 50 ms with a cold cache for the 3 s bar; beats still land within
   the hold at 5 Mbps.
6. **Border license:** borders are published under the license of their source, with its notice and
   attribution linked: Cliopatria's CC BY 4.0 (decision 33).
7. **Tambora beat list:** start from the 8 drafted beats in
   `docs/design/measurements/work/story-first/beats.py` (issue #10).
8. **Target hardware:** the development MacBook Pro for now (hardware note in 8.2).
9. **E4 scope:** measure cache retention from the owner's machine only; no checks from other regions.

Decided for the surface core (issue #3), 2026-09-24 and 2026-09-25:

10. **Raw-data root:** the prebuild reads `$WANDER_DATA`, falling back to `~/projects/wander-data`,
    and `fetch` downloads missing inputs into `$WANDER_DATA/sources/<id>/`.
11. **Source registry:** `pipeline/sources.toml` pins each input, keyed by the raw-data manifest's
    ids and using its field names. It holds the surface core's inputs; each later issue pins the
    inputs its stages read. The folder's `manifest.json` and README list its files, including the
    unzipped GEBCO files and, once fetched, the minor-islands zip; the build reads neither.
12. **Minor islands:** Natural Earth 10m minor islands count as land, for L5-L6 coverage and in the
    shore field.
13. **Water set:** natural lakes, plus an allowlist of natural lakes whose level dams or control
    structures later raised, lowered or regulated. Canals and the other reservoirs are dropped; a
    dropped reservoir's river centerline still draws.
14. **Python stack:** Python 3.14 with numpy, netCDF4, PyYAML, shapely, pyogrio and scipy, pinned in
    `uv.lock`.
15. **Fixture at the Kirkuk corner:** a mid pyramid (4' for L3-L4, 1' for L5-L6, 15" for L7), so
    cross-face seams are tested on real terrain at L3-L7.
16. **Milestone-1 region:** L5-L6 only where the Tambora beats refine at the full tier and at the
    Kirkuk corner, with separate L5 and L6 radii, rather than across the beats' whole views.
17. **Default profile:** a bare `uv run prebuild` builds the global profile into `build/out/`.

Decided for the tile mesh (issue #4), 2026-09-25:

18. **Land below sea level:** land relief never sinks below 0 m (the spike's rule). Exaggerated, lake
    beds would become trenches (Baikal's −1,168 m bed about 19 km deep at ×16) and the Dead Sea a 4 km
    pit; flat at sea level they read as water and lowland.

Decided at the look prototype (issue #4), 2026-09-26, after looking at the global bake in the
spike's look:

1. **Zoom floor:** it follows the data: 30 km across over L7, doubling for each coarser level
   (5.7). A fixed 100 km would keep Tambora's caldera out of reach; a fixed 30 km would magnify L6
   into melted blobs away from the L7 regions.
19. **Relief follows the zoom:** kLand and kSea are ×8 at 3,000 km across and wider and ×2 at
    100 km and closer, log-linear between (the PRD's "especially when zoomed out"). A constant ×8
    turns close views into bronze walls tens of kilometers high.
27. **E1 and E2 re-scoped:** to the look prototype, so the owner could judge the look before more
    exactness work; their formal runs, E1's factorial run and E2's torture script, move to the
    pre-launch checks (8.2).

Decided at go-live (issues #6 and #13), 2026-09-27:

20. **Plain three.js:** the app is three.js with a plain-DOM UI; React, react-three-fiber, drei and
    Zustand are no longer planned. The approved walk is plain three.js, and its bundle is smaller
    without them.
21. **Milestone 1 goes live early, with plain failures:** the article pages (and with them the
    no-WebGL redirect and `?gl=software`) wait for milestone 5, and in-place context restore, which
    needs the byte cache, and the AVIF poster (`npm run poster`) are deferred. Until then a browser
    that cannot draw the globe (no WebGL 2 context, or a shader that does not link) gets the story's
    card, its title and blurb, in the room; data that does not arrive gets a brass plate with
    Reload; any other failed boot gets the card with Reload; and a lost context reloads once, then
    shows the card if the context is lost again within five minutes. The CSS room with the Wander
    mark is the poster. Credits are a page, `/credits`, opened in a new tab from the beat card, until
    the PRD's brass Credits panel arrives with the lobby.

Decided for the climate layer (issue #7), 2026-09-27:

22. **Climate look:** the frost and verdigris wash (3.5), saturating at ±4 K, where 1816's summer
    runs 2-5 K under the average in Europe and New England. Saturation at ±6 K stays a dev-shell
    param for a later choice (`?climateRangeK=6`). The cloisonné alternate, translucent blue and
    garnet enamel with isotherms engraved at whole degrees, is rendered in `build/wave2/climate/`
    and left out of the code, which stays simpler; commit 5b1ed01 holds it if it is chosen.
23. **Data replaces illustration:** wherever ModE-RA's climate is drawn, the illustrative veil fades
    out, so the beats that promise the real 1816 cold show it.
24. **No climate over Yunnan:** ModE-RA shows no distinct 1816-1817 cold there (JJA 1816 is
    −0.07 K against the neighbouring summers), so the Yunnan and Bengal beat drops its annual
    climate layer; the famine stays in its text and sources.

Decided at milestone 1's close (issues #4, #11 and #14), 2026-09-27 and 2026-09-28:

25. **Sea names in milestone 1:** every Tambora beat lists the Labels layer, so the ocean and sea
    names are engraved in the lacquer (section 2); polity and range names wait for the labels
    stage.
26. **Later in v1, not in milestone 1:** the layers panel, polity names, Read more, the globe's
    events layer, and the ruler's centuries and deep-time zoom. Their milestones are not yet
    chosen.
28. **Tambora text:** approved as it stands on the live site.
29. **No headed frame-time run in milestone 1:** presented-frame p95 stays unmeasured until the
    pre-launch checks.
30. **Later:** reduced motion, the article view, deep links, a way back to the lobby, quality tiers
    and the heavy runtime (`lod.ts`'s per-beat plans, request classes, the byte cache, the
    governor, hover prefetch). Phones stay out of v1.

Decided after milestone 1 (issues #55 and #57), 2026-09-28:

31. **English-first events in v1:** the index keeps events with an English label and at least one
    Wikipedia edition, and Meanwhile's months take events with an English article or a written line
    (3.4, 3.9). Events known only in other languages wait, since translation is out of scope for
    v1.
32. **The walk's audio stays as it is:** its cached noise (about 25 MiB) keeps the sound the owner
    approved; the full tier's CPU line is decision 43's, and the lite tier's is revisited with the
    lower-end machines.

Decided for borders through time (issue #80), 2026-09-29, on the comparison renders and then on
the look renders baked from Cliopatria:

33. **Borders from Cliopatria:** Cliopatria's polities (CC BY 4.0: 3400 BCE to 2024, valid years for
    every polity, Wikidata ids) draw the borders through time, rather than historical-basemaps. It
    was closer in most checks at 1000, 1500, 1800 and 1914 (Belgrade still Hungarian in 1500, Goa
    under Bijapur, the Marathas and the Qing in 1800; Finland, the Caucasus, Trieste and Bessarabia
    in 1914) and leaves land blank where no state existed, while historical-basemaps filled up to
    41% of land with schematic zones and drew post-1918 borders in 1914. The costs taken on: cited
    corrections per era, pockets given to their neighbours so no border rings a lake, and
    Cliopatria's coarser outlines (a point every 24 km on median) in close views.
34. **Empires far, members near:** at world scale an empire's outer border draws; closing in brings
    its member states' borders forward, fainter. Dependent states sit inside their paramount's
    outer border with their own inner line, by treaty only: protectorates, princely states and
    subsidiary allies, each cited and dated. Tribute relations stay out.
35. **No borders where no state existed:** that land stays unbordered, where people lived keeping
    it from reading empty, and a state's edge against it draws softer.
36. **The border look:** fields of 1024 texels a side; states under 50,000 km², measured per piece,
    draw the inner line; the close fade kept at 400 to 220 km; and a lake-touching hole filled only
    under the 100,000 km² pocket cap. Decision 42 replaced the dotted groove decided here with an
    etched cut, keeping its inner line finer and fainter than the outer and its soft edge drawn
    softer.
37. **Sumbawa in 1815:** Sanggar, Tambora, Pekat, Dompu and western Sumbawa's sultanate, which
    Cliopatria lacks, join Bima as Dutch members under decision 34, cited to Hägerdal's *Held's
    History of Sumbawa* (2017), so the peninsula the story names is not drawn stateless.
38. **Enclosed gaps:** a hole wholly enclosed by states that Cliopatria leaves empty is filled as
    the land of the state that held it, since most are gaps in its shapes: inside one state by
    rule, between states through a cited correction naming the holder. A place that really had no
    state stays stateless only through a cited correction.
39. **No year plate in Explore:** Explore's borders draw with no plate naming their year; the ruler
    and the Credits carry the dates. The story walks keep theirs.

Decided on the renders of the outer line's weights far out (issue #80), 2026-09-30:

40. **The outer line far out:** the outer line grows with the view's width all the way out, its
    soft edges with it, since under Explore's lighting the near line is hard to see that far out.
    Decision 42 replaced the groove decided here with an etched cut, which grows from 14,000 km
    across to 1.27 times its size at world view.

Decided on the history pass's owed places (#111), 2026-10-01:

41. **Known gaps:** the borders publish now. The owed places no cited verdict settles yet are
    listed as known gaps, drawn blank where nothing is cited, and the history pass keeps
    researching them in follow-up PRs.

Decided on the rivers and borders renders (issue #80), 2026-10-01:

42. **Rivers and borders apart:** rivers are a blued-steel inlay, polished deep blue metal laid in
    their channel, which the climate's wash leaves bare; borders are an etched bright cut through
    the patina with a hairline shadow on the lamp's side, their inner lines finer and fainter and
    their soft edges dimmer, sized in CSS px. As dark lines both, borders read as more rivers and
    were hard to see on a Retina display; light cuts against blue steel tell them apart at a
    glance at the walks' distances, in Explore and at world view.

Decided on E3's memory with the border steps live (#80), 2026-10-01:

43. **The CPU line and the walks:** the full tier's CPU line is 288 MiB, giving room for the layers
    still to come, and no walk may leave memory behind, so the number of walks never raises it.

Decided on the state names renders (#80), 2026-10-01:

44. **State names:** state names engraved as polished V-cut capitals in pale cream with a fine
    dark rim, on a calm band of ground, straight, short far and full close, in Cormorant
    Garamond's capitals, Cormorant SC for the inner states' small caps; chosen for legibility, at
    3:1 or better against the ground around them. The names lie under the event marks, which cover
    only the letters they overlap, so a busy era keeps its names (decided on the production renders,
    2026-10-02, where names giving way to the marks left 5 of 18 over Europe in 1810).
