// Places in a chapter (STU-041, maps): tagged verse by verse in History Globe. The sketch map only shows where places sit
// from each other; there is no coastline or border on it, so nothing modern is implied.
import { usfm } from '../bible';
import { cachedJson } from './original';
export const PLACES_SOURCE = 'Places: History Globe by Vadym Arnaut (historyglobe.app), CC BY 4.0, built on OpenBible.info Bible Geocoding Data (CC BY 4.0). Many ancient sites are best guesses.';
export type Place = { id: string; name: string; kind: string; lat: number; lon: number; verses: number[] };
type Raw = { chapter: { places?: { id: string; name: string; featureType: string; latitude: number; longitude: number; verses: number[] }[] } };
export async function placesIn(book: string, chapter: number): Promise<Place[]> {
  try {
    const d = await cachedJson<Raw>(`/d/history-globe/${usfm(book)}/${chapter}.json`);
    return (d.chapter.places ?? []).map((p) => ({ id: p.id, name: p.name, kind: p.featureType, lat: p.latitude, lon: p.longitude, verses: p.verses }));
  } catch (e) { if ((e as Error).message === 'missing') return []; throw e; } // no file means no places tagged
}
const KM = 111.32;
/** Kilometres between two places, as the crow flies. */
export function km(a: Pick<Place, 'lat' | 'lon'>, b: Pick<Place, 'lat' | 'lon'>): number {
  const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
export type Spot = { p: Place; x: number; y: number };
/** Lay places out in a box, north at the top and the same scale both ways, with a round scale bar. */
export function sketch(list: Place[], w: number, h: number, pad = 24): { spots: Spot[]; bar: { km: number; px: number } } {
  const mid = list.reduce((s, p) => s + p.lat, 0) / list.length, k = Math.cos((mid * Math.PI) / 180);
  const X = list.map((p) => p.lon * k * KM), Y = list.map((p) => -p.lat * KM), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const s = Math.min((w - 2 * pad) / Math.max(x1 - x0, 1), (h - 2 * pad) / Math.max(y1 - y0, 1));
  const spots = list.map((p, i) => ({ p, x: w / 2 + (X[i] - (x0 + x1) / 2) * s, y: h / 2 + (Y[i] - (y0 + y1) / 2) * s }));
  const want = (w * 0.3) / s, ten = 10 ** Math.floor(Math.log10(want)), n = want / ten >= 5 ? 5 * ten : want / ten >= 2 ? 2 * ten : ten;
  return { spots, bar: { km: n, px: n * s } };
}
