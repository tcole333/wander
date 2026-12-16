import { DataTexture, LinearFilter, RepeatWrapping, Vector3 } from 'three';
import type { SettlementRelease } from '../data/release';
import { fetchData } from '../data/surfaceLayer';
import { releaseDataAfterUpload } from '../gpu/uploadOnce';
import type { MemoryAccount } from '../perf/memory';
import { fieldIndex, GRID, settlementField } from './data';
import type { SettlementUniforms } from './material';

/** One dated HYDE field on the globe. A seek clears the previous year before any request lands. */
export class SettlementField {
  readonly #blank = new DataTexture(new Uint8Array(4), 1, 1);
  readonly uniforms: SettlementUniforms;
  #target = -1;
  #loaded = -1;
  #request: AbortController | null = null;
  #nextRead = 0;
  failed = false;

  constructor(
    readonly release: SettlementRelease,
    readonly host: string,
  ) {
    if (
      release.keys.length !== release.years.length ||
      release.years.some(
        (year, i, years) => !Number.isInteger(year) || (i > 0 && year <= years[i - 1]!),
      )
    ) {
      throw new Error('Invalid settlement chronology');
    }
    this.#blank.needsUpdate = true;
    this.uniforms = {
      inhabitedField: { value: this.#blank },
      inhabitedLayers: { value: new Vector3() },
    };
  }

  get observedYear(): number | undefined {
    return this.release.years[this.#loaded];
  }
  get targetYear(): number | undefined {
    return this.release.years[this.#target];
  }

  update(year: number, mask: number, now: number): void {
    const index = mask ? fieldIndex(this.release.years, year) : -1;
    if (index !== this.#target) {
      this.#request?.abort();
      this.#request = null;
      this.#clear();
      this.#target = index;
      this.#nextRead = now + 100;
      this.failed = false;
    }
    if (index >= 0 && index !== this.#loaded && !this.#request && now >= this.#nextRead) {
      void this.#load(index);
    }
    const on = this.#loaded >= 0 ? mask : 0;
    this.uniforms.inhabitedLayers.value.set(on & 1, (on >> 1) & 1, (on >> 2) & 1);
  }

  async #load(index: number): Promise<void> {
    const request = new AbortController();
    this.#request = request;
    try {
      const bytes = await fetchData(
        this.host + '/' + this.release.keys[index]!,
        () => !request.signal.aborted,
        request.signal,
      );
      const pixels = await settlementField(bytes, this.release.years[index]!);
      if (request.signal.aborted) return;
      const field = new DataTexture(pixels, GRID.width, GRID.height);
      field.magFilter = field.minFilter = LinearFilter;
      field.wrapS = RepeatWrapping;
      field.needsUpdate = true;
      this.uniforms.inhabitedField.value = releaseDataAfterUpload(field);
      this.#loaded = index;
      this.failed = false;
    } catch {
      if (!request.signal.aborted) {
        this.failed = true;
        this.#nextRead = performance.now() + 30_000;
      }
    } finally {
      if (this.#request === request) this.#request = null;
    }
  }

  #clear(): void {
    const field = this.uniforms.inhabitedField;
    if (field.value !== this.#blank) field.value.dispose();
    field.value = this.#blank;
    this.uniforms.inhabitedLayers.value.setScalar(0);
    this.#loaded = -1;
  }
  inspectMemory(account: MemoryAccount): void {
    account.texture('ground.settlement', this.uniforms.inhabitedField.value);
  }
  dispose(): void {
    this.#request?.abort();
    this.#clear();
    this.#blank.dispose();
  }
}
