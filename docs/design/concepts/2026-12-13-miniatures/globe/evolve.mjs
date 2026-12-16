import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { studyPlugin } from './studio.mjs';
import { subjects, duration, fps } from './timeline.mjs';
const require = createRequire(resolve('package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { startDataServer } = await import(pathToFileURL(resolve('scripts/dataServer.ts')));
const { dayFromHistorical } = await import(pathToFileURL(resolve('src/story/dates.ts')));
const args = process.argv.slice(2),
  cast = args.includes('--brass'),
  region = args.includes('--sound') || cast,
  live = !args.length || (region && !args.includes('--stills') && !args.includes('--film'));
if (!live && !args.some((arg) => ['--stills', '--film'].includes(arg)))
  throw Error('Use --stills or --film with --sound, harbor or town');
const output = resolve(
  process.env.WANDER_STUDY_OUTPUT ||
    (cast
      ? '../build/miniatures/brass'
      : region
        ? '../build/miniatures/sound'
        : '../build/miniatures/growth'),
);
const data = await startDataServer({ profile: 'global', repo: resolve('..'), port: 0 });
const urlFor = (kind) =>
  '/prototype.html?ui=0&data=' +
  encodeURIComponent(data.url) +
  '&study=' +
  kind +
  (live ? '&live=1' : '') +
  (kind === 'sound' && cast ? '&finish=brass' : '');
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: live ? (region ? 5188 : 5187) : 0, open: false, hmr: false },
  plugins: [
    studyPlugin,
    {
      name: 'study-links',
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (['/', '/harbor', '/town', '/sound', '/brass'].includes(req.url)) {
            res.writeHead(302, {
              Location:
                req.url === '/brass'
                  ? urlFor('sound') + (cast ? '' : '&finish=brass')
                  : urlFor(req.url === '/' ? (region ? 'sound' : 'harbor') : req.url.slice(1)),
            });
            res.end();
          } else next();
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  const host = server.resolvedUrls.local[0];
  console.log('Study at', host);
  if (live) {
    await new Promise((done) => {
      process.once('SIGINT', done);
      process.once('SIGTERM', done);
    });
  } else {
    const { chromium } = require('playwright');
    mkdirSync(output, { recursive: true });
    browser = await chromium.launch({ args: ['--use-angle=metal'] });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: Number(process.env.WANDER_STUDY_DPR || 1),
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(0, 360));
        console.error(errors.at(-1));
      }
    });
    await page.route('**/*', (r) =>
      [new URL(host).origin, data.url].includes(new URL(r.request().url()).origin)
        ? r.continue()
        : r.abort(),
    );
    if (region) {
      const { captureSound } = await import('./sound-capture.mjs');
      await page.goto(new URL(urlFor('sound'), host).href);
      await captureSound(page, output, args);
    }
    for (const [kind, info] of Object.entries(region ? {} : subjects)) {
      if ((args.includes('harbor') || args.includes('town')) && !args.includes(kind)) continue;
      const day = (year) => dayFromHistorical({ year, month: 6, day: 1 });
      await page.goto(new URL(urlFor(kind), host).href);
      await page.waitForFunction(
        () =>
          window.__proto?.error ||
          (window.__mountStudy && window.__worldTime && window.__exploreEvents),
        null,
        { timeout: 45000 },
      );
      const err = await page.evaluate(() => window.__proto.error);
      if (err) throw Error(err);
      await page.evaluate(
        ({ kind, info, when }) => {
          const [lon, lat, viewKm, tilt, heading] = info.view;
          window.__proto.view({ lon, lat, viewKm, tilt, heading }, true);
          const clock = window.__worldTime;
          clock.seek(when);
          const { start, end } = clock.span();
          clock.zoom((info.span * 365.2425) / (end - start));
          clock.seek(when);
          window.__exploreEvents.focus(null);
          window.__mountStudy({ ...info, type: kind });
        },
        { kind, info, when: day(info.years[0]) },
      );
      const settle = async () => {
        await page.waitForTimeout(260);
        await page.waitForFunction(
          () => window.__proto.ready() && window.__exploreEvents.settled(),
          null,
          { timeout: 50000 },
        );
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(150);
      };
      await settle();
      await page.evaluate(() => window.__seatModel());
      const seek = (when) =>
        page.evaluate(async (d) => {
          window.__worldTime.seek(d);
          await new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          );
        }, when);
      const snapshots = {};
      const inspect = () =>
        page.evaluate(() => ({
          ...window.__studyStatus,
          view: window.__proto.stats().view,
          box: window.__studyBounds(),
          day: window.__worldTime.state().day,
        }));
      if (args.includes('--stills')) {
        for (const year of [...info.years, ...info.years.slice(0, -1).reverse()]) {
          await seek(day(year));
          await settle();
          const shot = await inspect();
          if (shot.day !== day(year) || Math.floor(shot.year) !== year || !shot.active.length)
            throw Error('Date ' + year);
          if (snapshots[year]) {
            if (JSON.stringify(shot) !== JSON.stringify(snapshots[year]))
              throw Error('Reversal ' + JSON.stringify([shot, snapshots[year]]));
          } else {
            console.log(kind, year, shot.active.length, shot.box, shot.contact);
            snapshots[year] = shot;
            await page.screenshot({
              path: resolve(output, kind + '-' + year + '.jpg'),
              type: 'jpeg',
              quality: 96,
            });
          }
        }
        console.log(kind, 'reversal OK');
        writeFileSync(resolve(output, kind + '.json'), JSON.stringify(snapshots, null, 2));
      }
      if (args.includes('--film')) {
        const frames = resolve(output, 'frames');
        mkdirSync(frames, { recursive: true });
        const begin = day(info.years[0]),
          end = day(info.years.at(-1));
        // Sample the clock itself so different rendering speeds give the same dates.
        const count = duration * fps;
        for (let i = 0; i < count; i++) {
          const when = Math.round(begin + ((end - begin) * i) / (count - 1));
          await seek(when);
          if (i === 0 || i === count - 1) await settle();
          if (i % 60 === 0 || i === count - 1) {
            const shot = await inspect();
            if (shot.day !== when || !shot.active.length)
              throw Error('Frame ' + i + ' ' + JSON.stringify(shot));
            console.log(kind, 'frame', i, Math.floor(shot.year), shot.active.length);
          }
          const path = resolve(frames, kind + '-' + String(i).padStart(4, '0') + '.jpg');
          await page.screenshot({ path, type: 'jpeg', quality: 93 });
        }
      }
    }
    if (errors.length) throw Error(errors.join('\n'));
  }
} finally {
  await browser?.close();
  await server.close();
  await data.close();
}
