// Meanwhile, live (spec section 5; streaming.md 5.3): what else happens in the now window,
// elsewhere. A story's lists come from its lock (story/meanwhile.ts); Explore's come from here, in
// the worker, over the resident index.
import { tunables } from '../config/tunables';
import { HISTORY } from '../time/exploreTime';
import { describeRef, type EventDescription } from './describe';
import { labelAt, type EventPage } from './page';
import type { EventIndex, Ref } from './residency';
import { project, validateView, type EventView } from './view';

export interface MeanwhileQuery {
  /** The now window: inclusive, possibly fractional day numbers, as in EventQuery. */
  t0: number;
  t1: number;
  /** The view's center, [lon, lat] in degrees: the camera's target. */
  center: [number, number];
  /** The camera, as the event query has it: what it shows on screen is never picked. */
  view: EventView;
  /** How many to pick: tunables.meanwhileCount. */
  count: number;
  /** Q numbers the globe already draws (its marks, focal and pinned events), never picked. */
  exclude: number[];
  /** The focal and pinned events' Q numbers: neither they nor their part-of kin are picked. */
  focalQids: number[];
}
export interface MeanwhileEvent extends EventDescription {
  /** [lon, lat] in degrees, where the entry flies to. */
  at: [number, number];
  cls: number;
  flags: number;
  score: number;
}
export interface RelatedEvent extends MeanwhileEvent {
  /** Q number of the pin this choice belongs to. */
  from: number;
  kind: 'shared' | 'compare';
  /** The nearest named common ancestor, only for 'shared'. */
  context?: string;
  /** Start date relative to the pin's, negative for an earlier start. */
  days: number;
}

/**
 * The longest span a short window admits, as in the meanwhile stage (meanwhile.py SHORTEST_DAYS,
 * streaming.md 3.9): a decade's war does not stand for a month of it.
 */
const SHORTEST_DAYS = 92;
/**
 * The .wev flags (3.4) of a place not the event's own: bit0 inherited from its location, bit1
 * derived from its children or a country. Either is often a region's middle, a poor place to fly
 * to, and the meanwhile stage picks neither for an unread list (3.9).
 */
const BORROWED_PLACE = 1 | 2;
/** globe/viewCamera.ts's radius; the worker imports no three.js. */
const EARTH_KM = 6371.0088;
const DEG = Math.PI / 180;

type Dir = [number, number, number];
function dirOf(lon: number, lat: number): Dir {
  const cosLat = Math.cos(lat * DEG);
  return [cosLat * Math.sin(lon * DEG), Math.sin(lat * DEG), cosLat * Math.cos(lon * DEG)];
}
const dot = (a: Dir, b: Dir) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The cosine of the arc `km` long: two places at least that far apart have a smaller dot. */
const cosArc = (km: number) => Math.cos(Math.min(Math.PI, km / EARTH_KM));

function validate(q: MeanwhileQuery): void {
  if (
    q.center.length !== 2 ||
    ![q.t0, q.t1, ...q.center].every(Number.isFinite) ||
    q.t0 > q.t1 ||
    Math.abs(q.center[1]) > 90 ||
    !Number.isInteger(q.count) ||
    q.count < 0 ||
    !q.exclude.every(Number.isInteger) ||
    !q.focalQids.every(Number.isInteger)
  )
    throw new Error('invalid meanwhile query');
  validateView(q.view);
}

/** The display parents above a row, nearest first, stopping at a cycle or a row not resident. */
function ancestors(index: EventIndex, { page, i }: Ref, limit = Infinity): number[] {
  const rows: number[] = [];
  const seen = new Set([page.row[i]!]);
  let row = page.parent[i]!;
  while (row !== -1 && !seen.has(row) && rows.length < limit) {
    rows.push(row);
    seen.add(row);
    const parent = index.row(row);
    if (!parent) break;
    row = parent.page.parent[parent.i]!;
  }
  return rows;
}

/**
 * The `count` best-scored events in the now window that the globe does not draw, by the meanwhile
 * stage's rules (streaming.md 3.9) where they fit a live view: off the screen (past the limb or the
 * viewport's edges), with a place of their own, at least meanwhileMinKm from the view's center and
 * from each other, spanning no longer than the window or SHORTEST_DAYS, never a focal event's
 * part-of kin, and never a parent with its child. In score order; fewer when fewer qualify among
 * the resident pages.
 */
export function meanwhileEvents(index: EventIndex, query: MeanwhileQuery): MeanwhileEvent[] {
  validate(query);
  if (query.count === 0) return [];
  const exclude = new Set(query.exclude);
  const longest = Math.max(query.t1 - query.t0 + 1, SHORTEST_DAYS);
  const center = dirOf(...query.center);
  const apart = cosArc(tunables.meanwhileMinKm);
  // A focal event's kin: the event, its ancestors (focalAndAbove) and every row below it.
  const focalRows = new Set<number>();
  const focalAndAbove = new Set<number>();
  for (const qid of query.focalQids) {
    const ref = index.qid(qid);
    if (!ref) continue;
    focalRows.add(ref.page.row[ref.i]!);
    focalAndAbove.add(ref.page.row[ref.i]!);
    for (const row of ancestors(index, ref)) focalAndAbove.add(row);
  }
  const chosen: { ref: Ref; dir: Dir }[] = [];
  const chosenRows = new Set<number>();
  const chosenAncestors = new Set<number>();
  index.forEach((page, i) => {
    const t0 = page.t0[i]!,
      t1 = page.t1[i]!;
    if (t0 > query.t1 || t1 < query.t0 || t1 - t0 + 1 > longest) return;
    if (exclude.has(page.qid[i]!) || page.flags[i]! & BORROWED_PLACE) return;
    const lon = page.lon[i]! / 1e5,
      lat = page.lat[i]! / 1e5;
    if (project(query.view, lon, lat)?.visible) return;
    const dir = dirOf(lon, lat);
    if (dot(dir, center) > apart || chosen.some((c) => dot(c.dir, dir) > apart)) return;
    const ref = { page, i };
    const row = page.row[i]!;
    const lineage = ancestors(index, ref);
    if (focalAndAbove.has(row) || lineage.some((r) => focalRows.has(r))) return;
    if (chosenAncestors.has(row) || lineage.some((r) => chosenRows.has(r))) return;
    chosen.push({ ref, dir });
    chosenRows.add(row);
    for (const r of lineage) chosenAncestors.add(r);
    return chosen.length >= query.count;
  });
  return chosen.map(({ ref }) => destination(index, ref));
}

function destination(index: EventIndex, ref: Ref): MeanwhileEvent {
  const { page, i } = ref;
  return {
    ...describeRef(index, ref),
    at: [page.lon[i]! / 1e5, page.lat[i]! / 1e5],
    cls: page.cls[i]!,
    flags: page.flags[i]!,
    score: page.score[i]!,
  };
}

// Without a shared parent, only compare specific physical phenomena on different days.
// The index can name the same shock twice, with slightly different places (Oslo, 1904).
const comparable = new Set(['earthquake', 'volcanic eruption', 'tsunami', 'tropical cyclone']);
const compareArc = cosArc(1000);
const localArc = cosArc(200);

/** Both ends of a link need their own place and a short, day-precise date on the ruler. */
function eligible(page: EventPage, i: number): boolean {
  return (
    !(page.flags[i]! & BORROWED_PLACE) &&
    page.prec[i]! >= 11 &&
    page.t1[i]! - page.t0[i]! + 1 <= 31 &&
    page.t0[i]! >= HISTORY.start &&
    page.t0[i]! <= HISTORY.end
  );
}

/**
 * Up to three ways on from a pin, independent of the camera, decluttering and the now window.
 * A named parent or grandparent shared within a year comes first. Prefer the same day, then
 * nearby events within a week, before sorting by gap, proximity and the index's score order.
 */
export function relatedEvents(index: EventIndex, from: number): RelatedEvent[] {
  const pin = index.qid(from);
  if (!pin || !eligible(pin.page, pin.i)) return [];
  const { page: p, i: n } = pin;
  const cls = p.cls[n]!;
  const compare = comparable.has(index.classes[cls]!);
  const contexts = new Map<number, string>();
  for (const row of ancestors(index, pin, 2)) {
    const ancestor = index.row(row);
    const name = ancestor && labelAt(ancestor.page, ancestor.i).trim();
    if (name) contexts.set(row, name);
  }
  if (!compare && !contexts.size) return [];
  const center = dirOf(p.lon[n]! / 1e5, p.lat[n]! / 1e5);
  const picks: { ref: Ref; context?: string; days: number; near: number; priority: number }[] = [];
  index.forEach((page, i) => {
    if (page.cls[i] !== cls || page.qid[i] === from || !eligible(page, i)) return;
    const days = page.t0[i]! - p.t0[n]!;
    const gap = Math.abs(days);
    if (gap > 365) return;
    const ref = { page, i };
    const parents = ancestors(index, ref, 2);
    if (contexts.has(page.row[i]!) || parents.includes(p.row[n]!)) return;
    const shared = parents.find((row) => contexts.has(row));
    const context = shared === undefined ? undefined : contexts.get(shared);
    const near = dot(center, dirOf(page.lon[i]! / 1e5, page.lat[i]! / 1e5));
    if (!context && (!compare || gap === 0 || gap > 31 || near < compareArc)) return;
    if (gap === 0 && page.lon[i] === p.lon[n] && page.lat[i] === p.lat[n]) return;
    const priority = gap === 0 ? 0 : gap <= 7 && near >= localArc ? 1 : 2;
    picks.push({ ref, context, days, near, priority });
  });
  // A stable sort keeps score and global row order for ties across pages.
  picks.sort(
    (a, b) =>
      Number(!!b.context) - Number(!!a.context) ||
      a.priority - b.priority ||
      Math.abs(a.days) - Math.abs(b.days) ||
      b.near - a.near,
  );
  return picks.slice(0, 3).map(({ ref, context, days }) => ({
    ...destination(index, ref),
    from,
    days,
    ...(context ? { kind: 'shared' as const, context } : { kind: 'compare' as const }),
  }));
}
