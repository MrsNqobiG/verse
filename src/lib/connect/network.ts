// Partner Network (CON-020 to CON-025), Needs region unlock (CON-030) and Church Finder (CON-051).
import { cloud } from '../cloud';
import { token } from '../chat';

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;

/** Partner agreement version the rules accept (LEG-017). Bump it with the wording; old acceptances then need redoing. */
export const AGREEMENT = 'draft-2026-12-20';
/** Default partners needed before Needs opens in a region, until staff set config/needs (open decision 10). */
export const DEFAULT_MIN = 3;

export type OrgKind = 'church' | 'npo' | 'ngo';
export const KIND_LABEL: Record<OrgKind, string> = { church: 'Church', npo: 'Non-profit (NPO)', ngo: 'NGO' };
export type OrgApp = { name: string; kind: OrgKind; cc: string; region: string; city: string; regNo: string; pbo: string; website: string; email: string; refs: string; founding: boolean; status?: 'pending' | 'approved' | 'declined' | 'more'; reason?: string; at?: number };
export type Org = { uid: string; name: string; kind: OrgKind; cc: string; region: string; city: string; website: string; status: 'active' | 'suspended'; since: number; checked?: number };

// ---- Pure helpers (tested)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Needs opens in a region once enough verified partners are active there (CON-030). */
export function regionUnlock(orgs: Pick<Org, 'cc' | 'region' | 'status'>[], cc: string, region: string, min: number) {
  const active = orgs.filter((o) => o.status === 'active' && o.cc === cc && (!region.trim() || same(o.region, region))).length;
  return { active, min, open: !!cc && active >= min, missing: Math.max(0, min - active) };
}
/** Application checks before sending; the rules repeat them. */
export function appProblem(a: OrgApp) {
  if (a.name.trim().length < 2) return 'Add the organisation\'s name.';
  if (!a.cc) return 'Choose the country you work in.';
  if (!/^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(a.email)) return 'Add an email address we can reach you on.';
  if (a.kind !== 'church' && !a.regNo.trim()) return 'Add your registration number (in South Africa, your NPO number).';
  if (a.refs.trim().length < 10) return 'Name at least one reference who knows your work.';
  return '';
}
/** A random active partner for a spot-check (CON-024), never the same one twice in a row. */
export const spotCheck = <T extends { uid: string; status: string }>(orgs: T[], last = '', rand = Math.random) => {
  const pool = orgs.filter((o) => o.status === 'active' && o.uid !== last);
  return pool.length ? pool[Math.floor(rand() * pool.length)] : null;
};

export type Church = { id: string; name: string; denom: string; address: string; cc: string; city: string; times: string; stream: string; lat?: number; lng?: number; admin: string; verified: boolean };
/** Great-circle distance in km. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
/** Alphabetical, or by distance when the person shares where they are. No featured or paid placement (P-09). */
export function sortChurches<C extends Church>(list: C[], by: 'name' | 'near', here?: { lat: number; lng: number }) {
  const name = (a: C, b: C) => a.name.localeCompare(b.name);
  if (by === 'name' || !here) return [...list].sort(name);
  const d = (c: C) => (c.lat != null && c.lng != null ? km(here, { lat: c.lat, lng: c.lng }) : Infinity);
  return [...list].sort((a, b) => d(a) - d(b) || name(a, b));
}
export const safeLink = (u: string) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; } };

// ---- Firestore
export async function myApp(uid: string): Promise<OrgApp | null> {
  const [{ db }, f] = await fs();
  const s = await f.getDoc(f.doc(db, 'orgApps', uid));
  if (!s.exists()) return null;
  const x = s.data(); return { ...(x as OrgApp), at: ms(x.at) };
}
export async function apply(uid: string, a: OrgApp) {
  const [{ db }, f] = await fs();
  const { name, kind, cc, region, city, regNo, pbo, website, email, refs, founding } = a;
  await f.setDoc(f.doc(db, 'orgApps', uid), { name: name.trim(), kind, cc, region: region.trim(), city: city.trim(), regNo: regNo.trim(), pbo: pbo.trim(), website: website.trim(), email: email.trim(), refs: refs.trim(), founding, agreed: AGREEMENT, agreedAt: f.serverTimestamp(), status: 'pending', at: f.serverTimestamp() });
}
export async function withdrawApp(uid: string) { const [{ db }, f] = await fs(); await f.deleteDoc(f.doc(db, 'orgApps', uid)); }

export async function listOrgs(): Promise<Org[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'orgs'), f.limit(500))); // COST_FLAG: Firestore reads, one per partner on each Network or Needs open; free while partners number in the hundreds
  return s.docs.map((d) => { const x = d.data(); return { uid: d.id, name: x.name, kind: x.kind, cc: x.cc, region: x.region ?? '', city: x.city ?? '', website: x.website ?? '', status: x.status, since: ms(x.since), checked: x.checked ? ms(x.checked) : undefined }; });
}
export async function needsMin(): Promise<number> {
  const [{ db }, f] = await fs();
  try { const s = await f.getDoc(f.doc(db, 'config', 'needs')); return (s.data()?.min as number) ?? DEFAULT_MIN; } catch { return DEFAULT_MIN; }
}

export async function listChurches(uid: string): Promise<Church[]> {
  const [{ db }, f] = await fs();
  const [pub, own] = await Promise.all([
    f.getDocs(f.query(f.collection(db, 'churches'), f.where('verified', '==', true), f.limit(500))), // COST_FLAG: Firestore reads, one per listed church on each Finder open; free tier covers about 100 opens a day at 500 churches
    f.getDocs(f.query(f.collection(db, 'churches'), f.where('admin', '==', uid), f.limit(20))),
  ]);
  const all = new Map<string, Church>();
  for (const d of [...pub.docs, ...own.docs]) all.set(d.id, { id: d.id, ...(d.data() as Omit<Church, 'id'>) });
  return [...all.values()];
}
export type ChurchInput = Omit<Church, 'id' | 'admin' | 'verified'>;
export async function saveChurch(uid: string, c: ChurchInput, id?: string) {
  const [{ db }, f] = await fs();
  const data: Record<string, unknown> = { name: c.name.trim(), denom: c.denom.trim(), address: c.address.trim(), cc: c.cc, city: c.city.trim(), times: c.times.trim(), stream: safeLink(c.stream.trim()) ? c.stream.trim() : '', verified: false };
  if (c.lat != null && c.lng != null) { data.lat = c.lat; data.lng = c.lng; }
  if (id) await f.updateDoc(f.doc(db, 'churches', id), data);
  else await f.setDoc(f.doc(db, 'churches', token(20)), { ...data, admin: uid, at: f.serverTimestamp() });
}
export async function deleteChurch(id: string) { const [{ db }, f] = await fs(); await f.deleteDoc(f.doc(db, 'churches', id)); }
