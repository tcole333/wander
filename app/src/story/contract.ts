// The Tambora walk's modules (issue #4, checkpoint 2): the director, the story UI and the story
// effects are built separately and joined by the walk's boot (walk/boot.ts). Story time is a day
// number (dates.ts); the story itself comes from stories/tambora/story.md (story.ts).
import type { Object3D } from 'three';
import type { Params, SurfaceLook } from '../contract';
import type { FrameContext } from '../scene/frameContext';
import type { ViewControl } from '../view/viewControl';
import type { ViewState } from '../view/viewState';
import type { WorldClock } from '../time/worldClock';
import type { RouteData } from '../data/route';
import type { Precision } from './dates';
import type { ClimateSource } from '../climate/years';
import type { RouteSource } from './effects/route';
import type { LonLat, Story } from './story';

/** Playing advances by itself after each landing; breakout means the visitor is exploring. */
export type WalkMode = 'paused' | 'playing' | 'breakout';

export interface WalkState {
  story: Story;
  /** The beat shown, or during a flight the beat being flown to. */
  beat: number;
  mode: WalkMode;
  /** The flight's progress to `beat`, 0 to 1, or null once landed. */
  flight: number | null;
  /** Whether the camera is on a flight: to a beat, back to one, or to a Meanwhile entry. */
  flying: boolean;
  /** Story time, a day number: it sweeps between beats' dates during flights and follows scrubs. */
  day: number;
  /** Seconds until play advances, while playing and landed; null otherwise. */
  advanceIn: number | null;
}

/** The director: beats, flights, play, break-out and resume. */
export interface Walk {
  state(): WalkState;
  next(): void;
  back(): void;
  goTo(beat: number): void;
  togglePlay(): void;
  /** Leaves the story for free exploring; the story's beat and time hold. */
  breakOut(): void;
  /** Flies back to the beat the visitor left. */
  resume(): void;
  /** The time ruler dragged: sets story time and breaks out. */
  scrub(day: number): void;
  /** A Meanwhile entry chosen: flies there and breaks out. */
  flyTo(target: LonLat, viewKm: number): void;
  update(nowMs: number, dtS: number): void;
  subscribe(listener: (state: WalkState) => void): () => void;
  dispose(): void;
}

export interface WalkOptions {
  /** Shared world time; defaults to the active world's clock. */
  clock?: WorldClock;
  /** Whether the tiles the current view needs have landed, for the flight's readiness hold. */
  ready: () => boolean;
  /** Already loaded route data, shared with the surface trace and ship; never starts a fetch. */
  route?: (dataset: string) => RouteData | undefined;
  /**
   * How the walk comes to its first beat: a jump there (the default), or a flight from the view,
   * as from the lobby.
   */
  arrive?: 'jump' | 'fly';
}

export type CreateWalk = (story: Story, control: ViewControl, options: WalkOptions) => Walk;

/** A notable event elsewhere, from the event index (story/meanwhile.ts). */
export interface MeanwhileEntry {
  /** The entry's written line, else its Wikidata label. */
  label: string;
  /** Day number, and the date as the panel prints it ('18 June 1815', 'June 1815', '1816'). */
  day: number;
  dateLabel: string;
  at: LonLat;
  qid?: string;
  source: { title: string; url: string };
}

/** Keyed by beat id. */
export type MeanwhileByBeat = Record<string, MeanwhileEntry[]>;

/**
 * A month's entries, shown while the visitor scrubs; `start` and `end` are its first and last
 * day.
 */
export interface MeanwhileMonth {
  start: number;
  end: number;
  entries: MeanwhileEntry[];
}

/** Each beat's entries, and each month's in story order for scrubbing. */
export interface Meanwhile {
  beats: MeanwhileByBeat;
  months: MeanwhileMonth[];
}

/** The climate the globe draws: the month, its palette's range and middle, and how strongly. */
export interface ClimateShown {
  year: number;
  /** 1-12. */
  month: number;
  /** K at which the palette saturates, either side of the 1901-2000 average. */
  rangeK: number;
  /** The land's color at the average, sRGB hex: the palette's middle. */
  base: string;
  /** 0 to 1, easing in and out with the layer. */
  strength: number;
}

/** The borders the globe draws: the astronomical year their step begins, and how strongly. */
export interface BordersShown {
  year: number;
  /** 0 to 1, easing in and out with the layer and fading as the view closes in. */
  strength: number;
}

/**
 * The card, the time ruler, Meanwhile, the Resume plaque, the climate legend, the borders' year
 * plate and the story's controls, in the DOM.
 */
export interface WalkUi {
  /** Project a side trip's destination through the same lens as the globe. */
  placeVisit(frame: FrameContext): void;
  /**
   * Every frame: the state, the drawn view (for Meanwhile's compass bearings), and the climate and
   * borders the globe draws, if any.
   */
  update(
    state: WalkState,
    view: ViewState,
    climate?: ClimateShown | null,
    borders?: BordersShown | null,
  ): void;
  /** The finest unit the time ruler engraves now, whose marks the detents sound. */
  rulerUnit(): Precision;
  /**
   * How far right of the page's left edge the beat card reaches where it is laid out, in CSS px,
   * whatever slides it for a moment (the lobby's veil); 0 while the card is folded, when it no
   * longer stands in the globe's way.
   */
  cardReach(): number;
  /** Keeps the departing card and ruler out of the tab order and pointer input. */
  leave(): void;
  dispose(): void;
}

/** The walk's sound as its mute control sees it (audio/walkAudio.ts). */
export interface SoundSwitch {
  readonly muted: boolean;
  toggle(): void;
}

export type CreateWalkUi = (
  root: HTMLElement,
  walk: Walk,
  meanwhile: Meanwhile,
  /** The data host, which serves the card's images. */
  dataHost: string,
  /** Called when the card's reach changes with no resize: the card is folded or unfolded. */
  reachChanged?: () => void,
) => WalkUi;

/**
 * The ember, plume, pulses, callout labels, illustrative ash and veil, the real climate and the
 * historical borders, as functions of story time: scrubbing backward shows the right state.
 * `group` hangs from the museum's globeMount (the globe frame, radius 1); labels go into
 * `labelRoot`. Ash, climate and borders reach the surface through the look; climate and routes
 * read their files from `source`'s data host, and the borders' steps stream through the look's
 * border runtime (borders/clockBorders.ts).
 */
export interface WalkEffects {
  inspectMemory?(account: import('../perf/memory').MemoryAccount): void;
  group: Object3D;
  params: Params;
  update(
    state: WalkState,
    /** This frame's camera, lamp and globe frame, placed by the boot. */
    frame: FrameContext,
    elapsedS: number,
    /** The lobby's dive/return fade, without changing the effect's tuned strength. */
    strength?: number,
  ): void;
  /** Clears the story from the lobby while keeping its compiled effects and loaded data. */
  hide(): void;
  /** Starts fetching the story's climate years and named routes from the data host. */
  load(): void;
  /** The director may follow a route only once the effects have loaded it. */
  route(dataset: string): RouteData | undefined;
  /**
   * Every frame from the room's opening, the story started or not: what loads in the background.
   * `lobby` while the lobby stands with no mode running, where a story on the border steps
   * preloads its first border beat's step.
   */
  background(lobby: boolean): void;
  /**
   * Whether the beat the walk is on, or flying to, has what it needs of the effects: its border
   * step, where it lists borders and the look holds the steps (streaming.md 5.7). The flight's
   * readiness gate waits for it as it does for the tiles.
   */
  ready(state: WalkState): boolean;
  /** The climate drawn, for its legend; null while none is. */
  climate(): ClimateShown | null;
  /** The borders drawn, for their year plate; null while none are. */
  borders(): BordersShown | null;
  dispose(): void;
}

export type CreateWalkEffects = (
  story: Story,
  look: SurfaceLook,
  labelRoot: HTMLElement,
  source?: ClimateSource & RouteSource,
) => WalkEffects;
