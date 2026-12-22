// What Content shows (MED-001, MED-021). Staff choose videos and playlists that already exist on YouTube;
// the title and channel come from YouTube's oEmbed, never typed in. Every add and removal is audited, like the
// rest of the staff console. Picks are a draft until the team reviews the list (PIPE-001).
import { cloud } from '../cloud';
import { keyOf, oembedUrl, parseLink, type Embed } from './embeds';

export const SECTIONS = ['watch', 'music'] as const;
export type Section = (typeof SECTIONS)[number];
/** Watch themes (MED-003) and music genres (MED-021, the spec's own list). Staff pick one when adding. */
export const THEMES = ['Sermons', 'Worship', 'Testimonies', 'Teaching', 'Youth', 'Kids', 'Live services'] as const;
export const GENRES = ['Worship', 'Gospel', 'Amapiano gospel', 'Hip-hop', 'Choral', 'Acoustic', 'Hymns'] as const;

export type Item = Embed & { key: string; section: Section; title: string; by: string; tag: string; at: number };

/** Music that shows before staff add any: videos on each artist's own or verified channel, played in the app's player to
 *  check they can be embedded on 22 Dec 2026. A draft until the team reviews it (PIPE-001). */
const pick = (id: string, title: string, by: string, tag: (typeof GENRES)[number]): Item => ({ key: `youtube-video-${id}`, platform: 'youtube', kind: 'video', id, section: 'music', title, by, tag, at: 0 });
export const SEED: Item[] = [
  pick('9sE5kEnitqE', 'Goodness of God', 'CeCe Winans', 'Gospel'),
  pick('g-4QAtOrIoA', 'Ndenzel\' Uncedo Hymn 377', 'Joyous Celebration', 'Hymns'),
  pick('mC-zw0zCCtg', 'Jireh', 'Elevation Worship and Maverick City', 'Worship'),
  pick('fjiVG1QKZJs', 'Emlanjeni/Yelele', 'Soweto Gospel Choir', 'Choral'),
  pick('Jv8IqJm6q7w', 'I\'ll Find You', 'Lecrae, with Tori Kelly', 'Hip-hop'),
  pick('ZdBVBLxEDJ0', 'What a Friend We Have in Jesus', 'Fountainview Academy', 'Hymns'),
];

const fs = () => Promise.all([cloud(), import('firebase/firestore')]);
const ms = (t: unknown) => (t as { toMillis?: () => number })?.toMillis?.() ?? 0;

export async function listMedia(): Promise<Item[]> {
  const [{ db }, f] = await fs();
  const s = await f.getDocs(f.query(f.collection(db, 'media'), f.where('hidden', '==', false), f.limit(300)));
  return s.docs.filter((d) => d.data().platform === 'youtube').map((d) => // older Spotify picks no longer show
     { const x = d.data(); return { key: d.id, platform: x.platform, kind: x.kind, id: x.ref, section: x.section, title: x.title, by: x.by, tag: x.tag, at: ms(x.at) }; })
    .sort((a, b) => b.at - a.at);
}

export type Found = { embed: Embed; title: string; by: string };
/** Asks YouTube what a link is called, or says plainly why it can't be listed. */
export async function lookUp(link: string): Promise<Found | { problem: string }> {
  const embed = parseLink(link);
  if (!embed) return { problem: 'That isn\'t a link to a YouTube video or playlist.' };
  const o = oembedUrl(embed);
  if (!o) return { problem: 'Channels go in through Church Finder. Paste a video or playlist here.' };
  const r = await fetch(o);
  if (r.status === 401) return { problem: 'The owner doesn\'t let this one play in other apps, so it can\'t be added.' };
  if (!r.ok) return { problem: 'YouTube says this one is private, removed or doesn\'t exist.' };
  const j = await r.json() as { title?: string; author_name?: string };
  const title = String(j.title ?? '').trim().slice(0, 200);
  return title ? { embed, title, by: String(j.author_name ?? '').trim().slice(0, 120) } : { problem: 'YouTube didn\'t give this one a title, so it can\'t be added.' };
}

async function audited(uid: string, action: string, write: (b: import('firebase/firestore').WriteBatch, audit: string, path: string) => void, key: string) {
  const [{ db }, f] = await fs();
  const b = f.writeBatch(db), a = f.doc(f.collection(db, 'audit')), path = `media/${key}`;
  b.set(a, { by: uid, action, target: path, at: f.serverTimestamp() });
  write(b, a.id, path);
  await b.commit();
}
export async function addMedia(uid: string, found: Found, section: Section, tag: string) {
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
