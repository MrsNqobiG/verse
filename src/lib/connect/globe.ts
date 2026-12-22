// The maths behind the turning Earth on the Prayer Wall (CON-001, CON-004). Pure, unit tested. The picture and the prayer
// lights both use this one projection, so a light can never drift off its country.
import { PLACES } from './places';
import type { Post } from './wall';

export type View = { lat: number; lon: number }; // the point facing you, in degrees
const RAD = Math.PI / 180;

/** Where a place falls on a globe of radius 1 seen from `v`: x right, y up, z towards you (below 0 is the far side). */
export function project([lat, lon]: readonly [number, number], v: View): { x: number; y: number; z: number } {
  const a = lat * RAD, b = v.lat * RAD, d = (lon - v.lon) * RAD;
  return { x: Math.cos(a) * Math.sin(d), y: Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * Math.cos(d), z: Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * Math.cos(d) };
}

/** The short way round from one longitude to another, between -180 and 180. */
export const shortWay = (from: number, to: number) => ((to - from + 540) % 360 + 360) % 360 - 180;

/** The view that brings a country to face you, tipped only part of the way so the globe never stands on its head. */
export const facing = (cc: string): View | null => { const p = PLACES[cc]; return p ? { lat: Math.max(-38, Math.min(38, p[0] * .7)), lon: p[1] } : null; };

export type Light = { cc: string; n: number; at: readonly [number, number] };
/** One light per country with open requests, by real counts. Requests shared without a country have no light. */
export function lightsFor(posts: Pick<Post, 'cc' | 'answered'>[]): Light[] {
  const n = new Map<string, number>();
  for (const p of posts) if (!p.answered && p.cc && PLACES[p.cc]) n.set(p.cc, (n.get(p.cc) ?? 0) + 1);
  return [...n].map(([cc, k]) => ({ cc, n: k, at: PLACES[cc] })).sort((a, b) => b.n - a.n);
}

/** How bright a light is, 0 to 1. The request brought to you is always the brightest thing on the Earth; the rest step back. */
export const glow = (l: Light, focus: string | null) => l.cc === focus ? 1 : (.34 + Math.min(.3, Math.log2(l.n) * .08)) * (focus ? .6 : 1);
