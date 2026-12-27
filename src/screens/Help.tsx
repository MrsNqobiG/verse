import { useEffect, useState } from 'react';
import { ExternalLink, MessageCircle, MessageSquare, Phone } from 'lucide-react';
import { SubHeader } from '../components/TopActions';
import { CHECKED, FINDER, PLACES, placeOf, said, whereCc, type Way } from '../lib/care/lines';
import { lastTap } from '../lib/care/useCare';

const ICON = { call: Phone, text: MessageSquare, whatsapp: MessageCircle };
const label = (w: Way) => w.how === 'call' ? (w.show.startsWith('*') ? `Ask for a call back: ${w.show}` : `Call ${w.show}`) : w.how === 'text' ? (w.body ? `Text ${w.body} to ${w.show}` : `Text ${w.show}`) : `WhatsApp ${w.show}`;

/** Get help now (SUP-009). Everything on it is in the app already, so it opens with no signal and no sign-in. */
export default function Help() {
  const [cc, setCc] = useState(whereCc), [hurt] = useState(lastTap.hurt);
  useEffect(() => { lastTap.hurt = false; }, []); // for this visit only
  const place = placeOf(cc);
  const lines = place ? [...place.lines].sort((a, b) => Number(hurt && b.for === 'hurt') - Number(hurt && a.for === 'hurt')) : [];
  const day = new Date(`${CHECKED}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return <div className="page px bg-twilight" style={{ minHeight: '100dvh' }}><div className="page-inner help">
    <SubHeader title="Get help now" />
    <p className="help-lead">Real people, ready to listen. You don’t need the right words, and you don’t have to be sure it’s serious enough.</p>
    <label className="help-cc"><span className="set-label">Where are you?</span>
      <select className="field" value={cc} onChange={(e) => { said.cc = e.target.value; setCc(e.target.value); }}><option value="">Somewhere else</option>{PLACES.map((p) => <option key={p.cc} value={p.cc}>{p.name}</option>)}</select></label>
    <section className="help-urgent" aria-labelledby="h-urgent">
      <h2 id="h-urgent">If someone is in danger right now</h2>
      {place?.urgent.length ? <div className="help-nums">{place.urgent.map((u) => <a key={u.number} href={`tel:${u.number}`}><b>{u.number}</b><span>{u.what}</span></a>)}</div>
        : <p>Call your local emergency number, or go to the nearest hospital.</p>}
    </section>
    {place && <ul className="help-lines">{lines.map((l) => <li key={l.name}>
      <h2>{l.name}</h2><p>{l.what}</p>
      {(l.when || l.free) && <p className="help-when">{[l.when, l.free && 'Free to use'].filter(Boolean).join('. ')}.</p>}
      <div className="help-ways">{l.ways.map((w, i) => { const I = ICON[w.how]; return <a key={w.href} className={i ? 'care-more' : 'care-call'} href={w.href} {...(w.how === 'whatsapp' ? { target: '_blank', rel: 'noreferrer' } : {})}><I size={18} aria-hidden="true" /><span>{label(w)}{(w.free || w.note) && <small>{w.free ? 'Free to use' : w.note}</small>}</span></a>; })}</div>
    </li>)}</ul>}
    <section className="help-more"><h2>{place ? 'Looking for something else?' : 'Find a helpline where you live'}</h2>
      <p>Find A Helpline lists helplines in many countries. It needs the internet.</p>
      <a className="care-more" href={FINDER} target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden="true" /><span>Open Find A Helpline</span></a></section>
    <p className="help-small">If someone checks your phone, remember that a call or message stays in its history until you delete it.</p>
    {place && <p className="help-small">We read these numbers on the websites of the services on this page, on {day}. We’re not part of any of them, and calling one doesn’t tell us anything.</p>}
  </div></div>;
}
