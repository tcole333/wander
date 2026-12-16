export const subjects = {
  harbor: {
    place: 'Singapore',
    label: 'Trading harbor',
    at: [103.836, 1.257],
    scale: 19.8,
    spin: 12,
    view: [103.84, 1.287, 81, 60, 18],
    years: [1830, 1875, 1913, 1978, 1992],
    span: 80,
  },
  town: {
    place: 'Kraków',
    label: 'Settlement',
    at: [19.884, 50.19],
    scale: 24,
    spin: 8,
    view: [19.89, 50.211, 106, 53, 11],
    years: [950, 1150, 1280, 1365, 1500],
    span: 240,
  },
};
export const duration = 15,
  fps = 24;
// The live study controls write to the same clock as Explore's brass ruler.
// Keep this module importable by the capture script without a DOM or Three.
export function mountTimeline(kind, dayFromHistorical, historicalCivil) {
  const info = subjects[kind],
    next = kind === 'town' ? 'harbor' : 'town';
  const { place, years, label } = info;
  const day = (year) => dayFromHistorical({ year, month: 6, day: 1 });
  const first = day(years[0]),
    last = day(years.at(-1));
  const stages =
    kind === 'town'
      ? [
          [950, 'Timber hall on Wawel Hill'],
          [1030, 'Stone on the hill'],
          [1144, 'Houses below Wawel'],
          [1257, 'A new market square'],
          [1292, 'Walls around the market'],
          [1365, 'A walled town'],
          [1478, 'A spire above the roofs'],
        ]
      : [
          [1830, 'Sailing junk and cargo boat'],
          [1838, 'Storehouses on the pier'],
          [1854, 'Sail and steam'],
          [1892, 'A crane on the wharf'],
          [1940, 'Steam at the quayside'],
          [1962, 'The waterfront changes'],
          [1972, 'Container traffic'],
          [1982, 'A second gantry'],
        ];
  const raf = () => new Promise((done) => requestAnimationFrame(done));
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  async function start() {
    while (
      !window.__proto?.view ||
      !window.__worldTime ||
      !window.__mountStudy ||
      !window.__exploreEvents
    )
      await raf();
    const globe = window.__proto,
      clock = window.__worldTime,
      events = window.__exploreEvents;
    const [lon, lat, viewKm, tilt, heading] = info.view;
    function home() {
      globe.view({ lon, lat, viewKm, tilt, heading }, true);
      events.focus(null);
      const { start, end } = clock.span();
      clock.zoom((info.span * 365.2425) / (end - start));
    }
    clock.seek(first);
    home();
    clock.seek(first);
    window.__mountStudy({ ...info, type: kind });
    await sleep(260);
    while (!globe.ready() || !events.settled()) await raf();
    window.__seatModel();
    document.title = place + ' · ' + label + ' · Wander';
    const card = document.createElement('aside');
    card.id = 'place-study';
    card.setAttribute('aria-label', place + ' through time');
    card.innerHTML = `
   <style>
    #place-study{position:fixed;top:132px;left:32px;width:284px;box-sizing:border-box;z-index:20;
      color:var(--ivory);box-shadow:var(--cast);padding:17px 19px 14px;
      font:16px/1.28 var(--reading);border:2px solid var(--brass);
      outline:1px solid #b38e5377;outline-offset:-7px;
      background:var(--brushed),linear-gradient(125deg,#473424,#191109 72%)}
    #place-study header,#place-study footer,#place-study nav{display:flex;align-items:center;justify-content:space-between}
    #place-study header{font:19px var(--display);color:var(--brass-hi)}
    #place-study p{margin:6px 0;color:var(--ivory)}
    #place-study button,#place-study a{color:var(--brass-hi);font:inherit;cursor:pointer;line-height:1.5}
    #place-study button{border:0;background:transparent;padding:2px 0}
    #place-study button:hover,#place-study a:hover{color:#ffedce;text-decoration:underline}
    #place-study [aria-current=true]{color:#fff1cf;text-decoration:underline;text-underline-offset:3px}
    #place-study input{display:block;width:100%;height:22px;appearance:none;cursor:ew-resize;margin:6px 0 0;
      background:linear-gradient(var(--brass-lo),#160d05 48%,var(--brass)) center/100% 5px no-repeat}
    #place-study input::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border:2px solid #d5ac68;border-radius:100%;
      background:radial-gradient(circle at 35% 32%,#df9c92,#85273a 33%,#2c070a 70%);box-shadow:var(--cast-near)}
    #place-study input::-moz-range-thumb{width:13px;height:13px;border:2px solid #d5ac68;border-radius:100%;background:var(--garnet)}
    #place-study footer{margin-top:9px;padding-top:8px;border-top:1px solid #b08a4a88;font-size:14px}
    #place-study [data-play]{background:var(--fiber),var(--vellum-light),var(--vellum-ground);color:var(--ink);
      min-width:63px;text-shadow:var(--engraved);box-shadow:var(--cast-near);border:1px solid var(--brass)}
    @media(max-width:1200px),(max-aspect-ratio:3/2){.wu-meanwhile{display:none!important}
      #place-study{top:14px;left:auto;right:70px;transform:scale(.83);transform-origin:top right}}
    @media(max-width:680px),(max-height:590px){
      #place-study{top:6px;right:44px;transform:scale(.72)}
      #place-study p,#place-study nav{display:none}}
   </style>
   <header><span>${place}</span><span data-date></span></header>
   <p></p>
   <input type="range" aria-label="Scrub through ${place}" min="${first}" max="${last}" step="1" value="${first}">
   <nav aria-label="Years">${years.map((y) => '<button data-year="' + y + '">' + y + '</button>').join('')}</nav>
   <footer><button data-play>Play</button><button data-home>Recenter</button><a href="/${next}">${subjects[next].place} →</a></footer>`;
    document.body.append(card);
    const $ = (s) => card.querySelector(s),
      slider = $('input'),
      play = $('[data-play]'),
      jump = card.querySelectorAll('[data-year]');
    let playing = false,
      started,
      base,
      previous;
    function pause() {
      if (!playing) return;
      playing = false;
      play.textContent = 'Play';
    }
    function seek(d) {
      pause();
      clock.seek(d);
    }
    slider.oninput = () => seek(slider.valueAsNumber);
    jump.forEach((b) => (b.onclick = () => seek(day(Number(b.dataset.year)))));
    $('[data-home]').onclick = () => {
      pause();
      home();
      if (!inRange(historicalCivil(Math.floor(clock.state().day)).year)) clock.seek(first);
    };
    play.onclick = () => {
      if (playing) return pause();
      const now = clock.state().day;
      base = now >= first && now < last ? now : first;
      play.textContent = 'Pause';
      started = performance.now();
      playing = true;
    };
    function inRange(y) {
      return y >= years[0] && y <= years.at(-1);
    }
    function update(time) {
      if (!card.isConnected || window.__worldTime !== clock) {
        card.remove();
        return;
      }
      if (playing) {
        const d = Math.min(last, base + ((time - started) * (last - first)) / (duration * 1000));
        clock.seek(d);
        if (d === last) pause();
      }
      const d = clock.state().day;
      if (d !== previous) {
        previous = d;
        const y = historicalCivil(Math.floor(d)).year;
        slider.valueAsNumber = Math.round(d);
        slider.setAttribute('aria-valuetext', String(y));
        $('[data-date]').textContent = y > 0 ? y : 1 - y + ' BCE';
        $('p').textContent = inRange(y)
          ? stages.findLast(([start]) => y >= start)[1]
          : 'Outside the study years';
        for (const b of jump) b.setAttribute('aria-current', String(y === Number(b.dataset.year)));
      }
      requestAnimationFrame(update);
    }
    card.addEventListener('keydown', (e) => e.stopPropagation());
    for (const type of ['pointerdown', 'wheel', 'keydown'])
      window.addEventListener(
        type,
        (e) => {
          if (playing && !card.contains(e.target)) pause();
        },
        { capture: true, passive: true },
      );
    update(performance.now());
    window.__placeReady = true;
  }
  void start();
}
