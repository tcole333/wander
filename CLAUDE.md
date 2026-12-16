# Wander

A desktop web experience for exploring history on a 3D brass-orrery globe. Read these first:

- `docs/PRD.md`: what we're building and why
- `docs/design/streaming.md`: how assets are built, stored, delivered, and streamed
- `docs/design/globe-language.md`: what the globe shows through time and how: pace layers, their
  channels and materials, and the principles every visible layer, mark and story follows
- `docs/reference/`: the visual target and the three.js prototype that proved the look

## Status

Milestones 1 and 2, the Tambora and Magellan stories, are live at `wander.traviscole.xyz`; E3,
milestone 1's acceptance, passed there on 2026-09-28 except CPU memory, now under its 288 MiB line
(`docs/design/streaming.md` 8.1 lists where it departs from the design, and 8.2 what the
experiments settled). The site opens on the lobby, whose plaques dive into the eight-beat Tambora
walk and the ten-beat Magellan voyage: the global surface bake, ModE-RA's 1816 cold on two of
Tambora's beats, Cliopatria's borders under their year plate, Magellan's route and ship, engraved
sea names, Meanwhile and the lobby's glows from the all-eras Wikidata index, synthesized sound, and
the Credits panel. The production entry (`app/index.html`, `app/src/main.ts`) plays them from the
bundled release, `app/src/generated/release.json`, whose data is on R2; the dev page
`app/prototype.html?story=tambora|magellan` boots the same walk (`app/src/walk/boot.ts`) under a
tuning panel. Milestone 3, open-world exploration, is live as it grows (`docs/PRD.md`): the
lobby offers Explore the globe first wherever the release names the event index. A question
and a light on the globe lead to the same opening. Explore has a free clock, event marks with
plates that appear on hover and pin on a click, climate at the clock's date and its own sound.
The opening's plate starts pinned. Elsewhere opens the list of contemporaries on request.
`app/prototype.html` without `?story=` starts in Explore.
The borders through time, Cliopatria's states from 3400 BCE to 2000 in 523 steps (#80), draw in
Explore and on the walks' border beats from the bundled release's border steps; a release that
names none draws no borders. Where the release names the state names too, the look engraves them
with the borders (owner decision 44); until then it draws none.

## Layout

Paths in the docs are relative to the repo root, except the measurement citations in
`docs/design/streaming.md`, which are relative to `docs/design/measurements/`.

- `app/`: the npm project. TypeScript, Vite and three.js pinned to an exact version (the renderer
  relies on version-specific three.js APIs), with a plain-DOM UI and no React: the approved walk is
  plain three.js, and its bundle is smaller (`docs/design/streaming.md`, owner decision 20).
  Tunables live in `app/src/config/tunables.ts`. The walk's modules live in `app/src/` (`walk/`,
  `lobby/`, `view/`, `stream/`, `look/`, `scene/`, `story/`, the walk's material tokens in
  `story/ui/tokens.css`); `app/src/page/` holds the production page's room, failure plates, data
  override, Credits panel and credits styles; `app/src/prototype/` holds only the dev pages' shells
  and harnesses. The event worker and query modules live in `app/src/events/`.
- `pipeline/`: the uv project for the Python prebuild (`uv run prebuild`, under Commands), which
  turns raw sources into web assets. Its config, queries and test excerpts live under it.
- `shared/constants.json`: magics, sentinels, the layer order and the cube face table, read by
  both projects.
- `stories/<story>/`: one folder per story: `story.md`, `meanwhile.yaml` (Meanwhile's written
  lines) and `story.lock.json`, plus its datasets and audio once a story has them.
- `explore/`: the events Explore opens on, `openings.yaml` (each one's line and source) and its
  `openings.lock.json`.
- `build/`: generated output (git-ignored): the prebuild's roots, one per profile in the R2 key
  layout (`build/out/` for global, `build/region/`, `build/fixture/`), stage records in
  `build/stages/<profile>/` and caches in `build/cache/`; and lab reports in `build/lab/`.
- `docs/`: PRD, design docs, reference images.

## Commands

Run npm commands in `app/` and uv commands in `pipeline/`.

- `npm ci`, then `npm run dev`: the app on Vite's dev server, reading production data from
  `wander-data.traviscole.xyz`. On a page served from loopback, `?data=fixture|region|global` or
  `?data=<origin>` reads a local data server's release instead (`app/src/page/dataOrigin.ts`),
  `?memory=1` installs `window.__wanderMemory()`, the app's account of the CPU memory it keeps,
  by owner (`app/src/perf/memoryHook.ts`), which E3's leak check records beside Chromium's dump,
  and `?opening=Q…` makes Explore's dive open on that opening (`app/src/explore/openings.ts`).
- `npm run lint`: ESLint and Prettier. `npm run format` rewrites formatting.
- `npm run fixture`: the Python fixture build (`uv run prebuild --profile fixture`, so it needs uv)
  into `build/fixture/` and `build/stages/fixture/`: the surface, ModE-RA over Europe for 1815-1817,
  the scored events of those years and the border steps of 1815 and 1830, from real excerpts.
  Meanwhile waits for a fixture story and lock of its own. Vitest checks against it and fails,
  naming this command, when it is missing or was built from other inputs than the working tree
  holds: pipeline code, shared constants, excerpts, stories, Explore's openings, source pins or
  Python version (`FIXTURE_PATHS` in `pipeline/src/prebuild/hashing.py`). Off CI every build goes
  into the fixture store, `~/.cache/wander/fixture/<inputs>/`, which any checkout with the same
  inputs restores in about a second; `npm run fixture -- --rebuild` builds anyway and replaces the
  stored copy.
- `npm run data -- --profile fixture|region|global`: serves `build/fixture/` on :8791,
  `build/region/` on :8792 or `build/out/` on :8793 with R2's headers, plus the build's release at
  `/release.json` (`docs/design/streaming.md` 7.3).
- `npm run check-release`: HEADs the bundled release's `rel/<id>.json` on the data host, then GETs
  its `bounds.bin`, L0 tiles, the climate years the walk starts with, the border step holding
  1815, its preview chunk and the notice, each story's first image and, when the release names the
  event files, their overview, and checks R2's headers. CI runs it as its own job, which the Pages
  deploy waits for; it fails, naming `npm run publish-data`, until the release's data is uploaded.
- `npm test`: Vitest. `npm run build`: type-check and build `app/dist/`.
- `npm run check [-- --base <rev>]`: the inner loop while working, scoped to what the branch
  changes since it left origin/main (or since `<rev>`): Prettier and ESLint on the changed app
  files, the incremental typecheck, `vitest --changed` (the whole suite when an input tests read
  from disk changes), ruff on the changed Python files and pytest on the changed pipeline modules'
  own tests. It restores a stale fixture first. While fixing an e2e failure,
  `npm run e2e[:gpu] -- --last-failed` reruns only the specs that failed.
- `npm run fixture`, then `npm run e2e`: Playwright on SwiftShader, as in CI, where it must pass
  before a merge. Run it locally only to reproduce a CI SwiftShader failure, or before pushing a
  change to walk pacing, e2e timeouts or the swiftshader project; it runs two workers here. It
  builds `app/dist/` with `vite build` first, then takes the machine-wide e2e lock and a heavy-work
  slot (`app/scripts/slot.sh`) and starts its own servers on :6273-6275, ports no manual command
  defaults to. Holding the lock, it first stops any server a killed run left there, so a port in
  use after that is a run outside the lock; `lsof -nP -iTCP:6273-6275 -sTCP:LISTEN` names it. The
  smoke tests run against that build, on the fixture's data server through `?data=`, its story
  images answered by the media stage's test image, and fail on any request to Wikimedia; the other
  tests run test-only pages on the Vite dev server, reading the fixture from its data server, so
  none of it reaches the build. Pass Playwright's arguments after `--`
  (`npm run e2e -- e2e/smoke.spec.ts`); a bare `npx playwright test` skips the lock. Run
  `npx playwright install chromium` once first. CI runs the specs as parallel shards that
  `app/e2e/shards.ts` names; `WANDER_E2E_SHARD=<shard>` runs one, as its CI job does.
- The same, then `npm run e2e:gpu`: the same tests on this Mac's GPU (Chromium with
  `--use-angle=metal`), local only, and the e2e `npm run gate` runs before a push. It is the
  start of the GPU matrix (`docs/design/streaming.md` 7.3): when renderer, streaming or format
  code changes, put its result in the PR description.
- `npm run lab`: the experiments' lab runs on this Mac: Chromium on Metal through Playwright, and
  the installed Safari and Firefox through lab pages that post their reports to the dev server
  (`build/lab/`). It needs no build and takes the e2e lock, since it shares e2e's dev server port;
  the lab specs that read the region bake start its data server and fail, naming the command, when
  the bake is missing. Local only; it opens a tab in both browsers.
- `npm run dev`, then `/prototype-audio.html`: the Sound Cabinet, every sound in `app/src/audio/`
  on one page with its level. Every level lives in `app/src/audio/mix.ts`; Copy settings copies the
  mix as JSON to paste over it. With the dev server up, `node scripts/renderSounds.ts --out <dir>`
  renders every sound to WAV with its peak and RMS.
- `node scripts/walkShots.ts` and `node scripts/lobbyShots.ts --url <dev server> --out <dir>`, with
  the Vite dev server and a data server up: every beat, flights, scrubs and a break-out, and the
  lobby's opening, dive and Credits panel (with a video), on this Mac's GPU at 1440x900, with any
  console errors. Each file's header gives its flags.
- `node scripts/bordersShots.ts --url <dev server> --data <global data server>`: the border steps'
  still renders (#80) on this Mac's GPU, the dev page's Explore drawing the world clock's step, and
  their contact sheets, into `build/borders/renders/`; `--view` adds a view.
- `node scripts/bordersVideos.ts --url <dev server> --data <global data server>`: Explore's border
  scrub videos (3400 BCE to 2000 at world view, 1900 to 1950 over Europe) on this Mac's GPU, with
  ffmpeg, into `build/borders/videos/`, measuring the borders' CPU bytes, frames, long tasks and GPU
  time as they run, and the Tambora walk's.
- `node scripts/namesShots.ts --url <dev server> --data <global data server>`: the state names'
  renders at the five views they were chosen on, without names, with them and as a mask, each
  name's contrast measured against the ground about it, into `build/names/renders/`; `--gpu` times
  them over interleaved windows by the GPU process's own GPU time (ioreg).
- `node scripts/e3.ts --out ../build/m1/e3 --results ../docs/design/measurements/e3/results`: E3,
  milestone 1's acceptance, against the live site in headless Chromium on Metal: cold loads at
  25/50 and 5/150, the throttled walk and its holds, hostile input, offline, context loss, requests
  to Pages and repeated walks for leaks (`docs/design/streaming.md` 8.2). Local only, about 20
  minutes, with nothing else on the GPU.
- `uv sync`, then `uv run pytest`, `uv run ruff check .` and `uv run ruff format --check .`. pytest
  runs on four workers, a whole file each; `-n 0` runs it in one process.
- `uv run prebuild [--profile global|region|fixture] [--jobs N] [stage …]`: the prebuild
  (`docs/design/streaming.md` 7.1). A bare run builds the global profile into `build/out/`, taking
  every stage in order except `wikidata`, `excerpts`, `openings`, `media` and `meanwhile`; the
  fixture profile also skips `fetch`. It keeps `meanwhile` and `openings` disabled so it cannot
  rewrite their locks. `uv run prebuild borders` bakes the border steps from Cliopatria, one for
  each of 529 change years, 523 once those equal to the step before are dropped (about 41 minutes
  with 8 workers when every step's key changes; a rerun bakes only the steps whose inputs changed,
  taking the rest from `build/cache/borders/`); the fixture bakes its two steps from its excerpt.
  `uv run prebuild names`, after `borders`, places the state names on every step from the borders
  cache, short and full, into `fd/names/` (about 5 min with 8 workers when nothing is cached, under
  a minute when all is, from `build/cache/names/`), reading the faces' WOFF files from
  `app/node_modules/@fontsource/` (so `npm ci` first), and fails on a character a name's face
  lacks; its record lists any polity left unnamed and the names still over 30 characters after the
  short-name rule. Its own key keeps it from rekeying the border steps.
  `uv run prebuild --profile region` bakes the milestone-1 region into `build/region/` (about
  2.5 min on the M5, plus 50 s for `modera`, which writes all of ModE-RA for the region profile),
  with no borders or names.
- `uv run prebuild media --story <id>`: bakes the story's Commons images, as `story.md` pins and
  crops them, into `img/` in the profile's output root, and writes `stories/<id>/story.lock.json`
  (commit it) with their keys, sizes, credits and licenses (`docs/design/streaming.md` 3.9, 7.1).
  The release names every key the locks name, so `npm run publish-data` uploads them. Each
  profile's root needs its own run: until `uv run prebuild --profile region media --story <id>`,
  the region bake's cards show plates (in the dev shell and `walkShots`) and
  `npm run publish-data -- --profile region` stops, naming the command.
- `uv run prebuild meanwhile --story <id>`, after `events`: picks Meanwhile's three entries for
  each beat and each month of the story's years from `ev/events.tsv.gz`, joins the lines written
  in `stories/<id>/meanwhile.yaml`, and writes them with the lobby's glows into
  `stories/<id>/story.lock.json` (commit it), keeping the media stage's images
  (`docs/design/streaming.md` 3.9). A beat's `meanwhile: {pin: [...], hide: [...]}` in `story.md`
  overrides the rule; the stage names any beat entry still lacking a written line, and stops when
  the table was built from another export or other event configs.
- `uv run prebuild openings`, after `events`: checks `explore/openings.yaml` against
  `ev/events.tsv.gz` and writes `explore/openings.lock.json` (commit it), whose events `event-files`
  forces into the overview (`docs/design/streaming.md` 3.4). It stops on an opening the index
  lacks, a written date outside the index's span or a written place, one part of another, one
  starting after 2000, a stale table, or a line naming a day its date does not hold. `event-files`
  stops, naming it, until the lock matches the global table, and the release stops, naming
  `event-files`, until that record holds the committed lock: after any change to the table, run
  `openings`, then `event-files`, and commit the lock.
- `uv run python -m prebuild.cliopatria [--profile global|fixture] [--jobs N]`: selects every
  border step from Cliopatria, under `pipeline/config/borders/`, without baking, and writes the
  review queue `build/stages/<profile>/borders-review.json` for the history pass
  (`docs/design/streaming.md` 3.3, 7.2); it exits 1 when a step fails or a correction leaves a
  step unchanged.
- `npm run verify:bake -- [region|global] [surface|borders]`: decodes every tile of
  `build/region/` (the default) or `build/out/`, reading `build/stages/<profile>/`, and checks its
  seams, headers, `bounds.bin`, availability and known places; for global, also every border step
  and preview chunk, against the lakes' shores, the previews' signs and Cliopatria's leaf counts
  (`docs/design/streaming.md` 7.3). A second argument runs one part's checks. Local only, since
  building the bake needs the raw data; verification reads it without rebuilding. It fails, naming
  the command, when the bake is missing or was built from other pipeline code, configs or pinned
  sources.
- `npm run publish-data -- [--profile global|region] [--dry-run]`: uploads the keys the build's
  release names that R2 lacks, canary first and never overwriting a key, then writes
  `app/src/generated/release.json` (commit it) and `rel/<id>.json` (`docs/design/streaming.md`
  4.3). `--dry-run` lists R2 and reports what it would upload. Local only; the fixture is never
  published, and run it from a checkout whose `build/` holds the bake. The release names the
  border steps whenever the bake holds them, and the run stops, before reading R2, while the steps
  owe the history pass an overlap acknowledgement, a hierarchy class or a cited verdict on a
  stateless hole or gap (the borders record's `owed`) that
  `pipeline/config/borders/acknowledged.yaml` does not list as a known gap the owner acknowledged,
  naming each such place by its id. A release naming a new steps notice needs `app/credits.html` to
  link it (`credits.test.ts` fails until it does).
- `uv run prebuild wikidata` exports the event index's classes
  (`pipeline/config/event-classes.yaml`) from QLever's public Wikidata endpoint into
  `sources/wikidata-events-<date>/` in the raw-data folder, one class at a time, and appends its
  pin to `pipeline/sources.toml` (commit it); delete the last export's pin by hand first. The
  `events` stage turns the pinned export into the scored table `ev/events.tsv.gz` in the profile's
  output root (`docs/design/streaming.md` 3.4).
- `uv run prebuild fetch` downloads what is missing from `pipeline/sources.toml` into the raw-data
  folder and checks every sha256. `uv run prebuild excerpts` rewrites the committed excerpts in
  `pipeline/tests/data/` from it, reproducing them byte for byte; commit what it changes.

## Hosting

- App: Cloudflare Pages project `wander` on `wander.traviscole.xyz`. CI deploys `main` after the
  tests pass, using the `CLOUDFLARE_API_TOKEN` repository secret.
- Data: the R2 bucket `wander-data` on `wander-data.traviscole.xyz`. Keys are never overwritten or
  deleted in v1. Objects under `_smoke/` are the hosting checks from issue #1.
- `wrangler` covers the R2 bucket, objects and Pages. Zone rules and DNS are edited in the
  dashboard.
- `npm run publish-data` writes R2 over its S3 API with the credentials in
  `~/.config/wander/r2.env`, outside the repo (never print them, never use the `~/.aws` profiles).
  CI holds no R2 credentials.

## Data

Raw sources live outside the repo in the raw-data folder `~/projects/wander-data` (see its
`README.md` and `manifest.json`); not to be confused with the R2 bucket of the same name. The
prebuild reads that folder from `$WANDER_DATA`, defaulting to `~/projects/wander-data`, and
`pipeline/sources.toml` is the registry that pins each input; the build does not read
`manifest.json`. Raw data (about 13 GB, with GEBCO unzipped) is never committed. Tests run on small
excerpts committed to the repo (`npm run fixture`, then `npm run data -- --profile fixture` and
`?data=fixture` walks the app on them), and `npm run dev` reads production data, so a fresh clone
works without the raw-data folder.

## Working here

- Work is tracked in GitHub issues on `tcole333/wander`.
- `AGENTS.md` covers the shared workflow. Either Claude or Codex can work directly with the
  owner from design through implementation, visual review, data publication, push, pull request,
  merge and deployment. The same checks and credential handling apply to both agents.
- `scripts/worktree.sh add <path> <branch> [<start>]` makes a worktree ready to test in: npm ci,
  uv sync, links to the main checkout's global bake and the fixture (from the store when it holds
  those inputs). `scripts/worktree.sh remove <path>` deletes the links before removing it.
- Small commits in conventional-commit form (`feat(app): ...`, `fix(pipeline): ...`).
- Before a push, `npm run gate` in `app/` on the committed tree: it runs what the change since
  origin/main calls for (nothing for docs; lint, typecheck, Vitest and `npm run e2e:gpu` for app
  inputs; ruff and pytest for the pipeline, with the fixture and Vitest, and e2e unless the
  fixture came out the same as the base's) and records the tree in `build/gate/`. The tracked
  `.githooks/pre-push` refuses a push whose tree has no record unless it changes only docs; turn
  it on once with `git config core.hooksPath .githooks` in the main checkout, which every worktree
  shares, and use `git push --no-verify` only in an emergency. Every test that runs locally
  passes before a push, and CI, which runs on every pull request, passes before a merge,
  SwiftShader e2e included; there are no unrelated failures. `npm run gate -- --swiftshader`
  adds local SwiftShader for the cases the `npm run e2e` bullet names.
- Run e2e only as `npm run e2e[:gpu] -- <args>` (`--workers=1` for a single spec): the script
  takes the machine-wide e2e lock, so no brief needs a lock of its own, and a bare
  `npx playwright test` skips it.
- Heavy work queues for one of two machine-wide slots: `npm test`, the e2e scripts, every
  `uv run prebuild` and every pytest run take one (`app/scripts/slot.sh`,
  `pipeline/src/prebuild/slots.py`; `WANDER_HEAVY_SLOTS` changes the count). A direct `npx vitest`
  ignores them.
- Check visual work in a real browser with a real GPU. Headless Chromium on this Mac can use the
  GPU with `--use-angle=metal`; SwiftShader screenshots misrepresent rendering and timing.
- Performance is measured on this MacBook Pro (Apple M5) for now, at 1440x900, with the lite
  quality tier forced for lite-tier checks as a rough low-end proxy. Lower-end machines get checked
  before launch.

## Writing

- Docs state goals, decisions, and the reason for each, plainly. No approval steps, receipts, or
  hedging boilerplate.
- User-facing copy is plain, vivid history in the present tense. It never describes what the app
  does or does not show, except on failure plates, which say plainly what went wrong and how to
  fix it.
