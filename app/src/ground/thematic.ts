import {
  DataArrayTexture,
  NearestFilter,
  RGBAFormat,
  RGIntegerFormat,
  UnsignedByteType,
  UnsignedShortType,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { tunables } from '../config/tunables';
import type { SurfaceStreamer } from '../contract';
import type { ThematicRelease, ThematicName } from '../data/release';
import { fetchData } from '../data/surfaceLayer';
import { createGpuPool, type GpuPool } from '../gpu/gpuPool';
import { ancestorAt } from '../globe/seamFlags';
import type { MemoryAccount } from '../perf/memory';
import type { LonLat } from '../story/story';
import {
  faceOf,
  faceSt,
  lonLatToDir,
  nodeIndex,
  stToDir,
  tileKey,
  type Tile,
} from '../surface/cube';
import {
  biomeCode,
  EMPTY,
  FILE,
  indexFile,
  loadJson,
  overlayTile,
  runId,
  SIZE,
  THEMES,
  type Feature,
} from './data';
import type { ThematicUniforms } from './material';

interface Layer {
  name: ThematicName;
  channel: number;
  base: string;
  level: number;
  index: Uint16Array;
  slots: Uint16Array;
  features: Feature[];
}
interface Wanted {
  key: string;
  layer: Layer;
  tile: Tile;
  rank: number;
}
interface Resident {
  slot: number;
  runs: Uint16Array;
  layer: Layer;
  node: number;
}

export class ThematicTiles {
  readonly uniforms: ThematicUniforms;
  readonly #side: number;
  readonly #table: Uint16Array;
  readonly #texture: DataArrayTexture;
  readonly #pool: GpuPool<Uint8Array>;
  readonly #streamer: SurfaceStreamer;
  readonly #abort = new AbortController();
  readonly #layers = new Map<ThematicName, Layer>();
  readonly #resident = new Map<string, Resident>();
  readonly #pending = new Map<string, AbortController>();
  readonly #retry = new Map<string, number>();
  readonly #free: number[];
  #wanted = new Map<string, Wanted>();
  #visible: readonly Tile[] | undefined;
  #mask = -1;
  #dirty = true;
  constructor(
    renderer: WebGLRenderer,
    streamer: SurfaceStreamer,
    readonly release: ThematicRelease,
    readonly host: string,
  ) {
    this.#streamer = streamer;
    const levels = Object.values(release).map((layer) => layer.maxLevel);
    if (levels.some((level) => !Number.isInteger(level) || level < 0 || level > 5))
      throw new Error('Unsupported thematic pyramid');
    this.#side = 2 ** Math.max(0, ...levels);
    this.#table = new Uint16Array(2 * 6 * this.#side * this.#side * 3).fill(EMPTY);
    this.#texture = new DataArrayTexture(this.#table, 6 * this.#side, this.#side, 3);
    this.#texture.format = RGIntegerFormat;
    this.#texture.type = UnsignedShortType;
    this.#texture.magFilter = this.#texture.minFilter = NearestFilter;
    this.#texture.needsUpdate = true;
    const slots = tunables.overlaySlots.full;
    this.#pool = createGpuPool(renderer, {
      width: SIZE,
      height: SIZE,
      levels: 2,
      slots,
      filter: 'linear',
      channel: {
        format: RGBAFormat,
        type: UnsignedByteType,
        components: 4,
        arrayType: Uint8Array,
      },
    });
    this.#free = Array.from({ length: slots }, (_, i) => slots - 1 - i);
    this.uniforms = {
      groundPool: { value: this.#pool.texture },
      groundIndex: { value: this.#texture },
      groundLayers: { value: new Vector3() },
      groundDetail: { value: 0 },
    };
  }

  async load(): Promise<void> {
    await Promise.all(
      THEMES.map(async (name, channel) => {
        const release = this.release[name];
        if (!release || this.#layers.has(name)) return;
        const base = `${this.host}/ov/${name}/${release.ver}/`;
        const signal = this.#abort.signal;
        const [index, meta] = await Promise.all([
          fetchData(base + 'index.bin', () => true, signal).then((data) =>
            indexFile(data, release.maxLevel),
          ),
          loadJson<{ features: Feature[] }>(base + 'meta.json', signal),
        ]);
        if (signal.aborted) return;
        this.#layers.set(name, {
          name,
          channel,
          base,
          level: release.maxLevel,
          index,
          slots: new Uint16Array(index.length).fill(EMPTY),
          features: meta.features,
        });
        this.#visible = undefined;
        this.#dirty = true;
      }),
    );
  }

  get ranges(): readonly Feature[] {
    return this.#layers.get('mountains')?.features ?? [];
  }

  update(visible: readonly Tile[], at: LonLat, viewKm: number, mask: number): void {
    this.uniforms.groundLayers.value.set(mask & 1, (mask >> 1) & 1, (mask >> 2) & 1);
    const detail = Math.min(
      1,
      Math.max(0, (Math.log(11000) - Math.log(viewKm)) / Math.log(11000 / 1500)),
    );
    this.uniforms.groundDetail.value = detail * detail * (3 - 2 * detail);
    if (this.#visible !== visible || this.#mask !== mask) {
      this.#visible = visible;
      this.#mask = mask;
      this.#plan(visible, at, mask);
    }
    for (const wanted of this.#wanted.values()) {
      if (this.#pending.size >= 3) break;
      if (
        !this.#resident.has(wanted.key) &&
        !this.#pending.has(wanted.key) &&
        (this.#retry.get(wanted.key) ?? 0) <= performance.now()
      )
        void this.#fetch(wanted);
    }
    if (this.#dirty) {
      this.#publish();
      this.#dirty = false;
    }
  }

  #plan(visible: readonly Tile[], at: LonLat, mask: number): void {
    const all = new Map<string, Wanted>();
    const focus = lonLatToDir(...at);
    for (const layer of this.#layers.values()) {
      if (!(mask & (1 << layer.channel))) continue;
      for (const node of visible) {
        for (let level = Math.min(layer.level, node.level); level >= 0; level--) {
          const tile = ancestorAt(node, level);
          if (layer.index[nodeIndex(tile)] !== FILE) continue;
          const key = layer.name + '/' + tileKey(tile);
          if (all.has(key)) break;
          const size = 2 ** level;
          const dir = stToDir(tile.face, (tile.x * 2 + 1) / size - 1, (tile.y * 2 + 1) / size - 1);
          const distance = 1 - dir[0] * focus[0] - dir[1] * focus[1] - dir[2] * focus[2];
          all.set(key, { key, tile, layer, rank: 3 * level + distance });
        }
      }
    }
    const ranked = [...all.values()]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, this.#pool.spec.slots);
    this.#wanted = new Map(ranked.map((item) => [item.key, item]));
    for (const [key, controller] of this.#pending) {
      if (!this.#wanted.has(key)) {
        controller.abort();
        this.#streamer.cancelUpload('ground/' + key);
        this.#pending.delete(key);
      }
    }
  }

  async #fetch(wanted: Wanted): Promise<void> {
    const { key, layer, tile } = wanted;
    const controller = new AbortController();
    this.#pending.set(key, controller);
    try {
      const stored = await fetchData(
        layer.base + tileKey(tile) + '.wot',
        () => this.#wanted.has(key),
        controller.signal,
      );
      const { texels, mip, runs } = await overlayTile(stored, tile, layer.name, layer.features);
      if (controller.signal.aborted) return;
      // A queued upload counts against the in-flight limit so moving quickly cannot accumulate
      // decoded tiles behind the surface uploads. Both mips become visible in the same write.
      this.#streamer.uploadBehind({
        key: 'ground/' + key,
        parts: [
          {
            bytes: texels.byteLength + mip.byteLength,
            write: () => {
              if (controller.signal.aborted) return;
              let slot = this.#free.pop();
              if (slot === undefined) {
                const victim = [...this.#resident.keys()].find((k) => !this.#wanted.has(k));
                if (victim === undefined) return;
                const evicted = this.#resident.get(victim)!;
                evicted.layer.slots[evicted.node] = EMPTY;
                slot = evicted.slot;
                this.#resident.delete(victim);
              }
              this.#pool.write(slot, 0, texels);
              this.#pool.write(slot, 1, mip);
              const node = nodeIndex(tile);
              layer.slots[node] = slot;
              this.#resident.set(key, { slot, runs, layer, node });
              this.#dirty = true;
            },
          },
        ],
        onDone: () => {
          if (this.#pending.get(key) === controller) this.#pending.delete(key);
        },
      });
    } catch {
      if (!controller.signal.aborted) this.#retry.set(key, performance.now() + 30_000);
      if (this.#pending.get(key) === controller) this.#pending.delete(key);
    }
  }

  /** Each deepest cell inherits its finest resident ancestor. Constants and empty nodes never fetch. */
  #publish(): void {
    const side = this.#side;
    for (const layer of this.#layers.values()) {
      const visit = (
        face: number,
        level: number,
        x: number,
        y: number,
        slot: number,
        code: number,
      ) => {
        const n = 2 ** level;
        const node = 2 * (n * n - 1) + (face * n + y) * n + x;
        const entry = layer.index[node]!;
        if (entry === FILE) {
          const hit = layer.slots[node]!;
          if (hit !== EMPTY) {
            slot = hit;
            code = level;
          }
        } else {
          slot = entry === EMPTY ? EMPTY : FILE;
          code = entry === EMPTY ? 0 : entry;
          if (slot === FILE && layer.name === 'ecoregions')
            code += 1024 * biomeCode(layer.features[entry - 1]);
        }
        if (level < layer.level) {
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++)
              visit(face, level + 1, 2 * x + dx, 2 * y + dy, slot, code);
        } else {
          const scale = side / n;
          for (let row = y * scale; row < (y + 1) * scale; row++) {
            let i = 2 * ((layer.channel * side + row) * 6 * side + face * side + x * scale);
            for (let dx = 0; dx < scale; dx++) {
              this.#table[i++] = slot;
              this.#table[i++] = code;
            }
          }
        }
      };
      for (let face = 0; face < 6; face++) visit(face, 0, 0, 0, EMPTY, 0);
    }
    this.#texture.needsUpdate = true;
  }

  featureAt(name: ThematicName, at: LonLat): Feature | undefined {
    const layer = this.#layers.get(name);
    if (!layer) return undefined;
    const dir = lonLatToDir(...at),
      face = faceOf(dir),
      st = faceSt(face, dir);
    const uv = st.map((s) => Math.min(1 - Number.EPSILON, Math.max(0, (s + 1) / 2)));
    for (let level = layer.level; level >= 0; level--) {
      const n = 2 ** level,
        s = uv[0]! * n,
        t = uv[1]! * n;
      const tile = { face, level, x: Math.floor(s), y: Math.floor(t) };
      const entry = layer.index[nodeIndex(tile)]!;
      if (entry !== FILE) return entry === EMPTY ? undefined : layer.features[entry - 1];
      const resident = this.#resident.get(name + '/' + tileKey(tile));
      if (resident) {
        const x = 2 + Math.floor((s - tile.x) * 128),
          y = 2 + Math.floor((t - tile.y) * 128);
        return layer.features[runId(resident.runs, y * SIZE + x) - 1];
      }
    }
    return undefined;
  }
  inspectMemory(account: MemoryAccount): void {
    this.#pool.inspectMemory?.(account, 'ground.tiles');
    account.texture('ground.index', this.#texture);
    for (const layer of this.#layers.values()) {
      account.array('ground.catalogues', layer.index);
      account.array('ground.residency', layer.slots);
    }
    for (const tile of this.#resident.values()) account.array('ground.pick', tile.runs);
  }
  dispose(): void {
    this.#abort.abort();
    for (const [key, controller] of this.#pending) {
      controller.abort();
      this.#streamer.cancelUpload('ground/' + key);
    }
    this.#pending.clear();
    this.#resident.clear();
    this.#pool.dispose();
    this.#texture.dispose();
  }
}
