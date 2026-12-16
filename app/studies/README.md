# Journal studies

Landfall follows the contract behind a North Sea pipeline. Energy carries the book across the globe. Power changes the subject with the visitor’s distance from the ground.

These studies use the local global build. In the app directory start `npm run data -- --profile global` and `npm run dev -- --host 127.0.0.1 --port 5196`. Open `/studies/landfall/`, `/studies/energy/` or `/energy/?data=global`. To reproduce the Power review, run `npm run e2e:gpu -- --config studies/power/study.config.js --workers=1`. The images go under `build/review/power` at the repository root.

## Release check

From app, run `npm run e2e:gpu -- --config studies/power/release.config.js --workers=1` where the global bake is available. This starts the built site and global data together on the test ports. It checks the lobby, the story card and the five scales with their margin notes. Images go to `build/review/release`. The smaller fixture stops at 1,920 km over Ekofisk.
