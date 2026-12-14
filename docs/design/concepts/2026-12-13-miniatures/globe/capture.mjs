// A local design study. Run from app/ with the global data build available.
// The Vite plugin lives only for this capture and never edits the app on disk.
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = dirname(fileURLToPath(import.meta.url));

const dir = resolve(process.env.WANDER_STUDY_OUTPUT || '../build/miniatures/globe');
mkdirSync(dir, { recursive: true });
const require = createRequire(resolve('package.json'));
const { chromium } = require('playwright');
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { startDataServer } = await import(pathToFileURL(resolve('scripts/dataServer.ts')));
const { dayFromHistorical } = await import(pathToFileURL(resolve('src/story/dates.ts')));
const views = JSON.parse(readFileSync(resolve(root, 'views.json'), 'utf8'));
const args = process.argv.slice(2);
const requested = args.filter((n) => n !== '--orbit' && n !== '--glb');
for (const name of requested)
  if (!views.some((v) => v.name === name)) throw Error('No view named ' + name);

const studyPlugin = {
  name: 'wander-miniature-study',
  enforce: 'pre',
  resolveId(id) {
    if (id === 'virtual:encounters') return resolve('src/walk/encounters.js');
    if (id === 'virtual:casts') return resolve('src/walk/casts.js');
    if (id === 'virtual:miniatures') return resolve('src/walk/localMiniature.js');
  },
  load(id) {
    if (id === resolve('src/walk/encounters.js'))
      return readFileSync(resolve(root, 'encounters.mjs'), 'utf8');
    if (id === resolve('src/walk/casts.js'))
      return readFileSync(resolve(root, 'casts.mjs'), 'utf8');
    if (id === resolve('src/walk/localMiniature.js'))
      return readFileSync(resolve(root, 'models.mjs'), 'utf8');
  },
  transform(src, id) {
    if (!id.endsWith('/src/walk/boot.ts')) return;
    const render = 'museum.render(camera);',
      loop = 'renderer.setAnimationLoop((now:';
    if (!src.includes(render) || !src.includes(loop))
      throw Error('Check the frame hooks in walk/boot.ts');
    return (
      "import {study} from 'virtual:miniatures';\n" +
      src
        .replace(loop, 'const drawStudy=study({museum,renderer,look});\n  ' + loop)
        .replace(render, 'drawStudy(camera,drawn);\n    ' + render)
    );
  },
};
async function record(page, scene) {
  const name = scene.name;
  const { spawn } = await import('node:child_process');
  const { once } = await import('node:events');
  const movie = resolve(dir, name + '-orbit.mp4');
  const encode = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-r',
      '30',
      '-i',
      '-',
      '-an',
      '-vcodec',
      'libx264',
      '-crf',
      '15',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      movie,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  const finished = once(encode, 'close');
  try {
    const total = 240;
    for (let i = 0; i < total; i++) {
      const t = (1 - Math.cos((2 * Math.PI * i) / total)) / 2;
      const [lon, lat, viewKm, tilt, heading] = scene.orbit[0].map(
        (x, k) => x * (1 - t) + scene.orbit[1][k] * t,
      );
      await page.evaluate(
        (view) =>
          new Promise((done) => {
            window.__proto.view(view, true);
            requestAnimationFrame(() => requestAnimationFrame(() => done(true)));
          }),
        { lon, lat, viewKm, tilt, heading },
      );
      if (i === 0 || i === 120) await page.waitForTimeout(700);
      const data = await page.screenshot({ type: 'jpeg', quality: 96 });
      if (!encode.stdin.write(data)) await once(encode.stdin, 'drain');
      if (i % 60 === 0) console.log('orbit', name, i);
    }
  } finally {
    encode.stdin.end();
  }
  const [code] = await finished;
  if (code) throw Error('movie ' + code);
  console.log(movie);
}

let browser, server, data;
try {
  data = await startDataServer({ profile: 'global', repo: resolve('..'), port: 0 });
  server = await createServer({
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, open: false, hmr: false },
    plugins: [studyPlugin],
  });
  await server.listen();
  const local = server.resolvedUrls.local[0];
  browser = await chromium.launch({ args: ['--use-angle=metal'] });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: Number(process.env.WANDER_STUDY_DPR || 1),
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500));
  });
  await page.route('**/*', (r) =>
    [new URL(local).origin, data.url].includes(new URL(r.request().url()).origin)
      ? r.continue()
      : r.abort(),
  );
  let prev;

  for (const scene of views) {
    const { name, view, year, model, month = 6, day = 1 } = scene;
    if (requested.length && !requested.includes(name)) continue;
    if (prev !== model.type) {
      await page.goto(
        local + 'prototype.html?ui=0&data=' + encodeURIComponent(data.url) + '&study=' + model.type,
      );
      await page.waitForFunction(
        () =>
          window.__proto?.error ||
          (window.__mountStudy && window.__worldTime && window.__exploreEvents),
        null,
        { timeout: 65000 },
      );
      const err = await page.evaluate(() => window.__proto.error);
      if (err) throw Error(err);
      console.log(
        await page.evaluate(() => {
          const gl = document.querySelector('canvas').getContext('webgl2');
          return gl?.getParameter(
            gl?.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL,
          );
        }),
      );

      if (args.includes('--glb')) {
        const bytes = await page.evaluate(() => window.__exportCast());
        const target = resolve(dir, model.type + '.glb');
        writeFileSync(target, Buffer.from(bytes, 'base64'));
        console.log('Round-trip verified', target);
      }
      prev = model.type;
    }
    const date = dayFromHistorical({ year, month, day });
    await page.evaluate(
      ({ view, date, model, spanDays }) => {
        const [lon, lat, viewKm, tilt, heading] = view;
        window.__proto.view({ lon, lat, viewKm, tilt, heading }, true);
        const time = window.__worldTime;
        time.seek(date);
        const { start, end } = time.span();
        time.zoom(spanDays / (end - start), 0.5);
        time.seek(date);
        window.__exploreEvents.focus(null);
        window.__mountStudy(model);
      },
      { view, date, model, spanDays: scene.spanDays ?? 14 * 365.2425 },
    );
    await page.waitForTimeout(440);
    await page.waitForFunction(
      () => window.__proto.ready() && window.__exploreEvents.settled(),
      null,
      { timeout: 65000 },
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__seatModel());
    await page.waitForTimeout(300);
    const meta = await page.evaluate(() => ({
      object: { ...window.__studyStatus, box: window.__studyBounds() },
      view: window.__proto.stats().view,
      day: window.__worldTime.state().day,
    }));
    if (meta.day !== date) throw Error('Unexpected clock for ' + name);
    console.log(name, meta);
    writeFileSync(resolve(dir, name + '.json'), JSON.stringify(meta));
    await page.screenshot({ path: resolve(dir, name + '.jpg'), quality: 97, type: 'jpeg' });
    await page.screenshot({
      path: resolve(dir, name + '-detail.png'),
      clip: { x: 412, y: 140, width: 640, height: 520 },
    });
    await page.evaluate(() => window.__mountStudy(null));
    await page.waitForTimeout(350);

    const bare = await page.evaluate(() => window.__proto.stats().view);
    if (JSON.stringify(bare) !== JSON.stringify(meta.view)) throw Error('Camera moved for ' + name);
    await page.screenshot({ path: resolve(dir, name + '-bare.jpg'), quality: 97, type: 'jpeg' });

    if (args.includes('--orbit') && scene.orbit) {
      await page.evaluate((m) => {
        window.__mountStudy(m);
        window.__seatModel();
      }, model);
      await record(page, scene);
    }
    if (errors.length) throw Error(errors.join('\n'));
  }
  console.log('Frames in', dir);
} finally {
  await browser?.close();
  await server?.close();
  await data?.close();
}
