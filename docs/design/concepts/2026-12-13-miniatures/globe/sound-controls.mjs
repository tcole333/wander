import { historicalCivil, dayFromHistorical } from '../story/dates';
const stops = {
  coast: [12.63, 55.81, 260, 42, 3],
  sound: [12.67, 55.787, 138, 46, 3],
  south: [12.99, 55.66, 74, 38, -17],
  north: [12.659, 56.037, 60, 55, 7],
};
const date = (year) => dayFromHistorical({ year, month: 5, day: 1 });
const begin = date(1150),
  end = date(1500);
const raf = () => new Promise((done) => requestAnimationFrame(done));
export function controls(sites) {
  let brass = new URLSearchParams(location.search).get('finish') === 'brass';
  let clock,
    globe,
    scale = 1,
    names = true,
    viewWidth = 138;
  const year = () => historicalCivil(Math.floor(clock.state().day)).year;
  function currentYear() {
    const y = year(),
      jan = (n) => dayFromHistorical({ year: n, month: 1, day: 1 });
    return y < 1150 || y > 1500 ? y : y + (clock.state().day - jan(y)) / (jan(y + 1) - jan(y));
  }
  function factor() {
    return scale;
  }
  function viewAt(key, instant = true) {
    const [lon, lat, viewKm, tilt, heading] = Array.isArray(key) ? key : stops[key];
    globe.view({ lon, lat, viewKm, tilt, heading }, instant);
  }
  const labels = sites.map(({ name }) => {
    const el = document.createElement('span');
    el.textContent = name;
    el.hidden = true;
    el.className = 'sound-name';
    document.body.append(el);
    return el;
  });
  const hide = () => {
    viewWidth = Infinity;
    labels.forEach((el) => {
      if (!el.hidden) el.hidden = true;
    });
  };
  function draw(list, view) {
    viewWidth = view.viewKm;
    const occupied = [];
    for (const [i, el] of labels.entries()) {
      const point = list.find((s) => s.i === i);
      if (
        !names ||
        !point ||
        view.viewKm > 295 ||
        Math.abs(view.lat - sites[i].at[1]) > 8 ||
        Math.abs(view.lon - sites[i].at[0]) > 12
      ) {
        el.hidden = true;
        continue;
      }
      let {
        x,
        extent: [, top, , bottom],
      } = point;
      if (i === 4 || i === 5)
        x += Math.round(Math.min(1, Math.max(0, (view.viewKm - 160) / 70)) * (i === 4 ? -23 : 28));
      if (bottom > innerHeight - 146 && bottom < innerHeight - 90) bottom = top - 29;
      if (x < 57 || x > innerWidth - 57 || top < 0 || bottom < 18 || bottom > innerHeight - 145) {
        el.hidden = true;
        continue;
      }
      if (occupied.some(([u, v]) => Math.abs(x - u) < 106 && Math.abs(bottom - v) < 24)) {
        el.hidden = true;
        continue;
      }
      occupied.push([x, bottom]);
      el.style.transform = 'translate(' + x + 'px,' + (bottom + 3) + 'px) translateX(-50%)';
      if (el.hidden) el.hidden = false;
    }
  }
  // The panel directs Explore. The geometry always reads the actual world day.
  function panel() {
    const panel = document.createElement('aside');
    panel.id = 'sound-panel';
    panel.setAttribute('aria-label', 'Øresund through time');
    panel.innerHTML = `
     <style>
     #sound-panel{position:fixed;right:68px;top:14px;box-sizing:border-box;width:298px;
      background:var(--brushed),linear-gradient(125deg,#463425,#1f160f 70%,#130d08);
      padding:17px 20px 15px;border:2px solid var(--brass);box-shadow:var(--cast);outline:1px solid #ab8b5480;outline-offset:-7px;
      color:var(--ivory);font:15px/1.3 var(--reading);z-index:10}
     #sound-panel *{font-weight:400}
     #sound-panel header,#sound-panel nav,#sound-panel footer,#sound-panel .sp-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
     #sound-panel header{font:19px/1.35 var(--display);color:var(--brass-hi)}
     #sound-panel span[data-width]{margin-left:auto;font:14px var(--reading);font-variant-numeric:tabular-nums;color:var(--ivory)}
     #sound-panel button{font:inherit;cursor:pointer;background:transparent;color:var(--brass-hi);border:0;padding:0;line-height:1.6}
     #sound-panel button:hover,#sound-panel button[aria-pressed=true]{color:#fff1cf;text-decoration:underline;text-underline-offset:4px}
     #sound-panel [data-fold]{width:20px;line-height:1}
     #sound-panel .sp-views{border-block:1px solid #ba905d80;padding:5px 0 7px;margin:9px 0}
     #sound-panel [data-date]{font:18px var(--display);font-variant-numeric:tabular-nums}
     #sound-panel [data-play]{min-width:68px;background:var(--fiber),var(--vellum-light),var(--vellum-ground);
        border:1px solid var(--brass);color:var(--ink);box-shadow:var(--cast-near);text-shadow:var(--engraved)}
     #sound-panel button[data-play]:hover{color:var(--ink);filter:brightness(1.1)}
     #sound-panel input[type=range]{display:block;width:100%;height:20px;appearance:none;margin:4px 0 0;cursor:ew-resize;
        background:linear-gradient(var(--brass-lo),#1a0f06 50%,var(--brass-hi)) center/100% 5px no-repeat}
     #sound-panel input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border:2px solid #d5ac68;border-radius:100%;
        background:radial-gradient(circle at 35% 32%,#df9c92,#85273a 33%,#2c070a 70%);box-shadow:var(--cast-near)}
     #sound-panel input[type=range]::-moz-range-thumb{width:13px;height:13px;border:2px solid #d5ac68;border-radius:100%;background:var(--garnet)}
     #sound-panel footer{margin-top:7px;border-top:1px solid #ba905d80;padding-top:7px}
     #sound-panel [data-names]{accent-color:var(--garnet);margin:0 4px 1px 0;vertical-align:middle}
     #sound-panel label{cursor:pointer}
     #sound-panel .finish{border-top:1px solid #ba905d80;margin-top:7px;padding-top:6px}
     #sound-panel [hidden]{display:none}
     @media(max-width:1340px),(max-aspect-ratio:3/2){#sound-panel{top:10px;right:61px;transform:scale(.85);transform-origin:top right}}
     @media(max-width:800px){#sound-panel{transform:scale(.72);right:45px}}
     </style>
     <header>Øresund <span data-width></span><button data-fold aria-label="Toggle controls" aria-expanded="true">−</button></header>
     <div data-body>
     <nav class="sp-views" aria-label="Camera"><button data-view="coast">Region</button><button data-view="sound">Strait</button><button data-view="north">North</button><button data-view="south">South</button></nav>
     <div class="sp-row"><span data-date></span><button data-play>Play</button></div>
     <input data-time type="range" min="${begin}" max="${end}" step="1" value="${end}" aria-label="Year">
     <nav aria-label="Years">${[1150, 1250, 1350, 1429, 1500].map((y) => '<button data-year="' + y + '">' + y + '</button>').join('')}</nav>
     <footer><button data-reset title="Reset size to 100%">Size · 100%</button><label><input type="checkbox" checked data-names>Names</label></footer>
     <input type="range" aria-label="Miniature size in percent" min="55" max="150" step="5" value="100" data-size>
     <nav class="finish" aria-label="Finish"><span>Finish</span><button data-cast="no">Original</button><button data-cast="yes">Cast brass</button></nav>
     </div>`;
    document.body.append(panel);
    const $ = (s) => panel.querySelector(s),
      play = $('[data-play]'),
      ruler = $('[data-time]'),
      slider = $('[data-size]'),
      body = $('[data-body]');
    const buttons = panel.querySelectorAll('[data-view]'),
      years = panel.querySelectorAll('[data-year]');
    let playing = false,
      base,
      began,
      prevDay,
      prevWidth;
    const pause = () => {
      playing = false;
      play.textContent = 'Play';
    };
    const jump = (d) => {
      pause();
      clock.seek(d);
    };
    $('[data-fold]').onclick = (event) => {
      body.hidden = !body.hidden;
      event.currentTarget.textContent = body.hidden ? '+' : '−';
      event.currentTarget.setAttribute('aria-expanded', String(!body.hidden));
    };
    const finishes = panel.querySelectorAll('[data-cast]');
    for (const b of finishes) b.onclick = () => (brass = b.dataset.cast === 'yes');
    let lastBrass;
    for (const b of buttons)
      b.onclick = () =>
        viewAt(b.dataset.view, matchMedia('(prefers-reduced-motion: reduce)').matches);
    for (const b of years) b.onclick = () => jump(date(Number(b.dataset.year)));
    play.onclick = () => {
      if (playing) return pause();
      const now = clock.state().day;
      base = now < begin || now >= end ? begin : now;
      began = performance.now();
      playing = true;
      play.textContent = 'Pause';
    };
    ruler.oninput = () => jump(ruler.valueAsNumber);
    slider.oninput = () => (scale = slider.valueAsNumber / 100);
    $('[data-reset]').onclick = () => (scale = 1);
    $('[data-names]').onchange = (e) => (names = e.target.checked);
    panel.addEventListener('keydown', (e) => e.stopPropagation());
    for (const type of ['pointerdown', 'wheel', 'keydown'])
      window.addEventListener(
        type,
        (e) => {
          if (playing && !panel.contains(e.target)) pause();
        },
        { capture: true, passive: true },
      );
    function update(t) {
      if (!panel.isConnected || clock !== window.__worldTime) {
        panel.remove();
        hide();
        return;
      }
      if (playing) {
        const d = Math.min(end, base + ((t - began) * (end - begin)) / 18000);
        clock.seek(d);
        if (d === end) pause();
      }
      if (lastBrass !== brass) {
        for (const b of finishes)
          b.setAttribute('aria-pressed', String((b.dataset.cast === 'yes') === brass));
        lastBrass = brass;
      }
      const day = clock.state().day;
      if (day !== prevDay) {
        prevDay = day;
        const y = year();
        ruler.valueAsNumber = Math.round(day);
        const text = y < 1150 || y > 1500 ? 'Outside 1150–1500' : y + ' CE';
        $('[data-date]').textContent = text;
        ruler.setAttribute('aria-valuetext', text);
        for (const b of years) b.setAttribute('aria-pressed', String(Number(b.dataset.year) === y));
      }
      const width = Math.round(viewWidth);
      if (width !== prevWidth) {
        prevWidth = width;
        $('[data-width]').textContent = width >= 760 ? 'Zoom in' : width + ' km';
        for (const b of buttons)
          b.setAttribute('aria-pressed', String(width === stops[b.dataset.view][2]));
      }
      if (slider.valueAsNumber !== Math.round(scale * 100))
        slider.valueAsNumber = Math.round(scale * 100);
      const text = 'Size · ' + Math.round(scale * 100) + '%';
      if ($('[data-reset]').textContent !== text) $('[data-reset]').textContent = text;
      $('[data-names]').checked = names;
      requestAnimationFrame(update);
    }
    update(performance.now());
  }
  async function start(patch) {
    while (!window.__proto?.ready || !window.__worldTime || !window.__exploreEvents) await raf();
    globe = window.__proto;
    clock = window.__worldTime;
    const el = document.createElement('style');
    el.textContent = `.wu-meanwhile{display:none!important}.sound-name{position:fixed;z-index:6;pointer-events:none;left:0;top:0;
       font:15px var(--display);color:#f3d39c;text-shadow:0 1px 3px #100703,1px 1px 3px #100703,-1px -1px 3px #100703,0 0 7px #100703}`;
    document.head.append(el);
    viewAt('sound');
    clock.seek(end);
    const { start, end: finish } = clock.span();
    clock.zoom((220 * 365.2425) / (finish - start));
    clock.seek(end);
    window.__exploreEvents.focus(null);
    window.__mountStudy(patch);
    window.__sound = {
      stops,
      viewAt,
      seek: (y) => clock.seek(date(y)),
      scale: (s) => {
        scale = s;
      },
      finish: (b) => (brass = b),
      names: (b) => (names = b),
    };
    document.title = 'Øresund · Wander';
    await new Promise((done) => setTimeout(done, 260));
    while (!globe.ready() || !window.__exploreEvents.settled()) await raf();
    if (!location.search.includes('clean=1')) panel();
    window.__placeReady = true;
  }
  return { start, draw, hide, factor, currentYear, brass: () => brass };
}
