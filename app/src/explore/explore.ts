// Explore (issue #79): free time over the globe, as a mode the lobby dives into (walk/mode.ts). The
// dive opens the free clock on an event the visitor has not seen lately (openings.ts) and flies to
// the world view over its place while the time ruler rises (timeRuler.ts), its tape zooming in from
// its widest to exploreOpenYears about the day as it does, so it shows it zooms. From the landing
// the visitor turns the globe and moves through all of history: with nothing focused the arrow keys
// move time, as in the stories, and the globe takes them from its own stop in the tab order,
// keeping + and - everywhere (timeKeys.ts). Where the release has its event index and the look cuts
// marks, the events of the now window, the ruler's glass, mark the globe (exploreEvents.ts), the
// opening focal among them; the layer's data-explore-marks counts the events marked in view. The
// dive lands with the opening's plate pinned, its written line on it; from then a mark pointed at
// brings its plate, a click pins it, and the keyboard reaches the marks through one listbox
// (labels.ts). A pin holds while its event's dates are on the tape, dimmed outside the glass, and
// the ruler's bookmark marks its date. Meanwhile names what happens then elsewhere, as the event
// worker picks it (exploreMeanwhile.ts); choosing an entry flies there, 1,500 km wide, and pins it
// on landing. The globe shows the climate at the clock's date wherever ModE-RA has it and the tape
// is close enough (exploreClimate.ts). Through a flight in time the events and climate hold, and
// ask for where it lands. Its sound (audio/clockScore.ts) hears the clock's day, what the tape
// labels around it, and whether a free flight has the camera. Leaving stops the keys and input on
// the ruler, stops asking for events, eases their marks and the climate out and fades the sound to
// the room; ending releases the clock, ruler, event worker and climate years and takes the marks
// off, so the world clock has one owner at a time. Where the look holds the border steps, the
// borders follow the clock from the dive on (exploreBorders.ts), with no plate of their own: the
// ruler and the Credits carry the dates. window.__worldTime, window.__exploreView,
// window.__exploreEvents, window.__exploreLabels and window.__borders serve scripts while Explore
// runs.
import '../story/ui/tokens.css';
import '../story/ui/walkUi.css';
import type { WebGLRenderer } from 'three';
import type { OilPanel } from '../ground/oilPanel';
import { byId, byQid, type Note } from '../notebook/catalog';
import { FieldNotebook, type Reading } from '../notebook/notebook';
import type { WalkAudio } from '../audio/walkAudio';
import type { ClockBorders } from '../borders/clockBorders';
import type { ClimateSource } from '../climate/years';
import { tunables } from '../config/tunables';
import type { SurfaceLook } from '../contract';
import type { EventsRelease, OilRelease } from '../data/release';
import { ShelfStudy } from './shelfStudy';
import { HISTORICAL } from '../story/dates';
import { EventClient } from '../events/client';
import type { MeanwhileEvent } from '../events/meanwhile';
import type { EventMark } from '../events/query';
import { GLOW_FADE_S } from '../lobby/lobby';
import type { MarkLayer, MarkSpec, PlacedMark } from '../marks/marks';
import type { LonLat } from '../story/story';
import { el } from '../story/ui/dom';
import type { Span } from '../story/ui/format';
import { ARRIVE_KM } from '../story/ui/meanwhile';
import { ExploreTime, HISTORY, tapeWindow } from '../time/exploreTime';
import { YEAR_DAYS } from '../time/overviewScale';
import { worldClock, type WorldClock, type WorldTime } from '../time/worldClock';
import { FreeFlight } from '../view/freeFlight';
import type { ViewControl } from '../view/viewControl';
import { viewGap, type ViewState } from '../view/viewState';
import type { Mode } from '../walk/mode';
import { ExploreBorders } from './exploreBorders';
import type { Trail } from './eventClue';
import { ExploreClimate } from './exploreClimate';
import { ExploreEvents, focalOf, inWindow, markIdOf, qidNumber } from './exploreEvents';
import { ExploreLabels } from './labels';
import { ExploreMeanwhile } from './exploreMeanwhile';
import { openingForDive, openings, type Opening } from './openings';
import { bindTimeKeys, type TimeKeys } from './timeKeys';
import { TimeRuler } from './timeRuler';

/** The dive's view keeps the event's latitude within this, degrees, so no pole faces the lamp. */
const WORLD_LAT = 35;
/** The landing zoom runs as the ruler rises in the dive (lobby.css), seconds. */
const LANDING_ZOOM_S = 1.6;
const LANDING_ZOOM_DELAY_S = 0.35;

/** Whether the visitor asks for less motion. */
function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The free clock and ruler, for scripts. */
export interface WorldTimeHook {
  state(): WorldTime;
  span(): Span;
  seek(day: number): void;
  /** Shows `factor` times as much about the needle; `share`, once where it pivoted, is ignored. */
  zoom(factor: number, share?: number): void;
  /** Moves the needle `days` along at once. */
  pan(days: number): void;
  /** Whether a flight, coast or glide moves the tape. */
  moving(): boolean;
}

/** The globe's view, for scripts. */
export interface ExploreViewHook {
  /** Where input has sent the view. */
  goal(): ViewState;
}

/** Explore's event marks, for scripts. */
export interface ExploreEventsHook {
  /** Makes the event with this Q number (`Q…`) focal, or none. */
  focus(qid: string | null): void;
  /** The focal event's Q number, or null once it has dropped. */
  focal(): string | null;
  /** The marks as last set. */
  marks(): MarkSpec[];
  /** The marks the look drew in view in the last draw. */
  placed(): PlacedMark[];
  /** The event a mark stands for: null for the lock's focal mark, undefined for no such mark. */
  event(id: string): EventMark | null | undefined;
  /**
   * Nothing is on its way from the event worker, Meanwhile's answer included, or it has failed,
   * and no mark is fading: the marks and Meanwhile's list stand as they will until something
   * changes.
   */
  settled(): boolean;
}

/** Explore's labels, for scripts. */
export interface ExploreLabelsHook {
  /** Number of inscriptions placed on the surface in the last draw. */
  inscriptions(): number;
  /** Pins the event of the mark with this id, as a click does, or unpins with null. */
  pin(id: string | null): void;
  /** The pinned event's Q number (`Q…`), or null. */
  pinned(): string | null;
  /** The mark hovered, by the pointer or the keyboard, or null. */
  hovered(): string | null;
}

declare global {
  interface Window {
    __worldTime?: WorldTimeHook;
    __exploreView?: ExploreViewHook;
    __exploreEvents?: ExploreEventsHook;
    __exploreLabels?: ExploreLabelsHook;
  }
}

/** The event index and the look's marks, which Explore's events need. */
export interface EventsSource {
  release: EventsRelease;
  /** The release's data host, which the index's files come from. */
  dataHost: string;
  marks: MarkLayer;
}

export interface ExploreParts {
  /** The page's host, which Explore's layer goes into. */
  root: HTMLElement;
  /** The globe's canvas, whose marks the labels pick; without it (the unit tests), none are. */
  canvas?: HTMLElement;
  renderer?: WebGLRenderer;
  onReach?: () => void;
  /** The page's mark and sound knob, which stand over Explore's layer and its plates avoid. */
  chrome?: readonly HTMLElement[];
  control: ViewControl;
  sound: WalkAudio;
  /** Flown to from the lobby's view, or started where the view already stands (the dev page). */
  arrive: 'jump' | 'fly';
  clock?: WorldClock;
  /**
   * The event the free clock opens on, the place the dive flies to, and the focal event, pinned
   * when the dive lands; by default the one openingForDive picks.
   */
  opening?: Pick<Opening, 'qid' | 'day' | 'at' | 'precision' | 'class'>;
  /** Start the prototype in the shelf account when its release carries oil. */
  northSea?: boolean;
  oil?: OilPanel;
  /** Where to find the events, or null for a globe without them. */
  events?: EventsSource | null;
  /**
   * The look Explore draws on and the release naming its data; without both (the unit tests),
   * Explore draws no climate.
   */
  look?: SurfaceLook;
  release?: ClimateSource & { oil?: OilRelease };
  /** The look's border steps, where it holds them. */
  borders?: ClockBorders | null;
}

/** The world view over `at`, its latitude kept within WORLD_LAT. */
export function worldViewOn([lon, lat]: LonLat, viewKm: number): ViewState {
  return {
    lon,
    lat: Math.max(-WORLD_LAT, Math.min(WORLD_LAT, lat)),
    viewKm,
    tilt: 0,
    heading: 0,
  };
}

export function startExplore({
  root,
  canvas,
  renderer,
  onReach,
  chrome = [],
  control,
  sound,
  arrive,
  clock = worldClock,
  opening = openingForDive(),
  northSea = false,
  oil,
  events: source = null,
  look,
  release,
  borders: steps = null,
}: ExploreParts): Mode {
  // The clock, flight, layer, climate and borders hold no listeners and stand nowhere on the page,
  // so they come first, then the ruler, the one part holding listeners, and the event worker, and
  // only then are the page, the view's control, the marks and the script hooks touched: a dive
  // that throws on the way leaves nothing behind, since the boot never gets a mode to end.
  const focal = focalOf(opening);
  // As the ruler rises in the dive, its tape zooms in from its widest to the opening's years, so
  // the ruler shows it zooms without a word.
  const landingZoom = arrive === 'fly' && !reducedMotion();
  const time = new ExploreTime(clock, HISTORY, opening.day, {
    openYears: landingZoom ? tunables.exploreMaxSpanYears : tunables.exploreOpenYears,
    reducedMotion,
  });
  if (landingZoom) {
    time.fly(opening.day, tunables.exploreOpenYears * YEAR_DAYS, {
      durationS: LANDING_ZOOM_S,
      delayS: LANDING_ZOOM_DELAY_S,
    });
  }
  let flight =
    arrive === 'fly'
      ? new FreeFlight(control.current, worldViewOn(opening.at, control.maxKm))
      : null;
  const layer = el('div', 'wu wu-explore wu-mode');
  const climate = look && release ? new ExploreClimate(look, release, clock, layer) : null;
  const borders = steps ? new ExploreBorders(steps) : null;
  const ruler = new TimeRuler(time);
  let client: EventClient | null;
  try {
    client = source ? EventClient.create(source.release, source.dataHost) : null;
  } catch (error) {
    ruler.dispose();
    climate?.end();
    throw error;
  }
  const curatedQids = [...new Set([...openings.map((o) => qidNumber(o.qid)), ...byQid.keys()])];
  const events =
    source && client
      ? new ExploreEvents({ client, marks: source.marks, focal, arrive, curatedQids })
      : null;
  // Only a deliberate visit leaves a way back. Ordinary pinning starts a new exploration.
  const stops: {
    qid: number;
    name: string;
    span: { t0: number; t1: number };
    view: ViewState;
    time: WorldTime;
  }[] = [];
  const trail: Trail = {
    date: ruler.plaque,
    get previous() {
      return stops.at(-1);
    },
    get busy() {
      return !!flight || time.moving || !control.settled;
    },
    get invitation() {
      return events?.related.find((event) => !stops.some((stop) => stop.qid === event.qid));
    },
    clear: () => {
      stops.length = 0;
    },
    follow(next, name, inView) {
      const from = events?.focal;
      if (!from?.span || from.qid !== next.from || trail.busy) return;
      const stop = {
        qid: from.qid,
        name,
        span: from.span,
        view: { ...control.current },
        time: clock.state(),
      };
      const [lon, lat] = next.at;
      // When the destination is already legible, let the light change hands in place.
      const view = inView
        ? stop.view
        : { lon, lat, viewKm: next.kind === 'compare' ? 3000 : 500, tilt: 0, heading: 0 };
      travel(view, () => {
        if (labels?.pinned !== from.qid) return;
        stops.push(stop);
        time.seek(next.t0);
        labels.pinEvent(next.qid, { t0: next.t0, t1: next.t1 });
      });
    },
    back() {
      const stop = stops.at(-1);
      if (!stop || trail.busy) return;
      travel(stop.view, () => {
        if (trail.previous !== stop) return;
        stops.pop();
        time.seek(stop.time.day);
        time.zoomTo(stop.time.spanDays);
        labels?.pinEvent(stop.qid, stop.span);
      });
    },
  };
  // An emptied Meanwhile hands a keyboard visitor's focus to the events' listbox.
  const meanwhile: ExploreMeanwhile | null = events
    ? new ExploreMeanwhile(
        events,
        (event) => flyTo(event),
        () => labels?.listbox ?? null,
      )
    : null;
  // A scene in an account (a farm, a house) need not have its own entry in the event index.
  let scene: Note | undefined;
  // A geographic comparison may name the port before a visit. It does not
  // change the selected place, the date bookmark or the reading history.
  let comparison: Note | undefined;
  function markScene(note?: Note) {
    if (scene === note && !comparison) return;
    scene = note;
    comparison = undefined;
    drawScene(note);
  }
  function drawScene(note?: Note) {
    source?.marks.set(
      'notebook',
      note
        ? [
            {
              id: 'note:' + note.id,
              at: [...note.at],
              glyph: note.glyph,
              pace: note.pace,
              opacity: 1,
              focal: note === scene,
              soft: note.kind === 'port',
            },
          ]
        : [],
    );
  }
  function visitNote(note: Reading) {
    const [lon, lat] = note.at;
    const viewKm = note.kind === 'index' ? ARRIVE_KM : note.viewKm;
    travel({ lon, lat, viewKm, heading: 0, tilt: 0 }, () => {
      labels?.unpin();
      trail.clear();
      time.seek(note.day);
      // A first visit from the index or the port may begin on a centuries-wide
      // ruler. Keep finer spans intact. Reader changes never enter this path.
      if ((note.kind === 'port' || note.kind === 'field') && time.spanDays > 20 * YEAR_DAYS)
        time.zoomTo(20 * YEAR_DAYS);
      if (note.kind === 'field' && oil) oil.selectEkofisk();
      else {
        oil?.tuck();
        if (!note.qid && note.kind !== 'index') markScene(note);
      }
      if (note.qid) {
        const span = { t0: note.day, t1: note.endDay };
        // Keep the authored location until the index supplies its own mark.
        events?.focus({
          qid: note.qid,
          span,
          lock: note.kind === 'index' ? undefined : { at: [lon, lat], cls: note.kind, soft: false },
        });
        labels?.pinEvent(note.qid, span);
      }
    });
  }
  const snapshot = () => ({
    oil: oil?.snapshot(),
    view: { ...control.current },
    time: clock.state(),
    focal: events?.focal,
    pinned: labels?.pinned,
    scene,
    stops: [...stops],
  });
  const book: FieldNotebook<ReturnType<typeof snapshot>> | null =
    canvas && events && look
      ? new FieldNotebook({
          openShelf: release?.oil ? openShelf : undefined,
          layer,
          renderer,
          reachChanged: onReach,
          atRecord: (entry) => {
            const { day } = clock.state();
            return labels?.pinned === entry.qid && day >= entry.day && day < entry.endDay + 1;
          },
          field: oil
            ? {
                selected: () => oil.field,
                year: () => HISTORICAL.civil(clock.state().day).year,
                seek: (year) => time.seek(HISTORICAL.day({ year, month: 7, day: 1 })),
              }
            : undefined,
          pinned: () => labels?.pinned ?? null,
          current: () =>
            scene ??
            (labels?.pinned
              ? byQid.get(labels.pinned)
              : oil?.ekofisk
                ? byId.get('ekofisk')
                : undefined),
          snapshot,
          restore(place) {
            flight = arriving = visitOrigin = null;
            labels?.unpin();
            stops.splice(0, stops.length, ...place.stops);
            control.go(place.view, true);
            time.seek(place.time.day);
            time.zoomTo(place.time.spanDays);
            oil?.restore(place.oil);
            markScene(place.scene);
            events.focus(place.focal ?? null);
            if (place.pinned && place.focal?.span) labels?.pinEvent(place.pinned, place.focal.span);
          },
          visit: visitNote,
        })
      : null;
  const labels: ExploreLabels | null =
    events && canvas
      ? new ExploreLabels({
          events,
          canvas,
          onWheel: (event) => control.wheel(event),
          trail,
          openings,
          names: look?.eventNames,
          notes: book
            ? {
                open: (note) => book.open(note),
                select(page) {
                  book.select(page);
                  if (oil?.ekofisk) oil.tuck();
                },
                showing: (qid) => book.showing(qid),
                reading: () => !book.element.hidden,
                scene: () => scene ?? comparison,
                clear: () => markScene(),
                hit: (x, y) =>
                  scene || comparison
                    ? source?.marks.hit(x, y) === 'note:' + (scene ?? comparison)?.id
                    : !!oil?.modelHit(x, y),
              }
            : undefined,
          panels: () => [
            ...ruler.panels,
            ...(book ? [book.element.hidden ? book.tab : book.element] : []),
            ...(meanwhile ? [meanwhile.element] : []),
            ...(climate?.legend.classList.contains('is-shown') ? [climate.legend] : []),
            ...chrome,
          ],
        })
      : null;
  if (oil && book)
    oil.notes = {
      read() {
        book.open(byId.get('ekofisk'));
        labels?.unpin();
      },
      select() {
        labels?.unpin();
        book.close();
      },
      port() {
        book.close();
        visitNote(byId.get('rotterdam-2-4-a-1973')!);
      },
      reader: () => (shelf ? undefined : book.reader),
    };
  if (meanwhile) layer.append(meanwhile.element);
  if (labels) layer.prepend(labels.element);
  // First in the tab order: the Date and Years shown sliders, then the events.
  layer.prepend(ruler.element);
  root.append(layer);
  let counted = -1;
  // The globe's layers fade in over the dive and out over the return, as a story's effects do.
  let fade = arrive === 'fly' ? 0 : 1;
  let left = false;
  let frameS = 0;

  const landings = new Set<() => void>();
  // Started where the view stands (the dev page), Explore has landed already.
  let dived = flight === null;
  /** The time keys and the Globe stop, from the landing on. */
  let keys: TimeKeys | null = null;
  const bindKeys = () => {
    keys = bindTimeKeys(time, ruler, control);
    // After the Date and Years shown sliders, before the events, in the tab order.
    ruler.element.after(keys.globe);
    layer.append(keys.caption);
  };
  // A related visit must yield to manual changes to the ruler or the pin mid-flight.
  let visitOrigin: { time: WorldTime; pin: number | null } | null = null;
  /** What the flight does once it lands. */
  let arriving: (() => void) | null = null;
  let shelf: ShelfStudy | null = null;
  function openShelf() {
    if (shelf || left || !dived || !canvas || !release?.oil) return;
    flight = arriving = visitOrigin = null;
    const place = { ...control.current },
      origin = clock.state(),
      focused = document.activeElement;
    time.seek(origin.day);
    layer.inert = true;
    keys?.dispose();
    keys = null;
    if (source) source.marks.strength = 0;
    look?.eventNames?.set([]);
    look?.names?.avoid('plates', []);
    shelf = new ShelfStudy({
      root,
      canvas,
      renderer,
      url: release.dataHost + '/' + release.oil.key,
      view: () => control.current,
      seek: (year) => time.seek(HISTORICAL.day({ year, month: 7, day: 1 })),
      reach: () => onReach?.(),
      move(view) {
        flight = null;
        if (reducedMotion()) control.go(view, true);
        else flight = new FreeFlight(control.current, view);
      },
      close() {
        flight = null;
        shelf?.dispose();
        shelf = null;
        layer.inert = false;
        bindKeys();
        control.go(place, true);
        time.seek(origin.day);
        time.zoomTo(origin.spanDays);
        onReach?.();
        if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
      },
    });
    time.zoomTo(30 * YEAR_DAYS);
  }
  /** The flight has landed: the dive, its opening pinned, or a flight to a Meanwhile entry. */
  const land = () => {
    flight = null;
    visitOrigin = null;
    const arrived = arriving;
    arriving = null;
    if (dived) {
      arrived?.();
      return;
    }
    dived = true;
    borders?.landed();
    bindKeys();
    labels?.land(opening);
    for (const landed of [...landings]) landed();
  };
  // Date, pin and return history change together at landing. Taking over the camera
  // mid-flight cancels all three. On the same view there is no need for a flight.
  function travel(view: ViewState, arriveAt: () => void) {
    if (left || !dived) return;
    if (reducedMotion() || viewGap(control.current, view) < 0.01) {
      control.go(view, true);
      arriveAt();
    } else {
      flight = new FreeFlight(control.current, view);
      visitOrigin = { time: clock.state(), pin: labels?.pinned ?? null };
      arriving = arriveAt;
    }
  }
  /** Flies to a Meanwhile entry's event, 1,500 km wide, pinning it on landing. */
  const flyTo = (event: MeanwhileEvent) => {
    if (left || !dived) return;
    const [lon, lat] = event.at;
    const { tilt, heading } = control.current;
    visitOrigin = null;
    flight = new FreeFlight(control.current, { lon, lat, viewKm: ARRIVE_KM, tilt, heading });
    arriving = () => {
      trail.clear();
      labels?.pinEvent(event.qid, { t0: event.t0, t1: event.t1 });
    };
  };
  if (dived) {
    bindKeys();
    labels?.land(null);
    if (northSea) openShelf();
  }
  // The arrow keys move time; the globe takes them only from its own stop (timeKeys.ts).
  control.arrowKeys = false;
  // Input during the dive takes the view from the flight, and the dive counts as landed; input
  // during a flight to a Meanwhile entry takes the view, and nothing is pinned.
  control.onInput = () => {
    if (!flight) return;
    visitOrigin = null;
    if (dived) [flight, arriving] = [null, null];
    else land();
  };

  const hook: WorldTimeHook = {
    state: () => clock.state(),
    span: () => time.span,
    seek: (day) => time.seek(day),
    zoom: (factor) => time.zoomBy(factor),
    pan: (days) => time.pan(days),
    moving: () => time.moving,
  };
  window.__worldTime = hook;
  const viewHook: ExploreViewHook = { goal: () => ({ ...control.goal }) };
  window.__exploreView = viewHook;
  const eventsHook: ExploreEventsHook | null = events && {
    focus(qid) {
      const number = qid === null ? null : qidNumber(qid);
      if (Number.isNaN(number)) throw new RangeError(`no Q number '${qid}'`);
      events.focus(number === null ? null : { qid: number });
    },
    focal: () => {
      const qid = events.focal?.qid;
      return qid === undefined ? null : markIdOf(qid);
    },
    marks: () => events.marks(),
    placed: () => events.placed(),
    event: (id) => events.event(id),
    settled: () => events.settled(),
  };
  if (eventsHook) window.__exploreEvents = eventsHook;
  const labelsHook: ExploreLabelsHook | null = labels && {
    inscriptions: () => look?.eventNames?.screenBoxes().length ?? 0,
    pin: (id) => (id === null ? labels.unpin() : labels.pin(id)),
    pinned: () => (labels.pinned === null ? null : markIdOf(labels.pinned)),
    hovered: () => labels.hovered,
  };
  if (labelsHook) window.__exploreLabels = labelsHook;
  if (borders) window.__borders = borders.hook;
  // A jump has no dive to wait for.
  if (!flight) borders?.landed();
  /** The pinned event's day, which the ruler's bookmark marks: within its first year. */
  const pinnedDay = (): number | null => {
    if (scene) return scene.day;
    const qid = labels?.pinned ?? null;
    const span = events?.focal?.qid === qid ? events?.focal?.span : undefined;
    if (qid === null || !span) return null;
    return Math.floor(span.t0 + Math.min(span.t1 - span.t0, 366) / 2);
  };

  return {
    seek: (day) => time.seek(day),
    visit(view, day, spanDays) {
      if (left) return;
      if (!dived) land();
      labels?.unpin();
      visitOrigin = null;
      arriving = null;
      flight = reducedMotion() ? null : new FreeFlight(control.current, view);
      if (!flight) control.go(view, true);
      time.fly(day, spanDays, { jump: true, durationS: flight?.seconds });
    },
    landed(cb) {
      landings.add(cb);
      return () => landings.delete(cb);
    },
    lensShift: () => shelf?.lensShift() ?? book?.lensShift() ?? 0,
    beforeCamera(nowMs, dtS) {
      if (!left) time.tick(nowMs);
      shelf?.tick(dtS);
      frameS = dtS;
      fade = Math.max(0, Math.min(1, fade + (left ? -dtS : dtS) / GLOW_FADE_S));
      if (!flight) return;
      if (
        visitOrigin &&
        (clock.state() !== visitOrigin.time || time.moving || labels?.pinned !== visitOrigin.pin)
      ) {
        control.onInput();
        return;
      }
      control.go(flight.step(dtS), true);
      if (flight.done) land();
    },
    afterPlace(frame, nowMs) {
      // Through a flight the climate keeps its field and the events their question; each asks for
      // where the flight lands, once it has, so nothing is fetched for eras flown past.
      climate?.update(frameS, shelf ? 0 : fade, time.flying);
      borders?.update(frame, frameS, !!shelf);
      if (shelf) {
        shelf.frame(frame);
        return;
      }
      events?.update(frame, clock.state(), nowMs, time.flying, trail.invitation);
      if (
        scene &&
        (events?.focal ||
          (!time.flying &&
            !inWindow({ t0: scene.day, t1: scene.endDay }, tapeWindow(clock.state()))))
      )
        markScene();
      const port =
        !scene &&
        !events?.focal &&
        oil?.ekofisk &&
        book?.reader === 'geography' &&
        HISTORICAL.civil(clock.state().day).year >= 1971
          ? byId.get('rotterdam-2-4-a-1973')
          : undefined;
      if (port !== comparison) {
        comparison = port;
        drawScene(scene ?? port);
      }
      if (dived && !left)
        meanwhile?.ask(frame, clock.state(), [control.current.lon, control.current.lat]);
    },
    ui(drawn, nowMs) {
      if (shelf) return;
      ruler.pin = pinnedDay();
      ruler.frame();
      climate?.ui();
      labels?.update(nowMs);
      book?.update();
      // The state names stand clear of the plates, from the next draw.
      look?.names?.avoid(
        'plates',
        (labels?.plateBoxes() ?? []).map((box) => ({
          x0: box.left,
          y0: box.top,
          x1: box.right,
          y1: box.bottom,
        })),
      );
      meanwhile?.update(drawn, clock.state());
      if (!events) return;
      const count = events.markedInView();
      if (count === counted) return;
      counted = count;
      layer.dataset.exploreMarks = String(count);
    },
    audio: () =>
      left
        ? null
        : {
            clock: { day: clock.state().day, unit: ruler.unit, yearStep: ruler.yearStep },
            flying: flight !== null,
          },
    leave() {
      shelf?.dispose();
      shelf = null;
      left = true;
      flight = null;
      arriving = null;
      landings.clear();
      layer.inert = true;
      markScene();
      book?.close();
      keys?.dispose();
      keys = null;
      labels?.leave();
      events?.leave();
      borders?.leave();
      sound.leave();
    },
    end() {
      shelf?.dispose();
      flight = null;
      arriving = null;
      landings.clear();
      keys?.dispose();
      keys = null;
      labels?.dispose();
      markScene();
      if (oil) oil.notes = undefined;
      book?.dispose();
      look?.names?.avoid('plates', []);
      events?.dispose();
      borders?.end();
      ruler.dispose();
      climate?.end();
      layer.remove();
      if (window.__worldTime === hook) delete window.__worldTime;
      if (window.__exploreView === viewHook) delete window.__exploreView;
      if (eventsHook && window.__exploreEvents === eventsHook) delete window.__exploreEvents;
      if (labelsHook && window.__exploreLabels === labelsHook) delete window.__exploreLabels;
      if (borders && window.__borders === borders.hook) delete window.__borders;
    },
    inspectMemory(account) {
      events?.inspectMemory(account);
      climate?.inspectMemory(account);
    },
  };
}
