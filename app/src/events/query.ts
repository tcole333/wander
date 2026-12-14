import { tunables, type Tier } from '../config/tunables';
import { extentAt, labelAt, type Extent } from './page';
import { EventIndex, type Ref } from './residency';
import { extentPixels, project, validateView, type EventView } from './view';

export interface EventQuery {
  /** Inclusive Gregorian day numbers since 0001-01-01, like story/dates.ts. */
  t0: number;
  t1: number;
  view: EventView;
  tier: Tier;
  /**
   * The declutter cell's side in CSS px, declutterPerCell events a cell: declutterCellMarks marks
   * across at the size the marks are drawn, so larger marks keep as far apart.
   */
  cellPx: number;
  /** Resident story events: exempt from time, nesting, cell and count budgets. Still horizon-culled. */
  focalQids?: number[];
  /** First choice within the ordinary budget when it can stand apart from the pin. */
  invitedQid?: number;
  /** At world scale one ordinary place can go first to a hand-picked subject. */
  curatedQids?: readonly number[];
}
export interface Fade {
  phase: 'in' | 'steady' | 'out';
  from: number;
  to: number;
  start: number;
  duration: number;
}
export interface EventMark {
  row: number;
  qid: number;
  at: [number, number];
  x: number;
  y: number;
  /** Visibility of the point/label anchor; outlines clip their extent independently. */
  anchorVisible: boolean;
  score: number;
  cls: number;
  t0: number;
  t1: number;
  prec: number;
  flags: number;
  unc: number;
  parent: number;
  focal: boolean;
  /** Beyond the first few subjects of this view, revealed as the visitor comes closer. */
  secondary?: boolean;
  /** Context belongs to an expanded parent (outline and label, no point marker). */
  context: boolean;
  extent?: Extent;
}
export type Fading<T> = T & { fade: Fade };
export interface EventResult {
  markers: Fading<EventMark>[];
  labels: Fading<EventMark & { text: string }>[];
  outlines: Fading<EventMark>[];
  /** Focal ids absent from the resident files; the story may supply its own mark. */
  missingFocal: number[];
}
interface Candidate extends Ref {
  invited?: boolean;
  row: number;
  score: number;
  x: number;
  y: number;
  focal: boolean;
  facing: number;
}

/** Presentation time, independent of historical time. The UI may interpolate between queries. */
export function fadeOpacity(fade: Fade, now: number): number {
  const t = fade.duration === 0 ? 1 : Math.min(1, Math.max(0, (now - fade.start) / fade.duration));
  return fade.from + (fade.to - fade.from) * t;
}

class Fades<T extends { row: number }> {
  #shown = new Map<number, Fading<T>>();
  incumbents(): Set<number> {
    return new Set([...this.#shown].filter(([, v]) => v.fade.to === 1).map(([id]) => id));
  }
  update(targets: T[], now: number): Fading<T>[] {
    const wanted = new Map(targets.map((v) => [v.row, v]));
    for (const value of targets) {
      const old = this.#shown.get(value.row);
      const fade =
        old?.fade.to === 1
          ? old.fade
          : {
              phase: 'in' as const,
              from: old ? fadeOpacity(old.fade, now) : 0,
              to: 1,
              start: now,
              duration: tunables.eventFade,
            };
      this.#shown.set(value.row, { ...value, fade });
    }
    for (const [id, value] of this.#shown) {
      if (!wanted.has(id) && value.fade.to !== 0) {
        value.fade = {
          phase: 'out',
          from: fadeOpacity(value.fade, now),
          to: 0,
          start: now,
          duration: tunables.eventFade,
        };
      }
      const opacity = fadeOpacity(value.fade, now);
      if (value.fade.to === 0 && opacity === 0) this.#shown.delete(id);
      else if (opacity === 1 && value.fade.to === 1) {
        value.fade = { phase: 'steady', from: 1, to: 1, start: now, duration: 0 };
      }
    }
    return [...this.#shown.values()].map((v) => ({ ...v, fade: { ...v.fade } }));
  }
}

/** The declutter cell's side, CSS px, for marks `markPx` across. */
export function cellPxFor(markPx: number): number {
  return tunables.declutterCellMarks * markPx;
}

function markerLimit({ view, tier }: EventQuery): number {
  const world = tunables.eventWorld;
  const altitude = Math.hypot(...view.camera) - 1;
  if (altitude <= 0) return tunables.eventMarkers[tier];
  const scale = Math.max(1, Math.sqrt(world.altitude / altitude));
  return Math.min(tunables.eventMarkers[tier], Math.round(world.markers * scale));
}

// The index scores a campaign, a battle and their war independently. Give them one
// turn together when choosing the first few subjects of a view.
const warfare = new Set(['war', 'military campaign', 'invasion', 'conquest', 'battle', 'siege']);

/** From score order, prefer a few different subjects well apart on the globe. Keep
 * those same choices as the view opens up room for more. A sparse era can still
 * show neighbours and repeated subjects, in score order, in the remaining slots. */
function representatives(
  candidates: Candidate[],
  focal: Candidate[],
  classes: readonly string[],
  cellPx: number,
  curatedQids?: readonly number[],
) {
  const subject = (c: Candidate) => {
    const id = c.page.cls[c.i]!;
    const cls = classes[id];
    return cls && warfare.has(cls) ? 'war' : id;
  };
  const anchors = [...focal];
  const seen = new Set(anchors.map(subject));
  const first = new Set<Candidate>();
  // A single editorial choice, in score order, with the same subject and spacing
  // rules as the other leads. The rest of the field competes on its own merits.
  const curated = curatedQids?.length ? new Set(curatedQids) : null;
  for (const pass of ['editorial', 'distinct', 'repeat']) {
    if (pass === 'editorial' && !curated) continue;
    for (const c of candidates) {
      if (first.size === tunables.eventWorld.markers) return first;
      if (pass === 'editorial' && !curated?.has(c.page.qid[c.i]!)) continue;
      // At the limb a mark fades away (marks.ts, limbFade). Keep it as a
      // fallback, after the subjects that face the visitor fully.
      if (c.focal || c.facing < 0.35 || (pass !== 'repeat' && seen.has(subject(c)))) continue;
      if (anchors.some((a) => (a.x - c.x) ** 2 + (a.y - c.y) ** 2 < cellPx ** 2)) continue;
      first.add(c);
      anchors.push(c);
      seen.add(subject(c));
      if (pass === 'editorial') break;
    }
  }
  return first;
}

/**
 * Greedy score budget over cells `cellPx` square. A 20-point incumbent margin applies both
 * between candidates for the same subject and inside cells.
 */
function budget(
  candidates: Candidate[],
  limit: number,
  incumbent: Set<number>,
  cellPx: number,
  marks?: {
    classes: readonly string[];
    visibleParents: (c: Candidate) => number[];
    curatedQids?: readonly number[];
  },
): Candidate[] {
  candidates.sort(
    (a, b) =>
      b.score +
        (incumbent.has(b.row) ? tunables.hysteresisScore : 0) -
        (a.score + (incumbent.has(a.row) ? tunables.hysteresisScore : 0)) ||
      Number(incumbent.has(a.row)) - Number(incumbent.has(b.row)) ||
      a.row - b.row,
  );
  const focal = candidates.filter((c) => c.focal);
  // Each visible hollow parent takes one place, even if several children share it.
  // A focal's context is guaranteed before considering any ordinary marks.
  const parents = new Set(marks && focal.flatMap(marks.visibleParents));
  let room = limit - parents.size;
  if (marks && candidates.length - focal.length > room) {
    const first = representatives(candidates, focal, marks.classes, cellPx, marks.curatedQids);
    candidates = [...first, ...candidates.filter((c) => !first.has(c))];
  }
  // A clue earns one ordinary place, never an extra mark. Its name and seal
  // should survive the same collision, regardless of earlier incumbents.
  const invited = candidates.findIndex((c) => c.invited);
  if (invited > 0) candidates.unshift(...candidates.splice(invited, 1));
  const cells = new Map<string, number>();
  const chosen: Candidate[] = [];
  let remainingFocal = focal.length;
  for (const c of candidates) {
    if (room <= 0 && remainingFocal === 0) break;
    if (c.focal) remainingFocal--;
    else {
      if (room <= 0) continue;
      const cell = `${Math.floor(c.x / cellPx)},${Math.floor(c.y / cellPx)}`;
      const count = cells.get(cell) ?? 0;
      if (count >= tunables.declutterPerCell) continue;
      const extra = marks?.visibleParents(c).filter((row) => !parents.has(row)) ?? [];
      // Always admit the first family, even with more ancestors than places.
      if (extra.length >= room && room < limit) continue;
      for (const row of extra) parents.add(row);
      room -= 1 + extra.length;
      cells.set(cell, count + 1);
    }
    chosen.push(c);
  }
  return chosen;
}

/** One query session holds only split ids and the few marks still fading. Index rows stay columnar. */
export class EventQueryEngine {
  readonly index: EventIndex;
  #split = new Set<number>();
  #markers = new Fades<EventMark>();
  #labels = new Fades<EventMark & { text: string }>();
  #outlines = new Fades<EventMark>();

  constructor(index: EventIndex) {
    this.index = index;
  }

  query(query: EventQuery, now: number): EventResult {
    validateView(query.view);
    if (
      ![query.t0, query.t1, now].every(Number.isFinite) ||
      query.t0 > query.t1 ||
      !(query.cellPx > 0 && Number.isFinite(query.cellPx)) ||
      (query.tier !== 'lite' && query.tier !== 'full')
    )
      throw new Error('invalid event window, cell or tier');
    const focal = new Set(query.focalQids ?? []);
    const missingFocal = [...focal].filter((qid) => !this.index.qid(qid));
    const inTime = ({ page: p, i }: Ref) => p.t0[i]! <= query.t1 && p.t1[i]! >= query.t0;
    const visible: Candidate[] = [];
    this.index.forEach((p, i) => {
      const isFocal = focal.has(p.qid[i]!);
      if (!isFocal && (p.t0[i]! > query.t1 || p.t1[i]! < query.t0)) return;
      const point = project(query.view, p.lon[i]! / 1e5, p.lat[i]! / 1e5);
      if (point?.visible)
        visible.push({
          page: p,
          i,
          row: p.row[i]!,
          score: p.score[i]!,
          x: point.x,
          y: point.y,
          focal: isFocal,
          facing: point.facing,
        });
    });
    // A parent only gives way when a descendant in this window is available in view. Sparse
    // overviews and absent pages therefore never turn an entire family invisible.
    const hasChild = new Set<number>();
    // Battles commonly share a war. Cache each parent chain for this query only, rather than
    // binary-searching the same ancestors again for every battle and each budget pass.
    const lineages = new Map<number, Ref[]>();
    const noParents: Ref[] = [];
    const ancestors = (ref: Ref): Ref[] => {
      const first = ref.page.parent[ref.i]!;
      if (first === -1) return noParents;
      const cached = lineages.get(first);
      if (cached) return cached;
      const parents: Ref[] = [];
      const seen = new Set([ref.page.row[ref.i]!]);
      let row = ref.page.parent[ref.i]!;
      while (row !== -1 && !seen.has(row)) {
        seen.add(row);
        const parent = this.index.row(row);
        if (!parent) break;
        if (inTime(parent)) parents.push(parent);
        row = parent.page.parent[parent.i]!;
      }
      lineages.set(first, parents);
      return parents;
    };
    for (const c of visible) for (const p of ancestors(c)) hasChild.add(p.page.row[p.i]!);
    for (const row of this.#split) if (!this.index.row(row)) this.#split.delete(row);
    const expanded = new Map<number, boolean>();
    const isExpanded = (ref: Ref): boolean => {
      const row = ref.page.row[ref.i]!;
      if (!hasChild.has(row)) return false;
      const cached = expanded.get(row);
      if (cached !== undefined) return cached;
      const ext = extentAt(ref.page, row);
      if (!ext) {
        expanded.set(row, false);
        return false;
      }
      const px = extentPixels(query.view, ext);
      if (px > tunables.parentSplitPx) this.#split.add(row);
      else if (px < tunables.parentMergePx) this.#split.delete(row);
      const split = this.#split.has(row);
      expanded.set(row, split);
      return split;
    };
    const blocking = new Map<number, boolean>();
    const blocksChild = (ref: Ref): boolean => {
      const { page: p, i } = ref;
      const row = p.row[i]!;
      const cached = blocking.get(row);
      if (cached !== undefined) return cached;
      const blocks =
        !isExpanded(ref) && !!project(query.view, p.lon[i]! / 1e5, p.lat[i]! / 1e5)?.visible;
      blocking.set(row, blocks);
      return blocks;
    };
    const hollow = new Set(visible.filter(isExpanded).map((c) => c.row));
    const eligible = visible.filter(
      (c) => c.focal || (!hollow.has(c.row) && ancestors(c).every((p) => !blocksChild(p))),
    );
    const limit = markerLimit(query);
    if (query.invitedQid !== undefined && limit > tunables.eventWorld.markers) {
      const target = eligible.find((c) => c.page.qid[c.i] === query.invitedQid);
      const pin = eligible.find((c) => c.focal);
      // Until the anchors can be distinguished the invitation belongs on the
      // plate or ruler. Leave the broad view's few places for other subjects.
      if (
        target &&
        pin &&
        target.facing >= 0.35 &&
        Math.hypot(target.x - pin.x, target.y - pin.y) >= query.cellPx / tunables.declutterCellMarks
      )
        target.invited = true;
    }
    const chosen = budget(eligible, limit, this.#markers.incumbents(), query.cellPx, {
      classes: this.index.classes,
      curatedQids: limit === tunables.eventWorld.markers ? query.curatedQids : undefined,
      visibleParents: (c) =>
        ancestors(c)
          .map((p) => p.page.row[p.i]!)
          .filter((row) => hollow.has(row)),
    });
    const context = new Map<number, Candidate>();
    for (const c of chosen)
      for (const parent of ancestors(c)) {
        const row = parent.page.row[parent.i]!;
        if (!isExpanded(parent) || context.has(row)) continue;
        const p = project(
          query.view,
          parent.page.lon[parent.i]! / 1e5,
          parent.page.lat[parent.i]! / 1e5,
        );
        // An extent can cross the viewport while its anchor is offscreen; keep the outline. The
        // label is culled separately below and the renderer clips the outline to the globe.
        context.set(row, {
          ...parent,
          row,
          score: parent.page.score[parent.i]!,
          x: p?.x ?? -Infinity,
          y: p?.y ?? -Infinity,
          focal: false,
          facing: p?.facing ?? 0,
        });
      }
    const mark = (c: Candidate, isContext = false): EventMark => {
      const { page: p, i } = c;
      return {
        row: c.row,
        qid: p.qid[i]!,
        at: [p.lon[i]! / 1e5, p.lat[i]! / 1e5],
        x: c.x,
        y: c.y,
        anchorVisible: true,
        score: c.score,
        cls: p.cls[i]!,
        t0: p.t0[i]!,
        t1: p.t1[i]!,
        prec: p.prec[i]!,
        flags: p.flags[i]!,
        unc: p.unc[i]!,
        parent: p.parent[i]!,
        focal: c.focal,
        context: isContext,
        extent: extentAt(p, c.row),
      };
    };
    const labelCandidates = [
      ...chosen,
      ...[...context.values()].filter(
        (c) =>
          c.x >= 0 &&
          c.x <= query.view.width &&
          c.y >= 0 &&
          c.y <= query.view.height &&
          !chosen.some((m) => m.row === c.row),
      ),
    ];
    const labels = budget(
      labelCandidates,
      tunables.eventLabels[query.tier],
      this.#labels.incumbents(),
      query.cellPx,
    ).map((c) => ({ ...mark(c, context.has(c.row)), text: labelAt(c.page, c.i) }));
    // Preserve the budget's order, including its preference for different subjects, before
    // the fade pass puts previously drawn seals first. The pin has its own light.
    let leads = tunables.eventWorld.markers;
    const result: EventResult = {
      markers: this.#markers.update(
        chosen.map((c) => {
          const m = mark(c);
          if (!c.focal && --leads < 0) m.secondary = true;
          return m;
        }),
        now,
      ),
      labels: this.#labels.update(labels, now),
      outlines: this.#outlines.update(
        [...context.values()].map((c) => mark(c, true)),
        now,
      ),
      missingFocal,
    };
    // Exiting marks still follow the current camera; otherwise a fade can leave a label fixed
    // on the screen or let it shine through the back of the globe while the visitor rotates it.
    for (const marks of [result.markers, result.labels, result.outlines])
      for (const m of marks) {
        const point = project(query.view, ...m.at);
        m.anchorVisible = point?.visible ?? false;
        m.x = point?.x ?? 0;
        m.y = point?.y ?? 0;
      }
    return result;
  }
}
