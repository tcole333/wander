# Wander

Explore history on a 3D globe built like a brass museum orrery. Follow guided stories through
eruptions, voyages, plagues, and booms; scrub through time and zoom from the whole world down to a
single island.

[Visit the globe](https://wander.traviscole.xyz).

![The target look](docs/reference/spike-region.jpg)

## Status

The globe has two guided walks, **Tambora** and **Magellan–Elcano**, and an **Explore the globe**
plaque for free exploration. The time ruler drives event marks, historical borders and state
names. In this build, each walk also has an illustrated article at `/stories/`. The articles
use the same dates, prose, images and citations as the globe and work without JavaScript or WebGL.

Open **Energy & Power** from the lobby or at `/energy/`. The journal starts over Ekofisk in
1982. Scroll from national oil estimates to the two routes ashore, neighbouring fields and the
platform. Each level offers a different question. **All events** brings back the surrounding
history. **Put away** returns to ordinary exploration. Try `/energy/?at=gulf&zoom=region` or
`/energy/?at=suez&zoom=routes` for other starting points.

To try it locally with Node 22.18 or later, run `npm ci` and `npm run dev` in `app/`. Open the
address Vite prints. The globe and historical illustrations use the published data. To read the
text on its own, open `/stories/tambora/` or `/stories/magellan/` on that server.

### The path to five walks

1. **Prepare for the third walk.** [Issue #117](https://github.com/tcole333/wander/issues/117)
   tracks loading only the selected story. An old tab must still be able to open its story after
   a deploy. The streaming design already identifies immutable story JSON on the data host as the
   way to grow beyond the entry bundle.
2. **Use the Century of Oil as the next playable story.** Its
   [existing outline](https://github.com/tcole333/wander/issues/77) is ready for an editorial
   walk-through. Its production layer depends on dated oil data and the owner's choice of source for
   the years before 1932. The [settlement layer](https://github.com/tcole333/wander/issues/76)
   is the next planned addition to Explore.
3. **Finish the Black Death and California Gold Rush walks.** They exercise different parts of the
   engine, including a spreading area, migration routes and mineral deposits. Each needs sourced
   beats, licensed illustrations and a separate fact-check.
4. **Check the launch bar.** Reduced motion, shareable globe views, automatic quality tiers and
   [the pre-launch measurements](https://github.com/tcole333/wander/issues/55) remain. The
   [product requirements](docs/PRD.md) define the browser, hardware and frame-time targets.

## Raw data and the real bake

A fresh clone runs the app and its tests without the raw data: the tests use small excerpts
committed under `pipeline/tests/data/`. The prebuild's real bakes read the raw sources
from a folder outside the repo, `~/projects/wander-data` unless `WANDER_DATA` names another.
`pipeline/sources.toml` pins every file they read. In `pipeline/`, with uv installed:

```sh
uv sync
uv run prebuild fetch               # downloads what is missing (GEBCO_2026 alone is a 4.3 GB zip,
                                    # 7.5 GB unzipped) and checks every sha256
uv run prebuild --profile region    # the milestone-1 bake into build/region/, about 2.5 min
```

Then, in `app/`, `npm ci` and `npm run verify:bake` check the bake. `CLAUDE.md` lists the other
commands.

## License

Code is MIT-licensed (see `LICENSE`). Data comes from Natural Earth, GEBCO, ModE-RA, RESOLVE,
USGS, GMBA, Cliopatria, and Wikidata under their own terms; attributions ship in the app's Credits
panel. Cliopatria, and the borders drawn from it, are CC BY 4.0.
