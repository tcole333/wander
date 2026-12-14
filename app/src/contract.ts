// The walk's modules (issue #4, re-scoped to a look checkpoint): the streaming globe, the surface
// look and the museum scene are built separately and joined by the walk's boot (walk/boot.ts). Each
// module owns a plain `params` object of numbers, booleans and '#rrggbb' strings; the dev shell's
// lil-gui panel edits those objects in place, and each module reads them every frame in `update`.
// The globe frame is the one the surface vertex shader writes: three.js axes, Earth radius 1
// (streaming.md 3.0).
import type {
  InstancedBufferGeometry,
  Material,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import type { Tier } from './config/tunables';
import type { Release, SurfaceRelease } from './data/release';
import type { SurfaceLayer } from './data/surfaceLayer';
import type { SurfacePools } from './gpu/surfaceUploads';
import type { UploadJob } from './gpu/uploadQueue';
import type { NameGlyphSet } from './look/nameGlyphs';
import type { EventNameLayer } from './look/eventNames';
import type { StateNameLayer } from './look/stateNames';
import type { GlyphSet } from './marks/glyphs';
import type { MarkLayer } from './marks/marks';
import type { MemoryAccount } from './perf/memory';
import type { Tile, Vec3 } from './surface/cube';
import type { ThematicUniforms, SettlementUniforms } from './ground/material';

export type Params = Record<string, number | boolean | string>;

export interface ViewportCss {
  width: number;
  height: number;
}

export interface StreamerStats {
  drawn: number;
  resident: number;
  inFlight: number;
  decoding: number;
  uploading: number;
  /** Drawn nodes per node level, L0 first. */
  levels: number[];
}

/** Selects, fetches, decodes and uploads surface tiles, and packs the drawn instances. */
export interface SurfaceStreamer {
  inspectMemory?(account: MemoryAccount): void;
  release: Release;
  /** The layer it streams: availability and each node's bounds, which the camera's clearance reads. */
  layer: SurfaceLayer;
  pools: SurfacePools;
  /** Stable until the view's visible surface nodes change. */
  drawnTiles?(): readonly Tile[];
  /**
   * The shared tile grid (position = (k, l, role), normal) with the instanced uvec4 attributes
   * `wanderNode` and `wanderPrev`; `instanceCount` is the drawn set's size after each update.
   */
  geometry: InstancedBufferGeometry;
  /** Includes at least `refinePx`, `maxLevel` and `freeze`. */
  params: Params;
  /**
   * One frame: pick the drawn set for `camera` seen through the globe's local frame (`globe` is the
   * object the globe mesh hangs from), queue what is missing, drain decodes, run uploads within
   * the frame's byte budget, and repack the instances.
   */
  update(camera: PerspectiveCamera, viewport: ViewportCss, globe: Object3D): void;
  /**
   * Queues an upload behind the tiles', run within the same frame's byte budget once no tile has a
   * part left: the border steps' bands and preview cells (streaming.md 3.3).
   */
  uploadBehind(job: UploadJob): void;
  /** Drops the rest of an upload queued behind. */
  cancelUpload(key: string): void;
  /**
   * Where the height pool holds the ground at `dir` (the cube's frame G): the source tile the
   * surface draws there (stream/heightTexel.ts), which the look's marks read their anchors'
   * heights from.
   */
  heightTexel(dir: Vec3): HeightTexel | null;
  stats(): StreamerStats;
  dispose(): void;
}

/** A place's texel in the height pool: its slot, its uv there, and the tile's level and codeMid. */
export interface HeightTexel {
  slot: number;
  u: number;
  v: number;
  level: number;
  codeMid: number;
}

export type CreateSurfaceStreamer = (
  renderer: WebGLRenderer,
  release: Release,
) => Promise<SurfaceStreamer>;

/** The globe's material: the merged surface vertex chunk plus the spike's look, live. */
export interface SurfaceLook {
  inspectMemory?(account: MemoryAccount): void;
  material: Material;
  /** For the globe mesh's customDepthMaterial, so the displaced globe casts true shadows. */
  depthMaterial: Material;
  /** Includes at least `kLand`, `kSea`, `bathymetry` and `flatRelief`. */
  params: Params;
  update(elapsedS: number): void;
  /** Resolves once the look's ocean and sea names are lettered; it never rejects. */
  ready: Promise<void>;
  /** The marks cut into the surface, where the look was made with glyphs; otherwise null. */
  marks: MarkLayer | null;
  /** The state names cut into the land, where the look was made with them; otherwise null. */
  names: StateNameLayer | null;
  eventNames?: EventNameLayer | null;
  dispose(): void;
}

export type CreateSurfaceLook = (
  pools: SurfacePools,
  surface: SurfaceRelease,
  /**
   * `marks`: the glyphs of the marks to cut into the surface, only where Explore stands.
   * `borderSteps`: where the release names the border steps, the tier whose slots and preview ring
   * the border array holds (streaming.md 3.3); without it the look draws no borders.
   * `names`: where the release names the state names too, the characters each face letters, whose
   * glyphs the look makes; with the border steps alone the look draws no state names.
   */
  options?: {
    marks?: GlyphSet;
    borderSteps?: Tier;
    names?: NameGlyphSet;
    thematic?: ThematicUniforms;
    settlement?: SettlementUniforms;
  },
) => SurfaceLook;

/** The dark museum room, its lamps, the instrument and the post chain, ported from the spike. */
export interface MuseumScene {
  scene: Scene;
  /** The globe mesh goes here; its local frame is the globe frame (radius 1, north +Y). */
  globeMount: Object3D;
  params: Params;
  /** Ring fades by camera distance and similar per-frame state. */
  update(camera: PerspectiveCamera, elapsedS: number): void;
  setSize(width: number, height: number, pixelRatio: number): void;
  /** Renders the scene through the composer (bloom, tone mapping, output). */
  render(camera: PerspectiveCamera): void;
  dispose(): void;
}

export type CreateMuseumScene = (renderer: WebGLRenderer) => MuseumScene;
