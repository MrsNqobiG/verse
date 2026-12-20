// What Content shows (MED-001, MED-021). Staff choose videos and playlists that already exist on YouTube or Spotify;
// the title and channel come from the platform's oEmbed, never typed in. Every add and removal is audited, like the
// rest of the staff console. Picks are a draft until the team reviews the list (PIPE-001).
import { cloud } from '../cloud';
import { keyOf, oembedUrl, parseLink, type Embed } from './embeds';

export const SECTIONS = ['watch', 'music'] as const;
export type Section = (typeof SECTIONS)[number];
/** Watch themes (MED-003) and music genres (MED-021, the spec's own list). Staff pick one when adding. */
export const THEMES = ['Sermons', 'Worship', 'Testimonies', 'Teaching', 'Youth', 'Kids', 'Live services'] as const;
export const GENRES = ['Worship', 'Gospel', 'Amapiano gospel', 'Hip-hop', 'Choral', 'Acoustic', 'Hymns'] as const;

export type Item = Embed & { key: string; section: Section; title: string; by: string; tag: string; at: number };

/** Platform-made picks that need no staff choice: Spotify's own editorial playlist, checked with oEmbed on 21 Dec 2026. */
export const SEED: Item[] = [
  { key: 'spotify-playlist-37i9dQZF1DXcb6CQIjdqKy', platform: 'spotify', kind: 'playlist', id: '37i9dQZF1DXcb6CQIjdqKy', section: 'music', title: 'Top Christian & Gospel', by: 'Spotify', tag: 'Gospel', at: 0 },
];

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;

export async function listMedia(): Promise<Item[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'media'), f.where('hidden', '==', false), f.limit(300)));
  return s.docs.map((d) => { const x = d.data(); return { key: d.id, platform: x.platform, kind: x.kind, id: x.ref, section: x.section, title: x.title, by: x.by, tag: x.tag, at: ms(x.at) }; })
    .sort((a, b) => b.at - a.at);
}

/** Checks a link with the platform and returns what it says the thing is called. */
export async function lookUp(link: string): Promise<{ embed: Embed; title: string; by: string } | null> {
  const embed = parseLink(link);
  if (!embed) return null;
  const o = oembedUrl(embed);
  if (!o) return null; // channels have no oEmbed; staff add a church's channel through Church Finder instead
  const r = await fetch(o);
  if (!r.ok) return null; // private, deleted or region-locked
  const j = await r.json() as { title?: string; author_name?: string };
  const title = String(j.title ?? '').trim().slice(0, 200);
  return title ? { embed, title, by: String(j.author_name ?? '').trim().slice(0, 120) } : null;
}

async function audited(uid: string, action: string, write: (b: import('firebase/firestore').WriteBatch, audit: string, path: string) => void, key: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db), a = f.doc(f.collection(db, 'audit')), path = `media/${key}`;
  b.set(a, { by: uid, action, target: path, at: f.serverTimestamp() });
  write(b, a.id, path);
  await b.commit();
}
export async function addMedia(uid: string, found: { embed: Embed; title: string; by: string }, section: Section, tag: string) {
  const [{ db }, f] = await fs();
  const key = keyOf(found.embed);
  await audited(uid, 'add media', (b, audit, path) => b.set(f.doc(db, path), {
    platform: found.embed.platform, kind: found.embed.kind, ref: found.embed.id, section, tag, title: found.title, by: found.by,
    hidden: false, addedBy: uid, at: f.serverTimestamp(), audit,
  }), key);
}
export async function removeMedia(uid: string, key: string) {
  const [{ db }, f] = await fs();
  await audited(uid, 'remove media', (b, audit, path) => b.update(f.doc(db, path), { hidden: true, audit }), key);
}

/** Search across what's listed: title, channel and tag (MED-003, by church, preacher or theme). */
export function matches(i: Pick<Item, 'title' | 'by' | 'tag'>, q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = `${i.title} ${i.by} ${i.tag}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
