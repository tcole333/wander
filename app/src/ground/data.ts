// The inverse of the thematic and settlement bakes. Row zero is south on a cube face and
// north in a HYDE field. Missing observations have their own code.
import constants from '@shared/constants.json' with { type: 'json' };
import type { ThematicName } from '../data/release';
import { fetchData } from '../data/surfaceLayer';
import type { LonLat } from '../story/story';
import { nodeCount, type Tile } from '../surface/cube';
import { inflate } from '../surface/wst';

export const THEMES = ['ecoregions', 'petroleum', 'mountains'] as const;
export const SIZE = 132;
export const FILE = constants.sentinels.hasFileOrConstant;
export const EMPTY = constants.sentinels.empty;
export const GRID = { width: 360, height: 180 };
export interface Feature {
  name: string;
  at: LonLat;
  biome?: number;
  biomeName?: string;
}
export interface Deposit {
  name: string;
  mineral: string;
  at: LonLat;
}
export interface City {
  name: string;
  at: LonLat;
  samples: [number, number][];
}

export async function loadJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const buffer = await fetchData(url, () => true, signal);
  return JSON.parse(new TextDecoder().decode(buffer)) as T;
}

export async function indexFile(stored: ArrayBuffer, maxLevel: number): Promise<Uint16Array> {
  if (!Number.isInteger(maxLevel) || maxLevel < 0 || maxLevel > 5)
    throw new Error('Unknown overlay level');
  const count = nodeCount(maxLevel);
  const raw = await inflate(stored, 8 + 2 * count);
  if (
    raw.length !== 8 + 2 * count ||
    String.fromCharCode(...raw.subarray(0, 4)) !== 'WOI1' ||
    raw[4] !== 1 ||
    raw[5] !== maxLevel
  )
    throw new Error('Invalid overlay index');
  return new Uint16Array(raw.buffer, raw.byteOffset + 8, count);
}

export async function overlayTile(
  stored: ArrayBuffer,
  tile: Tile,
  name: ThematicName,
  features: Feature[],
) {
  const pixels = SIZE * SIZE;
  const raw = await inflate(stored, 14 + 4 * pixels);
  const h = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (
    raw.length !== 14 + 4 * pixels ||
    String.fromCharCode(...raw.subarray(0, 4)) !== 'WOT1' ||
    raw[4] !== 1 ||
    raw[5] !== tile.face ||
    raw[6] !== tile.level ||
    raw[7] !== 0 ||
    h.getUint16(8, true) !== tile.x ||
    h.getUint16(10, true) !== tile.y ||
    h.getUint16(12, true) !== constants.layers.indexOf(name)
  )
    throw new Error('Wrong overlay tile');
  const texels = new Uint8Array(pixels * 4);
  for (let c = 0; c < 4; c++) {
    let at = 14 + c * pixels;
    for (let y = 0; y < SIZE; y++) {
      let row = 0;
      for (let x = 0; x < SIZE; x++) {
        const i = (y * SIZE + x) * 4 + c;
        row += raw[at++]!;
        texels[i] = row + (y ? texels[i - SIZE * 4]! : 0);
      }
    }
  }
  // Keep only ID runs for identifying a place. The full tile is released after the GPU upload.
  const runs: number[] = [];
  let prior = -1;
  const mip = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) {
    const j = 4 * i;
    const id = texels[j]! + 256 * texels[j + 1]!;
    if (id > features.length) throw new Error('Unknown overlay feature');
    if (id !== prior) {
      runs.push(i, id);
      prior = id;
    }
    if (name === 'ecoregions') texels[j + 3] = biomeCode(features[id - 1]);
    const x = i % SIZE,
      y = Math.floor(i / SIZE);
    if (x % 2 && y % 2) {
      const k = 4 * (Math.floor(y / 2) * (SIZE / 2) + Math.floor(x / 2));
      // Ids are fetched at mip zero. Distances at the second mip average the four fine samples.
      mip[k] = texels[j]!;
      mip[k + 1] = texels[j + 1]!;
      for (const c of [2, 3])
        mip[k + c] = Math.round(
          (texels[j + c]! +
            texels[j - 4 + c]! +
            texels[j - 4 * SIZE + c]! +
            texels[j - 4 * SIZE - 4 + c]!) /
            4,
        );
    }
  }
  return { texels, mip, runs: Uint16Array.from(runs) };
}

export function biomeCode(feature?: Feature): number {
  return feature?.biome ? Math.min(15, feature.biome) : 0;
}

export function runId(runs: Uint16Array, texel: number): number {
  let lo = 0,
    hi = runs.length / 2;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (runs[mid * 2]! <= texel) lo = mid;
    else hi = mid;
  }
  return runs[lo * 2 + 1] ?? 0;
}

export async function settlementField(
  stored: ArrayBuffer,
  year: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const size = 4 * GRID.width * GRID.height;
  const raw = await inflate(stored, 10 + size);
  const h = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (
    raw.length !== 10 + size ||
    String.fromCharCode(...raw.subarray(0, 4)) !== 'WSL1' ||
    h.getInt16(4, true) !== year ||
    h.getUint16(6, true) !== GRID.width ||
    h.getUint16(8, true) !== GRID.height
  )
    throw new Error('Wrong settlement field');
  return new Uint8Array(raw.buffer as ArrayBuffer, raw.byteOffset + 10, size);
}

/** Latest source observation at or before the date. No field outside the published span. */
export function fieldIndex(years: readonly number[], year: number): number {
  if (!years.length || year < years[0]! || year > years[years.length - 1]!) return -1;
  let lo = 0,
    hi = years.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (years[mid]! <= year) lo = mid;
    else hi = mid;
  }
  return lo;
}
