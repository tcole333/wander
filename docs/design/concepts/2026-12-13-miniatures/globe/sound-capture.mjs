// Render the same geographic and calendar views that the interactive study uses.
import { resolve } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
export async function captureSound(p, dir, args) {
  await p.waitForFunction(() => window.__placeReady, null, { timeout: 45000 });
  const wait = (ms) => p.waitForTimeout(ms);
  const view = async (key, year, scale = 1, names = true) => {
    await p.evaluate(
      ([key, year, scale, names]) => {
        const s = window.__sound;
        s.viewAt(key);
        s.seek(year);
        s.scale(scale);
        s.names(names);
      },
      [key, year, scale, names],
    );
  };
  const settle = async () => {
    await wait(260);
    await p.waitForFunction(
      () => window.__proto.ready() && window.__exploreEvents.settled(),
      null,
      { timeout: 14000 },
    );
    await wait(170);
  };
  const inspect = () =>
    p.evaluate(() => ({
      ...window.__studyStatus,
      view: window.__proto.stats().view,
      day: window.__worldTime.state().day,
    }));

  const snap = async (name, quality = 93) =>
    p.screenshot({ path: resolve(dir, name + '.jpg'), type: 'jpeg', quality });

  const ks = ['coast', 'sound', 'north', 'south'],
    years = [1150, 1250, 1350, 1429, 1500];
  const cases = {};
  async function snapshot(k, y, scale = 1) {
    const name = [k, y, Math.round(scale * 100)].join('-');
    await view(k, y, scale);
    await settle();
    const { year, sites, visibleTriangles, draws, factor, brass, day, view: v } = await inspect();
    if (brass !== args.includes('--brass')) throw Error('Unexpected finish');
    const { labels, marks } = await p.evaluate(() => ({
      labels: [...document.querySelectorAll('.sound-name')]
        .filter((e) => !e.hidden)
        .map((e) => e.textContent),
      marks: window.__exploreEvents
        .placed()
        .filter((m) => m.alpha > 0.9)
        .map((m) => [m.id, Math.round(m.x), Math.round(m.y), Math.round(m.rPx)]),
    }));
    if (!sites.length || Math.floor(year) !== y || factor !== scale)
      throw Error('Unexpected year or size ' + name);
    const state = { year, day, brass, view: v, sites, visibleTriangles, draws, factor, labels };
    if (cases[name]) {
      const { marks: old, ...expected } = cases[name];
      if (JSON.stringify(state) !== JSON.stringify(expected))
        throw Error(
          'Rewind failed at ' + name + ' ' + JSON.stringify([state, expected]).slice(0, 440),
        );
      return;
    }
    cases[name] = { ...state, marks };
    if (scale === 1) console.log(name, visibleTriangles, labels.join(' '));
    await snap(name, 94);
  }
  async function stills() {
    for (const k of ks) {
      for (const y of years) await snapshot(k, y);
      for (const y of years.slice(0, -1).reverse()) await snapshot(k, y);
      console.log(k, 'rewind OK');
      for (const size of [0.7, 1.45]) for (const y of years) await snapshot(k, y, size);
      writeFileSync(resolve(dir, 'cases.json'), JSON.stringify(cases, null, 2));
    }
  }
  async function film() {
    const folder = resolve(dir, 'frames');
    mkdirSync(folder, { recursive: true });
    const stops = await p.evaluate(() => window.__sound.stops);
    const framesPerSecond = 24;
    // Seconds, camera position, year and miniature size. Hold either the date
    // or the viewpoint still so it is easy to tell which has changed.
    const keys = [
      [0, 'sound', 1500, 1],
      [1, 'sound', 1500, 1],
      [3.4, 'coast', 1500, 1],
      [4.5, 'coast', 1500, 1],
      [6.6, 'sound', 1500, 1],
      [8.7, 'sound', 1150, 1],
      [9.5, 'sound', 1150, 1],
      [15.4, 'sound', 1500, 1],
      [17.6, 'south', 1500, 1],
      [19, 'south', 1500, 1],
      [21.1, 'sound', 1500, 1],
      [23.2, 'north', 1500, 1],
      [24.5, 'north', 1500, 1],
      [26.1, 'north', 1400, 1],
      [28.1, 'north', 1500, 1],
      [30.6, 'sound', 1500, 1],
      [32.1, 'sound', 1500, 0.7],
      [34.8, 'sound', 1500, 1.45],
      [36.4, 'sound', 1500, 1],
      [37.5, 'sound', 1500, 1],
    ];
    await view('sound', 1500);
    await settle();
    const length = Math.round(framesPerSecond * keys.at(-1)[0]);
    for (let i = 0; i < length; i++) {
      const t = i / framesPerSecond;
      const j = keys.findIndex(([sec]) => sec > t);
      const [t0, k0, y0, s0] = keys[j - 1],
        [t1, k1, y1, s1] = keys[j];
      const u = (t - t0) / (t1 - t0),
        ease = u * u * (3 - 2 * u),
        mix = (x, y) => x + (y - x) * ease;
      const pose = stops[k0].map((a, j) => mix(a, stops[k1][j]));
      const when = Math.round(mix(y0, y1)),
        size = Math.round(mix(s0, s1) * 100) / 100;
      await p.evaluate(
        async ([pose, when, size]) => {
          const api = window.__sound;
          api.viewAt(pose);
          api.seek(when);
          api.scale(size);
          await new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          );
        },
        [pose, when, size],
      );
      if (i % 72 === 0 || i === length - 1) {
        const { year, view, sites } = await inspect();
        if (Math.floor(year) !== when || !sites.length)
          throw Error('Film clock mismatch on frame ' + i);
        console.log('frame', i, view.viewKm, when, size);
      }
      await p.screenshot({
        path: resolve(folder, String(i).padStart(4, '0') + '.jpg'),
        type: 'jpeg',
        quality: 91,
      });
    }
  }
  if (args.includes('--stills')) await stills();
  if (args.includes('--film')) await film();
}
