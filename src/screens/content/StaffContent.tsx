// Admin > Content (MED-001, MED-021, PIPE-001). Staff paste a link to something that already exists on YouTube or
// Spotify; the platform supplies its title and channel. Every add and removal is audited.
import { useEffect, useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { notify } from '../../ui/kit';
import { GENRES, THEMES, addMedia, listMedia, lookUp, removeMedia, type Item, type Section } from '../../lib/content/catalog';
import { PLATFORM_NAME, type Embed } from '../../lib/content/embeds';

const FAILED = 'That didn\'t go through. Check your connection and try again.';

export default function StaffContent({ uid }: { uid: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [link, setLink] = useState('');
  const [found, setFound] = useState<{ embed: Embed; title: string; by: string } | null>(null);
  const [section, setSection] = useState<Section>('watch');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => listMedia().then(setItems).catch(() => { setItems([]); notify(FAILED); });
  useEffect(() => { load(); }, []);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setFound(null);
    try {
      const f = await lookUp(link);
      if (!f) notify('That link isn\'t a public YouTube video or playlist, or a Spotify link. Channels go in through Church Finder.');
      else { setFound(f); setSection(f.embed.platform === 'spotify' ? 'music' : 'watch'); setTag(''); }
    } catch { notify(FAILED); }
    setBusy(false);
  };
  const add = async () => {
    if (!found || !tag) return;
    setBusy(true);
    try { await addMedia(uid, found, section, tag); notify('Added. It shows in Content now.'); setFound(null); setLink(''); load(); } catch { notify(FAILED); }
    setBusy(false);
  };
  const remove = async (i: Item) => {
    if (!window.confirm(`Take "${i.title}" off Content?`)) return;
    try { await removeMedia(uid, i.key); notify('Taken off.'); load(); } catch { notify(FAILED); }
  };
  const tags = section === 'music' ? GENRES : THEMES;

  return <div className="stack">
    <p className="hint">Add videos and playlists that already exist on YouTube or Spotify. The title and channel come from the platform. Picks are a draft until the team has reviewed the list.</p>
    <form className="glass set-card stack" onSubmit={check}>
      <label><span className="field-label">YouTube or Spotify link</span>
        <input className="field2" type="url" inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setFound(null); }} placeholder="https://" /></label>
      <button className="btn-ghost block" disabled={busy || !link.trim()}><Link2 size={16} aria-hidden="true" />Check the link</button>
    </form>
    {found && <section className="glass set-card stack" aria-live="polite">
      <b>{found.title}</b>
      <p className="row-sub">{[found.by, PLATFORM_NAME[found.embed.platform], found.embed.kind].filter(Boolean).join(' · ')}</p>
      <label><span className="field-label">Where it goes</span>
        <select className="field2" value={section} onChange={(e) => { setSection(e.target.value as Section); setTag(''); }}>
          <option value="watch">Watch</option><option value="music">Music</option></select></label>
      <label><span className="field-label">{section === 'music' ? 'Genre' : 'Theme'}</span>
        <select className="field2" value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">Choose one</option>{tags.map((t) => <option key={t}>{t}</option>)}</select></label>
      <button className="btn-sunset block" disabled={busy || !tag} onClick={add}>Add to Content</button>
    </section>}
    <h3 className="pod-sub">Listed now</h3>
    {items === null ? <p className="hint" role="status">Loading…</p>
      : items.length === 0 ? <p className="empty">Nothing listed yet. Spotify's own Top Christian & Gospel playlist shows until you add more.</p>
      : <ul className="plain-list">{items.map((i) => <li key={i.key} className="staff-row">
          <span><b>{i.title}</b><span className="row-sub">{[i.by, i.section === 'music' ? 'Music' : 'Watch', i.tag].filter(Boolean).join(' · ')}</span></span>
          <button className="ibtn" aria-label={`Take ${i.title} off Content`} onClick={() => remove(i)}><Trash2 size={18} /></button>
        </li>)}</ul>}
  </div>;
}
