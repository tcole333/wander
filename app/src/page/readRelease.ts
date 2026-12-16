import type { Release } from '../data/release';
import { fetchData } from '../data/surfaceLayer';
import bundled from '../generated/release.json';
import { dataOverride } from './dataOrigin';

/** The bundled release, or on this machine the release of the data server ?data= names. */
export async function readRelease(): Promise<Release> {
  const origin = dataOverride(location);
  if (origin === null) return bundled;
  const bytes = await fetchData(`${origin}/release.json`);
  return JSON.parse(new TextDecoder().decode(bytes)) as Release;
}
