// Admin > Content (MED-001, MED-021, PIPE-001). Staff paste a link to something that already exists on YouTube, which
// supplies its title and channel. It can be added only once it has played here, so nobody lists something that won't play. Every add and removal is audited.
import { useEffect, useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { notify } from '../../ui/kit';
import { GENRES, THEMES, addMedia, listMedia, lookUp, removeMedia, type Found, type Item, type Section } from '../../lib/content/catalog';
import { keyOf } from '../../lib/content/embeds';
import { FAULT_TEXT, type PlayFault } from '../../lib/content/player';
import { YouTubeFrame } from './Player';

const FAILED = 'That didn\'t go through. Check your connection and try again.';

export default function StaffContent({ uid }: { uid: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [link, setLink] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [problem, setProblem] = useState('');
  const [plays, setPlays] = useState(false);
  const [section, setSection] = useState<Section>('watch');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => listMedia().then(setItems).catch(() => { setItems([]); notify(FAILED); });
  useEffect(() => { load(); }, []);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setFound(null); setProblem(''); setPlays(false);
    try {
      const f = await lookUp(link);
      if ('problem' in f) setProblem(f.problem); else { setFound(f); setSection('watch'); setTag(''); }
    } catch { notify(FAILED); }
    setBusy(false);
  };
  const refuse = (f: PlayFault) => { setPlays(false); setFound(null); setProblem(`${FAULT_TEXT[f]}${f === 'other' ? '' : ' It can\'t be added.'}`); };
  const add = async () => {
    if (!found || !tag || !plays) return;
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
    <p className="hint">Add videos and playlists that already exist on YouTube. The title and channel come from YouTube. Picks are a draft until the team has reviewed the list.</p>
    <form className="glass set-card stack" onSubmit={check}>
      <label><span className="field-label">YouTube link</span>
        <input className="field2" type="url" inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setFound(null); setProblem(''); }} placeholder="https://" /></label>
      {problem && <p className="hint" role="alert">{problem}</p>}
      <button className="btn-ghost block" disabled={busy || !link.trim()}><Link2 size={16} aria-hidden="true" />Check the link</button>
    </form>
    {found && <section className="glass set-card stack" aria-live="polite">
      <b>{found.title}</b>
      <p className="row-sub">{[found.by, found.embed.kind].filter(Boolean).join(' · ')}</p>
      <div className="player"><YouTubeFrame key={keyOf(found.embed)} embed={found.embed} title={found.title} muted onState={(s) => { if (s === 'playing') setPlays(true); }} onFault={refuse} /></div>
      <p className="hint" role="status">{plays ? 'It plays here, so it can be added.' : 'Checking that it plays here. If nothing starts, press play.'}</p>
      <label><span className="field-label">Where it goes</span>
        <select className="field2" value={section} onChange={(e) => { setSection(e.target.value as Section); setTag(''); }}>
          <option value="watch">Watch</option><option value="music">Music</option></select></label>
      <label><span className="field-label">{section === 'music' ? 'Genre' : 'Theme'}</span>
        <select className="field2" value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">Choose one</option>{tags.map((t) => <option key={t}>{t}</option>)}</select></label>
      <button className="btn-sunset block" disabled={busy || !tag || !plays} onClick={add}>Add to Content</button>
    </section>}
    <h3 className="pod-sub">Listed now</h3>
    {items === null ? <p className="hint" role="status">Loading…</p>
      : items.length === 0 ? <p className="empty">Nothing listed yet. The starter music and BibleProject films show until you add more.</p>
      : <ul className="plain-list">{items.map((i) => <li key={i.key} className="staff-row">
          <span><b>{i.title}</b><span className="row-sub">{[i.by, i.section === 'music' ? 'Music' : 'Watch', i.tag].filter(Boolean).join(' · ')}</span></span>
          <button className="ibtn" aria-label={`Take ${i.title} off Content`} onClick={() => remove(i)}><Trash2 size={18} /></button>
        </li>)}</ul>}
  </div>;
}
